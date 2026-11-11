import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialProject} from '../src/model.ts';
import {applyOperations} from '../src/control-ops.ts';
test('MCP partial crop updates preserve physical layout and all other crop values',()=>{
  const p=initialProject(),s=p.screens[0];const result=applyOperations(p,[{type:'update_screens',updates:[{id:s.id,changes:{crop:{x:120}}}]}]);
  assert.deepEqual(result.screens[0],{...s,crop:{...s.crop,x:120}});assert.deepEqual(p.screens[0],s);
});
test('MCP batch is atomic when a later operation fails',()=>{
  const p=initialProject(),before=structuredClone(p);assert.throws(()=>applyOperations(p,[{type:'rename_group',name:'Columns',new_name:'Wall'},{type:'update_screens',updates:[{id:'missing',changes:{x:2}}]}]));assert.deepEqual(p,before);
});
test('MCP physical translation moves a group while conserving mapping',()=>{
  const p=initialProject(),result=applyOperations(p,[{type:'translate_screens',ids:p.screens.map(s=>s.id),dx:2,dy:-.5,dz:1}]);
  result.screens.forEach((s,i)=>{assert.equal(s.x,p.screens[i].x+2);assert.equal(s.y,p.screens[i].y-.5);assert.deepEqual(s.crop,p.screens[i].crop);});
});
test('MCP rejects unknown fields, invalid dimensions, repeated IDs and missing sources',()=>{
  const p=initialProject(),id=p.screens[0].id;
  for(const changes of [{width:-1},{crop:{w:0}},{id:'overwritten'},{source:'missing'}])assert.throws(()=>applyOperations(p,[{type:'update_screens',updates:[{id,changes}]}]));
  assert.throws(()=>applyOperations(p,[{type:'remove_screens',ids:[id,id]}]));
});
test('MCP add, grouping, rename and floor preset round-trip through project validation',()=>{
  const p=initialProject();const result=applyOperations(p,[{type:'add_screens',screens:[{name:'Pavimento',source:'demo',width:8,height:1,pixelsW:2048,pixelsH:256,yaw:0,pitch:-90,roll:0}]},{type:'rename_group',name:'Columns',new_name:'MURO'}]);
  assert.equal(result.screens.length,4);assert.equal(result.screens[3].pitch,-90);assert.equal(result.screens[0].group,'MURO');assert.equal(result.screens[3].width,8);
});
