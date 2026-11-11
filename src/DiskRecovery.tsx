import {useEffect,useState} from 'react';
import type {ProjectEntry} from './projects';
type Version={id:string;version:string;name:string;savedAt:number;screens:number};
export default function DiskRecovery({onRecover}:{onRecover:(entry:ProjectEntry)=>void}){
  const [versions,setVersions]=useState<Version[]>([]),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  useEffect(()=>{fetch('/api/library/versions').then(r=>{if(!r.ok)throw Error('Archivio non disponibile. Riavvia StageMap.');return r.json();}).then(data=>setVersions(data.versions)).catch(e=>setError(String(e.message)));},[]);
  async function recover(v:Version){setBusy(true);try{const r=await fetch(`/api/library/restore?id=${encodeURIComponent(v.id)}&version=${v.version}`);const data=await r.json();if(!r.ok)throw Error(data.error);onRecover(data.entry);}catch(e){setError(e instanceof Error?e.message:'Recupero non riuscito.');}finally{setBusy(false);}}
  return <div className="disk-recovery"><p>Le copie su disco vengono importate come nuovi progetti, conservando quelli presenti.</p>{error&&<p role="alert">{error}</p>}{versions.length?versions.map(v=><div key={v.id+v.version}><span><b>{v.name}</b><small>{new Date(v.savedAt*1000).toLocaleString('it-IT')} · {v.screens} schermi</small></span><button disabled={busy} onClick={()=>recover(v)}>Recupera copia</button></div>):<p>Nessuna copia disponibile.</p>}</div>;
}
