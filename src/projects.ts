import {initialProject,parseProject,uid,type Project} from './model';
export const projectPrefix='stagemap.library.project.';
export const activeProjectKey='stagemap.library.active';
export const legacyProjectKey='stagemap.project.v1';
const openedPrefix='stagemap.library.opened.';
export type ProjectEntry={id:string;createdAt:number;updatedAt:number;project:Project;resolumeBackup?:Project};
type Store=Pick<Storage,'length'|'key'|'getItem'|'setItem'>;
function validName(name:string){const n=name.trim();if(!n||n.length>100)throw Error('Enter a name between 1 and 100 characters.');return n;}
export class ProjectConflictError extends Error{constructor(){super('This project was updated in another tab. Continue in a copy to keep both versions.');}}
export class ProjectLibraryStore{
  private bases=new Map<string,string>();
  constructor(private storage:Store){}
  read(id:string):ProjectEntry{
    const text=this.storage.getItem(projectPrefix+id);if(!text)throw Error('Project not found.');
    const e=JSON.parse(text);if(e.id!==id||!Number.isFinite(e.createdAt)||!Number.isFinite(e.updatedAt))throw Error('Invalid saved project.');
    if(!this.bases.has(id))this.bases.set(id,text);
    return {...e,project:parseProject(JSON.stringify(e.project)),...(e.resolumeBackup?{resolumeBackup:parseProject(JSON.stringify(e.resolumeBackup))}:{})};
  }
  overview() {
    const ids=Array.from({length:this.storage.length},(_,i)=>this.storage.key(i))
      .filter((key): key is string=>!!key?.startsWith(projectPrefix))
      .map(key=>key.slice(projectPrefix.length));
    if(!ids.length&&this.storage.getItem(legacyProjectKey)){
      try{const entry=this.migrateLegacy();ids.push(entry.id);this.activate(entry.id);}catch{return {entries:[],unreadable:1,recent:undefined};}
    }
    const entries:ProjectEntry[]=[];
    let unreadable=0;
    for(const id of ids){
      try{entries.push(this.read(id));}catch{unreadable++;}
    }
    const active=this.storage.getItem(activeProjectKey);
    const recent=entries.find(entry=>entry.id===active);
    entries.sort((a,b)=>(b.id===active?1:0)-(a.id===active?1:0)||this.lastOpened(b)-this.lastOpened(a)||b.updatedAt-a.updatedAt);
    return {entries,unreadable,recent};
  }
  lastOpened(entry:ProjectEntry){
    return Number(this.storage.getItem(openedPrefix+entry.id))||entry.updatedAt;
  }
  private migrateLegacy(){
    const raw=this.storage.getItem(legacyProjectKey);
    if(!raw)throw Error('No legacy project found.');
    const project=parseProject(raw);
    const rawBackup=this.storage.getItem('stagemap.backup.before-resolume');
    let backup:Project|undefined;
    try{if(rawBackup)backup=parseProject(rawBackup);}catch{/* The original backup stays under its legacy key. */}
    return this.create(project,backup);
  }
  activate(id:string){
    this.read(id);
    this.bases.set(id,this.storage.getItem(projectPrefix+id)!);
    this.storage.setItem(activeProjectKey,id);
    // A recent-project timestamp must not affect the project's edit revision.
    try{this.storage.setItem(openedPrefix+id,String(Date.now()));}catch{/* Recency is optional. */}
  }
  create(project:Project,resolumeBackup?:Project):ProjectEntry{
    const now=Date.now();
    const entry:ProjectEntry={
      id:uid(),createdAt:now,updatedAt:now,
      project:parseProject(JSON.stringify(project)),
      ...(resolumeBackup&&{resolumeBackup:parseProject(JSON.stringify(resolumeBackup))}),
    };
    const text=JSON.stringify(entry);
    this.storage.setItem(projectPrefix+entry.id,text);
    this.bases.set(entry.id,text);
    return entry;
  }
  recover(entry:ProjectEntry){
    return this.create({...entry.project,name:`${entry.project.name} · recovered`},entry.resolumeBackup);
  }
  blank(name:string){const p=initialProject();return this.create({...p,name:validName(name),screens:[],objects:[]});}
  save(id:string,project:Project){const e=this.read(id);const current=this.storage.getItem(projectPrefix+id)!;const validated=parseProject(JSON.stringify(project));
    if(JSON.stringify(e.project)===JSON.stringify(validated)){this.bases.set(id,current);return e;}
    if(this.bases.get(id)!==current)throw new ProjectConflictError();
    const next={...e,updatedAt:Date.now(),project:validated};this.storage.setItem(projectPrefix+id,JSON.stringify(next));this.bases.set(id,JSON.stringify(next));return next;
  }
  duplicate(id:string,name?:string){const e=this.read(id);return this.create({...e.project,name:validName(name??`${e.project.name.slice(0,93)} · copy`)},e.resolumeBackup);}
  rename(id:string,name:string){return this.save(id,{...this.read(id).project,name:validName(name)});}
  setBackup(id:string,project:Project){const e=this.read(id);if(this.bases.get(id)!==this.storage.getItem(projectPrefix+id))throw new ProjectConflictError();const text=JSON.stringify({...e,resolumeBackup:parseProject(JSON.stringify(project))});this.storage.setItem(projectPrefix+id,text);this.bases.set(id,text);}
}
