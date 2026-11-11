import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {createServer} from 'node:net';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {applyOperations} from '../src/control-ops.ts';
import {initialProject} from '../src/model.ts';

const root=fileURLToPath(new URL('../',import.meta.url));
const data=await mkdtemp(resolve(tmpdir(),'stagemap-mcp-test-'));
const port=await new Promise<number>(done=>{const s=createServer();s.listen(0,'127.0.0.1',()=>{const p=(s.address() as {port:number}).port;s.close(()=>done(p));});});
const base=`http://127.0.0.1:${port}`;
const bridge=spawn(resolve(root,'.venv/bin/python'),['bridge/server.py','--port',String(port),'--web','dist','--data',data],{cwd:root,stdio:'ignore'});
const client=new Client({name:'stagemap-integration-test',version:'1.0.0'});
let project=initialProject(),ack:any,stopped=false,pulse:Promise<void>|undefined;
const pause=(ms:number)=>new Promise(r=>setTimeout(r,ms));
const body=async(path:string,value:unknown)=>{const r=await fetch(base+path,{method:'POST',headers:{Origin:base,'Content-Type':'application/json'},body:JSON.stringify(value)});assert.ok(r.ok,await r.clone().text());return r.json();};
try{
  for(let attempt=0;;attempt++){try{const r=await fetch(base+'/api/sources');if(r.ok)break;}catch{}if(attempt>100)throw Error('Test bridge failed to start');await pause(30);}
  const original=structuredClone(project);
  pulse=(async()=>{while(!stopped){const sent=await body('/api/live/heartbeat',{client_id:'integration-browser',project,selection:[],view:'perspective',ack});if(sent.command){const cmd=sent.command;try{if(cmd.operation.type==='apply')project=applyOperations(project,cmd.operation.operations);ack={id:cmd.id,result:{applied:true}};}catch(e){ack={id:cmd.id,error:String(e)};}}await pause(30);}})();
  await pause(100);
  const unauthorized=await fetch(base+'/api/mcp/state');assert.equal(unauthorized.status,401);
  const hostile=await fetch(base+'/api/live/heartbeat',{method:'POST',headers:{Origin:'https://untrusted.example','Content-Type':'application/json'},body:'{}'});assert.equal(hostile.status,403);
  await client.connect(new StdioClientTransport({command:process.execPath,args:[resolve(root,'node_modules/tsx/dist/cli.mjs'),resolve(root,'mcp/server.ts')],env:{...Object.fromEntries(Object.entries(process.env).filter(([,v])=>v!==undefined)) as Record<string,string>,STAGEMAP_URL:base,STAGEMAP_DATA_DIR:data}}));
  const tools=await client.listTools();assert.ok(tools.tools.some(t=>t.name==='stagemap_capture_preview'));console.log('PASS official MCP handshake and',tools.tools.length,'tools');
  async function call(name:string,args:Record<string,unknown>={}){return client.callTool({name,arguments:args});}
  async function state(){const result=await call('stagemap_get_project');assert.ok(!result.isError);return JSON.parse((result.content as any[])[0].text);}
  const before=await state();assert.ok(before.browser_connected);assert.equal(before.snapshot.project.screens.length,3);
  const update=await call('stagemap_update_screens',{expected_revision:before.snapshot.revision,updates:[{id:project.screens[0].id,changes:{x:7,crop:{x:100}}}]});assert.ok(!update.isError,JSON.stringify(update));
  const after=await state();assert.equal(after.snapshot.project.screens[0].x,7);assert.equal(after.snapshot.project.screens[0].crop.x,100);assert.deepEqual(after.snapshot.project.screens[1],original.screens[1]);
  const result=JSON.parse((update.content as any[])[0].text);assert.deepEqual(JSON.parse(await readFile(result.backup,'utf8')),original);console.log('PASS MCP mutation is acknowledged and original project backed up');
  const stale=await call('stagemap_update_screens',{expected_revision:before.snapshot.revision,updates:[{id:project.screens[0].id,changes:{x:9}}]});assert.ok(stale.isError);assert.equal(project.screens[0].x,7);console.log('PASS stale revision rejected');
  const invalid=await call('stagemap_apply_changes',{expected_revision:after.snapshot.revision,operations:[{type:'rename_group',name:'Colonne',new_name:'WALL'},{type:'remove_screens',ids:['missing']}]});assert.ok(invalid.isError);assert.equal(project.screens[0].group,'Colonne');console.log('PASS failed batch makes no partial edits');
  const current=await state();
  const booth=await call('stagemap_add_dj_booth',{expected_revision:current.snapshot.revision});assert.ok(!booth.isError,JSON.stringify(booth));
  const withProps=await state();assert.equal(withProps.snapshot.project.objects.length,4);assert.deepEqual(withProps.snapshot.project.screens,current.snapshot.project.screens);
  const table=withProps.snapshot.project.objects.find((o:any)=>o.kind==='table');
  const editProp=await call('stagemap_update_objects',{expected_revision:withProps.snapshot.revision,updates:[{id:table.id,changes:{width:2.5}}]});assert.ok(!editProp.isError,JSON.stringify(editProp));
  const propEdited=await state();assert.equal(propEdited.snapshot.project.objects.find((o:any)=>o.id===table.id).width,2.5);
  const removeProps=await call('stagemap_remove_objects',{expected_revision:propEdited.snapshot.revision,ids:propEdited.snapshot.project.objects.map((o:any)=>o.id)});assert.ok(!removeProps.isError,JSON.stringify(removeProps));assert.equal((await state()).snapshot.project.objects.length,0);
  console.log('PASS MCP 3D object creation, property update and removal preserve all screens');
  const resources=await client.readResource({uri:'stagemap://project'});assert.ok(resources.contents.length===1);console.log('PASS project resource and local endpoint authentication');
}finally{
  stopped=true;
  try{
    if(pulse)await pulse;
  }finally{
    try{await client.close();}finally{
      if(bridge.exitCode===null&&bridge.signalCode===null){
        const exited=once(bridge,'exit');
        bridge.kill('SIGTERM');
        await exited;
      }
      await rm(data,{recursive:true,force:true});
    }
  }
}
