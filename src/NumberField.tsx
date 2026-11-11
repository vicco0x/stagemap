import {useEffect,useState} from 'react';
export default function NumberField({label,value,onChange,min,step=1,suffix,disabled=false}:{label:string;value:number;onChange:(n:number)=>void;min?:number;step?:number;suffix?:string;disabled?:boolean}){
  const [draft,setDraft]=useState(String(value));useEffect(()=>setDraft(String(value)),[value]);
  return <label className="number-field"><span>{label}</span><div><input disabled={disabled} aria-label={label} type="number" value={draft} min={min} step={step} onChange={e=>setDraft(e.target.value)} onBlur={()=>{const n=Number(draft);if(draft!==''&&Number.isFinite(n)&&Math.abs(n)<=10000&&(min===undefined||n>=min))onChange(n);else setDraft(String(value));}} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur();}}/>{suffix&&<em>{suffix}</em>}</div></label>;
}
