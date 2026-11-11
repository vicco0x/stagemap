import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1] / 'bridge'))
from resolume import parse_preset, load_preset, list_presets

XML='''<XmlState><ScreenSetup><CurrentCompositionTextureSize width="1920" height="1080"/><screens><Screen name="OUT" uniqueId="out"><OutputDevice><OutputDeviceNDI name="Arena - OUT" width="1920" height="1080"/></OutputDevice><layers><Slice uniqueId="slice"><Params name="Common"><Param name="Name" value="PAL"/></Params><InputRect><v x="400" y="100"/><v x="1040" y="100"/><v x="1040" y="460"/><v x="400" y="460"/></InputRect><OutputRect orientation="1.570796"><v x="0" y="256"/><v x="0" y="0"/><v x="128" y="0"/><v x="128" y="256"/></OutputRect></Slice></layers></Screen><Screen name="Macro"><layers/></Screen></screens></ScreenSetup></XmlState>'''
class ResolumeTests(unittest.TestCase):
    def test_output_and_input_are_distinct(self):
        p=parse_preset(XML);o=p['outputs'][0];s=o['slices'][0]
        self.assertEqual(o['kind'],'ndi');self.assertTrue(s['supported']);self.assertEqual(s['input']['x'],400)
        self.assertEqual((s['output']['w'],s['output']['h']),(128,256));self.assertEqual(p['outputs'][1]['kind'],'virtual')
    def test_invalid_and_dtd(self):
        for xml in ('<bad>','<hello/>','<!DOCTYPE x [<!ENTITY x "hello">]>'+XML,XML.replace('x="128"','x="nan"')):
            with self.assertRaises(ValueError):parse_preset(xml)
    def test_saved_active_and_path_traversal(self):
        with tempfile.TemporaryDirectory() as d,patch.dict(os.environ,STAGEMAP_RESOLUME_DIR=d):
            p=Path(d);folder=p/'Presets'/'Advanced Output';folder.mkdir(parents=True);(folder/'test.xml').write_text(XML)
            (p/'Preferences').mkdir();(p/'Preferences'/'AdvancedOutput.xml').write_text('<ScreenSetup presetFile="test"/>')
            self.assertTrue(list_presets()['presets'][0]['active']);self.assertEqual(load_preset('test.xml')['outputs'][0]['id'],'out')
            with self.assertRaises(ValueError):load_preset('../test.xml')
    def test_internal_warp_is_flagged(self):
        warp='<Warper><BezierWarper controlWidth="3" controlHeight="3"><vertices>'+''.join(f'<v x="{x}" y="{y}"/>' for x,y in [(0,256),(0,128),(0,0),(64,256),(80,128),(64,0),(128,256),(128,128),(128,0)])+'</vertices></BezierWarper></Warper>'
        s=parse_preset(XML.replace('</Slice>',warp+'</Slice>'))['outputs'][0]['slices'][0]
        self.assertIn('Warped slice',s['warning'])
if __name__=='__main__':unittest.main()
