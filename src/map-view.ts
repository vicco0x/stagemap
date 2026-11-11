export type MapView={zoom:number;x:number;y:number};
export const fitView=():MapView=>({zoom:1,x:0,y:0});
export const clampZoom=(z:number)=>Math.max(.25,Math.min(64,z));
export function zoomAt(view:MapView,zoom:number,anchor:{x:number;y:number}):MapView{
  const next=clampZoom(zoom),ratio=next/view.zoom;
  return {zoom:next,x:anchor.x-(anchor.x-view.x)*ratio,y:anchor.y-(anchor.y-view.y)*ratio};
}
export function fitCrop(bounds:{x:number;y:number;w:number;h:number},source:{width:number;height:number},baseWidth:number,available:{w:number;h:number}):MapView{
  const baseScale=baseWidth/source.width,zoom=clampZoom(Math.min(available.w/Math.max(1,bounds.w),available.h/Math.max(1,bounds.h))/baseScale);
  return {zoom,x:-(bounds.x+bounds.w/2-source.width/2)*baseScale*zoom,y:-(bounds.y+bounds.h/2-source.height/2)*baseScale*zoom};
}
