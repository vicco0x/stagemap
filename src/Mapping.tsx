import {wallUVs} from './wall-mapping';
import {useEffect,useRef,useState} from 'react';
import {Minus,Plus,Scan,Focus,Hand,MousePointer2} from 'lucide-react';
import {clampCrop,colors,type Project,type Screen,type Source} from './model';
import {fitView,zoomAt,fitCrop,type MapView} from './map-view';
import type {MediaBank} from './media';
type Props={project:Project;source:Source;selected:string[];media:MediaBank;onSelect:(id:string,shift:boolean)=>void;onMove:(updates:Map<string,Partial<Screen>>)=>void;onGesture:()=>void};
type Drag={kind:'pan';clientX:number;clientY:number;view:MapView}|{kind:'crop';clientX:number;clientY:number;resize:boolean;items:Screen[];scale:number;started:boolean};
export default function Mapping(p:Props){
  const host=useRef<HTMLDivElement>(null),canvas=useRef<HTMLCanvasElement>(null),latest=useRef(p);latest.current=p;
  const [size,setSize]=useState({w:600,h:300}),[view,setView]=useState<MapView>(fitView),[hand,setHand]=useState(false),[space,setSpace]=useState(false);
  const viewRef=useRef(view),views=useRef(new Map<string,MapView>()),drag=useRef<Drag|null>(null),spaceRef=useRef(false);
  const baseWidth=Math.max(1,Math.min(size.w-56,(size.h-52)*p.source.width/p.source.height)),width=baseWidth*view.zoom,height=width*p.source.height/p.source.width;
  const baseRef=useRef(baseWidth);baseRef.current=baseWidth;
  function viewport(next:MapView){viewRef.current=next;views.current.set(latest.current.source.id,next);setView(next);}
  function zoom(z:number){viewport(zoomAt(viewRef.current,z,{x:0,y:0}));}
  useEffect(()=>{const next=views.current.get(p.source.id)??fitView();viewRef.current=next;setView(next);drag.current=null;},[p.source.id]);
  useEffect(()=>{
    const el=host.current!;const ro=new ResizeObserver(()=>{const r=el.getBoundingClientRect();setSize({w:Math.max(80,r.width),h:Math.max(70,r.height)});});ro.observe(el);
    const wheel=(e:WheelEvent)=>{if(drag.current)return;e.preventDefault();const current=viewRef.current;if(e.shiftKey&&!e.ctrlKey){viewport({...current,x:current.x-e.deltaX,y:current.y-e.deltaY});return;}const r=el.getBoundingClientRect();viewport(zoomAt(current,current.zoom*Math.exp(-e.deltaY*(e.ctrlKey ? .012 : .002)),{x:e.clientX-r.left-r.width/2,y:e.clientY-r.top-r.height/2}));};
    const down=(e:KeyboardEvent)=>{if(e.code==='Space'&&el.matches(':hover,:focus-within')&&!(e.target as HTMLElement).closest('input,select,textarea,[contenteditable]')){e.preventDefault();spaceRef.current=true;setSpace(true);}};
    const up=(e:KeyboardEvent)=>{if(e.code==='Space'){spaceRef.current=false;setSpace(false);}};const blur=()=>{spaceRef.current=false;setSpace(false);drag.current=null;};
    el.addEventListener('wheel',wheel,{passive:false});window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',blur);
    let raf=0;const draw=(time:number)=>{const p=latest.current;p.media.draw(p.project.sources,time);const src=p.media.canvas(p.source.id),ctx=canvas.current?.getContext('2d');if(src&&ctx&&canvas.current){const c=canvas.current;if(c.width!==src.width||c.height!==src.height){c.width=src.width;c.height=src.height;}ctx.drawImage(src,0,0);}raf=requestAnimationFrame(draw);};raf=requestAnimationFrame(draw);
    return()=>{ro.disconnect();cancelAnimationFrame(raf);el.removeEventListener('wheel',wheel);window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',blur);};
  },[]);
  const wallOverrides=new Map<string,{source:string;crop:Screen['crop']}>();
  for(const wall of p.project.wallMappings??[])if(wall.enabled)try{const mapped=wallUVs(p.project,wall),src=p.project.sources.find(s=>s.id===wall.source)!;mapped.uv.forEach((uv,id)=>{const xs=[uv[0],uv[2],uv[4],uv[6]].map(x=>x*src.width),ys=[uv[1],uv[3],uv[5],uv[7]].map(y=>(1-y)*src.height);wallOverrides.set(id,{source:wall.source,crop:{x:Math.min(...xs),y:Math.min(...ys),w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys)}});});}catch{/* Same fallback as the 3D renderer. */}
  const mappedScreens=p.project.screens.map(s=>wallOverrides.has(s.id)?{...s,...wallOverrides.get(s.id)!}:s);
  const panRequested=(e:React.PointerEvent)=>hand||spaceRef.current||e.button===1||e.button===2;
  function pan(e:React.PointerEvent){if((e.target as HTMLElement).closest('.map-navigation'))return;e.preventDefault();e.stopPropagation();drag.current={kind:'pan',clientX:e.clientX,clientY:e.clientY,view:{...viewRef.current}};host.current!.setPointerCapture(e.pointerId);}
  function down(e:React.PointerEvent,s:Screen,resize=false){if(panRequested(e)){pan(e);return;}if(wallOverrides.has(s.id)){e.stopPropagation();p.onSelect(s.id,e.shiftKey);return;}e.stopPropagation();if(e.button!==0)return;const ids=p.selected.includes(s.id)?p.selected:[s.id];if(e.shiftKey||!p.selected.includes(s.id))p.onSelect(s.id,e.shiftKey);if(e.shiftKey)return;
    drag.current={kind:'crop',clientX:e.clientX,clientY:e.clientY,resize,items:p.project.screens.filter(x=>(resize?x.id===s.id:ids.includes(x.id))&&x.source===p.source.id),scale:p.source.width/(baseWidth*viewRef.current.zoom),started:false};host.current!.setPointerCapture(e.pointerId);
  }
  function moving(e:React.PointerEvent){const d=drag.current;if(!d)return;if(d.kind==='pan'){viewport({...d.view,x:d.view.x+e.clientX-d.clientX,y:d.view.y+e.clientY-d.clientY});return;}if(!d.items.length)return;
    let dx=Math.round((e.clientX-d.clientX)*d.scale),dy=Math.round((e.clientY-d.clientY)*d.scale);if(!d.started){if(!dx&&!dy)return;p.onGesture();d.started=true;}
    if(!d.resize){dx=Math.max(-Math.min(...d.items.map(s=>s.crop.x)),Math.min(p.source.width-Math.max(...d.items.map(s=>s.crop.x+s.crop.w)),dx));dy=Math.max(-Math.min(...d.items.map(s=>s.crop.y)),Math.min(p.source.height-Math.max(...d.items.map(s=>s.crop.y+s.crop.h)),dy));}
    p.onMove(new Map(d.items.map(s=>[s.id,{crop:clampCrop(d.resize?{...s.crop,w:Math.min(p.source.width-s.crop.x,Math.max(1,s.crop.w+dx)),h:Math.min(p.source.height-s.crop.y,Math.max(1,s.crop.h+dy))}:{...s.crop,x:s.crop.x+dx,y:s.crop.y+dy},p.source)}])));
  }
  const chosen=mappedScreens.filter(s=>p.selected.includes(s.id)&&s.source===p.source.id);
  function frameSelection(){if(!chosen.length)return;const x=Math.min(...chosen.map(s=>s.crop.x)),y=Math.min(...chosen.map(s=>s.crop.y)),w=Math.max(...chosen.map(s=>s.crop.x+s.crop.w))-x,h=Math.max(...chosen.map(s=>s.crop.y+s.crop.h))-y;viewport(fitCrop({x,y,w,h},p.source,baseWidth,{w:size.w-80,h:size.h-80}));}
  const unit=p.source.width/width;
  return <div className={`map-host zoomable ${hand||space?'panning':''}`} ref={host} onContextMenu={e=>e.preventDefault()} onPointerDown={e=>{if(e.button===0||panRequested(e))pan(e);}} onPointerMove={moving} onPointerUp={()=>drag.current=null} onPointerCancel={()=>drag.current=null}>
    <div className="map-navigation" onPointerDown={e=>e.stopPropagation()}><button aria-label="Riduci zoom mappa" title="Riduci zoom" onClick={()=>zoom(viewRef.current.zoom/1.25)}><Minus size={13}/></button><span aria-label="Livello zoom mappa">{Math.round(width/p.source.width*100)}%</span><button aria-label="Aumenta zoom mappa" title="Aumenta zoom" onClick={()=>zoom(viewRef.current.zoom*1.25)}><Plus size={13}/></button><i/><button aria-label="Adatta mappa" title="Adatta tutta la sorgente" onClick={()=>viewport(fitView())}><Scan size={14}/></button><button aria-label="Zoom mappa uno a uno" title="Un pixel della sorgente per pixel dello schermo" onClick={()=>zoom(p.source.width/baseRef.current)}>1:1</button><button aria-label="Inquadra ritagli selezionati" title="Inquadra i ritagli selezionati" disabled={!chosen.length} onClick={frameSelection}><Focus size={14}/></button><i/><button className={hand?'active':''} aria-label={hand?'Modifica ritagli':'Sposta vista mappa'} title={hand?'Torna alla modifica dei ritagli':'Mano: trascina la vista'} onClick={()=>setHand(v=>!v)}>{hand?<Hand size={14}/>:<MousePointer2 size={14}/>}</button></div>
    <div className="map-surface" style={{width,height,left:size.w/2+view.x-width/2,top:size.h/2+view.y-height/2}}><span className="origin">0,0</span><canvas ref={canvas}/><svg viewBox={`0 0 ${p.source.width} ${p.source.height}`} aria-label="Mappa dei ritagli della sorgente">
      {mappedScreens.map((s,i)=>s.source!==p.source.id?null:<g key={s.id} opacity={s.enabled?1:.35}>
        <rect data-testid={`crop-${i}`} x={s.crop.x} y={s.crop.y} width={s.crop.w} height={s.crop.h} fill={p.selected.includes(s.id)?`${colors[i%colors.length]}20`:'#00000033'} stroke={colors[i%colors.length]} strokeWidth={p.selected.includes(s.id)?3:1.2} vectorEffect="non-scaling-stroke" onPointerDown={e=>down(e,s)} className="crop-rect"><title>{wallOverrides.has(s.id)?"Superficie unica attiva: modifica da Schermo unico":s.name}</title></rect>
        <text x={s.crop.x+12*unit} y={s.crop.y+22*unit} fill="white" fontSize={11*unit} className="crop-label">{s.name}</text>
        {p.selected.includes(s.id)&&!wallOverrides.has(s.id)&&<rect aria-label={`Ridimensiona ${s.name}`} x={s.crop.x+s.crop.w-7*unit} y={s.crop.y+s.crop.h-7*unit} width={9*unit} height={9*unit} fill={colors[i%colors.length]} onPointerDown={e=>down(e,s,true)} className="resize-handle"/>}
      </g>)}
    </svg><span className="source-dim">{p.source.width} × {p.source.height} px</span></div><span className="map-gesture-hint">Rotella: zoom · Spazio + trascina: sposta vista</span>
  </div>;
}
