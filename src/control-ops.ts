import {z} from 'zod';
import {clampCrop,newScreen,newObject,djBooth,packScreens,parseProject,renameGroup,type Project,type Screen} from './model';

const id=z.string().min(1).max(300), ids=z.array(id).min(1).max(200);
const real=z.number().finite().min(-10000).max(10000),dimension=z.number().finite().positive().max(1000),pixels=z.number().int().min(1).max(16384);
export const ScreenPatchSchema=z.object({
  name:z.string().trim().min(1).max(100).optional(),group:z.string().trim().max(60).optional(),source:id.optional(),
  width:dimension.optional(),height:dimension.optional(),pixelsW:pixels.optional(),pixelsH:pixels.optional(),
  x:real.optional(),y:real.optional(),z:real.optional(),yaw:real.optional(),pitch:real.optional(),roll:real.optional(),enabled:z.boolean().optional(),
  crop:z.object({x:z.number().int().min(0).optional(),y:z.number().int().min(0).optional(),w:pixels.optional(),h:pixels.optional()}).strict().optional(),
}).strict();
export const ObjectPatchSchema=z.object({
  name:z.string().trim().min(1).max(100).optional(),width:dimension.optional(),height:dimension.optional(),depth:dimension.optional(),x:real.optional(),y:real.optional(),z:real.optional(),yaw:real.optional(),pitch:real.optional(),roll:real.optional(),color:z.string().regex(/^#[0-9a-f]{6}$/i).optional(),enabled:z.boolean().optional(),
}).strict();
export const ObjectDefinitionSchema=ObjectPatchSchema.extend({kind:z.enum(['box','table','cdj3000x','djm_v10'])});
export const OperationSchema=z.discriminatedUnion('type',[
  z.object({type:z.literal('add_objects'),objects:z.array(ObjectDefinitionSchema).min(1).max(100)}).strict(),
  z.object({type:z.literal('update_objects'),updates:z.array(z.object({id,changes:ObjectPatchSchema}).strict()).min(1).max(100)}).strict(),
  z.object({type:z.literal('remove_objects'),ids}).strict(),
  z.object({type:z.literal('translate_objects'),ids,dx:real.default(0),dy:real.default(0),dz:real.default(0)}).strict(),
  z.object({type:z.literal('add_dj_booth')}).strict(),
  z.object({type:z.literal('update_screens'),updates:z.array(z.object({id,changes:ScreenPatchSchema}).strict()).min(1).max(200)}).strict(),
  z.object({type:z.literal('add_screens'),screens:z.array(ScreenPatchSchema.extend({name:z.string().trim().min(1).max(100),source:id})).min(1).max(100)}).strict(),
  z.object({type:z.literal('remove_screens'),ids}).strict(),
  z.object({type:z.literal('translate_screens'),ids,dx:real.default(0),dy:real.default(0),dz:real.default(0)}).strict(),
  z.object({type:z.literal('group_screens'),ids,name:z.string().trim().min(1).max(60)}).strict(),
  z.object({type:z.literal('rename_group'),name:z.string().min(1),new_name:z.string().trim().min(1).max(60)}).strict(),
  z.object({type:z.literal('ungroup_screens'),ids}).strict(),
  z.object({type:z.literal('pack_mapping'),ids,source_id:id}).strict(),
  z.object({type:z.literal('add_ndi_source'),name:z.string().min(1).max(250),width:pixels,height:pixels}).strict(),
  z.object({type:z.literal('rename_project'),name:z.string().trim().min(1).max(150)}).strict(),
]);
export const OperationsSchema=z.array(OperationSchema).min(1).max(100);
export type Operation=z.infer<typeof OperationSchema>;

function requireIds(p:Project,ids:string[]){if(new Set(ids).size!==ids.length)throw Error('ID schermo duplicati.');for(const id of ids)if(!p.screens.some(s=>s.id===id))throw Error(`Schermo non trovato: ${id}`);}
function updateScreen(p:Project,s:Screen,changes:z.infer<typeof ScreenPatchSchema>):Screen{
  if(s.locked&&['x','y','z'].some(k=>k in changes&&(changes as Record<string,unknown>)[k]!==s[k as 'x'|'y'|'z']))throw Error('La posizione dello schermo è bloccata.');
  const source=p.sources.find(src=>src.id===(changes.source??s.source));if(!source)throw Error('Sorgente assegnata inesistente.');
  return {...s,...changes,...(['width','height','pixelsW','pixelsH'].some(k=>k in changes)?{panelAssembly:undefined}:{}),crop:clampCrop({...s.crop,...changes.crop},source)};
}
export function applyOperations(project:Project,input:unknown):Project{
  const operations=OperationsSchema.parse(input);let p=project;
  for(const op of operations){switch(op.type){
    case 'add_objects':p={...p,objects:[...(p.objects??[]),...op.objects.map((def,i)=>({...newObject(def.kind,(p.objects?.length??0)+i),...def}))]};break;
    case 'add_dj_booth':p={...p,objects:[...(p.objects??[]),...djBooth()]};break;
    case 'update_objects':{
      for(const id of op.updates.map(u=>u.id))if(!(p.objects??[]).some(o=>o.id===id))throw Error(`Oggetto non trovato: ${id}`);
      if(new Set(op.updates.map(u=>u.id)).size!==op.updates.length)throw Error('ID oggetto duplicati.');
      const updates=new Map(op.updates.map(u=>[u.id,u.changes]));p={...p,objects:(p.objects??[]).map(o=>updates.has(o.id)?{...o,...updates.get(o.id)}:o)};break;
    }
    case 'remove_objects':case 'translate_objects':{
      if(new Set(op.ids).size!==op.ids.length)throw Error('ID oggetto duplicati.');
      for(const id of op.ids)if(!(p.objects??[]).some(o=>o.id===id))throw Error(`Oggetto non trovato: ${id}`);
      p={...p,objects:op.type==='remove_objects'?(p.objects??[]).filter(o=>!op.ids.includes(o.id)):(p.objects??[]).map(o=>op.ids.includes(o.id)?{...o,x:o.x+op.dx,y:o.y+op.dy,z:o.z+op.dz}:o)};break;
    }
    case 'update_screens':{
      requireIds(p,op.updates.map(u=>u.id));const updates=new Map(op.updates.map(u=>[u.id,u.changes]));
      p={...p,screens:p.screens.map(s=>updates.has(s.id)?updateScreen(p,s,updates.get(s.id)!):s)};break;
    }
    case 'add_screens':{
      const added=op.screens.map((def,i)=>updateScreen(p,newScreen(def.source,p.screens.length+i),def));
      p={...p,screens:[...p.screens,...added]};break;
    }
    case 'remove_screens':requireIds(p,op.ids);p={...p,screens:p.screens.filter(s=>!op.ids.includes(s.id))};break;
    case 'translate_screens':requireIds(p,op.ids);if(p.screens.some(s=>op.ids.includes(s.id)&&s.locked)&&(op.dx||op.dy||op.dz))throw Error('Sblocca la posizione degli schermi prima di spostarli.');p={...p,screens:p.screens.map(s=>op.ids.includes(s.id)?{...s,x:s.x+op.dx,y:s.y+op.dy,z:s.z+op.dz}:s)};break;
    case 'group_screens':{
      requireIds(p,op.ids);if(p.screens.some(s=>s.group===op.name))throw Error('Esiste già un gruppo con questo nome. Usa update_screens per aggiungere membri a un gruppo esistente.');
      p={...p,screens:p.screens.map(s=>op.ids.includes(s.id)?{...s,group:op.name}:s)};break;
    }
    case 'rename_group':p=renameGroup(p,op.name,op.new_name);break;
    case 'ungroup_screens':requireIds(p,op.ids);p={...p,screens:p.screens.map(s=>op.ids.includes(s.id)?{...s,group:''}:s)};break;
    case 'pack_mapping':{
      requireIds(p,op.ids);const source=p.sources.find(s=>s.id===op.source_id);if(!source)throw Error('Sorgente non trovata.');
      p={...p,screens:packScreens(p.screens,op.ids,source)};break;
    }
    case 'add_ndi_source':{
      if(p.sources.some(s=>s.kind==='ndi'&&s.name===op.name))break;
      if(p.sources.filter(s=>s.kind==='ndi').length>=4)throw Error('Massimo quattro sorgenti NDI contemporanee.');
      p={...p,sources:[...p.sources,{id:`ndi:${op.name}`,name:op.name,kind:'ndi',width:op.width,height:op.height}]};break;
    }
    case 'rename_project':p={...p,name:op.name};break;
  }}
  return parseProject(JSON.stringify(p));
}
