import {useEffect,useRef,useState,type ReactNode} from 'react';
import {ChevronRight,Layers,Pencil,Check,X} from 'lucide-react';

type Props={name:string;count:number;active:boolean;onSelect:()=>void;onRename:(name:string)=>string|null;children:ReactNode};
export default function ScreenGroup({name,count,active,onSelect,onRename,children}:Props){
  const [collapsed,setCollapsed]=useState(false),[editing,setEditing]=useState(false),[draft,setDraft]=useState(name),[error,setError]=useState('');
  const input=useRef<HTMLInputElement>(null),committed=useRef(false);
  useEffect(()=>{if(editing){input.current?.focus();input.current?.select();}},[editing]);
  function start(){committed.current=false;setDraft(name);setError('');setEditing(true);}
  function cancel(){committed.current=true;setEditing(false);setError('');}
  function commit(){if(committed.current)return;const message=onRename(draft);if(message){setError(message);input.current?.focus();return;}committed.current=true;setEditing(false);setError('');}
  return <div className="tree-group">
    <div className={`group-header ${active?'active':''}`}>
      <button className={`group-toggle icon-button ${collapsed?'collapsed':''}`} aria-label={`${collapsed?'Expand':'Collapse'} gruppo ${name}`} aria-expanded={!collapsed} onClick={()=>setCollapsed(v=>!v)}><ChevronRight size={13}/></button>
      {editing?<div className="group-editor"><input ref={input} aria-label={`New name for ${name}`} value={draft} maxLength={60} aria-invalid={!!error} onChange={e=>{setDraft(e.target.value);setError('');}} onBlur={commit} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();commit();}if(e.key==='Escape'){e.preventDefault();cancel();}}}/><button className="icon-button" aria-label="Confirm group name" onPointerDown={e=>e.preventDefault()} onClick={commit}><Check size={12}/></button><button className="icon-button" aria-label="Cancel group rename" onPointerDown={e=>e.preventDefault()} onClick={cancel}><X size={12}/></button></div>:<>
        <button className="group-row" onClick={onSelect} onDoubleClick={start} title={`${name} · double-click to rename`}><Layers size={14}/><span>{name}</span><small>{count}</small></button>
        <button className="rename-group icon-button" aria-label={`Rename group ${name}`} title="Rename group" onClick={start}><Pencil size={12}/></button>
      </>}
    </div>
    {error&&<p className="group-error" role="alert">{error}</p>}
    {!collapsed&&children}
  </div>;
}
