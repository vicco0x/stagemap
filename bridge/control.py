"""Authenticated local command broker. The open browser remains the project owner.

Commands are acknowledged by that browser, revision checked, expire before delivery,
and are backed up before execution. A stale snapshot is never reported as live.
"""
import copy
import hashlib
import json
import os
from pathlib import Path
import secrets
import threading
import time
import uuid


class ControlError(Exception):
    def __init__(self, message, status=409):
        super().__init__(message)
        self.status = status


def revision(project):
    return hashlib.sha256(json.dumps(project, sort_keys=True, separators=(',', ':'), ensure_ascii=False).encode()).hexdigest()


def validate_snapshot(project):
    if not isinstance(project, dict) or project.get('version') != 1:
        raise ControlError('Progetto non valido.', 400)
    if not isinstance(project.get('sources'), list) or not isinstance(project.get('screens'), list):
        raise ControlError('Progetto non valido.', 400)
    if not (1 <= len(project['sources']) <= 32) or len(project['screens']) > 200:
        raise ControlError('Dimensioni progetto non valide.', 400)
    json.dumps(project, allow_nan=False)


class ControlHub:
    def __init__(self, directory):
        self.directory = Path(directory)
        self.directory.mkdir(parents=True, exist_ok=True, mode=0o700)
        token_path = self.directory / 'mcp-token'
        if not token_path.exists():
            try:
                with open(token_path, 'x', encoding='utf-8') as f:
                    os.chmod(token_path, 0o600)
                    f.write(secrets.token_urlsafe(48))
            except FileExistsError:
                pass
        self.token = token_path.read_text().strip()
        self.condition = threading.Condition(threading.RLock())
        self.active = None
        self.seen = 0
        self.snapshot = None
        self.pending = None
        self.last_command = None
        self.agent_seen = 0
        self.started = time.time()
        self.cached = None
        try:
            self.cached = json.loads((self.directory / 'live-project.json').read_text())
        except (OSError, ValueError):
            pass

    def authorized(self, header):
        return secrets.compare_digest(header or '', 'Bearer ' + self.token)

    def _atomic(self, path, data):
        temp = path.with_name(path.name + '.' + uuid.uuid4().hex + '.tmp')
        try:
            with open(temp, 'x', encoding='utf-8') as f:
                os.chmod(temp, 0o600)
                json.dump(data, f, ensure_ascii=False, indent=2, allow_nan=False)
                f.flush()
                os.fsync(f.fileno())
            os.replace(temp, path)
        finally:
            if temp.exists():
                temp.unlink()

    def _live(self):
        return self.snapshot is not None and time.monotonic() - self.seen < 10

    def _store(self, body):
        project = body['project']
        validate_snapshot(project)
        current = revision(project)
        changed = self.snapshot is None or self.snapshot['revision'] != current
        self.snapshot = {'project': copy.deepcopy(project), 'revision': current,
                         'client_id': body['client_id'], 'selection': body.get('selection', []),
                         'view': body.get('view', 'perspective'), 'updated_at': time.time()}
        if changed:
            self._atomic(self.directory / 'live-project.json', self.snapshot)

    def _backup(self):
        if not self.snapshot:
            raise ControlError('Nessun progetto ricevuto dal browser.')
        folder = self.directory / 'backups'
        folder.mkdir(exist_ok=True, mode=0o700)
        path = folder / (time.strftime('%Y%m%d-%H%M%S') + '-' + uuid.uuid4().hex[:8] + '.stagemap.json')
        self._atomic(path, self.snapshot['project'])
        return str(path)

    def heartbeat(self, body):
        with self.condition:
            client = body.get('client_id')
            if not isinstance(client, str) or not (1 <= len(client) <= 128):
                raise ControlError('Sessione browser non valida.', 400)
            if not self.active or (not self._live() and self.pending is None) or body.get('claim') is True:
                if self.pending and self.pending['client_id'] != client:
                    self.pending['error'] = 'La scheda collegata è cambiata. Rileggi il progetto.'
                    self.pending['done'] = True
                self.active = client
            if client != self.active:
                return {'active': False, 'agent_connected': time.monotonic() - self.agent_seen < 60}
            self._store(body)
            self.seen = time.monotonic()
            ack = body.get('ack')
            cmd = self.pending
            if ack and cmd and ack.get('id') == cmd['id'] and not cmd['done']:
                cmd['done'] = True
                if ack.get('error'):
                    cmd['error'] = str(ack['error'])[:1000]
                else:
                    cmd['result'] = ack.get('result', {})
                    cmd['snapshot'] = copy.deepcopy(self.snapshot)
                self.condition.notify_all()
            response = {'active': True, 'revision': self.snapshot['revision'],
                        'agent_connected': time.monotonic() - self.agent_seen < 60,
                        'acknowledged': ack.get('id') if isinstance(ack, dict) else None}
            if cmd and not cmd['done']:
                if time.monotonic() > cmd['deadline']:
                    cmd['error'] = 'Comando scaduto prima della consegna; non eseguito.'
                    cmd['done'] = True
                    self.condition.notify_all()
                elif not cmd['delivered'] and cmd['expected_revision'] != self.snapshot['revision']:
                    cmd['error'] = 'Il progetto è cambiato. Rileggilo prima di modificarlo.'
                    cmd['done'] = True
                    self.condition.notify_all()
                else:
                    cmd['delivered'] = True
                    response['command'] = {k: cmd[k] for k in ('id', 'operation', 'expected_revision')}
            return response

    def status(self):
        with self.condition:
            self.agent_seen = time.monotonic()
            return {'browser_connected': self._live(), 'active_client': self.active,
                    'last_seen_seconds': round(time.monotonic() - self.seen, 2) if self.seen else None,
                    'pending_command': self.pending['id'] if self.pending and not self.pending['done'] else None,
                    'last_command': self.last_command,
                    'snapshot': copy.deepcopy(self.snapshot or self.cached),
                    'snapshot_is_live': self._live(), 'transport': 'local-stdio'}

    def backup(self):
        with self.condition:
            self.agent_seen = time.monotonic()
            if not self._live():
                raise ControlError('Apri StageMap nel browser e attendi il collegamento MCP.')
            return {'path': self._backup(), 'revision': self.snapshot['revision']}

    def command(self, body, timeout=8):
        with self.condition:
            self.agent_seen = time.monotonic()
            if not self._live():
                raise ControlError('Il browser StageMap non è collegato. Aprilo e riprova.')
            if self.pending:
                raise ControlError('Un altro comando è ancora in corso. Rileggi lo stato prima di riprovare.')
            expected = body.get('expected_revision')
            if expected != self.snapshot['revision']:
                raise ControlError('Revisione superata: rileggi il progetto prima di modificarlo.')
            op = body.get('operation')
            if not isinstance(op, dict) or op.get('type') not in ('apply', 'view', 'capture', 'undo', 'redo'):
                raise ControlError('Operazione sconosciuta.', 400)
            backup = self._backup() if op['type'] in ('apply', 'undo', 'redo') else None
            cmd = {'id': uuid.uuid4().hex, 'operation': op, 'expected_revision': expected,
                   'client_id': self.active, 'deadline': time.monotonic() + timeout,
                   'done': False, 'delivered': False}
            self.pending = cmd
            try:
                self.condition.wait_for(lambda: cmd['done'], timeout=timeout)
                if not cmd['done']:
                    if cmd['delivered']:
                        raise ControlError('Conferma browser non ricevuta: esito incerto. Rileggi il progetto prima di ripetere il comando.', 504)
                    raise ControlError('Comando scaduto senza essere consegnato: nessuna modifica eseguita.', 504)
                if cmd.get('error'):
                    raise ControlError(cmd['error'])
                self.last_command = {'id': cmd['id'], 'type': op['type'], 'at': time.time(), 'ok': True}
                return {'command_id': cmd['id'], 'backup': backup, 'snapshot': cmd.get('snapshot'), 'result': cmd.get('result', {})}
            finally:
                # A delivered but unacknowledged command is never replayed automatically.
                self.pending = None
