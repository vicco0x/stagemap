import {assemblePanels,panelDimensions,type LEDPanel,type PanelAssembly} from './led-panels';
import type {Project} from './model';
export function updatePanelProfiles(project:Project,profiles:LEDPanel[]):Project{
  if(profiles.length>50||new Set(profiles.map(p=>p.id)).size!==profiles.length)throw Error('Tipi pannello non validi.');profiles.forEach(panelDimensions);
  return {...project,panelProfiles:profiles,screens:project.screens.map(s=>{if(!s.panelAssembly)return s;const profile=profiles.find(p=>p.id===s.panelAssembly!.profileId);if(!profile)throw Error(`Il tipo pannello è usato da ${s.name}. Scollegalo prima di rimuoverlo.`);return {...s,...assemblePanels(profile,s.panelAssembly)};})};
}
export function bindPanels(project:Project,ids:string[],assembly:PanelAssembly|null):Project{
  if(!ids.length)throw Error('Seleziona almeno uno schermo.');
  const profile=assembly?project.panelProfiles?.find(p=>p.id===assembly.profileId):undefined;
  if(assembly&&!profile)throw Error('Scegli un tipo pannello valido.');
  const dimensions=assembly&&profile?assemblePanels(profile,assembly):undefined;
  return {...project,screens:project.screens.map(s=>{if(!ids.includes(s.id))return s;const {panelAssembly:old,...rest}=s;return {...rest,...dimensions,...(assembly?{panelAssembly:{...assembly}}:{}),...(dimensions&&s.resolume?{resolume:{...s.resolume,physicalUnconfigured:false}}:{})};})};
}
