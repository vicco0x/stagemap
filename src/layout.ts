import type {Project,Screen,StageObject} from './model';
import * as THREE from 'three';
export type LayoutAction='left'|'centerX'|'right'|'top'|'centerY'|'bottom'|'distributeX'|'distributeY'|'grid'|'mirrorX';
export function physicalBounds(s:Screen|StageObject){const size='depth'in s?new THREE.Vector3(s.width,s.height,s.depth):new THREE.Vector3(s.width,s.height,.1);const matrix=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(s.pitch*Math.PI/180,s.yaw*Math.PI/180,s.roll*Math.PI/180,'YXZ'));return new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(),size).applyMatrix4(matrix).translate(new THREE.Vector3(s.x,s.y,s.z));}
export function arrange(project:Project,ids:string[],action:LayoutAction,step=.1):Project{
  const items=[...project.screens,...project.objects??[]].filter(s=>ids.includes(s.id)&&!('locked'in s&&s.locked));
  if(!items.length)throw Error('Seleziona elementi non bloccati.');if(!Number.isFinite(step)||step<=0||step>100)throw Error('Passo griglia non valido.');
  const bounds=items.map(physicalBounds),whole=new THREE.Box3();bounds.forEach(b=>whole.union(b));const updates=new Map<string,{x:number;y:number;z:number}>();
  items.forEach((s,i)=>{const b=bounds[i];let {x,y,z}=s;if(action==='left')x+=whole.min.x-b.min.x;if(action==='right')x+=whole.max.x-b.max.x;if(action==='centerX')x+=(whole.min.x+whole.max.x-b.min.x-b.max.x)/2;if(action==='bottom')y+=whole.min.y-b.min.y;if(action==='top')y+=whole.max.y-b.max.y;if(action==='centerY')y+=(whole.min.y+whole.max.y-b.min.y-b.max.y)/2;if(action==='grid'){x=Math.round(x/step)*step;y=Math.round(y/step)*step;z=Math.round(z/step)*step;}if(action==='mirrorX')x=whole.min.x+whole.max.x-x;updates.set(s.id,{x,y,z});});
  if(action==='distributeX'||action==='distributeY'){if(items.length<3)throw Error('Servono almeno tre elementi per distribuire le distanze.');const axis=action==='distributeX'?'x':'y',sorted=items.map((s,i)=>({s,b:bounds[i]})).sort((a,b)=>a.b.min[axis]-b.b.min[axis]);const gap=(whole.max[axis]-whole.min[axis]-bounds.reduce((sum,b)=>sum+b.max[axis]-b.min[axis],0))/(items.length-1);let cursor=whole.min[axis];for(const {s,b} of sorted){updates.get(s.id)![axis]=s[axis]+cursor-b.min[axis];cursor+=b.max[axis]-b.min[axis]+gap;}}
  const apply=<T extends Screen|StageObject>(s:T):T=>updates.has(s.id)?{...s,...updates.get(s.id)}:s;
  return {...project,screens:project.screens.map(apply),...(project.objects?{objects:project.objects.map(apply)}:{})};
}
