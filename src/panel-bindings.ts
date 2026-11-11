import {assemblePanels,panelDimensions,type LEDPanel,type PanelAssembly} from './led-panels';
import type {Project} from './model';
export function updatePanelProfiles(project:Project,profiles:LEDPanel[]):Project{
  if(profiles.length>50||new Set(profiles.map(p=>p.id)).size!==profiles.length)throw Error('Invalid cabinet profiles.');profiles.forEach(panelDimensions);
  return {...project,panelProfiles:profiles,screens:project.screens.map(s=>{if(!s.panelAssembly)return s;const profile=profiles.find(p=>p.id===s.panelAssembly!.profileId);if(!profile)throw Error(`The cabinet profile is used by ${s.name}. Unlink the screen before removing the profile.`);return {...s,...assemblePanels(profile,s.panelAssembly)};})};
}
export function bindPanels(project:Project,ids:string[],assembly:PanelAssembly|null):Project{
  if(!ids.length)throw Error('Select at least one screen.');
  const profile=assembly?project.panelProfiles?.find(p=>p.id===assembly.profileId):undefined;
  if(assembly&&!profile)throw Error('Choose a valid cabinet profile.');
  const dimensions=assembly&&profile?assemblePanels(profile,assembly):undefined;
  return {...project,screens:project.screens.map(s=>{if(!ids.includes(s.id))return s;const {panelAssembly:old,...rest}=s;return {...rest,...dimensions,...(assembly?{panelAssembly:{...assembly}}:{}),...(dimensions&&s.resolume?{resolume:{...s.resolume,physicalUnconfigured:false}}:{})};})};
}
