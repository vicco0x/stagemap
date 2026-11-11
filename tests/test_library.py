import sys
from pathlib import Path
import tempfile
import unittest
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'bridge'))
from library import LibraryArchive
class ArchiveTests(unittest.TestCase):
    def test_append_only_deduplicated_and_recoverable(self):
        with tempfile.TemporaryDirectory() as d:
            a=LibraryArchive(d);e={'id':'project_1','project':{'version':1,'name':'A','sources':[{'id':'demo'}],'screens':[]}}
            first=a.save(e);self.assertTrue(first['saved']);a.save(e);self.assertEqual(len(a.list()),1)
            e['project']['name']='B';a.save(e);self.assertEqual(len(a.list()),2)
            self.assertEqual(a.read('project_1',first['version'])['entry']['project']['name'],'A')
            self.assertEqual(len(list(Path(d).rglob('.saving-*'))),0)
    def test_invalid_paths_and_projects(self):
        with tempfile.TemporaryDirectory() as d:
            a=LibraryArchive(d)
            for entry in (None,{}, {'id':'../escape','project':{}},{'id':'safe','project':{}}):
                with self.assertRaises(ValueError):a.save(entry)
            with self.assertRaises(ValueError):a.read('../bad','f'*64)
