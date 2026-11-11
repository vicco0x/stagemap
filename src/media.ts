import type { Source } from './model';
type Feed = { canvas: HTMLCanvasElement; image?: HTMLImageElement; live: boolean; lastDraw: number; retryAt: number };
export class MediaBank {
  feeds = new Map<string, Feed>();
  sync(sources: Source[]) {
    for(const [id,f] of this.feeds)if(!sources.some(s=>s.id===id)){if(f.image)f.image.src='';this.feeds.delete(id);}
    for(const s of sources){if(this.feeds.has(s.id))continue;const canvas=document.createElement('canvas');const scale=Math.min(1,1280/s.width,1280/s.height);canvas.width=Math.max(1,Math.round(s.width*scale));canvas.height=Math.max(1,Math.round(s.height*scale));const f:Feed={canvas,live:s.kind==='demo',lastDraw:0,retryAt:0};
      if(s.kind==='ndi'){const img=new Image();img.src=`/api/stream?source=${encodeURIComponent(s.name)}`;f.image=img;img.onerror=()=>{f.live=false;f.retryAt=performance.now()+2500;};}
      this.feeds.set(s.id,f);
    }
  }
  draw(sources: Source[], time: number) {
    for(const s of sources){const f=this.feeds.get(s.id);if(!f||time-f.lastDraw<40)continue;f.lastDraw=time;const c=f.canvas,ctx=c.getContext('2d')!;const scale=Math.min(1,1280/s.width,1280/s.height),h=Math.max(1,Math.round(s.height*scale)),cw=Math.max(1,Math.round(s.width*scale));if(c.height!==h)c.height=h;if(c.width!==cw)c.width=cw;
      if(s.kind==='ndi'){if(f.image&&f.retryAt&&time>f.retryAt){f.retryAt=0;f.image.src=`/api/stream?source=${encodeURIComponent(s.name)}&retry=${Date.now()}`;}if(f.image?.naturalWidth){ctx.drawImage(f.image,0,0,c.width,c.height);f.live=true;}continue;}
      const w=c.width;ctx.fillStyle='#101525';ctx.fillRect(0,0,w,h);
      const g=ctx.createLinearGradient(0,h,w,0);g.addColorStop(0,'#eb612f');g.addColorStop(.42,'#faad55');g.addColorStop(.6,'#9884c9');g.addColorStop(1,'#275b91');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
      ctx.save();ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip();
      for(let i=0;i<15;i++){ctx.beginPath();for(let x=-20;x<=w+20;x+=8){const y=h*.5+Math.sin(x/w*5.5+time*.00028+i*.16)*h*.22+(i-7)*22;x===-20?ctx.moveTo(x,y):ctx.lineTo(x,y);}ctx.lineWidth=9;ctx.strokeStyle=`rgba(18,23,42,${.35+i*.022})`;ctx.stroke();}ctx.restore();
      ctx.strokeStyle='#ffffff28';ctx.lineWidth=1;for(let x=0;x<=w;x+=w/12){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke();}for(let y=0;y<=h;y+=h/6){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
      ctx.fillStyle='#fff';ctx.font='600 19px ui-monospace, monospace';ctx.fillText('STAGEMAP / TEST SIGNAL',24,36);ctx.font='14px ui-monospace, monospace';ctx.fillText(`${s.width} × ${s.height}     •     PATTERN DI PROVA`,24,h-25);
      for(let i=0;i<3;i++){ctx.fillStyle='#ffffffba';ctx.font='500 56px ui-monospace, monospace';ctx.fillText(`0${i+1}`,w*(i+.5)/3-34,h*.52);}
    }
  }
  canvas(id: string) { return this.feeds.get(id)?.canvas; }
  dispose(){for(const f of this.feeds.values())if(f.image)f.image.src='';this.feeds.clear();}
}
