export type LEDPanel={id:string;name:string;pixelsW:number;pixelsH:number;widthMm:number;heightMm:number;pitchMm:number};
export type PanelAssembly={profileId:string;columns:number;rows:number;rotated:boolean};
export function panelDimensions(p:LEDPanel){
  if(!p||typeof p.id!=='string'||!p.id||typeof p.name!=='string'||!p.name.trim()||p.name.length>100)throw Error('Inserisci il nome del pannello.');
  if(![p.pixelsW,p.pixelsH].every(n=>Number.isInteger(n)&&n>0&&n<=16384))throw Error(`${p.name}: inserisci la risoluzione del singolo pannello in pixel.`);
  if(![p.widthMm,p.heightMm,p.pitchMm].every(n=>Number.isFinite(n)&&n>=0)||p.widthMm>10000||p.heightMm>10000||p.pitchMm>100)throw Error(`${p.name}: dimensioni o passo non validi.`);
  const widthMm=p.widthMm||p.pixelsW*p.pitchMm,heightMm=p.heightMm||p.pixelsH*p.pitchMm;
  if(!widthMm||!heightMm)throw Error(`${p.name}: inserisci larghezza e altezza in mm, oppure il passo in mm.`);
  // Nominal commercial pitch can be rounded (e.g. P3.9 versus 3.90625 mm).
  if(p.pitchMm&&[widthMm/p.pixelsW,heightMm/p.pixelsH].some(pitch=>Math.abs(pitch-p.pitchMm)/p.pitchMm>.02))throw Error(`${p.name}: passo, pixel e dimensioni non coincidono (tolleranza 2%).`);
  return {widthMm,heightMm,pitchX:widthMm/p.pixelsW,pitchY:heightMm/p.pixelsH};
}
export function assemblePanels(profile:LEDPanel,assembly:PanelAssembly){
  const d=panelDimensions(profile);
  if(![assembly.columns,assembly.rows].every(n=>Number.isInteger(n)&&n>=1&&n<=1000))throw Error('Indica il numero intero di pannelli in colonne e righe.');
  const pixelsW=assembly.columns*(assembly.rotated?profile.pixelsH:profile.pixelsW),pixelsH=assembly.rows*(assembly.rotated?profile.pixelsW:profile.pixelsH);
  if(pixelsW>100000||pixelsH>100000)throw Error('La risoluzione LED supera il limite del progetto.');
  return {width:assembly.columns*(assembly.rotated?d.heightMm:d.widthMm)/1000,height:assembly.rows*(assembly.rotated?d.widthMm:d.heightMm)/1000,pixelsW,pixelsH};
}
export function inferAssembly(p:LEDPanel,resolution:{w:number;h:number},rotated=false):PanelAssembly{
  panelDimensions(p);const columns=Math.round(resolution.w)/(rotated?p.pixelsH:p.pixelsW),rows=Math.round(resolution.h)/(rotated?p.pixelsW:p.pixelsH);
  if(![columns,rows].every(n=>Number.isInteger(n)&&n>=1&&n<=1000))throw Error('La risoluzione non contiene un numero intero di pannelli. Specifica colonne e righe reali; la slice potrebbe essere scalata.');
  return {profileId:p.id,columns,rows,rotated};
}
