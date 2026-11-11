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
  let token:string;try{token=(await readFile(resolve(data,'mcp-token'),'utf8')).trim();}catch{throw Error('Avvia StageMap.command prima di usare i tool MCP.');}
  let response:Response;try{response=await fetch(base+path,{method:body===undefined?'GET':'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(12000)});}catch{throw Error('StageMap non risponde. Avvia il programma e aprilo nel browser.');}
  const result=await response.json();if(!response.ok)throw Error(result.error??`StageMap: HTTP ${response.status}`);return result;
}
const server=new McpServer({name:'stagemap',version:'0.3.0'},{instructions:'Controlla il visualizer StageMap locale, non Resolume. Prima di modificare leggi stagemap_get_project. Usa gli ID e la revision restituiti, mai nomi inventati. Coordinate fisiche in metri riferite al centro, Y verso l’alto, Z profondità. Ritagli in pixel con origine superiore sinistra. Operazioni batch atomiche con backup e un passo di annullamento. In caso di conflitto o esito incerto, rileggi prima di riprovare. Non modificare un progetto diverso da quello richiesto dall’utente.'});
const rev={expected_revision:z.string().min(1).describe('Revision dell’ultima lettura di stagemap_get_project.')};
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

tool('stagemap_get_project','Legge progetto attuale, ID, gruppi, selezione e revision. snapshot_is_live=false indica una copia non collegata: non modificarla.',{},async()=>text(await request('/api/mcp/state')),true);
tool('stagemap_add_objects','Aggiunge oggetti 3D: box (parallelepipedo), table (tavolo), cdj3000x o djm_v10. Posizione del centro e misure in metri. Hardware con ingombri ufficiali per default. Gli oggetti non ricevono NDI.',{...rev,objects:z.array(ObjectDefinitionSchema).min(1).max(100)},async a=>apply(a.expected_revision,[{type:'add_objects',objects:a.objects}]));
tool('stagemap_update_objects','Modifica nome, dimensioni, posizione, rotazioni, colore o visibilità degli oggetti 3D senza alterare gli schermi.',{...rev,updates:z.array(z.object({id:z.string(),changes:ObjectPatchSchema}).strict()).min(1).max(100)},async a=>apply(a.expected_revision,[{type:'update_objects',updates:a.updates}]),false,true);
tool('stagemap_remove_objects','Rimuove soltanto gli oggetti 3D indicati. Modifica annullabile e con backup.',{...rev,ids},async a=>apply(a.expected_revision,[{type:'remove_objects',ids:a.ids}]),false,true);
tool('stagemap_add_dj_booth','Aggiunge un tavolo e una postazione in scala con due CDJ-3000X e un DJM-V10 già appoggiati sul piano, separati dagli schermi video.',{...rev},async a=>apply(a.expected_revision,[{type:'add_dj_booth'}]));
tool('stagemap_list_ndi_sources','Elenca le sorgenti NDI effettivamente rilevate sul Mac, con risoluzione e stato se in ricezione.',{},async()=>text(await request('/api/mcp/sources')),true);
tool('stagemap_apply_changes','Applica un batch atomico di operazioni. Tutte riescono insieme oppure nessuna viene applicata. Backup automatico e un solo passo ⌘Z. Usa per modifiche coordinate a più schermi.',{...rev,operations:OperationsSchema},async a=>apply(a.expected_revision,a.operations),false,true);
tool('stagemap_update_screens','Modifica solo i campi indicati degli schermi. crop è parziale; gli altri valori sono conservati. Dimensioni/posizioni in metri e crop in pixel sono indipendenti.',{...rev,updates:z.array(z.object({id:z.string().min(1),changes:ScreenPatchSchema}).strict()).min(1).max(200)},async a=>apply(a.expected_revision,[{type:'update_screens',updates:a.updates}]),false,true);
tool('stagemap_add_screens','Crea schermi rettangolari. source deve essere un ID sorgente presente nel progetto. Campi omessi: 2×3 m, 640×960 px, orientamento verticale; specifica i valori tecnici desiderati.',{...rev,screens:z.array(ScreenPatchSchema.extend({name:z.string().min(1),source:z.string().min(1)})).min(1).max(100)},async a=>apply(a.expected_revision,[{type:'add_screens',screens:a.screens}]));
tool('stagemap_remove_screens','Elimina gli schermi indicati dal progetto corrente. Backup automatico e modifica annullabile.',{...rev,ids},async a=>apply(a.expected_revision,[{type:'remove_screens',ids:a.ids}]),false,true);
tool('stagemap_translate_screens','Trasla tutti gli schermi indicati dello stesso spostamento in metri; conserva distanze reciproche e ritagli video.',{...rev,ids,dx:z.number().default(0),dy:z.number().default(0),dz:z.number().default(0)},async a=>apply(a.expected_revision,[{type:'translate_screens',ids:a.ids,dx:a.dx,dy:a.dy,dz:a.dz}]),false,true);
tool('stagemap_group_screens','Crea un gruppo nuovo con gli schermi indicati. Non cambia posizione o mapping. Rifiuta un nome di gruppo già esistente.',{...rev,ids,name:z.string().trim().min(1).max(60)},async a=>apply(a.expected_revision,[{type:'group_screens',ids:a.ids,name:a.name}]),false,true);
tool('stagemap_rename_group','Rinomina il gruppo completo, conservando membri, schermi e mapping.',{...rev,name:z.string().min(1),new_name:z.string().trim().min(1).max(60)},async a=>apply(a.expected_revision,[{type:'rename_group',name:a.name,new_name:a.new_name}]),false,true);
tool('stagemap_pack_mapping','Assegna la sorgente indicata e affianca i ritagli degli schermi selezionati in ordine di lista; riduce in proporzione se necessario. Non cambia la disposizione fisica.',{...rev,ids,source_id:z.string().min(1)},async a=>apply(a.expected_revision,[{type:'pack_mapping',ids:a.ids,source_id:a.source_id}]),false,true);
tool('stagemap_add_ndi_source','Aggiunge al progetto una sorgente attualmente rilevata. Non la assegna automaticamente agli schermi.',{...rev,name:z.string().min(1)},async a=>{const {sources}=await request('/api/mcp/sources');const source=sources.find((s:any)=>s.name===a.name);if(!source)throw Error('Sorgente NDI non rilevata: usa stagemap_list_ndi_sources.');return apply(a.expected_revision,[{type:'add_ndi_source',name:a.name,width:source.width||1920,height:source.height||1080}]);});
tool('stagemap_set_view','Cambia la camera tra prospettiva e frontale e/o la selezione visibile. Non modifica gli schermi.',{...rev,view:z.enum(['perspective','front']).optional(),selection:z.array(z.string()).max(200).optional()},async a=>text(await command(a.expected_revision,{type:'view',view:a.view,selection:a.selection})));
tool('stagemap_capture_preview','Restituisce un’immagine PNG della vista 3D corrente, senza usare il mouse o acquisire altre finestre.',{...rev},async a=>{const result=await command(a.expected_revision,{type:'capture'});const image=result.result?.image;if(typeof image!=='string'||!image.startsWith('data:image/png;base64,'))throw Error('Anteprima non disponibile.');return{content:[{type:'image' as const,mimeType:'image/png',data:image.slice('data:image/png;base64,'.length)},{type:'text' as const,text:JSON.stringify({revision:result.snapshot?.revision,view:result.result.view})}]};},true);
tool('stagemap_backup_project','Salva una copia JSON del progetto live nella cartella locale data/backups e restituisce il percorso.',{},async()=>text(await request('/api/mcp/backup',{})));
for(const action of ['undo','redo'] as const)tool(`stagemap_${action}`,action==='undo'?'Annulla l’ultima modifica nel programma, anche se fatta manualmente.':'Ripete la modifica annullata nel programma.',{...rev},async a=>text(await command(a.expected_revision,{type:action})),false,true);
server.registerResource('project','stagemap://project',{description:'Progetto StageMap corrente e stato del collegamento browser.',mimeType:'application/json'},async uri=>({contents:[{uri:uri.href,mimeType:'application/json',text:JSON.stringify(await request('/api/mcp/state'))}]}));
await server.connect(new StdioServerTransport());
