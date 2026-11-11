import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {translateCamera,navigationSpeed,type CameraDirection} from '../src/camera-navigation.ts';
test('camera movement translates the orbit target equally and never changes viewing direction or distance',()=>{
  for(const direction of ['left','right','up','down','forward','back'] as CameraDirection[]){
    const camera=new THREE.PerspectiveCamera(),target=new THREE.Vector3(0,1.5,0);camera.position.set(6,4,12);camera.lookAt(target);camera.updateMatrixWorld();
    const original=camera.position.clone(),offset=camera.position.clone().sub(target),quaternion=camera.quaternion.clone();
    translateCamera(camera,target,direction,2);assert.ok(Math.abs(camera.position.distanceTo(original)-2)<1e-10);assert.ok(camera.position.clone().sub(target).distanceTo(offset)<1e-10);assert.ok(camera.quaternion.equals(quaternion));
  }
  assert.equal(navigationSpeed(0),.5);assert.equal(navigationSpeed(1000),20);
});
