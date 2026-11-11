import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ProjectLibraryStore,projectPrefix,activeProjectKey,legacyProjectKey} from '../src/projects.ts';
import {initialProject,djBooth} from '../src/model.ts';
class MemoryStorage{
  data=new Map<string,string>();fail=false;
  get length(){return this.data.size;}key(i:number){return [...this.data.keys()][i]??null;}
  getItem(k:string){return this.data.get(k)??null;}
  setItem(k:string,v:string){if(this.fail)throw Error('Storage full');this.data.set(k,v);}
}
test('migration preserves every legacy field and backup and runs only once',()=>{
  const storage=new MemoryStorage(),p=initialProject();p.objects=djBooth();p.screens[0].yaw=90;p.screens[1].crop.x=200;
  const original=JSON.stringify(p);storage.setItem(legacyProjectKey,original);storage.setItem('stagemap.backup.before-resolume',original);
  const lib=new ProjectLibraryStore(storage),entry=lib.overview().entries[0];assert.deepEqual(entry.project,p);assert.deepEqual(entry.resolumeBackup,p);assert.equal(storage.getItem(legacyProjectKey),original);
  assert.equal(lib.overview().entries[0].id,entry.id);assert.equal(lib.overview().entries.length,1);
});
test('different projects save independently and re-open the last active project',()=>{
  const storage=new MemoryStorage(),lib=new ProjectLibraryStore(storage),first=lib.create(initialProject()),blank=lib.blank('Stage B');
  assert.equal(blank.project.screens.length,0);assert.equal(blank.project.objects?.length,0);assert.equal(blank.project.sources[0].width,1920);
  lib.activate(blank.id);lib.save(first.id,{...first.project,name:'Updated Stage A'});
  assert.equal(lib.overview().entries[0].id,blank.id);assert.equal(lib.read(blank.id).project.name,'Stage B');assert.equal(lib.read(first.id).project.name,'Updated Stage A');
});
test('duplicating and renaming do not share data or overwrite another project',()=>{
  const lib=new ProjectLibraryStore(new MemoryStorage()),first=lib.create(initialProject());lib.setBackup(first.id,first.project);const copy=lib.duplicate(first.id);
  assert.notEqual(copy.id,first.id);assert.deepEqual(copy.project.screens,first.project.screens);assert.deepEqual(copy.resolumeBackup,first.project);
  copy.project.screens[0].x=15;lib.save(copy.id,copy.project);lib.rename(copy.id,'New copy');
  assert.equal(lib.read(first.id).project.screens[0].x,first.project.screens[0].x);assert.equal(lib.read(first.id).project.name,first.project.name);assert.equal(lib.read(copy.id).project.name,'New copy');assert.throws(()=>lib.rename(copy.id,'  '));
});
test('corrupt data and failed migration are retained without resetting to the demo',()=>{
  const storage=new MemoryStorage(),lib=new ProjectLibraryStore(storage);storage.setItem(legacyProjectKey,'broken');assert.equal(lib.overview().unreadable,1);assert.equal(storage.length,1);
  storage.setItem(legacyProjectKey,JSON.stringify(initialProject()));storage.fail=true;assert.equal(lib.overview().unreadable,1);assert.equal(storage.getItem(activeProjectKey),null);assert.equal(storage.length,1);
  storage.fail=false;const e=lib.overview().entries[0];storage.setItem(projectPrefix+e.id,'corrupt');assert.equal(lib.overview().unreadable,1);assert.equal(storage.getItem(projectPrefix+e.id),'corrupt');
});
test('Resolume restore backups belong to their own project',()=>{
  const lib=new ProjectLibraryStore(new MemoryStorage()),a=lib.create(initialProject()),b=lib.blank('B');lib.setBackup(a.id,a.project);lib.setBackup(b.id,b.project);
  assert.equal(lib.read(a.id).resolumeBackup?.name,a.project.name);assert.equal(lib.read(b.id).resolumeBackup?.name,'B');
});
test('stale tabs cannot overwrite newer project data or refresh their baseline by listing',()=>{
  const storage=new MemoryStorage(),a=new ProjectLibraryStore(storage),b=new ProjectLibraryStore(storage),entry=a.create(initialProject());const stale=b.read(entry.id).project;
  const next=structuredClone(entry.project);next.screens[0].x=99;a.save(entry.id,next);b.overview();stale.screens[1].y=44;
  assert.throws(()=>b.save(entry.id,stale),/another tab/);assert.equal(a.read(entry.id).project.screens[0].x,99);
  const recovered=b.create(stale);assert.notEqual(recovered.id,entry.id);assert.equal(b.read(recovered.id).project.screens[1].y,44);
});

test('a new browser library stays empty until the user chooses a project',()=>{
  const storage=new MemoryStorage(),library=new ProjectLibraryStore(storage);
  assert.deepEqual(library.overview().entries,[]);
  assert.equal(storage.length,0);
});

test('recovering a disk version preserves its pre-import backup in a new project',()=>{
  const library=new ProjectLibraryStore(new MemoryStorage());
  const project=initialProject(),backup={...project,name:'Before import'};
  const entry=library.create(project,backup);
  const recovered=library.recover(entry);
  assert.notEqual(recovered.id,entry.id);
  assert.deepEqual(library.read(recovered.id).resolumeBackup,backup);
  assert.deepEqual(library.read(entry.id).project,project);
});
