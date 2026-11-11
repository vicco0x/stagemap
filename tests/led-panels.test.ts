import {test} from 'node:test';
import assert from 'node:assert/strict';
import {panelDimensions,assemblePanels,inferAssembly,type LEDPanel} from '../src/led-panels.ts';
import {applyResolumeImport,prepareRows,type ResolumePreset} from '../src/resolume-import.ts';
import {initialProject,djBooth,parseProject} from '../src/model.ts';
const panel:LEDPanel={id:'cab',name:'500 mm',pixelsW:128,pixelsH:128,widthMm:500,heightMm:500,pitchMm:3.9};
test('cabinet dimensions, native raster and nominal pitch agree independently from video crop',()=>{
  assert.equal(panelDimensions(panel).pitchX,3.90625);
  assert.deepEqual(assemblePanels(panel,{profileId:'cab',columns:8,rows:4,rotated:false}),{width:4,height:2,pixelsW:1024,pixelsH:512});
  assert.equal(panelDimensions({...panel,widthMm:0,heightMm:0,pitchMm:3.90625}).widthMm,500);
  assert.throws(()=>panelDimensions({...panel,pitchMm:2.6}),/non coincidono/);
  assert.throws(()=>assemblePanels(panel,{profileId:'cab',columns:1.5,rows:2,rotated:false}));
});
test('rotated cabinets swap axes, and scaled slices are not rounded into partial cabinets',()=>{
  const rectangular={...panel,pixelsH:256,heightMm:1000};
  assert.deepEqual(assemblePanels(rectangular,{profileId:'cab',columns:2,rows:3,rotated:true}),{width:2,height:1.5,pixelsW:512,pixelsH:384});
  assert.equal(inferAssembly(panel,{w:128.007,h:256.003}).rows,2);
  assert.throws(()=>inferAssembly(panel,{w:852,h:1080}),/scalata/);
});
test('physical import changes only explicitly assigned dimensions and preserves center, orientation, video crop, objects and other screens',()=>{
  const p=initialProject();p.objects=djBooth();p.screens[0].roll=90;p.screens[0].x=17;
  const preset:ResolumePreset={name:'test',filename:'test.xml',composition:null,warnings:[],outputs:[{id:'out',name:'OUT',kind:'ndi',ndi_name:'OUT',width:1920,height:1080,slices:[{id:'sl',name:p.screens[0].name,enabled:true,supported:true,warning:'',input:null,output:{x:214,y:0,w:852,h:1080,rotation:0,points:[],axis_aligned:true}}]}]};
  const before=structuredClone(p),rows=prepareRows(p,preset);rows[0].physical={profileId:'cab',columns:8,rows:4,rotated:false};
  const r=applyResolumeImport(p,preset,rows,{out:'demo'},[],[panel]);const s=r.project.screens[0];
  assert.deepEqual([s.width,s.height,s.pixelsW,s.pixelsH],[4,2,1024,512]);assert.deepEqual(s.crop,{x:214,y:0,w:852,h:1080});
  for(const k of ['x','y','z','yaw','pitch','roll','id','group','name'] as const)assert.equal(s[k],before.screens[0][k]);
  assert.equal(s.resolume?.physicalUnconfigured,false);assert.equal(r.dimensioned,1);assert.deepEqual(r.project.screens.slice(1),before.screens.slice(1));assert.deepEqual(r.project.objects,before.objects);assert.deepEqual(p,before);assert.deepEqual(parseProject(JSON.stringify(r.project)).panelProfiles,[panel]);
});
