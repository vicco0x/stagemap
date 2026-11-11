import * as THREE from 'three';
export type CameraDirection='left'|'right'|'up'|'down'|'forward'|'back';
export function translateCamera(camera:THREE.PerspectiveCamera,target:THREE.Vector3,direction:CameraDirection,amount:number){
  const vector=new THREE.Vector3();
  if(direction==='up'||direction==='down')vector.set(0,direction==='up'?1:-1,0);
  else if(direction==='left'||direction==='right')vector.setFromMatrixColumn(camera.matrix,0).multiplyScalar(direction==='left'?-1:1);
  else camera.getWorldDirection(vector).multiplyScalar(direction==='forward'?1:-1);
  vector.multiplyScalar(amount);camera.position.add(vector);target.add(vector);
}
export function navigationSpeed(distance:number){return Math.max(.5,Math.min(20,distance*.6));}
