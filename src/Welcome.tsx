import {useEffect,useRef,useState,type ReactNode} from 'react';
import {ArrowRight,Clock3,Copy,HardDrive,Monitor,Pencil,Plus,Search,Upload,X} from 'lucide-react';
import {parseProject} from './model';
import {type ProjectEntry,type ProjectLibraryStore} from './projects';
import './welcome.css';

type DiskVersion={id:string;version:string;name:string;savedAt:number;screens:number};
type Dialog='new'|'recover'|ProjectEntry|null;
const dateFormat=new Intl.DateTimeFormat('en',{dateStyle:'medium'});
const screenCount=(count:number)=>`${count} ${count===1?'screen':'screens'}`;

export default function Welcome({library,onOpen,onDemo}:{
  library:ProjectLibraryStore;onOpen:(entry:ProjectEntry)=>void;onDemo:()=>void;
}){
  const [overview,setOverview]=useState(()=>library.overview());
  const [archive,setArchive]=useState<DiskVersion[]|null>(null);
  const [archiveError,setArchiveError]=useState(false);
  const [query,setQuery]=useState('');
  const [error,setError]=useState('');
  const [dialog,setDialog]=useState<Dialog>(null);
  const [name,setName]=useState('');
  const [busy,setBusy]=useState(false);
  const file=useRef<HTMLInputElement>(null);
  const {entries,unreadable,recent}=overview;
  const localIds=new Set(entries.map(entry=>entry.id));
  const diskOnly=(archive??[]).filter(version=>{
    if(localIds.has(version.id))return false;
    localIds.add(version.id);
    return true;
  });
  const filter=query.trim().toLowerCase();
  const visible=entries.filter(entry=>entry.project.name.toLowerCase().includes(filter));
  const visibleDisk=diskOnly.filter(version=>version.name.toLowerCase().includes(filter));

  useEffect(()=>{
    const controller=new AbortController();
    fetch('/api/library/versions',{signal:AbortSignal.any([controller.signal,AbortSignal.timeout(4000)])})
      .then(response=>{if(!response.ok)throw Error();return response.json();})
      .then(data=>{if(!controller.signal.aborted)setArchive(data.versions);})
      .catch(()=>{if(!controller.signal.aborted)setArchiveError(true);});
    const refresh=()=>setOverview(library.overview());
    window.addEventListener('storage',refresh);
    return()=>{controller.abort();window.removeEventListener('storage',refresh);};
  },[library]);

  function show(next:Dialog){
    setError('');
    setName(typeof next==='object'&&next?next.project.name:'');
    setDialog(next);
  }
  async function run(action:()=>void|Promise<void>){
    setError('');
    setBusy(true);
    try{await action();}
    catch(cause){setError(cause instanceof Error?cause.message:'Could not complete this action.');}
    finally{setBusy(false);}
  }
  function refresh(){setOverview(library.overview());}
  function recover(version:DiskVersion){
    return run(async()=>{
      const params=new URLSearchParams({id:version.id,version:version.version});
      const response=await fetch(`/api/library/restore?${params}`,{signal:AbortSignal.timeout(8000)});
      const data=await response.json();
      if(!response.ok)throw Error(data.error??'Could not recover this version.');
      onOpen(library.recover(data.entry));
    });
  }

  return <main className="welcome">
    <header className="welcome-header">
      <a className="welcome-brand" href="./" aria-label="StageMap home"><img src="/favicon.svg" alt="" width="36" height="36"/><span>STAGE<b>MAP</b></span></a>
      <span className="welcome-local"><i/> Local workspace</span>
    </header>
    <div className="welcome-content">
      <section className="welcome-hero" aria-labelledby="welcome-heading">
        <div className="welcome-intro">
          <h1 id="welcome-heading">Welcome to<br/>StageMap.</h1>
          <p>Design your LED stage in 3D and preview your video mapping.</p>
          <div className="welcome-actions">
            <button className="primary" disabled={busy} onClick={()=>show('new')}><Plus size={17}/>New project</button>
            <button disabled={busy} onClick={()=>file.current?.click()}><Upload size={16}/>Import project</button>
          </div>
        </div>
        <div className="welcome-demo">
          <div className="welcome-demo-footer">
            <div><h2>Three Columns</h2><p>Demo project · Test pattern included</p></div>
            <button disabled={busy} onClick={()=>void run(onDemo)}>Try demo <ArrowRight size={16}/></button>
          </div>
        </div>
      </section>

      <input type="file" ref={file} accept=".json,.stagemap" hidden onChange={event=>{
        const selected=event.currentTarget.files?.[0];
        event.currentTarget.value='';
        if(selected)void run(async()=>{
          if(selected.size>2e6)throw Error('The project file exceeds 2 MB.');
          onOpen(library.create(parseProject(await selected.text())));
        });
      }}/>
      {error&&!dialog&&<p className="welcome-alert" role="alert">{error}</p>}
      {unreadable>0&&<p className="welcome-alert" role="status">Some browser projects could not be opened. Check the disk archive for a saved copy.</p>}

      {recent&&<section className="welcome-recent" aria-labelledby="recent-heading">
        <div><h2 id="recent-heading"><Clock3 size={15}/> Last opened</h2><strong>{recent.project.name}</strong><span>{screenCount(recent.project.screens.length)} · {dateFormat.format(library.lastOpened(recent))}</span></div>
        <button disabled={busy} onClick={()=>void run(()=>onOpen(recent))}>Continue editing <ArrowRight size={16}/></button>
      </section>}

      <section className="welcome-library" aria-labelledby="library-heading">
        <div className="welcome-library-header">
          <h2 id="library-heading">Projects <span>{entries.length+diskOnly.length}</span></h2>
          <div className="welcome-actions">
            <label className="welcome-search"><Search size={15}/><input aria-label="Search projects" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Search projects"/></label>
            <button disabled={busy} onClick={()=>show('recover')}><HardDrive size={16}/>Disk archive</button>
          </div>
        </div>
        <div className="welcome-projects">
          {visible.map(entry=><article className="welcome-project" key={entry.id}>
            <button className="welcome-project-main" disabled={busy} onClick={()=>void run(()=>onOpen(entry))}>
              <span className="welcome-project-icon"><Monitor size={19}/></span>
              <span><strong>{entry.project.name}</strong><small>{screenCount(entry.project.screens.length)} · Edited {dateFormat.format(entry.updatedAt)}</small></span>
            </button>
            <button className="icon-button" disabled={busy} aria-label={`Rename ${entry.project.name}`} title="Rename project" onClick={()=>show(entry)}><Pencil size={15}/></button>
            <button className="icon-button" disabled={busy} aria-label={`Duplicate ${entry.project.name}`} title="Duplicate project" onClick={()=>void run(()=>{library.duplicate(entry.id);refresh();})}><Copy size={16}/></button>
          </article>)}
          {visibleDisk.map(version=><article className="welcome-project" key={version.id}>
            <button className="welcome-project-main" disabled={busy} onClick={()=>void recover(version)}>
              <span className="welcome-project-icon"><HardDrive size={18}/></span>
              <span><strong>{version.name}</strong><small>{screenCount(version.screens)} · Disk backup · {dateFormat.format(version.savedAt*1000)}</small></span>
              <span className="welcome-recover-label">Recover copy <ArrowRight size={14}/></span>
            </button>
          </article>)}
          {!visible.length&&!visibleDisk.length&&<p className="welcome-empty">
            {filter?'No projects match your search.':archiveError?'No browser projects. The disk archive is unavailable.':archive===null?'Checking the disk archive…':'No projects yet. Start a new project, import a file, or try the demo.'}
          </p>}
        </div>
      </section>
    </div>
    {dialog&&<WelcomeDialog title={dialog==='new'?'New project':dialog==='recover'?'Disk archive':'Rename project'} onClose={()=>show(null)}>
      {error&&<p className="welcome-alert" role="alert">{error}</p>}
      {dialog==='recover'
        ? <div className="welcome-archive">
          {archiveError?<p>Disk archive unavailable. Restart StageMap and try again.</p>:archive===null?<p>Loading backups…</p>:archive.length
            ? archive.map(version=><div key={version.id+version.version}><span><strong>{version.name}</strong><small>{new Date(version.savedAt*1000).toLocaleString('en')} · {screenCount(version.screens)}</small></span><button disabled={busy} onClick={()=>void recover(version)}>Recover copy</button></div>)
            : <p>No disk backups found.</p>}
        </div>
        : <form className="welcome-form" onSubmit={event=>{event.preventDefault();void run(()=>{
          if(dialog==='new')onOpen(library.blank(name));
          else{library.rename(dialog.id,name);refresh();show(null);}
        });}}>
          <label htmlFor="welcome-project-name">Project name</label>
          <input autoFocus id="welcome-project-name" value={name} maxLength={100} placeholder="e.g. Main stage" onChange={event=>setName(event.target.value)}/>
          <button className="primary" disabled={busy||!name.trim()}>{dialog==='new'?'Create project':'Save name'} <ArrowRight size={15}/></button>
        </form>}
    </WelcomeDialog>}
  </main>;
}

function WelcomeDialog({title,onClose,children}:{title:string;onClose:()=>void;children:ReactNode}){
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const dialog=ref.current!;
    dialog.showModal();
    return()=>dialog.close();
  },[]);
  return <dialog ref={ref} className="welcome-dialog" aria-labelledby="welcome-dialog-title"
    onCancel={event=>{event.preventDefault();onClose();}} onClick={event=>{if(event.target===event.currentTarget)onClose();}}>
    <section>
      <header><h2 id="welcome-dialog-title">{title}</h2><button className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={18}/></button></header>
      {children}
    </section>
  </dialog>;
}
