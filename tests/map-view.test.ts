import {test} from 'node:test';
import assert from 'node:assert/strict';
import {zoomAt,clampZoom,fitCrop} from '../src/map-view.ts';
test('zoom keeps the pixel under the pointer fixed, even after panning',()=>{
  const v={zoom:2,x:90,y:-30},anchor={x:-77,y:83},next=zoomAt(v,5,anchor);
  for(const axis of ['x','y'] as const)assert.ok(Math.abs((anchor[axis]-next[axis])/next.zoom-(anchor[axis]-v[axis])/v.zoom)<1e-10);
  assert.equal(clampZoom(100),64);assert.equal(clampZoom(.01),.25);
});
test('frame selection centers and fits a small processor area',()=>{
  const rect={x:100,y:20,w:128,h:256},s={width:1920,height:1080},base=480,available={w:600,h:240};
  const v=fitCrop(rect,s,base,available),scale=base/s.width*v.zoom;
  assert.ok(rect.w*scale<=available.w);assert.ok(rect.h*scale<=available.h);
  assert.equal((rect.x+rect.w/2-s.width/2)*scale+v.x,0);
  assert.equal((rect.y+rect.h/2-s.height/2)*scale+v.y,0);
});
