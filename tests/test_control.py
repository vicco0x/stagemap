import copy
import json
from pathlib import Path
import sys
import tempfile
import threading
import time
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'bridge'))
from control import ControlHub, ControlError

PROJECT = {'version': 1, 'name': 'Live', 'sources': [{'id': 'demo'}], 'screens': [{'id': 'one', 'x': 0}]}


class ControlTests(unittest.TestCase):
    def setUp(self):
        self.folder = tempfile.TemporaryDirectory()
        self.hub = ControlHub(self.folder.name)
        self.p = copy.deepcopy(PROJECT)
        self.beat()

    def tearDown(self):
        self.folder.cleanup()

    def beat(self, **kwargs):
        return self.hub.heartbeat({'client_id': 'browser-one', 'project': self.p, **kwargs})

    def start_command(self, **kwargs):
        self.result = self.error = None
        def run():
            try:
                self.result = self.hub.command({'expected_revision': self.hub.snapshot['revision'], 'operation': {'type': 'apply', 'operations': []}}, **kwargs)
            except ControlError as exc:
                self.error = exc
        self.thread = threading.Thread(target=run)
        self.thread.start()
        deadline = time.monotonic() + 1
        while self.hub.pending is None and time.monotonic() < deadline:
            time.sleep(.005)

    def test_authenticated_access_and_disk_checkpoint(self):
        self.assertFalse(self.hub.authorized(''))
        self.assertTrue(self.hub.authorized('Bearer ' + self.hub.token))
        self.assertTrue((Path(self.folder.name) / 'live-project.json').exists())

    def test_acknowledged_command_returns_actual_browser_state_and_backup(self):
        self.start_command()
        cmd = self.beat()['command']
        self.p['screens'][0]['x'] = 2
        self.beat(ack={'id': cmd['id'], 'result': {'applied': True}})
        self.thread.join(1)
        self.assertIsNone(self.error)
        self.assertEqual(self.result['snapshot']['project'], self.p)
        self.assertEqual(json.loads(Path(self.result['backup']).read_text()), PROJECT)

    def test_stale_revision_never_queues_command(self):
        with self.assertRaises(ControlError):
            self.hub.command({'expected_revision': 'old', 'operation': {'type': 'apply'}})
        self.assertIsNone(self.hub.pending)

    def test_edit_before_delivery_rejects_without_overwriting_user(self):
        self.start_command()
        self.p['name'] = 'Manual edit'
        self.assertNotIn('command', self.beat())
        self.thread.join(1)
        self.assertIsNotNone(self.error)
        self.assertEqual(self.hub.snapshot['project']['name'], 'Manual edit')

    def test_second_tab_does_not_silently_take_over(self):
        reply = self.hub.heartbeat({'client_id': 'other', 'project': {'version': 1, 'name': 'Other', 'sources': [{}], 'screens': []}})
        self.assertFalse(reply['active'])
        self.assertEqual(self.hub.snapshot['project'], PROJECT)

    def test_timeout_command_is_never_replayed(self):
        self.start_command(timeout=.06)
        self.thread.join(1)
        self.assertIsNotNone(self.error)
        self.assertNotIn('command', self.beat())
        self.assertEqual(self.p, PROJECT)

    def test_offline_snapshot_does_not_accept_commands(self):
        self.hub.seen = time.monotonic() - 20
        self.assertFalse(self.hub.status()['browser_connected'])
        with self.assertRaises(ControlError):
            self.hub.command({'expected_revision': self.hub.snapshot['revision'], 'operation': {'type': 'apply'}})


if __name__ == '__main__':
    unittest.main()
