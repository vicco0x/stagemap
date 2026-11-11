import {test} from 'node:test';
import assert from 'node:assert/strict';
import {clampCrop,initialProject,packScreens,parseProject,renameGroup} from '../src/model.ts';
test('packing preserves physical positions and proportions while fitting source bounds',()=>{
  const p=initialProject(),source={...p.sources[0],width:960,height:540};
  const result=packScreens(p.screens,p.screens.map(s=>s.id),source);
  result.forEach((s,i)=>{assert.equal(s.x,p.screens[i].x);assert.equal(s.y,p.screens[i].y);assert.equal(s.z,p.screens[i].z);assert.equal(s.width,p.screens[i].width);assert.equal(s.crop.w,320);assert.equal(s.crop.h,480);assert.equal(s.crop.x,i*320);assert.ok(s.crop.x+s.crop.w<=source.width);});
});
test('cropping contains edits within source pixel bounds',()=>{const src=initialProject().sources[0];assert.deepEqual(clampCrop({x:1900,y:-40,w:640,h:960},src),{x:1280,y:0,w:640,h:960});assert.deepEqual(clampCrop({x:-9,y:500,w:3000,h:2000},src),{x:0,y:0,w:1920,h:1080});});
test('project round trip retains physical layout independently of crops',()=>{const p=initialProject();p.screens[0].yaw=25;p.screens[0].z=-3;p.screens[0].crop.x=400;assert.deepEqual(parseProject(JSON.stringify(p)),p);});
test('malformed project is rejected before replacing current project',()=>{const p=initialProject();p.screens[0].source='missing';assert.throws(()=>parseProject(JSON.stringify(p)));const p2=initialProject();p2.screens[1].id=p2.screens[0].id;assert.throws(()=>parseProject(JSON.stringify(p2)));});
test('renaming changes every member together, preserving every other project field',()=>{
  const p=initialProject();p.screens[2].group='Altro';
  const next=renameGroup(p,'Colonne','  Wall principale  ');
  assert.equal(next.screens[0].group,'Wall principale');assert.equal(next.screens[1].group,'Wall principale');assert.equal(next.screens[2].group,'Altro');
  assert.deepEqual(next.sources,p.sources);assert.equal(next.name,p.name);
  next.screens.forEach((screen,i)=>assert.deepEqual({...screen,group:p.screens[i].group},p.screens[i]));
  assert.equal(p.screens[0].group,'Colonne');assert.equal(renameGroup(p,'Colonne','Colonne'),p);
});
test('blank and duplicate group names do not split or merge groups',()=>{
  const p=initialProject();p.screens[2].group='Altro';const before=structuredClone(p);
  assert.throws(()=>renameGroup(p,'Colonne','  '));assert.throws(()=>renameGroup(p,'Colonne','Altro'));assert.throws(()=>renameGroup(p,'Sconosciuto','Nuovo'));
  assert.deepEqual(p,before);
});
