#!/usr/bin/env python3
"""Local NDI receiver and StageMap web server. Uses the installed NDI runtime.

Preview transport is bounded MJPEG, not full-resolution production output.
No audio, SDK binaries or sender functionality are bundled.
"""
import argparse
import ctypes as C
import io
import json
import os
from pathlib import Path
import signal
import threading
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlsplit

from PIL import Image
from control import ControlHub, ControlError
from library import LibraryArchive
from resolume import list_presets, load_preset, parse_preset
from video_frames import preview_rgb


class Source(C.Structure):
    _fields_ = [('name', C.c_char_p), ('url', C.c_char_p)]


class FinderConfig(C.Structure):
    _fields_ = [('local', C.c_bool), ('groups', C.c_char_p), ('extra_ips', C.c_char_p)]


class ReceiverConfig(C.Structure):
    _fields_ = [('source', Source), ('color', C.c_int), ('bandwidth', C.c_int),
                ('fields', C.c_bool), ('name', C.c_char_p)]


class VideoFrame(C.Structure):
    _fields_ = [('width', C.c_int), ('height', C.c_int), ('fourcc', C.c_int),
                ('rate_n', C.c_int), ('rate_d', C.c_int), ('aspect', C.c_float),
                ('format', C.c_int), ('timecode', C.c_int64), ('data', C.c_void_p),
                ('stride', C.c_int), ('metadata', C.c_char_p), ('timestamp', C.c_int64)]


def bind(lib, name, result, *args):
    fn = getattr(lib, 'NDIlib_' + name)
    fn.restype, fn.argtypes = result, list(args)
    return fn


class NDI:
    def __init__(self):
        self.lock = threading.RLock()
        self.receivers = {}
        self.error = ''
        self.lib = self.finder = None
        paths = [os.environ.get('NDI_LIBRARY', ''), '/usr/local/lib/libndi.dylib',
                 '/Library/Application Support/Resolume/lib/libndi.dylib']
        try:
            path = next((p for p in paths if p and Path(p).is_file()), None)
            if not path:
                raise RuntimeError('Runtime NDI non trovato. Installa NDI Tools per Mac e riapri StageMap.')
            self.lib = C.CDLL(path)
            bind(self.lib, 'initialize', C.c_bool)
            bind(self.lib, 'destroy', None)
            bind(self.lib, 'version', C.c_char_p)
            bind(self.lib, 'find_create_v2', C.c_void_p, C.POINTER(FinderConfig))
            bind(self.lib, 'find_get_current_sources', C.POINTER(Source), C.c_void_p, C.POINTER(C.c_uint32))
            bind(self.lib, 'find_destroy', None, C.c_void_p)
            bind(self.lib, 'recv_create_v3', C.c_void_p, C.POINTER(ReceiverConfig))
            bind(self.lib, 'recv_capture_v2', C.c_int, C.c_void_p, C.POINTER(VideoFrame), C.c_void_p, C.c_void_p, C.c_uint32)
            bind(self.lib, 'recv_free_video_v2', None, C.c_void_p, C.POINTER(VideoFrame))
            bind(self.lib, 'recv_destroy', None, C.c_void_p)
            if not self.lib.NDIlib_initialize():
                raise RuntimeError('Inizializzazione NDI non riuscita.')
            config = FinderConfig(True, None, None)
            self.finder = self.lib.NDIlib_find_create_v2(C.byref(config))
            if not self.finder:
                raise RuntimeError('Ricerca delle sorgenti NDI non disponibile.')
            print('NDI:', self.lib.NDIlib_version().decode(), flush=True)
        except (OSError, RuntimeError, AttributeError) as exc:
            self.error = str(exc)

    def sources(self):
        if self.error or not self.finder:
            return []
        with self.lock:
            count = C.c_uint32()
            found = self.lib.NDIlib_find_get_current_sources(self.finder, C.byref(count))
            result = []
            for i in range(count.value):
                src = found[i]
                item = {'name': (src.name or b'').decode('utf-8', 'replace'),
                        'url': (src.url or b'').decode('utf-8', 'replace')}
                receiver = self.receivers.get(item['name'])
                if receiver:
                    item.update(receiver.status())
                result.append(item)
            return result

    def subscribe(self, name):
        with self.lock:
            receiver = self.receivers.get(name)
            if not receiver:
                match = next((s for s in self.sources() if s['name'] == name), None)
                if not match:
                    return None
                if len(self.receivers) >= 4:
                    raise RuntimeError('Massimo 4 sorgenti NDI contemporanee in questa versione.')
                receiver = Receiver(self.lib, match)
                self.receivers[name] = receiver
                receiver.start()
            receiver.clients += 1
            return receiver

    def unsubscribe(self, name):
        with self.lock:
            receiver = self.receivers.get(name)
            if receiver:
                receiver.clients -= 1
                if receiver.clients <= 0:
                    receiver.stop()
                    del self.receivers[name]

    def close(self):
        with self.lock:
            for r in self.receivers.values():
                r.stop()
            self.receivers.clear()
            if self.finder:
                self.lib.NDIlib_find_destroy(self.finder)
            if self.lib:
                self.lib.NDIlib_destroy()


class Receiver(threading.Thread):
    def __init__(self, lib, source):
        super().__init__(daemon=True, name='NDI preview')
        self.lib, self.source = lib, source
        self.clients = 0
        self.condition = threading.Condition()
        self.running = True
        self.frame = b''
        self.seq = 0
        self.width = self.height = 0
        self.fps = 0
        self.last_frame = 0
        self.error = ''

    def status(self):
        age = time.monotonic() - self.last_frame if self.last_frame else 999
        return {'receiving': age < 2, 'width': self.width, 'height': self.height,
                'fps': self.fps, 'age': round(age, 2), 'error': self.error}

    def run(self):
        # BGRX/BGRA = 0; highest bandwidth = 100; progressive frames only.
        name, url = self.source['name'].encode(), self.source['url'].encode()
        config = ReceiverConfig(Source(name, url), 0, 100, False, b'StageMap Preview')
        recv = self.lib.NDIlib_recv_create_v3(C.byref(config))
        if not recv:
            self.error = 'Impossibile aprire il ricevitore NDI.'
            return
        last_encode = 0
        try:
            while self.running:
                frame = VideoFrame()
                kind = self.lib.NDIlib_recv_capture_v2(recv, C.byref(frame), None, None, 200)
                if kind != 1:
                    continue
                try:
                    now = time.monotonic()
                    self.width, self.height = frame.width, frame.height
                    self.fps = frame.rate_n / max(1, frame.rate_d)
                    if not frame.data or not (0 < frame.width <= 16384 and 0 < frame.height <= 16384):
                        continue
                    if now - last_encode < .04:
                        continue
                    fmt = frame.fourcc.to_bytes(4, 'little').decode('ascii', 'replace')
                    if fmt not in ('BGRX', 'BGRA'):
                        self.error = 'Formato NDI non convertibile: ' + fmt
                        continue
                    stride = frame.stride or frame.width * 4
                    if stride < frame.width * 4 or stride > 262144:
                        continue
                    raw = C.string_at(frame.data, stride * frame.height)
                    image = preview_rgb(raw, frame.width, frame.height, stride, fmt)
                    image.thumbnail((1280, 1280), Image.Resampling.BILINEAR)
                    image.save(buf := io.BytesIO(), 'JPEG', quality=82)
                    with self.condition:
                        self.frame = buf.getvalue()
                        self.seq += 1
                        self.last_frame = now
                        self.error = ''
                        self.condition.notify_all()
                    last_encode = now
                except Exception as exc:
                    self.error = str(exc)
                finally:
                    self.lib.NDIlib_recv_free_video_v2(recv, C.byref(frame))
        finally:
            self.lib.NDIlib_recv_destroy(recv)

    def stop(self):
        self.running = False
        with self.condition:
            self.condition.notify_all()
        self.join(timeout=3)


class Handler(SimpleHTTPRequestHandler):
    ndi = None
    control = None
    archive = None

    def allowed(self):
        # Loopback only; reject cross-site requests to the local receiver.
        host = self.headers.get('Host', '').split(':')[0]
        origin = self.headers.get('Origin')
        return (host in ('127.0.0.1', 'localhost') and
                self.headers.get('Sec-Fetch-Site') != 'cross-site' and
                (not origin or urlsplit(origin).hostname in ('localhost', '127.0.0.1')))

    def json(self, value, status=200):
        data = json.dumps(value).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(data)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if not self.allowed():
            self.send_error(403)
            return
        path = urlsplit(self.path)
        if path.path == '/api/health':
            self.json({'app': 'stagemap', 'version': '0.7.0', 'mcp': True, 'resolume_import': True})
            return
        if path.path == '/api/library/versions':
            self.json({'versions': self.archive.list()})
            return
        if path.path == '/api/library/restore':
            try:
                query = parse_qs(path.query)
                self.json(self.archive.read(query.get('id', [''])[0], query.get('version', [''])[0]))
            except (OSError, ValueError) as exc:
                self.json({'error': str(exc)}, 400)
            return
        if path.path == '/api/resolume/presets':
            self.json(list_presets())
            return
        if path.path == '/api/resolume/preset':
            try:
                self.json(load_preset(parse_qs(path.query).get('id', [''])[0]))
            except (OSError, ValueError) as exc:
                self.json({'error': str(exc)}, 400)
            return
        if path.path.startswith('/api/mcp/'):
            if not self.control.authorized(self.headers.get('Authorization')):
                self.json({'error': 'Autenticazione MCP richiesta.'}, 401)
                return
            if path.path == '/api/mcp/state':
                self.json(self.control.status())
            elif path.path == '/api/mcp/sources':
                self.json({'sources': self.ndi.sources(), 'error': self.ndi.error})
            else:
                self.send_error(404)
            return
        if path.path == '/api/sources':
            self.json({'sources': self.ndi.sources(), 'error': self.ndi.error, 'transport': 'mjpeg'})
            return
        if path.path == '/api/stream':
            name = parse_qs(path.query).get('source', [''])[0]
            try:
                receiver = self.ndi.subscribe(name)
            except RuntimeError as exc:
                self.json({'error': str(exc)}, 409)
                return
            if not receiver:
                self.json({'error': 'Sorgente NDI non disponibile.'}, 404)
                return
            try:
                self.send_response(200)
                self.send_header('Content-Type', 'multipart/x-mixed-replace; boundary=frame')
                self.send_header('Cache-Control', 'no-store, no-cache')
                self.send_header('Connection', 'close')
                self.end_headers()
                seq = -1
                self.connection.settimeout(5)
                # A placeholder keeps the connection alive while a source reconnects.
                placeholder = io.BytesIO()
                Image.new('RGB', (640, 360), '#111619').save(placeholder, 'JPEG')
                while receiver.running:
                    with receiver.condition:
                        receiver.condition.wait_for(lambda: receiver.seq != seq or not receiver.running, timeout=1)
                        data, seq = receiver.frame, receiver.seq
                        if time.monotonic() - receiver.last_frame > 2:
                            data = placeholder.getvalue()
                    if not data:
                        data = placeholder.getvalue()
                    self.wfile.write(b'--frame\r\nContent-Type: image/jpeg\r\nContent-Length: ' + str(len(data)).encode() + b'\r\n\r\n' + data + b'\r\n')
                    self.wfile.flush()
            except (BrokenPipeError, ConnectionResetError, TimeoutError, OSError):
                pass
            finally:
                self.ndi.unsubscribe(name)
            return
        if path.path.startswith('/api/'):
            self.send_error(404)
            return
        super().do_GET()

    def do_POST(self):
        if not self.allowed():
            self.send_error(403)
            return
        path = urlsplit(self.path).path
        if path.startswith('/api/mcp/'):
            if not self.control.authorized(self.headers.get('Authorization')):
                self.json({'error': 'Autenticazione MCP richiesta.'}, 401)
                return
        elif path in ('/api/live/heartbeat', '/api/resolume/parse', '/api/library/save'):
            origin = self.headers.get('Origin', '')
            allowed_origin = 'http://' + self.headers.get('Host', '')
            dev_origin = os.environ.get('STAGEMAP_DEV_ORIGIN')
            if origin != allowed_origin and (not dev_origin or origin != dev_origin):
                self.json({'error': 'Origine browser non autorizzata.'}, 403)
                return
        else:
            self.send_error(404)
            return
        if self.headers.get('Content-Type', '').split(';')[0] != 'application/json':
            self.json({'error': 'Usa application/json.'}, 415)
            return
        try:
            length = int(self.headers.get('Content-Length', '0'))
            if not 0 < length <= 8 * 1024 * 1024:
                self.json({'error': 'Richiesta troppo grande o vuota.'}, 413)
                return
            self.connection.settimeout(15)
            body = json.loads(self.rfile.read(length))
            if not isinstance(body, dict):
                raise ValueError('Oggetto JSON richiesto.')
            if path == '/api/live/heartbeat':
                result = self.control.heartbeat(body)
            elif path == '/api/library/save':
                result = self.archive.save(body.get('entry'))
            elif path == '/api/resolume/parse':
                result = parse_preset(body.get('xml'), str(body.get('filename', 'Advanced Output.xml')))
            elif path == '/api/mcp/command':
                result = self.control.command(body)
            elif path == '/api/mcp/backup':
                result = self.control.backup()
            else:
                self.send_error(404)
                return
            self.json(result)
        except ControlError as exc:
            self.json({'error': str(exc)}, exc.status)
        except (ValueError, KeyError, TypeError) as exc:
            self.json({'error': 'Richiesta non valida: ' + str(exc)}, 400)
        except OSError:
            self.json({'error': 'Impossibile salvare lo stato locale.'}, 500)

    def log_message(self, fmt, *args):
        if args and any(str(args[0]).startswith(prefix) for prefix in ('GET /api/sources', 'POST /api/live/heartbeat')):
            return
        super().log_message(fmt, *args)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--port', type=int, default=9010)
    parser.add_argument('--web', default='dist')
    parser.add_argument('--data', default=str(Path(__file__).resolve().parents[1] / 'data'))
    args = parser.parse_args()
    web = Path(args.web).resolve()
    Handler.ndi = NDI()
    Handler.control = ControlHub(args.data)
    Handler.archive = LibraryArchive(args.data)
    from functools import partial
    server = ThreadingHTTPServer(('127.0.0.1', args.port), partial(Handler, directory=str(web)))
    server.daemon_threads = True
    signal.signal(signal.SIGTERM, lambda *_: (_ for _ in ()).throw(KeyboardInterrupt()))
    print(f'StageMap → http://127.0.0.1:{args.port}', flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
        Handler.ndi.close()


if __name__ == '__main__':
    main()
