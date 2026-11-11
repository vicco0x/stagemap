import {wallUVs} from './wall-mapping';
import {useEffect,useRef} from 'react';
import {ArrowLeft,ArrowRight,ArrowUp,ArrowDown,Plus,Minus} from 'lucide-react';
import {translateCamera,navigationSpeed,type CameraDirection} from './camera-navigation';
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import type {Project,Screen,StageObject} from './model';
import {colors} from './model';
import type {MediaBank} from './media';
import {createObjectModel,disposeObjectTree} from './object-meshes';
type Props={project:Project; selected:string[]; media:MediaBank; move:boolean; snap:number; navigation:'orbit'|'pan'; view:'perspective'|'front'; reset:number; focus:number; onSelect:(id:string,shift:boolean)=>void; onMove:(updates:Map<string,Partial<Screen>>)=>void; onObjectMove:(updates:Map<string,Partial<StageObject>>)=>void; onGesture:()=>void};
export default function Stage(props:Props){
  const host=useRef<HTMLDivElement>(null),latest=useRef(props);latest.current=props;
  const api=useRef<{rebuild:()=>void;setView:()=>void;focusSelection:()=>void;nudge:(direction:CameraDirection)=>void;navigation:()=>void}|undefined>(undefined);
  useEffect(()=>{
    const el=host.current!;let renderer:THREE.WebGLRenderer;
    try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});}catch{el.textContent='Il browser non riesce ad avviare la vista 3D. Attiva l’accelerazione grafica.';return;}
    renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));renderer.setClearColor('#181b1e');el.appendChild(renderer.domElement);
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    const scene=new THREE.Scene();scene.fog=new THREE.Fog('#181b1e',25,65);
    const camera=new THREE.PerspectiveCamera(39,1,.05,200);camera.position.set(6,4.2,12);
    const controls=new OrbitControls(camera,renderer.domElement);controls.target.set(0,1.5,0);controls.enableDamping=true;controls.minDistance=.15;controls.maxDistance=200;controls.maxPolarAngle=Math.PI-.001;controls.enablePan=true;controls.screenSpacePanning=true;controls.zoomToCursor=true;controls.panSpeed=1.1;controls.mouseButtons.MIDDLE=THREE.MOUSE.PAN;
    const grid=new THREE.GridHelper(60,60,'#454d55','#2b3137');scene.add(grid);
    scene.add(new THREE.HemisphereLight('#d8e6ff','#25272a',3));
    const light=new THREE.DirectionalLight('#edf0ff',3);light.position.set(3,8,6);light.castShadow=true;light.shadow.mapSize.set(1024,1024);Object.assign(light.shadow.camera,{left:-10,right:10,top:10,bottom:-10,near:.5,far:35});light.shadow.bias=-.0003;scene.add(light);
    const floor=new THREE.Mesh(new THREE.PlaneGeometry(150,150),new THREE.MeshStandardMaterial({color:'#16191c',roughness:1}));floor.rotation.x=-Math.PI/2;floor.position.y=-.02;floor.receiveShadow=true;scene.add(floor);
    const screens=new THREE.Group();scene.add(screens);const textures=new Map<string,THREE.CanvasTexture>();
    const objects=new THREE.Group();scene.add(objects);
    const objectEntries=new Map<string,{root:THREE.Group;signature:string;outline:THREE.LineSegments}>();
    const syncObjects=()=>{
      const p=latest.current;
      for(const [id,e] of objectEntries)if(!(p.project.objects??[]).some(o=>o.id===id)){objects.remove(e.root);disposeObjectTree(e.root);objectEntries.delete(id);}
      for(const o of p.project.objects??[]){
        const signature=JSON.stringify([o.kind,o.width,o.height,o.depth,o.color]);let entry=objectEntries.get(o.id);
        if(entry&&entry.signature!==signature){objects.remove(entry.root);disposeObjectTree(entry.root);objectEntries.delete(o.id);entry=undefined;}
        if(!entry){
          const root=new THREE.Group();root.add(createObjectModel(o));root.traverse(child=>child.userData={id:o.id,object:true});
          const outline=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(o.width+.012,o.height+.012,o.depth+.012)),new THREE.LineBasicMaterial({color:'#f3b16e',depthTest:false,transparent:true,opacity:.85}));outline.renderOrder=10;root.add(outline);
          entry={root,signature,outline};objectEntries.set(o.id,entry);objects.add(root);
        }
        entry.root.visible=o.enabled;entry.root.position.set(o.x,o.y,o.z);entry.root.rotation.set(THREE.MathUtils.degToRad(o.pitch),THREE.MathUtils.degToRad(o.yaw),THREE.MathUtils.degToRad(o.roll),'YXZ');entry.outline.visible=p.selected.includes(o.id);
      }
    };
    const disposeScreens=()=>{screens.traverse(o=>{if(o instanceof THREE.Mesh||o instanceof THREE.LineSegments){o.geometry.dispose();const mats=Array.isArray(o.material)?o.material:[o.material];mats.forEach(m=>m.dispose());}});screens.clear();};
    const rebuild=()=>{
      disposeScreens();const {project,selected,media}=latest.current;
      syncObjects();
      for(const [id,t] of textures)if(!project.sources.some(s=>s.id===id)){t.dispose();textures.delete(id);}
      for(const source of project.sources){const c=media.canvas(source.id);if(c&&!textures.has(source.id)){const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.minFilter=THREE.LinearFilter;t.magFilter=THREE.LinearFilter;textures.set(source.id,t);}}
      const wallByScreen=new Map<string,{source:string;uv:number[];clip:{minX:number;maxX:number;minY:number;maxY:number}}>();
      for(const mapping of project.wallMappings??[])if(mapping.enabled)try{const result=wallUVs(project,mapping);result.uv.forEach((uv,id)=>wallByScreen.set(id,{source:mapping.source,uv,clip:result.clip}));}catch{/* Invalidated geometry falls back to individual mapping until repaired. */}
      project.screens.forEach((s,i)=>{
        if(!s.enabled)return;const wall=wallByScreen.get(s.id);const src=project.sources.find(x=>x.id===(wall?.source??s.source));if(!src)return;
        const g=new THREE.Group();g.userData.id=s.id;g.position.set(s.x,s.y,s.z);g.rotation.set(THREE.MathUtils.degToRad(s.pitch),THREE.MathUtils.degToRad(s.yaw),THREE.MathUtils.degToRad(s.roll),'YXZ');
        const box=new THREE.Mesh(new THREE.BoxGeometry(s.width+.035,s.height+.035,.10),new THREE.MeshStandardMaterial({color:'#252a2d',roughness:.85}));box.userData.id=s.id;g.add(box);
        const geo=new THREE.PlaneGeometry(s.width,s.height);const uv=geo.getAttribute('uv');for(let v=0;v<uv.count;v++){uv.setXY(v,wall?wall.uv[v*2]:(s.crop.x+uv.getX(v)*s.crop.w)/src.width,wall?wall.uv[v*2+1]:1-(s.crop.y+(1-uv.getY(v))*s.crop.h)/src.height);}
        const panel=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({map:textures.get(wall?.source??s.source),color:textures.has(wall?.source??s.source)?'#ffffff':'#141619',toneMapped:false}));if(wall){const c=wall.clip;const m=panel.material as THREE.MeshBasicMaterial;m.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`if(vMapUv.x < ${c.minX.toFixed(9)} || vMapUv.x > ${c.maxX.toFixed(9)} || vMapUv.y < ${c.minY.toFixed(9)} || vMapUv.y > ${c.maxY.toFixed(9)}) { diffuseColor=vec4(0.,0.,0.,1.); } else {
#include <map_fragment>
}`);};m.customProgramCacheKey=()=>JSON.stringify(c);}
        panel.position.z=.056;panel.userData.id=s.id;g.add(panel);
        if(selected.includes(s.id)){const edges=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(s.width+.06,s.height+.06)),new THREE.LineBasicMaterial({color:colors[i%colors.length]}));edges.position.z=.062;g.add(edges);}
        screens.add(g);
      });
    };
    const setView=()=>{if(latest.current.view==='front'){camera.position.set(0,1.5,14);}else{camera.position.set(6,4.2,12);}controls.target.set(0,1.5,0);controls.update();};
    const focusSelection=()=>{scene.updateMatrixWorld(true);const bounds=new THREE.Box3();const ids=latest.current.selected;for(const root of [...screens.children,...objects.children])if(root.visible&&ids.includes(root.userData.id))bounds.expandByObject(root);if(bounds.isEmpty())return;const center=bounds.getCenter(new THREE.Vector3()),size=bounds.getSize(new THREE.Vector3());const direction=camera.position.clone().sub(controls.target).normalize();const radius=size.length()/2,distance=Math.max(.35,radius/Math.sin(THREE.MathUtils.degToRad(camera.fov/2))*1.25);camera.position.copy(center).addScaledVector(direction,distance);controls.target.copy(center);controls.update();};
    let space=false;const keys=new Set<string>();
    const navigation=()=>{controls.mouseButtons.LEFT=latest.current.navigation==='pan'||space?THREE.MOUSE.PAN:THREE.MOUSE.ROTATE;};
    const nudge=(direction:CameraDirection)=>{controls.update();translateCamera(camera,controls.target,direction,navigationSpeed(camera.position.distanceTo(controls.target))*.2);controls.update();};
    const keyDirections:Record<string,CameraDirection>={KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',KeyW:'forward',ArrowUp:'forward',KeyS:'back',ArrowDown:'back',KeyQ:'down',KeyE:'up'};
    const keyDown=(e:KeyboardEvent)=>{if((e.target as HTMLElement).closest('input,textarea,select,[contenteditable],.modal-backdrop'))return;const focused=el.contains(document.activeElement);if(e.code==='Space'&&(focused||el.matches(':hover'))){e.preventDefault();space=true;navigation();return;}if(!focused||e.metaKey||e.ctrlKey||e.altKey)return;if(keyDirections[e.code]||e.code==='ShiftLeft'||e.code==='ShiftRight'){e.preventDefault();keys.add(e.code);}};
    const keyUp=(e:KeyboardEvent)=>{keys.delete(e.code);if(e.code==='Space'){space=false;navigation();}};
    const blur=()=>{keys.clear();space=false;navigation();};
    renderer.domElement.tabIndex=0;renderer.domElement.setAttribute('aria-label','Navigazione del palco 3D');
    const focusCanvas=()=>renderer.domElement.focus({preventScroll:true});
    renderer.domElement.addEventListener('pointerdown',focusCanvas,true);window.addEventListener('keydown',keyDown);window.addEventListener('keyup',keyUp);window.addEventListener('blur',blur);renderer.domElement.addEventListener('blur',blur);
    api.current={rebuild,setView,focusSelection,nudge,navigation};navigation();rebuild();
    const ro=new ResizeObserver(()=>{const {width,height}=el.getBoundingClientRect();renderer.setSize(width,height);camera.aspect=width/Math.max(1,height);camera.updateProjectionMatrix();});ro.observe(el);
    const ray=new THREE.Raycaster(),pointer=new THREE.Vector2();
    const updateRay=(e:PointerEvent)=>{const rect=el.getBoundingClientRect();pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);ray.setFromCamera(pointer,camera);};
    let drag:{plane:THREE.Plane;start:THREE.Vector3;screens:Screen[];objects:StageObject[]}|null=null;
    const hierarchyVisible=(object:THREE.Object3D)=>{for(let o:THREE.Object3D|null=object;o;o=o.parent)if(!o.visible)return false;return true;};
    const down=(e:PointerEvent)=>{if(e.button!==0||space||latest.current.navigation==='pan'||e.ctrlKey||e.metaKey)return;updateRay(e);const hit=ray.intersectObjects([...screens.children,...objects.children],true).find(o=>o.object.userData.id&&hierarchyVisible(o.object));if(!hit)return;const id=hit.object.userData.id as string;const p=latest.current;const ids=p.selected.includes(id)?p.selected:[id];if(e.shiftKey||!p.selected.includes(id))p.onSelect(id,e.shiftKey);
      if(p.move&&!e.shiftKey&&!p.project.screens.find(s=>s.id===id)?.locked){e.stopImmediatePropagation();controls.enabled=false;p.onGesture();const item=(p.project.objects??[]).find(x=>x.id===id),s=p.project.screens.find(x=>x.id===id);if(!item&&!s)return;const plane=item?new THREE.Plane(new THREE.Vector3(0,1,0),-item.y):new THREE.Plane(new THREE.Vector3(0,0,1),-s!.z);const point=new THREE.Vector3();if(ray.ray.intersectPlane(plane,point)){drag={plane,start:point.clone(),screens:item?[]:p.project.screens.filter(s=>ids.includes(s.id)&&!s.locked),objects:item?(p.project.objects??[]).filter(o=>ids.includes(o.id)):[]};renderer.domElement.setPointerCapture(e.pointerId);}}
    };
    const moving=(e:PointerEvent)=>{if(!drag)return;updateRay(e);const point=new THREE.Vector3();if(ray.ray.intersectPlane(drag.plane,point)){const delta=point.sub(drag.start);const snap=latest.current.snap;if(snap>0){delta.x=Math.round(delta.x/snap)*snap;delta.y=Math.round(delta.y/snap)*snap;delta.z=Math.round(delta.z/snap)*snap;}if(drag.objects.length)latest.current.onObjectMove(new Map(drag.objects.map(o=>[o.id,{x:Math.round((o.x+delta.x)*1000)/1000,z:Math.round((o.z+delta.z)*1000)/1000}])));else latest.current.onMove(new Map(drag.screens.map(s=>[s.id,{x:Math.round((s.x+delta.x)*1000)/1000,y:Math.round((s.y+delta.y)*1000)/1000}])));}};
    const up=()=>{drag=null;controls.enabled=true;};
    const capture=(event:Event)=>{
      const resolve=(event as CustomEvent<{resolve:(data:string)=>void}>).detail.resolve;
      controls.update();renderer.render(scene,camera);
      const original=renderer.domElement,copy=document.createElement('canvas'),scale=Math.min(1,1440/original.width,900/original.height);
      copy.width=Math.max(1,Math.round(original.width*scale));copy.height=Math.max(1,Math.round(original.height*scale));copy.getContext('2d')!.drawImage(original,0,0,copy.width,copy.height);resolve(copy.toDataURL('image/png'));
    };
    window.addEventListener('stagemap:capture',capture);
    renderer.domElement.addEventListener('pointerdown',down,true);renderer.domElement.addEventListener('pointermove',moving);renderer.domElement.addEventListener('pointerup',up);renderer.domElement.addEventListener('pointercancel',up);
    let previousTime=0;let raf=0;const render=(time:number)=>{const dt=Math.min(.05,Math.max(0,(time-previousTime)/1000));previousTime=time;
      if(keys.size&&document.activeElement===renderer.domElement){const amount=navigationSpeed(camera.position.distanceTo(controls.target))*dt*(keys.has('ShiftLeft')||keys.has('ShiftRight')?3:1);for(const key of keys){const direction=keyDirections[key];if(direction)translateCamera(camera,controls.target,direction,amount);}}
      const p=latest.current;p.media.draw(p.project.sources,time);textures.forEach(t=>t.needsUpdate=true);controls.update();renderer.render(scene,camera);raf=requestAnimationFrame(render);};raf=requestAnimationFrame(render);
    return()=>{window.removeEventListener('keydown',keyDown);window.removeEventListener('keyup',keyUp);window.removeEventListener('blur',blur);window.removeEventListener('stagemap:capture',capture);cancelAnimationFrame(raf);ro.disconnect();controls.dispose();disposeScreens();disposeObjectTree(objects);objectEntries.clear();textures.forEach(t=>t.dispose());grid.geometry.dispose();(grid.material as THREE.Material).dispose();floor.geometry.dispose();(floor.material as THREE.Material).dispose();light.shadow.map?.dispose();renderer.dispose();renderer.domElement.remove();api.current=undefined;};
  },[]);
  useEffect(()=>{api.current?.rebuild();},[props.project,props.selected,props.media]);
  useEffect(()=>{api.current?.setView();},[props.view,props.reset]);
  useEffect(()=>{if(props.focus)api.current?.focusSelection();},[props.focus]);
  useEffect(()=>{api.current?.navigation();},[props.navigation]);
  return <><div className={`stage-canvas ${props.move?'moving':''} ${props.navigation==='pan'?'camera-panning':''}`} ref={host} aria-label="Anteprima tridimensionale del palco"/><div className="camera-navigation" aria-label="Spostamento camera"><button aria-label="Camera a sinistra" title="Sinistra · A" onClick={()=>api.current?.nudge('left')}><ArrowLeft size={13}/></button><button aria-label="Camera a destra" title="Destra · D" onClick={()=>api.current?.nudge('right')}><ArrowRight size={13}/></button><button aria-label="Alza camera" title="Su · E" onClick={()=>api.current?.nudge('up')}><ArrowUp size={13}/></button><button aria-label="Abbassa camera" title="Giù · Q" onClick={()=>api.current?.nudge('down')}><ArrowDown size={13}/></button><button aria-label="Avanza camera" title="Avanti · W" onClick={()=>api.current?.nudge('forward')}><Plus size={13}/></button><button aria-label="Arretra camera" title="Indietro · S" onClick={()=>api.current?.nudge('back')}><Minus size={13}/></button></div></>;
}
