import {initialProject,parseProject,uid,type Project} from './model';
export const projectPrefix='stagemap.library.project.';
export const activeProjectKey='stagemap.library.active';
export const legacyProjectKey='stagemap.project.v1';
export type ProjectEntry={id:string;createdAt:number;updatedAt:number;project:Project;resolumeBackup?:Project};
type Store=Pick<Storage,'length'|'key'|'getItem'|'setItem'>;
function validName(name:string){const n=name.trim();if(!n||n.length>100)throw Error('Inserisci un nome da 1 a 100 caratteri.');return n;}
export class ProjectConflictError extends Error{constructor(){super('Questo progetto è stato aggiornato in un’altra scheda. Continua in una copia per conservare entrambe le versioni.');}}
export class ProjectLibraryStore{
  private bases=new Map<string,string>();
  constructor(private storage:Store){}
  read(id:string):ProjectEntry{
    const text=this.storage.getItem(projectPrefix+id);if(!text)throw Error('Progetto non trovato.');
    const e=JSON.parse(text);if(e.id!==id||!Number.isFinite(e.createdAt)||!Number.isFinite(e.updatedAt))throw Error('Progetto salvato non valido.');
    if(!this.bases.has(id))this.bases.set(id,text);
    return {...e,project:parseProject(JSON.stringify(e.project)),...(e.resolumeBackup?{resolumeBackup:parseProject(JSON.stringify(e.resolumeBackup))}:{})};
  }
  list(){const entries:ProjectEntry[]=[];for(let i=0;i<this.storage.length;i++){const k=this.storage.key(i);if(k?.startsWith(projectPrefix))entries.push(this.read(k.slice(projectPrefix.length)));}return entries.sort((a,b)=>b.updatedAt-a.updatedAt);}
  boot():ProjectEntry{
    const active=this.storage.getItem(activeProjectKey);if(active)return this.read(active);
    const previous=this.list()[0];if(previous){this.activate(previous.id);return previous;}
    const legacy=this.storage.getItem(legacyProjectKey),p=legacy?parseProject(legacy):initialProject();
    // Keep the original single-project key intact, including when migration fails.
    const e=this.create(p);const backup=this.storage.getItem('stagemap.backup.before-resolume');
    if(backup){try{this.setBackup(e.id,parseProject(backup));}catch{/* The original backup is retained under its old key. */}}
    this.activate(e.id);return this.read(e.id);
  }
  activate(id:string){this.read(id);this.bases.set(id,this.storage.getItem(projectPrefix+id)!);this.storage.setItem(activeProjectKey,id);}
  create(project:Project):ProjectEntry{
    const now=Date.now(),e={id:uid(),createdAt:now,updatedAt:now,project:parseProject(JSON.stringify(project))};this.storage.setItem(projectPrefix+e.id,JSON.stringify(e));this.bases.set(e.id,JSON.stringify(e));return e;
  }
  blank(name:string){const p=initialProject();return this.create({...p,name:validName(name),screens:[],objects:[]});}
  save(id:string,project:Project){const e=this.read(id);const current=this.storage.getItem(projectPrefix+id)!;const validated=parseProject(JSON.stringify(project));
    if(JSON.stringify(e.project)===JSON.stringify(validated)){this.bases.set(id,current);return e;}
    if(this.bases.get(id)!==current)throw new ProjectConflictError();
    const next={...e,updatedAt:Date.now(),project:validated};this.storage.setItem(projectPrefix+id,JSON.stringify(next));this.bases.set(id,JSON.stringify(next));return next;
  }
  duplicate(id:string,name?:string){const e=this.read(id);return this.create({...e.project,name:validName(name??`${e.project.name} · copia`)});}
  rename(id:string,name:string){return this.save(id,{...this.read(id).project,name:validName(name)});}
  setBackup(id:string,project:Project){const e=this.read(id);if(this.bases.get(id)!==this.storage.getItem(projectPrefix+id))throw new ProjectConflictError();const text=JSON.stringify({...e,resolumeBackup:parseProject(JSON.stringify(project))});this.storage.setItem(projectPrefix+id,text);this.bases.set(id,text);}
}
