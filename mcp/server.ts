#!/usr/bin/env node
import {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js';
import {StdioServerTransport} from '@modelcontextprotocol/sdk/server/stdio.js';
import {z} from 'zod';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {OperationsSchema,ScreenPatchSchema,ObjectPatchSchema,ObjectDefinitionSchema} from '../src/control-ops.ts';

const root=fileURLToPath(new URL('../',import.meta.url));
const base=process.env.STAGEMAP_URL??'http://127.0.0.1:9010';
if(!['127.0.0.1','localhost'].includes(new URL(base).hostname))throw Error('StageMap MCP richiede un indirizzo locale.');
const data=process.env.STAGEMAP_DATA_DIR??resolve(root,'data');
async function request(path:string,body?:unknown):Promise<any>{
  let token:string;try{token=(await readFile(resolve(data,'mcp-token'),'utf8')).trim();}catch{throw Error('Open Start StageMap.command before using MCP.');}
  let response:Response;try{response=await fetch(base+path,{method:body===undefined?'GET':'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(12000)});}catch{throw Error('StageMap is not responding. Start it and open a project in the browser.');}
  const result=await response.json();if(!response.ok)throw Error(result.error??`StageMap: HTTP ${response.status}`);return result;
}
const server=new McpServer({name:'stagemap',version:'0.3.0'},{instructions:'Control the local StageMap visualizer. Read stagemap_get_project before making edits. Use the returned IDs and revision, and confirm that the active project matches the request. Physical coordinates are in meters, measured from each item center, with Y up and Z depth. Video crops use pixels from the top left. Batch edits are atomic, backed up, and undoable. Read the project again after a conflict or uncertain result.'});
const rev={expected_revision:z.string().min(1).describe('Revision from the last stagemap_get_project response.')};
const ids=z.array(z.string().min(1)).min(1).max(200);
const text=(value:unknown)=>({content:[{type:'text' as const,text:JSON.stringify(value)}]});
type Schema=z.ZodRawShape;
function tool(name:string,description:string,inputSchema:Schema,fn:(args:any)=>Promise<any>,readOnly=false,destructive=false){
  server.registerTool(name,{description,inputSchema,annotations:{readOnlyHint:readOnly,destructiveHint:destructive,idempotentHint:readOnly,openWorldHint:false}},async args=>{
    try{return await fn(args);}catch(e){return{isError:true,content:[{type:'text' as const,text:e instanceof Error?e.message:String(e)}]};}
  });
}
async function command(expected_revision:string,operation:unknown){return request('/api/mcp/command',{expected_revision,operation});}
async function apply(expected_revision:string,operations:unknown){return text(await command(expected_revision,{type:'apply',operations:OperationsSchema.parse(operations)}));}

tool('stagemap_get_project','Read the open project, IDs, groups, selection, and revision. A snapshot with snapshot_is_live=false is offline and cannot be edited.',{},async()=>text(await request('/api/mcp/state')),true);
tool('stagemap_add_objects','Add boxes, tables, CDJ-3000X players, or DJM-V10 mixers. Position and dimensions are in meters. Hardware uses manufacturer dimensions by default.',{...rev,objects:z.array(ObjectDefinitionSchema).min(1).max(100)},async a=>apply(a.expected_revision,[{type:'add_objects',objects:a.objects}]));
tool('stagemap_update_objects','Update 3D object names, dimensions, positions, rotations, colors, or visibility. Screen properties are preserved.',{...rev,updates:z.array(z.object({id:z.string(),changes:ObjectPatchSchema}).strict()).min(1).max(100)},async a=>apply(a.expected_revision,[{type:'update_objects',updates:a.updates}]),false,true);
tool('stagemap_remove_objects','Remove the specified 3D objects. This edit is backed up and undoable.',{...rev,ids},async a=>apply(a.expected_revision,[{type:'remove_objects',ids:a.ids}]),false,true);
tool('stagemap_add_dj_booth','Add a scale DJ booth with two CDJ-3000X players and a DJM-V10 on a table.',{...rev},async a=>apply(a.expected_revision,[{type:'add_dj_booth'}]));
tool('stagemap_list_ndi_sources','List discovered NDI sources with format and reception status when available.',{},async()=>text(await request('/api/mcp/sources')),true);
tool('stagemap_apply_changes','Apply operations atomically as a single undo step, with a backup. Use for coordinated changes across multiple items.',{...rev,operations:OperationsSchema},async a=>apply(a.expected_revision,a.operations),false,true);
tool('stagemap_update_screens','Update specified screen fields. Partial crop updates preserve unspecified values. Physical geometry uses meters and crops use pixels.',{...rev,updates:z.array(z.object({id:z.string().min(1),changes:ScreenPatchSchema}).strict()).min(1).max(200)},async a=>apply(a.expected_revision,[{type:'update_screens',updates:a.updates}]),false,true);
tool('stagemap_add_screens','Create rectangular screens using an existing source ID. Defaults are 2×3 m, 640×960 px, and upright orientation.',{...rev,screens:z.array(ScreenPatchSchema.extend({name:z.string().min(1),source:z.string().min(1)})).min(1).max(100)},async a=>apply(a.expected_revision,[{type:'add_screens',screens:a.screens}]));
tool('stagemap_remove_screens','Remove the specified screens from the current project. This edit is backed up and undoable.',{...rev,ids},async a=>apply(a.expected_revision,[{type:'remove_screens',ids:a.ids}]),false,true);
tool('stagemap_translate_screens','Move the specified screens by the same offset in meters, preserving their relative spacing and video crops.',{...rev,ids,dx:z.number().default(0),dy:z.number().default(0),dz:z.number().default(0)},async a=>apply(a.expected_revision,[{type:'translate_screens',ids:a.ids,dx:a.dx,dy:a.dy,dz:a.dz}]),false,true);
tool('stagemap_group_screens','Create a group from the specified screens while preserving positions and crops. Group names must be unique.',{...rev,ids,name:z.string().trim().min(1).max(60)},async a=>apply(a.expected_revision,[{type:'group_screens',ids:a.ids,name:a.name}]),false,true);
tool('stagemap_rename_group','Rename a group while preserving its members, screen properties, and mappings.',{...rev,name:z.string().min(1),new_name:z.string().trim().min(1).max(60)},async a=>apply(a.expected_revision,[{type:'rename_group',name:a.name,new_name:a.new_name}]),false,true);
tool('stagemap_pack_mapping','Assign the source and pack selected crops in list order. Crops scale proportionally if needed. Physical positions are preserved.',{...rev,ids,source_id:z.string().min(1)},async a=>apply(a.expected_revision,[{type:'pack_mapping',ids:a.ids,source_id:a.source_id}]),false,true);
tool('stagemap_add_ndi_source','Add a discovered NDI source to the project. Assign it to screens in a separate step.',{...rev,name:z.string().min(1)},async a=>{const {sources}=await request('/api/mcp/sources');const source=sources.find((s:any)=>s.name===a.name);if(!source)throw Error('NDI source not found. Call stagemap_list_ndi_sources.');return apply(a.expected_revision,[{type:'add_ndi_source',name:a.name,width:source.width||1920,height:source.height||1080}]);});
tool('stagemap_set_view','Set the perspective or front view and optionally select items.',{...rev,view:z.enum(['perspective','front']).optional(),selection:z.array(z.string()).max(200).optional()},async a=>text(await command(a.expected_revision,{type:'view',view:a.view,selection:a.selection})));
tool('stagemap_capture_preview','Return a PNG of the current StageMap 3D view.',{...rev},async a=>{const result=await command(a.expected_revision,{type:'capture'});const image=result.result?.image;if(typeof image!=='string'||!image.startsWith('data:image/png;base64,'))throw Error('Preview unavailable.');return{content:[{type:'image' as const,mimeType:'image/png',data:image.slice('data:image/png;base64,'.length)},{type:'text' as const,text:JSON.stringify({revision:result.snapshot?.revision,view:result.result.view})}]};},true);
tool('stagemap_backup_project','Save a JSON copy of the open project to the local backup folder and return its path.',{},async()=>text(await request('/api/mcp/backup',{})));
for(const action of ['undo','redo'] as const)tool(`stagemap_${action}`,action==='undo'?'Undo the last project edit, including manual edits.':'Redo the last undone project edit.',{...rev},async a=>text(await command(a.expected_revision,{type:action})),false,true);
server.registerResource('project','stagemap://project',{description:'Current StageMap project and browser connection status.',mimeType:'application/json'},async uri=>({contents:[{uri:uri.href,mimeType:'application/json',text:JSON.stringify(await request('/api/mcp/state'))}]}));
await server.connect(new StdioServerTransport());
