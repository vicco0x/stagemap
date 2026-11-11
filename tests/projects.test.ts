import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ProjectLibraryStore,projectPrefix,activeProjectKey,legacyProjectKey} from '../src/projects.ts';
import {initialProject,djBooth} from '../src/model.ts';
class MemoryStorage{
  data=new Map<string,string>();fail=false;
  get length(){return this.data.size;}key(i:number){return [...this.data.keys()][i]??null;}
  getItem(k:string){return this.data.get(k)??null;}
  setItem(k:string,v:string){if(this.fail)throw Error('Spazio esaurito');this.data.set(k,v);}
}
test('migration preserves every legacy field and backup and runs only once',()=>{
  const storage=new MemoryStorage(),p=initialProject();p.objects=djBooth();p.screens[0].yaw=90;p.screens[1].crop.x=200;
  const original=JSON.stringify(p);storage.setItem(legacyProjectKey,original);storage.setItem('stagemap.backup.before-resolume',original);
  const lib=new ProjectLibraryStore(storage),entry=lib.boot();assert.deepEqual(entry.project,p);assert.deepEqual(entry.resolumeBackup,p);assert.equal(storage.getItem(legacyProjectKey),original);
  assert.equal(lib.boot().id,entry.id);assert.equal(lib.list().length,1);
});
test('different projects save independently and re-open the last active project',()=>{
  const storage=new MemoryStorage(),lib=new ProjectLibraryStore(storage),first=lib.boot(),blank=lib.blank('Palco B');
  assert.equal(blank.project.screens.length,0);assert.equal(blank.project.objects?.length,0);assert.equal(blank.project.sources[0].width,1920);
  lib.activate(blank.id);lib.save(first.id,{...first.project,name:'Palco A aggiornato'});
  assert.equal(lib.boot().id,blank.id);assert.equal(lib.read(blank.id).project.name,'Palco B');assert.equal(lib.read(first.id).project.name,'Palco A aggiornato');
});
test('duplicating and renaming do not share data or overwrite another project',()=>{
  const lib=new ProjectLibraryStore(new MemoryStorage()),first=lib.boot();lib.setBackup(first.id,first.project);const copy=lib.duplicate(first.id);
  assert.notEqual(copy.id,first.id);assert.deepEqual(copy.project.screens,first.project.screens);assert.equal(copy.resolumeBackup,undefined);
  copy.project.screens[0].x=15;lib.save(copy.id,copy.project);lib.rename(copy.id,'Nuova copia');
  assert.equal(lib.read(first.id).project.screens[0].x,first.project.screens[0].x);assert.equal(lib.read(first.id).project.name,first.project.name);assert.equal(lib.read(copy.id).project.name,'Nuova copia');assert.throws(()=>lib.rename(copy.id,'  '));
});
test('corrupt data and failed migration are retained without resetting to the demo',()=>{
  const storage=new MemoryStorage(),lib=new ProjectLibraryStore(storage);storage.setItem(legacyProjectKey,'broken');assert.throws(()=>lib.boot());assert.equal(storage.length,1);
  storage.setItem(legacyProjectKey,JSON.stringify(initialProject()));storage.fail=true;assert.throws(()=>lib.boot());assert.equal(storage.getItem(activeProjectKey),null);assert.equal(storage.length,1);
  storage.fail=false;const e=lib.boot();storage.setItem(projectPrefix+e.id,'corrupt');assert.throws(()=>lib.boot());assert.equal(storage.getItem(projectPrefix+e.id),'corrupt');
});
test('Resolume restore backups belong to their own project',()=>{
  const lib=new ProjectLibraryStore(new MemoryStorage()),a=lib.boot(),b=lib.blank('B');lib.setBackup(a.id,a.project);lib.setBackup(b.id,b.project);
  assert.equal(lib.read(a.id).resolumeBackup?.name,a.project.name);assert.equal(lib.read(b.id).resolumeBackup?.name,'B');
});
test('stale tabs cannot overwrite newer project data or refresh their baseline by listing',()=>{
  const storage=new MemoryStorage(),a=new ProjectLibraryStore(storage),b=new ProjectLibraryStore(storage),entry=a.boot();const stale=b.read(entry.id).project;
  const next=structuredClone(entry.project);next.screens[0].x=99;a.save(entry.id,next);b.list();stale.screens[1].y=44;
  assert.throws(()=>b.save(entry.id,stale),/altra scheda/);assert.equal(a.read(entry.id).project.screens[0].x,99);
  const recovered=b.create(stale);assert.notEqual(recovered.id,entry.id);assert.equal(b.read(recovered.id).project.screens[1].y,44);
});
