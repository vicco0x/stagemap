import * as THREE from 'three';
import type {Project,Screen} from './model';
export type WallMapping={id:string;name:string;screenIds:string[];source:string;crop:{x:number;y:number;w:number;h:number};fit:'stretch'|'contain'|'cover';enabled:boolean};
function matrix(s:Screen){return new THREE.Matrix4().compose(new THREE.Vector3(s.x,s.y,s.z),new THREE.Quaternion().setFromEuler(new THREE.Euler(s.pitch*Math.PI/180,s.yaw*Math.PI/180,s.roll*Math.PI/180,'YXZ')),new THREE.Vector3(1,1,1));}
export function wallUVs(project:Project,mapping:WallMapping){
  const screens=project.screens.filter(s=>mapping.screenIds.includes(s.id));if(screens.length<2)throw Error('Lo schermo unico richiede almeno due schermi.');
  const source=project.sources.find(s=>s.id===mapping.source);if(!source)throw Error('Sorgente dello schermo unico mancante.');
  const c=mapping.crop;if(![c.x,c.y,c.w,c.h].every(Number.isFinite)||c.x<0||c.y<0||c.w<=0||c.h<=0||c.x+c.w>source.width+.001||c.y+c.h>source.height+.001)throw Error('Ritaglio dello schermo unico fuori sorgente.');
  const ref=matrix(screens[0]),inverse=ref.clone().invert(),normal=new THREE.Vector3(0,0,1).transformDirection(ref),bounds=new THREE.Box2();
  const corners=new Map<string,THREE.Vector3[]>();for(const s of screens){const transform=matrix(s);if(new THREE.Vector3(0,0,1).transformDirection(transform).dot(normal)<.9999)throw Error('Lo schermo unico richiede superfici sullo stesso piano e con lo stesso verso.');const points=[[-1,1],[1,1],[-1,-1],[1,-1]].map(([x,y])=>new THREE.Vector3(x*s.width/2,y*s.height/2,0).applyMatrix4(transform).applyMatrix4(inverse));if(points.some(p=>Math.abs(p.z)>.005))throw Error('Gli schermi selezionati non sono sullo stesso piano (tolleranza 5 mm).');points.forEach(p=>bounds.expandByPoint(new THREE.Vector2(p.x,p.y)));corners.set(s.id,points);}
  const size=bounds.getSize(new THREE.Vector2()),center=bounds.getCenter(new THREE.Vector2());let width=size.x,height=size.y;const aspect=c.w/c.h;
  if(mapping.fit!=='stretch'){const contain=mapping.fit==='contain';if((width/height>aspect)===contain)width=height*aspect;else height=width/aspect;}
  const uv=new Map<string,number[]>();corners.forEach((points,id)=>uv.set(id,points.flatMap(p=>[(c.x+((p.x-center.x)/width+.5)*c.w)/source.width,1-(c.y+(.5-(p.y-center.y)/height)*c.h)/source.height])));
  return {uv,width:size.x,height:size.y,clip:{minX:c.x/source.width,maxX:(c.x+c.w)/source.width,minY:1-(c.y+c.h)/source.height,maxY:1-c.y/source.height}};
}
