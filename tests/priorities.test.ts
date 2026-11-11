import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialProject,parseProject,djBooth} from '../src/model.ts';
import {wallUVs,type WallMapping} from '../src/wall-mapping.ts';
import {bindPanels,updatePanelProfiles} from '../src/panel-bindings.ts';
import {arrange,physicalBounds} from '../src/layout.ts';
const profile={id:'p',name:'Cabinet',pixelsW:128,pixelsH:128,widthMm:500,heightMm:500,pitchMm:0};
test('panel assembly survives save/load and changing a profile resizes every linked screen while retaining positions and video',()=>{
  let p=initialProject();p.objects=djBooth();p=updatePanelProfiles(p,[profile]);p=bindPanels(p,p.screens.map(s=>s.id),{profileId:'p',columns:2,rows:4,rotated:false});p=parseProject(JSON.stringify(p));const before=structuredClone(p);
  const next=updatePanelProfiles(p,[{...profile,widthMm:600,heightMm:600}]);
  for(const [i,s] of next.screens.entries()){assert.equal(s.width,1.2);assert.equal(s.height,2.4);assert.deepEqual(s.crop,before.screens[i].crop);assert.equal(s.x,before.screens[i].x);assert.deepEqual(s.panelAssembly,before.screens[i].panelAssembly);}assert.deepEqual(next.objects,before.objects);assert.throws(()=>updatePanelProfiles(p,[]),/is used by/);
  const detached=bindPanels(p,[p.screens[0].id],null);assert.equal(detached.screens[0].panelAssembly,undefined);assert.equal(detached.screens[0].width,1);
});
test('alignment uses rotated extents, spacing is constant and locked elements do not move',()=>{
  const p=initialProject();p.screens[0].roll=90;p.screens[1].width=1;p.screens[2].width=3;
  const aligned=arrange(p,p.screens.map(s=>s.id),'bottom');const values=aligned.screens.map(s=>physicalBounds(s).min.y);assert.ok(values.every(v=>Math.abs(v-values[0])<1e-9));
  const next=arrange(p,p.screens.map(s=>s.id),'distributeX');const bounds=next.screens.map(physicalBounds).sort((a,b)=>a.min.x-b.min.x);assert.ok(Math.abs(bounds[1].min.x-bounds[0].max.x-(bounds[2].min.x-bounds[1].max.x))<1e-9);
  p.screens[0].locked=true;assert.equal(arrange(p,p.screens.map(s=>s.id),'right').screens[0].x,p.screens[0].x);
});
test('wall UVs include physical gaps, preserve individual crops, and survive round trip',()=>{
  const p=initialProject();p.screens=p.screens.slice(0,2).map((s,i)=>({...s,width:1,height:1,x:i*2,y:.5}));const before=structuredClone(p);
  const wall:WallMapping={id:'w',name:'MURO',screenIds:p.screens.map(s=>s.id),source:'demo',crop:{x:0,y:0,w:1920,h:1080},fit:'stretch',enabled:true};
  const r=wallUVs(p,wall),left=r.uv.get(p.screens[0].id)!,right=r.uv.get(p.screens[1].id)!;
  assert.equal(r.width,3);assert.ok(Math.abs(left[2]-1/3)<1e-9);assert.ok(Math.abs(right[0]-2/3)<1e-9);assert.deepEqual(p,before);assert.deepEqual(parseProject(JSON.stringify({...p,wallMappings:[wall]})).wallMappings,[wall]);
  p.screens[1].z=1;assert.throws(()=>wallUVs(p,wall),/same plane/);
});
test('wall mapping can be disabled without changing single screen crops or sources',()=>{
  const p=initialProject(),before=structuredClone(p),wall:WallMapping={id:'w',name:'MURO',screenIds:p.screens.map(s=>s.id),source:'demo',crop:{x:0,y:0,w:1920,h:1080},fit:'contain',enabled:false};
  const next=parseProject(JSON.stringify({...p,wallMappings:[wall]}));assert.deepEqual(next.screens,before.screens);assert.deepEqual(next.sources,before.sources);
});
