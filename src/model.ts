import type {WallMapping} from './wall-mapping';
import {panelDimensions,assemblePanels,type LEDPanel,type PanelAssembly} from './led-panels';
export type Source = { id: string; name: string; kind: 'demo' | 'ndi'; width: number; height: number };
export type ResolumeSliceInfo={sliceId:string;outputId:string;outputName:string;input:{x:number;y:number;w:number;h:number;rotation:number}|null;outputRotation:number;physicalUnconfigured:boolean};
export type Screen = { id: string; name: string; group: string; source: string; width: number; height: number; pixelsW: number; pixelsH: number; x: number; y: number; z: number; yaw: number; pitch: number; roll: number; crop: { x: number; y: number; w: number; h: number }; enabled: boolean;panelAssembly?:PanelAssembly;locked?:boolean;resolume?:ResolumeSliceInfo };
export type ObjectKind = 'box' | 'table' | 'cdj3000x' | 'djm_v10';
export type StageObject = {id:string;name:string;kind:ObjectKind;width:number;height:number;depth:number;x:number;y:number;z:number;yaw:number;pitch:number;roll:number;color:string;enabled:boolean};
export type Project = { version: 1; name: string; sources: Source[]; screens: Screen[]; objects?: StageObject[];panelProfiles?:LEDPanel[];wallMappings?:WallMapping[] };
// W/H/D in meters. Hardware dimensions are the manufacturer's maximum envelope.
export const objectCatalog:Record<ObjectKind,{name:string;width:number;height:number;depth:number}>={
  box:{name:'Parallelepipedo',width:2,height:1,depth:.8},
  table:{name:'Tavolo',width:2,height:1,depth:.8},
  cdj3000x:{name:'CDJ-3000X',width:.3446,height:.1301,depth:.4904},
  djm_v10:{name:'DJM-V10',width:.4376,height:.1079,depth:.467},
};
export function newObject(kind:ObjectKind,n=0):StageObject {
  const def=objectCatalog[kind];return {...def,id:uid(),kind,name:`${def.name} ${String(n+1).padStart(2,'0')}`,x:0,y:def.height/2,z:3,yaw:0,pitch:0,roll:0,color:kind==='box'?'#506879':kind==='table'?'#383b40':'#25272c',enabled:true};
}
export function objectHalfHeight(o:StageObject):number {
  const pitch=o.pitch*Math.PI/180,roll=o.roll*Math.PI/180;
  return (Math.abs(Math.sin(roll)*Math.cos(pitch))*o.width+Math.abs(Math.cos(roll)*Math.cos(pitch))*o.height+Math.abs(Math.sin(pitch))*o.depth)/2;
}
export function djBooth():StageObject[]{
  const table={...newObject('table'),name:'Tavolo DJ',width:2,height:1,depth:.8,x:0,y:.5,z:3};
  const cdj1={...newObject('cdj3000x'),name:'CDJ-3000X L',x:-.4261,z:3};
  const mixer={...newObject('djm_v10'),name:'DJM-V10',x:0,z:3};
  const cdj2={...newObject('cdj3000x'),name:'CDJ-3000X R',x:.4261,z:3};
  return [table,...[cdj1,mixer,cdj2].map(o=>({...o,y:table.y+table.height/2+o.height/2}))];
}
export const colors = ['#ff814a', '#52c8ca', '#c5adff', '#e8c76b', '#8fcd91', '#ef8eaa'];
export const uid = () => crypto.randomUUID();
export function newScreen(source = 'demo', n = 0): Screen {
  return {id:uid(),name:`Schermo ${String(n+1).padStart(2,'0')}`,group:'',source,width:2,height:3,pixelsW:640,pixelsH:960,x:n*2.5,y:1.5,z:0,yaw:0,pitch:0,roll:0,crop:{x:0,y:0,w:640,h:960},enabled:true};
}
export function initialProject(): Project {
  const screens = [-3.2,0,3.2].map((x,i)=>({...newScreen('demo',i),x,group:'Colonne',crop:{x:i*640,y:60,w:640,h:960}}));
  return {version:1,name:'Tre colonne · studio',sources:[{id:'demo',name:'Pattern di prova',kind:'demo',width:1920,height:1080}],screens};
}
export function renameGroup(project: Project, current: string, requested: string): Project {
  const name=requested.trim();
  if(!name)throw Error('Inserisci un nome per il gruppo.');
  if(name.length>60)throw Error('Usa un nome di massimo 60 caratteri.');
  if(!current||!project.screens.some(s=>s.group===current))throw Error('Il gruppo non esiste più.');
  if(name===current)return project;
  if(project.screens.some(s=>s.group===name))throw Error('Esiste già un gruppo con questo nome.');
  return {...project,screens:project.screens.map(s=>s.group===current?{...s,group:name}:s)};
}
export function clampCrop(c: Screen['crop'], source: Source): Screen['crop'] {
  const w=Math.min(source.width,Math.max(1,Math.round(c.w))),h=Math.min(source.height,Math.max(1,Math.round(c.h)));
  return {x:Math.max(0,Math.min(source.width-w,Math.round(c.x))),y:Math.max(0,Math.min(source.height-h,Math.round(c.y))),w,h};
}
export function packScreens(screens: Screen[], ids: string[], source: Source): Screen[] {
  const selected = screens.filter(s=>ids.includes(s.id));
  const width=selected.reduce((n,s)=>n+s.pixelsW,0),height=Math.max(1,...selected.map(s=>s.pixelsH));
  const scale=Math.min(1,source.width/width,source.height/height);let x=0;
  return screens.map(s=>{if(!ids.includes(s.id))return s;const w=Math.max(1,Math.floor(s.pixelsW*scale)),h=Math.max(1,Math.floor(s.pixelsH*scale));const next={...s,source:source.id,crop:clampCrop({x,y:0,w,h},source)};x+=w;return next;});
}
export function parseProject(text: string): Project {
  const p=JSON.parse(text);
  if(p?.version!==1||typeof p.name!=='string'||!Array.isArray(p.sources)||!Array.isArray(p.screens)||p.sources.length<1||p.sources.length>32||p.screens.length>200)throw Error('Il file non è un progetto StageMap valido.');
  const ids=new Set<string>();
  for(const s of p.sources){if(typeof s.id!=='string'||ids.has(s.id)||typeof s.name!=='string'||!['demo','ndi'].includes(s.kind)||![s.width,s.height].every(n=>Number.isInteger(n)&&n>0&&n<=16384))throw Error('Sorgente non valida.');ids.add(s.id);}
  const screenIds=new Set<string>();
  for(const s of p.screens){if(typeof s.id!=='string'||screenIds.has(s.id)||typeof s.name!=='string'||typeof s.group!=='string'||typeof s.enabled!=='boolean'||!ids.has(s.source)||!['x','y','z','yaw','pitch','roll','width','height','pixelsW','pixelsH'].every(k=>Number.isFinite(s[k])&&Math.abs(s[k])<=100000)||s.width<=0||s.height<=0||s.pixelsW<1||s.pixelsH<1||!s.crop||!['x','y','w','h'].every(k=>Number.isFinite(s.crop[k])))throw Error('Schermo non valido.');screenIds.add(s.id);s.crop=clampCrop(s.crop,p.sources.find((x:Source)=>x.id===s.source));}
  for(const s of p.screens)if(s.locked!==undefined&&typeof s.locked!=='boolean')throw Error('Blocco schermo non valido.');
  for(const s of p.screens)if(s.resolume!==undefined){const r=s.resolume;if(!r||!['sliceId','outputId','outputName'].every(k=>typeof r[k]==='string')||typeof r.physicalUnconfigured!=='boolean'||!Number.isFinite(r.outputRotation)||(r.input!==null&&(!r.input||!['x','y','w','h','rotation'].every(k=>Number.isFinite(r.input[k])))))throw Error('Riferimento Resolume non valido.');}
  if(p.panelProfiles!==undefined){if(!Array.isArray(p.panelProfiles)||p.panelProfiles.length>50||new Set(p.panelProfiles.map((x:LEDPanel)=>x.id)).size!==p.panelProfiles.length)throw Error('Tipi pannelli non validi.');for(const profile of p.panelProfiles)panelDimensions(profile);}
  for(const screen of p.screens)if(screen.panelAssembly){const profile=p.panelProfiles?.find((x:LEDPanel)=>x.id===screen.panelAssembly.profileId);if(!profile)throw Error('Tipo pannello dello schermo mancante.');assemblePanels(profile,screen.panelAssembly);}
  if(p.wallMappings!==undefined){if(!Array.isArray(p.wallMappings)||p.wallMappings.length>100)throw Error('Superfici non valide.');for(const w of p.wallMappings)if(typeof w.id!=='string'||typeof w.name!=='string'||typeof w.enabled!=='boolean'||!Array.isArray(w.screenIds)||w.screenIds.some((id:unknown)=>typeof id!=='string')||!ids.has(w.source)||!['stretch','contain','cover'].includes(w.fit)||!w.crop||!['x','y','w','h'].every(k=>Number.isFinite(w.crop[k]))||w.crop.w<=0||w.crop.h<=0)throw Error('Superficie unica non valida.');}
  if(p.objects!==undefined){
    if(!Array.isArray(p.objects)||p.objects.length>100)throw Error('Elenco oggetti 3D non valido.');
    for(const o of p.objects){
      if(!o||typeof o.id!=='string'||screenIds.has(o.id)||typeof o.name!=='string'||!Object.hasOwn(objectCatalog,o.kind)||typeof o.enabled!=='boolean'||typeof o.color!=='string'||!/^#[0-9a-f]{6}$/i.test(o.color)||!['x','y','z','yaw','pitch','roll','width','height','depth'].every(k=>Number.isFinite(o[k])&&Math.abs(o[k])<=10000)||o.width<=0||o.height<=0||o.depth<=0)throw Error('Oggetto 3D non valido.');
      screenIds.add(o.id);
    }
  }
  return p;
}
