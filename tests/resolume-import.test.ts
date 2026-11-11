import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialProject,djBooth} from '../src/model.ts';
import {applyResolumeImport,prepareRows,defaultBindings,type ResolumePreset} from '../src/resolume-import.ts';
function fixture(){
  const p=initialProject();p.objects=djBooth();p.sources[0]={...p.sources[0],kind:'ndi',name:'Mac (Arena - WALL)'};
  p.screens[0].crop={x:100,y:0,w:128,h:256};p.screens[0].roll=90;p.screens[0].z=4;
  const preset:ResolumePreset={name:'Test',filename:'test.xml',composition:{width:1920,height:1080},warnings:[],outputs:[{id:'out',name:'Arena - WALL',ndi_name:'Arena - WALL',kind:'ndi',width:1920,height:1080,slices:[{id:'slice',name:'Different name',enabled:true,supported:true,warning:'',input:{x:400,y:100,w:640,h:360,rotation:0,points:[],axis_aligned:true},output:{x:100.003,y:0,w:127.99,h:256,rotation:Math.PI/2,points:[],axis_aligned:true}}]}]};
  return {p,preset};
}
test('imports output pixels and input reference, preserving every physical field and all objects',()=>{
  const {p,preset}=fixture(),before=structuredClone(p),rows=prepareRows(p,preset),bindings=defaultBindings(p,preset,[]);
  assert.equal(rows[0].matchedBy,'geometry');assert.equal(rows[0].target,p.screens[0].id);
  const r=applyResolumeImport(p,preset,rows,bindings);assert.equal(r.updated,1);assert.equal(r.added,0);
  assert.deepEqual(r.project.screens[0].crop,{x:100,y:0,w:128,h:256});assert.equal(r.project.screens[0].resolume?.input?.x,400);
  const {resolume,...screen}=r.project.screens[0];assert.deepEqual(screen,before.screens[0]);assert.deepEqual(r.project.screens.slice(1),before.screens.slice(1));assert.deepEqual(r.project.objects,before.objects);assert.deepEqual(p,before);
  preset.outputs[0].slices[0].name='Renamed again';assert.equal(prepareRows(r.project,preset)[0].matchedBy,'id');
});
test('new screens are explicit and virtual outputs never become physical screens',()=>{
  const {p,preset}=fixture();preset.outputs.push({...preset.outputs[0],id:'virtual',kind:'virtual'});
  const rows=prepareRows(p,preset);assert.equal(rows.length,1);rows[0].target='new';
  const r=applyResolumeImport(p,preset,rows,{out:p.sources[0].id});assert.equal(r.added,1);assert.equal(r.project.screens.length,p.screens.length+1);assert.equal(r.project.screens.at(-1)?.resolume?.physicalUnconfigured,true);
});
test('rejects duplicate destinations and format mismatches without touching the project',()=>{
  const {p,preset}=fixture(),before=structuredClone(p),rows=prepareRows(p,preset);
  assert.throws(()=>applyResolumeImport(p,preset,[rows[0],rows[0]],{out:p.sources[0].id}),/same screen/);
  assert.throws(()=>applyResolumeImport(p,preset,rows,{}),/Choose the video source/);
  preset.outputs[0].width=3840;assert.throws(()=>applyResolumeImport(p,preset,rows,{out:p.sources[0].id}),/requires/);assert.deepEqual(p,before);
});

test('native Resolume NDI names with Arena prefix are discovered automatically',()=>{
  const {p,preset}=fixture();preset.outputs[0].name='WALL';preset.outputs[0].ndi_name='WALL';
  assert.equal(defaultBindings(p,preset,[]).out,p.sources[0].id);
  p.sources[0].kind='demo';assert.equal(defaultBindings(p,preset,[{name:'MAC.LOCAL (Arena - WALL)'}]).out,'discovered:MAC.LOCAL (Arena - WALL)');
});
