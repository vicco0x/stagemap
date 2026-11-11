import {updatePanelProfiles} from './panel-bindings';
import {assemblePanels,panelDimensions,type LEDPanel,type PanelAssembly} from './led-panels';
import {clampCrop,newScreen,parseProject,type Project,type Source,type Screen} from './model';
export type RectInfo={x:number;y:number;w:number;h:number;rotation:number;points:{x:number;y:number}[];axis_aligned:boolean};
export type SliceInfo={id:string;name:string;enabled:boolean;input:RectInfo|null;output:RectInfo|null;supported:boolean;warning:string};
export type OutputInfo={id:string;name:string;kind:'ndi'|'virtual'|'other';ndi_name:string;width:number;height:number;slices:SliceInfo[]};
export type ResolumePreset={name:string;filename:string;composition:{width:number;height:number}|null;outputs:OutputInfo[];warnings:string[]};
export type ImportRow={key:string;outputId:string;sliceId:string;selected:boolean;target:string;physical?:PanelAssembly;matchedBy:'id'|'name'|'geometry'|'new'};
export type DiscoveredNDI={name:string;width?:number;height?:number};
export const sliceKey=(o:OutputInfo,s:SliceInfo)=>`${o.id}:${s.id}`;
const normalize=(s:string)=>s.normalize('NFKD').replace(/[^a-z0-9]/gi,'').toLowerCase();
function matchesNDI(name:string,output:OutputInfo){return [output.ndi_name,output.name].some(n=>name===n||name.endsWith(` (${n})`)||name.endsWith(` - ${n})`));}
export function sourceForOutput(source:Source,output:OutputInfo){return source.kind==='ndi'&&matchesNDI(source.name,output);}
export function cropFromOutput(slice:SliceInfo,output:OutputInfo){
  if(!slice.output||!slice.supported)throw Error(`Non-rectangular slice: ${slice.name}`);
  const r=slice.output,x=Math.max(0,Math.round(r.x)),y=Math.max(0,Math.round(r.y)),right=Math.min(output.width,Math.round(r.x+r.w)),bottom=Math.min(output.height,Math.round(r.y+r.h));
  if(right<=x||bottom<=y)throw Error(`Slice ${slice.name} is outside the video output.`);
  return {x,y,w:right-x,h:bottom-y};
}
function intersection(a:{x:number;y:number;w:number;h:number},b:{x:number;y:number;w:number;h:number}){const area=Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));return area/(a.w*a.h+b.w*b.h-area);}
export function defaultBindings(p:Project,preset:ResolumePreset,ndi:DiscoveredNDI[]):Record<string,string>{
  return Object.fromEntries(preset.outputs.filter(o=>o.kind!=='virtual').map(o=>{
    const known=p.sources.filter(s=>sourceForOutput(s,o)),found=ndi.filter(s=>matchesNDI(s.name,o)),existing=known.length===1?known[0]:undefined,discovered=found.length===1?found[0]:undefined;
    return [o.id,existing?.id??(discovered?`discovered:${discovered.name}`:'')];
  }));
}
export function prepareRows(p:Project,preset:ResolumePreset):ImportRow[]{
  const rows:ImportRow[]=[];
  for(const output of preset.outputs.filter(o=>o.kind!=='virtual'))for(const slice of output.slices){
    let match=p.screens.find(s=>s.resolume?.sliceId===slice.id&&s.resolume.outputId===output.id),method:ImportRow['matchedBy']='id';
    if(!match){const named=p.screens.filter(s=>normalize(s.name)===normalize(slice.name));if(named.length===1){match=named[0];method='name';}}
    if(!match&&slice.output&&slice.supported){
      const candidates=p.screens.filter(s=>p.sources.some(src=>src.id===s.source&&sourceForOutput(src,output))).map(s=>({screen:s,score:intersection(s.crop,slice.output!)})).sort((a,b)=>b.score-a.score);
      if(candidates[0]?.score>=.6&&(candidates.length===1||candidates[0].score-candidates[1].score>.1)){match=candidates[0].screen;method='geometry';}
    }
    rows.push({key:sliceKey(output,slice),outputId:output.id,sliceId:slice.id,selected:slice.enabled&&slice.supported,target:match?.id??'new',matchedBy:match?method:'new'});
  }
  return rows;
}
export function applyResolumeImport(p:Project,preset:ResolumePreset,rows:ImportRow[],bindings:Record<string,string>,ndi:DiscoveredNDI[]=[],profiles:LEDPanel[]=p.panelProfiles??[]){
  if(profiles.length>50)throw Error('Up to 50 cabinet profiles are supported.');for(const profile of profiles)panelDimensions(profile);
  const selected=rows.filter(r=>r.selected);if(!selected.length)throw Error('Select at least one slice.');
  const targets=selected.filter(r=>r.target!=='new').map(r=>r.target);if(new Set(targets).size!==targets.length)throw Error('More than one slice targets the same screen. Check the assignments.');
  const physicalByRow=new Map<string,ReturnType<typeof assemblePanels>>();
  p=updatePanelProfiles(p,profiles);
  const sources=p.sources.map(s=>({...s})),screens=p.screens.map(s=>({...s,crop:{...s.crop}}));let added=0,updated=0,unconfigured=0;
  for(const row of selected){
    const output=preset.outputs.find(o=>o.id===row.outputId),slice=output?.slices.find(s=>s.id===row.sliceId);
    if(!output||!slice||output.kind==='virtual')throw Error('Invalid slice selection.');
    const binding=bindings[output.id];if(!binding)throw Error(`Choose the video source for ${output.name}.`);
    let source=sources.find(s=>s.id===binding);
    if(!source&&binding.startsWith('discovered:')){
      const name=binding.slice('discovered:'.length);if(!ndi.some(s=>s.name===name))throw Error('This NDI source is no longer available. Refresh the list.');
      source=sources.find(s=>s.id===`ndi:${name}`);if(!source){source={id:`ndi:${name}`,name,kind:'ndi',width:output.width,height:output.height};sources.push(source);}
    }
    if(!source)throw Error('Video source not found.');
    if(source.width!==output.width||source.height!==output.height)throw Error(`The format of ${source.name} is ${source.width}×${source.height}, but ${output.name} requires ${output.width}×${output.height}.`);
    const crop=clampCrop(cropFromOutput(slice,output),source),index=row.target==='new'?-1:screens.findIndex(s=>s.id===row.target);
    if(row.target!=='new'&&index===-1)throw Error('A target screen no longer exists. Reopen the import dialog.');
    const original=index>=0?screens[index]:undefined;
    const input=slice.input?{x:slice.input.x,y:slice.input.y,w:slice.input.w,h:slice.input.h,rotation:slice.input.rotation}:null;
    const profile=row.physical?profiles.find(profile=>profile.id===row.physical!.profileId):undefined;if(row.physical&&!profile)throw Error('Cabinet profile not found. Choose a valid profile or keep the existing dimensions.');
    const dimensions=profile&&row.physical?assemblePanels(profile,row.physical):undefined;if(dimensions)physicalByRow.set(row.key,dimensions);
    const metadata={sliceId:slice.id,outputId:output.id,outputName:output.name,input,outputRotation:slice.output?.rotation??0,physicalUnconfigured:dimensions?false:original?.resolume?.physicalUnconfigured??!original};
    if(original){screens[index]={...original,...dimensions,...(row.physical?{panelAssembly:{...row.physical}}:{}),source:source.id,crop,resolume:metadata};updated++;}
    else{const fresh:Screen={...newScreen(source.id,screens.length),name:slice.name,group:output.name,...dimensions,...(row.physical?{panelAssembly:{...row.physical}}:{}),enabled:slice.enabled,crop,resolume:metadata};screens.push(fresh);added++;if(metadata.physicalUnconfigured)unconfigured++;}
  }
  if(sources.filter(s=>s.kind==='ndi').length>4)throw Error('StageMap supports up to four NDI sources at once. Use an existing source or remove an unused one.');
  const project=parseProject(JSON.stringify({...p,sources,screens,...(profiles.length||p.panelProfiles?{panelProfiles:profiles}:{})}));return{project,added,updated,unconfigured,dimensioned:physicalByRow.size,sourceId:screens.find(s=>selected.some(r=>r.target===s.id))?.source??screens.at(-1)?.source??sources[0].id};
}
