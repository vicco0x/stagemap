import * as THREE from 'three';
import {objectCatalog,type StageObject} from './model';

function mat(color:string,metalness=.1){return new THREE.MeshStandardMaterial({color,roughness:.65,metalness});}
function box(g:THREE.Group,w:number,h:number,d:number,x:number,y:number,z:number,material:THREE.Material){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;g.add(m);return m;}
function cylinder(g:THREE.Group,r:number,h:number,x:number,y:number,z:number,material:THREE.Material){const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,40),material);m.position.set(x,y,z);m.castShadow=true;g.add(m);return m;}
function texture(draw:(c:CanvasRenderingContext2D,w:number,h:number)=>void,w=768,h=1024){const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;draw(canvas.getContext('2d')!,w,h);const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;}
function surface(g:THREE.Group,w:number,d:number,y:number,map:THREE.Texture,x=0,z=0){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),new THREE.MeshStandardMaterial({map,roughness:.5,metalness:.12}));m.rotation.x=-Math.PI/2;m.position.set(x,y,z);g.add(m);return m;}
function knob(ctx:CanvasRenderingContext2D,x:number,y:number,r:number,color='#b7bfc4'){
  ctx.beginPath();ctx.arc(x+2,y+3,r+2,0,Math.PI*2);ctx.fillStyle='#000';ctx.fill();const gradient=ctx.createRadialGradient(x-r*.4,y-r*.4,1,x,y,r);gradient.addColorStop(0,'#60666d');gradient.addColorStop(1,'#14181c');ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=gradient;ctx.fill();ctx.strokeStyle=color;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x,y-r+3);ctx.lineTo(x,y-r*.4);ctx.stroke();
}
function deckTop(){return texture((c,w,h)=>{
  c.fillStyle='#191c20';c.fillRect(0,0,w,h);c.fillStyle='#e0e4e7';c.font='bold 19px sans-serif';c.fillText('AlphaTheta',28,38);c.font='15px sans-serif';c.fillText('CDJ-3000X',w-157,38);
  c.fillStyle='#080c10';c.fillRect(40,70,w-80,210);c.strokeStyle='#424950';c.strokeRect(40,70,w-80,210);
  c.fillStyle='#e5e8eb';c.font='14px monospace';c.fillText('STAGEMAP   /   PREVIEW',60,100);c.fillStyle='#6ad7eb';for(let i=0;i<100;i++){const hh=8+Math.abs(Math.sin(i*1.7)*Math.cos(i*.23))*60;c.fillRect(60+i*6,190-hh/2,3,hh);}
  c.fillStyle='#8a929b';c.font='11px sans-serif';c.fillText('HOT CUE',24,325);
  for(let i=0;i<8;i++){c.fillStyle=['#51d89a','#e1b54b','#6db9e0','#d684bd'][i%4];c.fillRect(25+i*77,342,65,23);}
  c.fillStyle='#0b0e11';c.fillRect(w-88,420,9,390);c.fillStyle='#b5bbc0';c.fillRect(w-103,580,39,17);c.font='11px sans-serif';c.fillText('TEMPO',w-112,842);
  for(let i=0;i<12;i++){c.strokeStyle='#6d747d';c.beginPath();c.moveTo(w-68,425+i*32);c.lineTo(w-49,425+i*32);c.stroke();}
  for(let i=0;i<6;i++)knob(c,55+i*61,920,18);c.fillStyle='#bfc6cc';c.font='12px monospace';c.fillText('CUE',30,865);c.fillText('PLAY / PAUSE',30,990);
});}
function display(){return texture((c,w,h)=>{c.fillStyle='#081317';c.fillRect(0,0,w,h);c.fillStyle='#c0d3de';c.font='20px monospace';c.fillText('CDJ-3000X',20,30);c.fillStyle='#54c5d4';for(let i=0;i<120;i++){const v=10+Math.abs(Math.sin(i*2.4)*Math.cos(i*.17))*90;c.fillRect(20+i*4,110-v/2,2,v);}c.fillStyle='#88a0ad';c.font='14px monospace';c.fillText('128.00 BPM         00:00',20,h-20);},512,200);}
function mixerTop(){return texture((c,w,h)=>{
  c.fillStyle='#16191d';c.fillRect(0,0,w,h);c.fillStyle='#d2d8dd';c.font='bold 18px sans-serif';c.fillText('Pioneer DJ',24,32);c.fillText('DJM-V10',w-120,32);
  c.fillStyle='#252b31';c.fillRect(10,55,85,h-75);c.fillRect(w-98,55,88,h-75);
  for(let channel=0;channel<6;channel++){
    const x=137+channel*86;c.fillStyle=channel%2?'#1a1e23':'#1e2329';c.fillRect(x-37,55,77,h-75);
    c.fillStyle='#a4b3bf';c.font='bold 12px sans-serif';c.fillText(String(channel+1),x-4,80);
    for(let row=0;row<6;row++)knob(c,x,125+row*70,18,row===0?'#e8c48a':'#a9b8c3');
    c.fillStyle='#4c8a9e';c.font='9px sans-serif';c.fillText('FILTER',x-20,540);knob(c,x,566,21,'#5fbed1');
    c.fillStyle='#090c0e';c.fillRect(x-4,620,8,170);for(let k=0;k<12;k++){c.fillStyle=k>9?'#d99e50':'#53ac87';c.fillRect(x+27,780-k*15,4,10);}
    c.fillStyle='#c6cdd1';c.fillRect(x-18,679+channel%3*15,36,13);c.fillStyle='#8c979f';c.font='10px sans-serif';c.fillText('CUE',x-11,835);
  }
  for(const x of [50,w-52])for(let row=0;row<7;row++)knob(c,x,120+row*95,17,'#91b6be');
  c.fillStyle='#080b0e';c.fillRect(245,h-72,270,6);c.fillStyle='#c5cdd2';c.fillRect(370,h-87,22,35);c.fillStyle='#7e8b94';c.font='12px monospace';c.fillText('6-CHANNEL MIXER',265,h-15);
},768,900);}

/** Procedural visual stand-ins, dimensioned to the official external envelope. */
export function createObjectModel(o:StageObject):THREE.Group{
  const g=new THREE.Group();
  if(o.kind==='box'){
    box(g,o.width,o.height,o.depth,0,0,0,mat(o.color));
    const e=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(o.width,o.height,o.depth)),new THREE.LineBasicMaterial({color:'#80909c',transparent:true,opacity:.4}));g.add(e);return g;
  }
  if(o.kind==='table'){
    const top=Math.min(.055,o.height*.25),leg=Math.min(.055,o.width*.08,o.depth*.1),height=o.height-top;
    box(g,o.width,top,o.depth,0,o.height/2-top/2,0,mat(o.color));
    const steel=mat('#3f464e',.65);
    for(const x of [-1,1])for(const z of [-1,1])box(g,leg,height,leg,x*(o.width/2-leg),-top/2,z*(o.depth/2-leg),steel);
    box(g,Math.max(.001,o.width-leg*2),Math.min(.035,height*.1),leg,0,-o.height/2+height*.2,-o.depth/2+leg,steel);
    return g;
  }
  const def=objectCatalog[o.kind],w=def.width,h=def.height,d=def.depth;
  const body=new THREE.Group();body.position.y=-h/2;g.add(body);
  const shell=mat(o.color,.3),black=mat('#0c1014'),silver=mat('#9ca4aa',.75);
  box(body,w,h*.62,d,0,h*.41,0,shell);
  for(const x of [-1,1])for(const z of [-1,1])box(body,.022,h*.1,.026,x*(w/2-.032),h*.05,z*(d/2-.038),black);
  surface(body,w*.98,d*.975,h*.724,o.kind==='cdj3000x'?deckTop():mixerTop());
  if(o.kind==='cdj3000x'){
    cylinder(body,.091,.011,-.025,h*.77,.059,silver);cylinder(body,.085,.006,-.025,h*.83,.059,black);
    cylinder(body,.043,.002,-.025,h*.861,.059,mat('#29353e',.2));
    const ring=new THREE.Mesh(new THREE.TorusGeometry(.078,.0013,5,64),new THREE.MeshBasicMaterial({color:'#7397ad'}));ring.rotation.x=-Math.PI/2;ring.position.set(-.025,h*.86,.059);body.add(ring);
    const screen=surface(body,w*.79,d*.225,h*.83,display(),0,-d*.335);screen.rotation.x+=.34;
    for(const [z,color] of [[d*.29,'#d8bd7a'],[d*.40,'#7bcb9c']] as const)cylinder(body,.014,.005,-w*.37,h*.77,z,mat(color,.4));
    cylinder(body,.011,.01,w*.37,h*.78,-d*.16,black);
  }else{
    for(let i=0;i<6;i++){const x=-w*.322+i*w*.1288;box(body,.023,.006,.01,x,h*.775,d*(.25+(i%3)*.015),silver);cylinder(body,.009,.01,x,h-.005,-d*.06,black);}
    box(body,.012,.007,.026,0,h*.79,d*.423,silver);
  }
  g.scale.set(o.width/w,o.height/h,o.depth/d);return g;
}

export function disposeObjectTree(root:THREE.Object3D){
  const geos=new Set<THREE.BufferGeometry>(),materials=new Set<THREE.Material>(),textures=new Set<THREE.Texture>();
  root.traverse(child=>{if(child instanceof THREE.Mesh||child instanceof THREE.LineSegments){geos.add(child.geometry);for(const m of Array.isArray(child.material)?child.material:[child.material]){materials.add(m);const map=(m as THREE.MeshStandardMaterial).map;if(map)textures.add(map);}}});
  geos.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());
}
