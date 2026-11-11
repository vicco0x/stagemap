import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialProject,newObject,djBooth,objectHalfHeight,parseProject} from '../src/model.ts';
import {applyOperations} from '../src/control-ops.ts';

test('legacy projects keep all screen and mapping data without a destructive migration',()=>{
  const p=initialProject();assert.equal(p.objects,undefined);assert.deepEqual(parseProject(JSON.stringify(p)),p);
  const next=applyOperations(p,[{type:'add_objects',objects:[{kind:'table'}]}]);assert.deepEqual(next.screens,p.screens);assert.deepEqual(next.sources,p.sources);assert.equal(next.objects?.length,1);assert.equal(p.objects,undefined);
});
test('device dimensions match the official W/H/D envelopes in meters',()=>{
  const cdj=newObject('cdj3000x'),mixer=newObject('djm_v10');assert.deepEqual([cdj.width,cdj.depth,cdj.height],[.3446,.4904,.1301]);assert.deepEqual([mixer.width,mixer.depth,mixer.height],[.4376,.467,.1079]);
});
test('ready DJ booth places both players and mixer on the tabletop, with a physical gap',()=>{
  const [table,left,mixer,right]=djBooth(),top=table.y+table.height/2;
  for(const device of [left,mixer,right])assert.ok(Math.abs(device.y-device.height/2-top)<1e-10);
  assert.ok(left.x+left.width/2<mixer.x-mixer.width/2);assert.ok(right.x-right.width/2>mixer.x+mixer.width/2);
  assert.equal(new Set([table,left,mixer,right].map(o=>o.id)).size,4);
});
test('object positioning round trip and MCP translation do not change screen geometry or crops',()=>{
  const p={...initialProject(),objects:djBooth()};const ids=p.objects.map(o=>o.id);const moved=applyOperations(p,[{type:'translate_objects',ids,dx:2,dy:.2,dz:-1}]);
  assert.deepEqual(moved.screens,p.screens);moved.objects!.forEach((o,i)=>{assert.equal(o.x,p.objects[i].x+2);assert.equal(o.z,p.objects[i].z-1);assert.deepEqual([o.width,o.height,o.depth],[p.objects[i].width,p.objects[i].height,p.objects[i].depth]);});
  assert.deepEqual(parseProject(JSON.stringify(moved)),moved);
});
test('bad objects and partial failures cannot overwrite a valid project',()=>{
  const p={...initialProject(),objects:[newObject('box')]};const original=structuredClone(p);
  for(const changes of [{height:0},{width:-1},{color:'not-a-color'}])assert.throws(()=>applyOperations(p,[{type:'update_objects',updates:[{id:p.objects[0].id,changes}]}]));
  assert.throws(()=>applyOperations(p,[{type:'add_objects',objects:[{kind:'cdj3000x'}]},{type:'remove_objects',ids:['missing']}]));
  assert.deepEqual(p,original);
  const duplicate={...p,objects:[{...p.objects[0],id:p.screens[0].id}]};assert.throws(()=>parseProject(JSON.stringify(duplicate)));
});
test('ground placement uses the rotated volume, including pitch and roll',()=>{
  const o={...newObject('box'),width:2,height:1,depth:3};assert.equal(objectHalfHeight(o),.5);assert.ok(Math.abs(objectHalfHeight({...o,roll:90})-1)<1e-10);assert.ok(Math.abs(objectHalfHeight({...o,pitch:90})-1.5)<1e-10);
});
