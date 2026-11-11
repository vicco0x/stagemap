"""Read saved Resolume Advanced Output presets, never write to Resolume."""
import math
import os
from pathlib import Path
import xml.etree.ElementTree as ET

MAX_XML = 2 * 1024 * 1024


def arena_folder():
    return Path(os.environ.get('STAGEMAP_RESOLUME_DIR', str(Path.home() / 'Documents' / 'Resolume Arena')))


def preset_folder():
    return arena_folder() / 'Presets' / 'Advanced Output'


def list_presets():
    folder = preset_folder()
    active = ''
    try:
        pref = ET.parse(arena_folder() / 'Preferences' / 'AdvancedOutput.xml').getroot()
        active = pref.get('presetFile', '')
        if active and not active.lower().endswith('.xml'):
            active += '.xml'
    except (OSError, ET.ParseError):
        pass
    items = []
    if folder.is_dir():
        for file in folder.glob('*.xml'):
            if file.resolve().parent != folder.resolve() or not file.is_file():
                continue
            stat = file.stat()
            items.append({'id': file.name, 'name': file.stem, 'modified_at': stat.st_mtime,
                          'size': stat.st_size, 'active': file.name == active})
    items.sort(key=lambda x: (not x['active'], -x['modified_at'], x['name']))
    return {'presets': items, 'active_preset': active or None, 'folder': str(folder),
            'note': 'Preset salvati sul Mac. Salva in Resolume per includere le ultime modifiche.'}


def load_preset(filename):
    if not isinstance(filename, str) or Path(filename).name != filename or not filename.endswith('.xml'):
        raise ValueError('Nome preset non valido.')
    folder = preset_folder().resolve()
    path = (folder / filename).resolve()
    if path.parent != folder or not path.is_file():
        raise ValueError('Preset non trovato nella cartella Advanced Output.')
    if path.stat().st_size > MAX_XML:
        raise ValueError('Il preset supera 2 MB.')
    return parse_preset(path.read_text(encoding='utf-8-sig'), filename)


def number(value, default=0):
    n = float(default if value is None else value)
    if not math.isfinite(n) or abs(n) > 1000000:
        raise ValueError('Coordinate XML non valide.')
    return n


def rectangle(node):
    if node is None:
        return None
    points = [{'x': number(v.get('x')), 'y': number(v.get('y'))} for v in node.findall('v')]
    if len(points) != 4:
        return None
    x, y = min(p['x'] for p in points), min(p['y'] for p in points)
    w, h = max(p['x'] for p in points) - x, max(p['y'] for p in points) - y
    if w <= 0 or h <= 0:
        return None
    axis_aligned = all(any(abs(p['x'] - xx) <= .05 and abs(p['y'] - yy) <= .05
                           for xx in (x, x + w) for yy in (y, y + h)) for p in points)
    return {'x': x, 'y': y, 'w': w, 'h': h, 'rotation': number(node.get('orientation')),
            'points': points, 'axis_aligned': axis_aligned}


def parse_preset(xml, filename='Advanced Output.xml'):
    if not isinstance(xml, str) or len(xml.encode()) > MAX_XML:
        raise ValueError('XML vuoto o troppo grande (massimo 2 MB).')
    if '<!DOCTYPE' in xml.upper() or '<!ENTITY' in xml.upper():
        raise ValueError('Il file non deve contenere DTD o entità esterne.')
    try:
        root = ET.fromstring(xml)
    except ET.ParseError as exc:
        raise ValueError('XML non valido.') from exc
    setup = root if root.tag == 'ScreenSetup' else root.find('ScreenSetup')
    if setup is None or setup.find('screens') is None:
        raise ValueError('Il file non è un preset Advanced Output di Resolume.')
    comp = setup.find('CurrentCompositionTextureSize')
    outputs, warnings = [], []
    for i, screen in enumerate(setup.findall('./screens/Screen')):
        name = screen.get('name') or f'Output {i + 1}'
        device = screen.find('./OutputDevice/*')
        kind = 'virtual' if device is None or device.tag == 'OutputDeviceVirtual' else 'ndi' if device.tag == 'OutputDeviceNDI' else 'other'
        width = round(number(device.get('width') if device is not None else None, 1920))
        height = round(number(device.get('height') if device is not None else None, 1080))
        if not (1 <= width <= 16384 and 1 <= height <= 16384):
            raise ValueError('Dimensioni di uscita non supportate.')
        slices = []
        for j, layer in enumerate(screen.findall('./layers/*')):
            common = layer.find("./Params[@name='Common']/*[@name='Name']")
            enabled = layer.find("./Params[@name='Common']/*[@name='Enabled']")
            lname = common.get('value', '') if common is not None else ''
            out, inp = rectangle(layer.find('OutputRect')), rectangle(layer.find('InputRect'))
            supported = layer.tag == 'Slice' and out is not None and out['axis_aligned']
            reason = '' if supported else 'Geometria non rettangolare: richiede verifica manuale.'
            if supported:
                warp = layer.find('./Warper/BezierWarper')
                vertices = warp.findall('./vertices/v') if warp is not None else []
                if vertices:
                    cw, ch = int(warp.get('controlWidth', '0')), int(warp.get('controlHeight', '0'))
                    points = [{'x': number(v.get('x')), 'y': number(v.get('y'))} for v in vertices]
                    # Resolume stores rows following the OutputRect corner order.
                    corners = out['points']
                    if cw < 2 or ch < 2 or len(points) != cw * ch:
                        reason = 'Warper non riconosciuto: importato solo il rettangolo di uscita.'
                    else:
                        for index, point in enumerate(points):
                            u, v = (index % cw) / (cw - 1), (index // cw) / (ch - 1)
                            expected = {axis: (1-v)*((1-u)*corners[0][axis]+u*corners[1][axis])+v*((1-u)*corners[3][axis]+u*corners[2][axis]) for axis in ('x', 'y')}
                            if any(abs(point[axis]-expected[axis]) > .1 for axis in ('x', 'y')):
                                reason = 'Warper deformato: importato solo il rettangolo di uscita, non la deformazione.'
                                break
            if reason:
                warnings.append(f'{name} / {lname or j + 1}: {reason}')
            slices.append({'id': layer.get('uniqueId', f'{i}-{j}'), 'name': lname or f'Slice {j + 1}',
                           'enabled': enabled is None or enabled.get('value', '1') != '0',
                           'input': inp, 'output': out, 'supported': supported, 'warning': reason})
        outputs.append({'id': screen.get('uniqueId', str(i)), 'name': name, 'kind': kind,
                        'ndi_name': device.get('name', name) if device is not None else name,
                        'width': width, 'height': height, 'slices': slices})
    if not outputs:
        raise ValueError('Il preset non contiene schermi.')
    if len(outputs) > 32 or sum(len(o['slices']) for o in outputs) > 1000:
        raise ValueError('Preset troppo grande per questa versione.')
    return {'name': root.get('name') or Path(filename).stem, 'filename': filename,
            'composition': {'width': round(number(comp.get('width'), 1920)), 'height': round(number(comp.get('height'), 1080))} if comp is not None else None,
            'outputs': outputs, 'warnings': warnings}
