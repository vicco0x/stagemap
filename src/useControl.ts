import {useEffect,useRef,useState} from 'react';
import {applyOperations} from './control-ops';
import type {Project} from './model';

type Context={workspaceId:string;blocked:boolean;save:(project:Project)=>unknown;project:Project;selection:string[];view:'perspective'|'front';apply:(project:Project)=>void;undo:()=>void;redo:()=>void;canUndo:()=>boolean;canRedo:()=>boolean;setView:(view:'perspective'|'front')=>void;select:(ids:string[])=>void;toast:(text:string)=>void};
type Ack={id:string;result?:Record<string,unknown>;error?:string};
type Command={id:string;expected_revision:string;operation:{type:string;operations?:unknown;view?:'perspective'|'front';selection?:string[]}};
export function useControl(context:Context){
  const latest=useRef(context);latest.current=context;
  const [state,setState]=useState<'connecting'|'ready'|'other'|'offline'>('connecting');
  const [agent,setAgent]=useState(false),claim=useRef(false);
  const client=useRef('');if(!client.current){let id=sessionStorage.getItem('stagemap.mcp.client');if(!id){id=crypto.randomUUID();sessionStorage.setItem('stagemap.mcp.client',id);}client.current=id;}
  useEffect(()=>{
    let disposed=false,timer:ReturnType<typeof setTimeout>,ack:Ack|undefined,pressed=false;
    const processed=new Map<string,Ack>();
    const down=()=>{pressed=true;},up=()=>{pressed=false;};
    window.addEventListener('pointerdown',down);window.addEventListener('pointerup',up);window.addEventListener('pointercancel',up);window.addEventListener('blur',up);
    function execute(cmd:Command,sent:string,workspaceId:string):Ack{
      const c=latest.current,op=cmd.operation;
      try{
        if(c.workspaceId!==workspaceId||c.blocked)throw Error('È cambiato il progetto o è aperta una finestra. Rileggi il progetto prima di riprovare.');
        if(JSON.stringify(c.project)!==sent)throw Error('Il progetto è stato modificato durante la richiesta. Rileggilo prima di riprovare.');
        const editing=document.activeElement?.matches('input,textarea,select,[contenteditable=true]');
        if(['apply','undo','redo'].includes(op.type)&&(pressed||editing))throw Error('Stai modificando uno schermo o un campo. Riprova dopo aver terminato.');
        if(op.type==='apply'){
          const next=applyOperations(c.project,op.operations);
          // Save before acknowledgement; the result is also one normal undo step.
          c.save(next);
          c.apply(next);latest.current={...c,project:next};c.toast('Modifica AI applicata · ⌘Z per annullare');
          return {id:cmd.id,result:{applied:true,operation_count:Array.isArray(op.operations)?op.operations.length:0}};
        }
        if(op.type==='undo'||op.type==='redo'){
          if(op.type==='undo'?!c.canUndo():!c.canRedo())throw Error('Nessuna modifica da '+(op.type==='undo'?'annullare.':'ripetere.'));
          op.type==='undo'?c.undo():c.redo();return {id:cmd.id,result:{applied:true}};
        }
        if(op.type==='view'){
          if(op.selection)for(const id of op.selection)if(!c.project.screens.some(s=>s.id===id)&&!(c.project.objects??[]).some(o=>o.id===id))throw Error('Elemento da selezionare non trovato.');
          if(op.view)c.setView(op.view);
          if(op.selection)c.select(op.selection);
          return {id:cmd.id,result:{view:op.view??c.view,selection:op.selection??c.selection}};
        }
        if(op.type==='capture'){
          let image:string|undefined;
          window.dispatchEvent(new CustomEvent('stagemap:capture',{detail:{resolve:(data:string)=>{image=data;}}}));
          if(!image)throw Error('Vista 3D non disponibile.');
          return {id:cmd.id,result:{image,view:c.view}};
        }
        throw Error('Comando MCP sconosciuto.');
      }catch(error){return{id:cmd.id,error:error instanceof Error?error.message:String(error)};}
    }
    const pulse=async()=>{
      const c=latest.current,sent=JSON.stringify(c.project),shouldClaim=claim.current;
      try{
        const response=await fetch('/api/live/heartbeat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({client_id:client.current,project:c.project,selection:c.selection,view:c.view,claim:shouldClaim,ack}),signal:AbortSignal.timeout(5000)});
        if(!response.ok)throw Error();const body=await response.json();if(disposed)return;
        if(shouldClaim)claim.current=false;setState(body.active?'ready':'other');setAgent(!!body.agent_connected);
        if(body.acknowledged===ack?.id)ack=undefined;
        if(body.command){const command:Command=body.command;ack=processed.get(command.id)??execute(command,sent,c.workspaceId);processed.set(command.id,ack);if(processed.size>100)processed.delete(processed.keys().next().value!);}
      }catch{if(!disposed)setState('offline');}
      if(!disposed)timer=setTimeout(pulse,ack?40:900);
    };
    pulse();return()=>{disposed=true;clearTimeout(timer);window.removeEventListener('pointerdown',down);window.removeEventListener('pointerup',up);window.removeEventListener('pointercancel',up);window.removeEventListener('blur',up);};
  },[]);
  return {state,agent,claim:()=>{claim.current=true;}};
}
