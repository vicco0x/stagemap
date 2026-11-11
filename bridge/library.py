"""Append-only project recovery copies. Browser state is never replaced here."""
import hashlib
import json
import os
from pathlib import Path
import re
import tempfile
import threading
import time

class LibraryArchive:
    def __init__(self, directory):
        self.directory = Path(directory) / 'project-library'
        self.directory.mkdir(parents=True, exist_ok=True)
        self.lock = threading.Lock()

    def save(self, entry):
        if not isinstance(entry, dict) or not re.fullmatch(r'[a-zA-Z0-9_-]{1,80}', str(entry.get('id', ''))):
            raise ValueError('ID progetto non valido.')
        project = entry.get('project')
        if not isinstance(project, dict) or project.get('version') != 1 or not isinstance(project.get('screens'), list) or not isinstance(project.get('sources'), list):
            raise ValueError('Progetto non valido.')
        if len(project['screens']) > 200 or not 1 <= len(project['sources']) <= 32:
            raise ValueError('Dimensioni progetto non valide.')
        canonical = json.dumps({'project': project, 'resolumeBackup': entry.get('resolumeBackup')}, ensure_ascii=False, sort_keys=True, allow_nan=False)
        if len(canonical.encode()) > 4 * 1024 * 1024:
            raise ValueError('Progetto troppo grande.')
        digest = hashlib.sha256(canonical.encode()).hexdigest()
        with self.lock:
            folder = self.directory / entry['id']
            folder.mkdir(exist_ok=True)
            target = folder / (digest + '.json')
            if not target.exists():
                payload = {'entry': entry, 'savedAt': time.time(), 'version': digest}
                fd, temporary = tempfile.mkstemp(dir=folder, prefix='.saving-')
                try:
                    with os.fdopen(fd, 'w', encoding='utf-8') as stream:
                        json.dump(payload, stream, ensure_ascii=False, allow_nan=False)
                        stream.flush()
                        os.fsync(stream.fileno())
                    os.replace(temporary, target)
                finally:
                    if os.path.exists(temporary):
                        os.unlink(temporary)
            return {'saved': True, 'version': digest, 'folder': str(folder)}

    def list(self):
        versions = []
        for path in self.directory.glob('*/*.json'):
            try:
                data = json.loads(path.read_text())
                e = data['entry']
                versions.append({'id': e['id'], 'version': data['version'], 'name': e['project']['name'], 'savedAt': data['savedAt'], 'screens': len(e['project']['screens'])})
            except (OSError, ValueError, KeyError, TypeError):
                continue
        return sorted(versions, key=lambda item: item['savedAt'], reverse=True)

    def read(self, project_id, version):
        if not re.fullmatch(r'[a-zA-Z0-9_-]{1,80}', project_id) or not re.fullmatch(r'[a-f0-9]{64}', version):
            raise ValueError('Copia non valida.')
        return json.loads((self.directory / project_id / (version + '.json')).read_text())
