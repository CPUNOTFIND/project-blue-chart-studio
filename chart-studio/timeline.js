import {stageItems,paintEvents,eventLabels,eventDown} from './event-track.js';
import {TYPES,SCENES,beatToTime,timeToBeat,snapTime,makeNote,duration} from './model.js';
const COLORS=['#088ca9','#cd548f'];
export class Timeline{
 constructor(canvas,api){this.canvas=canvas;this.c=canvas.getContext('2d');this.api=api;this.scale=100;this.left=-3;this.tool='select';this.selected=new Set();this.rects=[];this.head=document.getElementById('playhead');this.tiles=new Map();
 this.ro=new ResizeObserver(()=>{this.w=canvas.getBoundingClientRect().width;this.draw();});this.ro.observe(canvas);canvas.onpointerdown=e=>this.down(e);canvas.onpointermove=e=>{if(this.drag&&e.pointerId===this.pointer)this.pending=e;};
 canvas.onpointerup=e=>this.up(e);
 canvas.onpointercancel=canvas.onlostpointercapture=e=>this.up(e,true);canvas.oncontextmenu=e=>e.preventDefault();canvas.addEventListener('wheel',e=>{e.preventDefault();if(e.shiftKey||Math.abs(e.deltaX)>Math.abs(e.deltaY)){this.api.stopFollowing();this.left+=(e.deltaX||e.deltaY)/this.scale;this.clamp();}else this.zoom(Math.exp(-e.deltaY*.0015),this.point(e).x);this.draw();},{passive:false});}
 point(e){const r=this.canvas.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top};}
 get width(){return this.w??this.canvas.getBoundingClientRect().width;}
 time(x){return this.left+(x-72)/this.scale;}
 x(time){return 72+(time-this.left)*this.scale;}
 clamp(){this.left=Math.max(-this.api.project().leadIn,Math.min(this.api.length()-.1,this.left));}
 zoom(factor,anchor=this.width/2){const t=this.time(anchor);this.scale=Math.max(15,Math.min(1400,this.scale*factor));this.left=t-(anchor-72)/this.scale;this.clamp();this.api.zoom?.(this.scale);this.draw();}
 seekVisible(time){if(time<this.left||this.x(time)>this.width-50){this.left=time-(this.width-72)*.25/this.scale;this.clamp();}}
 follow(t,dt=0){
  const span=(this.width-72)/this.scale;
  if(span<=0||this.drag)return;
  // At the start leave the timeline fixed. Later pin the playhead without turning pages.
  const goal=Math.max(-this.api.project().leadIn,t-span*.44);
  if(t<this.left||t>this.left+span||!dt){this.left=goal;return;}
  // Ease back from a scrub without pulling the ruler away on pointer-up.
  if(goal>this.left)this.left+=Math.min(goal-this.left,dt*(2+7*(goal-this.left)));
 }
 pick(pos,time,lane,e){
  let hit=null,best=Infinity;
  for(const r of this.rects){
   const n=r.note,dx=Math.abs(this.x(n.time)-pos.x);
   const both=n.type==='dual'||n.type==='burst';
   const covers=both||n.lane===lane;
   const same=Math.abs(n.time-time)<.001;
   const conflict=same&&(covers||this.tool==='dual'||this.tool==='burst');
   const inside=pos.y>=r.y-2&&pos.y<=r.y+r.h+2;
   const head=(inside||n.type==='dual')&&dx<=10;
   const body=inside&&pos.x>=r.x&&pos.x<=r.x+r.w;
   if(!head&&!body&&!(e.button===0&&this.tool!=='select'&&conflict))continue;
   if(n.end&&e.altKey&&e.button===0&&['tap','dual','hammer'].includes(this.tool)&&time>n.time+.001&&time<n.end)continue;
   const score=head?dx:conflict?12:30+dx;
   if(score<=best){best=score;hit=r;}
  }
  return hit;
 }
 down(e){
  if(e.button>2||this.drag)return;
  this.pointer=e.pointerId;this.canvas.focus({preventScroll:true});e.preventDefault();
  const pos=this.point(e),p=this.api.project(),raw=this.time(pos.x),time=Math.max(-p.leadIn,Math.min(this.api.length(),raw));
  if(pos.x<72)return;
  if(e.button!==2)this.canvas.setPointerCapture(e.pointerId);
  if(e.button===1){this.api.stopFollowing();this.drag={kind:'pan',x:pos.x,left:this.left};return;}
  if(pos.y>=213&&eventDown(this,e,pos))return;
  if(pos.y<98||pos.y>211){if(e.button===0){this.drag={kind:'seek'};this.api.scrub(time);}return;}
  const lane=pos.y<154?1:0,snapped=Math.max(0,snapTime(p,time,this.api.snap()));
  let hit=this.pick(pos,snapped,lane,e);
  if(e.button===2){
   if(hit){this.api.before();p.notes=p.notes.filter(n=>n.id!==hit.id);this.selected.delete(hit.id);this.api.changed();}
   return;
  }
  // Snapping can land on a head outside the current painted hit boxes.
  if(!hit&&this.tool!=='select')hit=p.notes.find(n=>Math.abs(snapped-n.time)<.001&&(n.lane===lane||['dual','burst'].includes(n.type)||['dual','burst'].includes(this.tool)));
  if(this.tool==='select'||hit){if(hit){if(e.shiftKey){if(this.selected.has(hit.id))this.selected.delete(hit.id);else this.selected.add(hit.id);}else if(this.tool!=='select'||!this.selected.has(hit.id))this.selected=new Set([hit.id]);const n=p.notes.find(n=>n.id===hit.id),targets=p.notes.filter(n=>this.selected.has(n.id));this.drag={kind:n?.end&&Math.abs(pos.x-this.x(n.end))<12?'end':n?.until&&Math.abs(pos.x-this.x(n.until))<12?'until':'move',x:pos.x,time:raw,targets,original:targets.map(n=>({...n})),minTime:targets.reduce((t,n)=>Math.min(t,n.time),Infinity),changed:false};}else{if(!e.shiftKey)this.selected.clear();this.drag={kind:'box',x:pos.x,y:pos.y,tx:pos.x,ty:pos.y,base:new Set(this.selected)};}this.api.selection();}else{if(p.notes.length>=100000){this.api.limit();return;}this.api.before();const n=makeNote(this.tool,lane,time,p,this.api.snap());p.notes.push(n);this.selected=new Set([n.id]);this.drag={kind:'create',note:n,start:n.time,x:pos.x};this.api.selection();}this.draw();}
 move(e){if(!this.drag)return;const pos=this.point(e),d=this.drag,p=this.api.project(),div=this.api.snap();
 if(d.kind==='event'){
  if(Math.abs(pos.x-d.x)<3)d.time=d.item.time;else d.time=Math.min(14400,Math.max(0,snapTime(p,d.item.time+(pos.x-d.x)/this.scale,div)));
  this.draw();return;
 }
 if(d.kind==='pan'){this.left=d.left-(pos.x-d.x)/this.scale;this.clamp();}else if(d.kind==='seek')this.api.scrub(this.time(pos.x));else if(d.kind==='box'){d.tx=pos.x;d.ty=pos.y;const x=Math.min(d.x,d.tx),y=Math.min(d.y,d.ty),r=Math.max(d.x,d.tx),b=Math.max(d.y,d.ty);const next=new Set([...d.base,...this.rects.filter(n=>n.x+n.w>=x&&n.x<=r&&n.y+n.h>=y&&n.y<=b).map(n=>n.id)]);if(next.size!==this.selected.size||[...next].some(id=>!this.selected.has(id))){this.selected=next;this.api.selection();}}else if(d.kind==='create'){const n=d.note;if(n.type==='hold'||n.type==='burst'){if(Math.abs(pos.x-d.x)<2)return;const end=Math.max(n.time+.03,snapTime(p,this.time(pos.x),div));if(n.type==='hold')n.end=end;else n.until=end;}}else if(d.original.length){if(Math.abs(pos.x-d.x)<2&&!d.changed)return;if(!d.changed){this.api.before();d.changed=true;}let delta=snapTime(p,d.original[0].time+(pos.x-d.x)/this.scale,div)-d.original[0].time;if(d.kind==='move')delta=Math.max(delta,-d.minTime);
 if(d.kind==='move'&&d.delta===delta)return;
 d.delta=delta;
 for(let i=0;i<d.original.length;i++){const old=d.original[i],n=d.targets[i];if(d.kind==='move'){n.time=old.time+delta;if(old.end)n.end=old.end+delta;if(old.until)n.until=old.until+delta;}else if(old[d.kind]!=null){n[d.kind]=Math.max(n.time+.03,snapTime(p,old[d.kind]+(pos.x-d.x)/this.scale,div));}}}if(d.kind!=='seek')this.draw();}
 up(e,cancel=false){
  const d=this.drag;if(!d||e.pointerId!==this.pointer)return;
  if(!cancel&&(d.kind!=='create'||Math.abs(this.point(e).x-d.x)>=2))this.move(e);else if(this.pending)this.move(this.pending);
  this.pending=null;this.drag=null;
  if(d.kind==='event'){if(!cancel)this.api.event(d,'edit');}
  else if(d.kind==='seek')this.api.drop();
  else if(d.kind==='create'||d.changed)this.api.changed();
  else if(d.kind!=='pan')this.api.selection();
  if(d.kind!=='seek')this.draw();
 }
 flush(){
  if(this.pending){const e=this.pending;this.pending=null;this.move(e);}
 }
 draw(){this.dirty=true;}
 present(time){
  const px=this.x(time);
  if(px!==this.lastX||this.dirty){
   this.head.hidden=px<72||px>this.width;this.head.style.transform='translateX('+px+'px)';this.lastX=px;
  }
  if(this.dirty||this.paintedLeft===undefined||Math.abs(this.left-this.paintedLeft)*this.scale*Math.min(2,devicePixelRatio||1)>=.75||this.selection!==this.selected){
   this.dirty=false;this.paintedLeft=this.left;this.selection=this.selected;this.paint();
  }
 }
 paintNotes(p){
  if(this.listRevision!==this.api.revision()||this.count!==p.notes.length){
   this.listRevision=this.api.revision();this.count=p.notes.length;
   this.sorted=[...p.notes].sort((a,b)=>a.time-b.time);
   this.longest=this.sorted.reduce((m,n)=>Math.max(m,(n.end??n.until??n.time)-n.time),0);
   this.stageItems=stageItems(p);
  }
  if(this.drag?.original||this.drag?.kind==='create')return p.notes;
  let lo=0,hi=this.sorted.length;
  const start=this.left-this.longest-22/this.scale,end=this.time(this.width+22);
  while(lo<hi){const m=(lo+hi)>>>1;if(this.sorted[m].time<start)lo=m+1;else hi=m;}
  let last=lo;while(last<this.sorted.length&&this.sorted[last].time<=end)last++;
  return this.sorted.slice(lo,last);
 }
 paint(){const p=this.api.project(),canvas=this.canvas,w=this.width;if(!w)return;const h=298,dpr=Math.min(2,devicePixelRatio||1);if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}const zero=this.x(0);
 const dark=this.dark;
 // Incrementally recycle short waveform strips. A pan no longer rebuilds
 // the full viewport and overscan together every few seconds.
 const snap=this.api.snap(),key=[this.scale,snap,dpr,dark,w].join('|');
 if(this.gridKey!==key||this.waveRevision!==this.api.revision()){
  const content=JSON.stringify([p.tempos,p.beatOffset,p.beatsPerBar,p.tracks.map(t=>[t.id,t.offset,t.muted])]);
  if(key!==this.gridKey||this.waveContent!==content||this.waveProject!==p)this.tiles.clear();
  this.waveRevision=this.api.revision();this.gridKey=key;this.waveContent=content;this.waveProject=p;
 }
 const c=this.c;c.setTransform(1,0,0,1,0,0);
 const tileWidth=Math.round(384*dpr),left=Math.round(this.left*this.scale*dpr),gutter=Math.round(72*dpr);
 const firstTile=Math.floor(left/tileWidth),lastTile=Math.floor((left+canvas.width-gutter-1)/tileWidth);
 const pool=[];
 for(const [id,grid] of this.tiles)if(id<firstTile-1||id>lastTile+1){pool.push(grid);this.tiles.delete(id);}
 for(let id=firstTile;id<=lastTile;id++){
  let grid=this.tiles.get(id);
  if(!grid){
   grid=pool.pop()??document.createElement('canvas');this.tiles.set(id,grid);
   const w=(tileWidth+gutter*2)/dpr,gridLeft=(id*tileWidth-gutter)/(dpr*this.scale);
   const gridTime=x=>gridLeft+(x-72)/this.scale,gridX=t=>72+(t-gridLeft)*this.scale,zero=gridX(0);
   if(grid.width!==tileWidth+gutter*2)grid.width=tileWidth+gutter*2;
   if(grid.height!==canvas.height)grid.height=canvas.height;
  const c=grid.getContext('2d');
 c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h);c.fillStyle=(dark?'#121e2c':'#f8fdff');c.fillRect(0,0,w,h);c.fillStyle=(dark?'#223449':'#e3eff5');c.fillRect(72,0,w,32);c.fillStyle=(dark?'#382638':'#fcebf4');c.fillRect(72,98,w,56);c.fillStyle=(dark?'#123342':'#e5f5fa');c.fillRect(72,154,w,57);c.save();c.beginPath();c.rect(72,0,w-72,h);c.clip();if(zero>72){c.fillStyle='#6b80992b';c.fillRect(72,0,zero-72,211);c.fillStyle=(dark?'#b3cadf':'#496d81');c.font='11px sans-serif';}const first=Math.floor(timeToBeat(p,gridLeft)),last=Math.ceil(timeToBeat(p,gridTime(w)));let step=1/this.api.snap();if(!Number.isFinite(step))step=1;while(beatToTime(p,first+step)-beatToTime(p,first)<9/this.scale)step*=2;for(let b=Math.floor(first/step)*step;b<=last;b+=step){const t=beatToTime(p,b),x=gridX(t),whole=Math.abs(b-Math.round(b))<.0001,bar=whole&&Math.round(b)%p.beatsPerBar===0;c.strokeStyle=bar?(dark?'#597690':'#8aafc3'):whole?(dark?'#40546b':'#bed3de'):(dark?'#2a4054':'#dfebf1');c.lineWidth=bar?1.4:1;c.beginPath();c.moveTo(x,0);c.lineTo(x,h);c.stroke();if(bar){c.fillStyle=(dark?'#b9e0ef':'#375d74');c.font='bold 11px Consolas,monospace';c.fillText(`${Math.round(b)/p.beatsPerBar+1}`,x+4,14);c.font='9px Consolas,monospace';c.fillStyle=(dark?'#a5bed3':'#527181');c.fillText(t.toFixed(2)+'s',x+4,27);}}
 const tracks=p.tracks;for(let i=0;i<tracks.length;i++){const t=tracks[i],peak=this.api.peaks(t.id);if(!peak)continue;const mid=34+(i+.5)*62/Math.max(1,tracks.length),amp=Math.max(3,27/tracks.length);c.strokeStyle=t.muted?'#aab8c1':['#4a9bb4','#9761aa','#379c86'][i%3];c.lineWidth=1;c.globalAlpha=t.muted?.3:.85;c.beginPath();for(let x=72;x<w;x++){const a=gridTime(x)-t.offset,b=gridTime(x+1)-t.offset;if(b<0||a>peak.duration)continue;const l=Math.max(0,Math.floor(a/peak.duration*peak.data.length)),r=Math.min(peak.data.length,Math.ceil(b/peak.duration*peak.data.length));let v=0;for(let j=l;j<r;j++)v=Math.max(v,peak.data[j]);c.moveTo(x,mid-v*amp);c.lineTo(x,mid+v*amp);}c.stroke();c.globalAlpha=1;}

  c.restore();
 }
 c.drawImage(grid,2*gutter,0,tileWidth,canvas.height,gutter+id*tileWidth-left,0,tileWidth,canvas.height);
 }
 c.fillStyle=dark?'#121e2c':'#f8fdff';c.fillRect(0,0,gutter,canvas.height);
 c.setTransform(dpr,0,0,dpr,0,0);this.rects=[];c.save();c.beginPath();c.rect(72,0,w-72,h);c.clip();
 for(const n of this.paintNotes(p)){const y=n.type==='burst'?131:n.lane?111:168,x=this.x(n.time),end=n.end??n.until??n.time,ex=this.x(end),width=Math.max(n.type==='dual'?19:16,ex-x+(n.end||n.until?14:0));if(ex<60||x>w+20)continue;const selected=this.selected.has(n.id);c.fillStyle=n.type==='gear'?'#667b91':n.type==='heal'?'#4aaf87':n.type==='burst'?'#9962c0':COLORS[n.lane];c.strokeStyle=selected?'#f09e27':'#fff';c.lineWidth=selected?3:1.5;c.beginPath();c.roundRect(x-8,y,width,28,7);c.fill();c.stroke();c.fillStyle='#fff';c.font='bold 10px sans-serif';c.fillText(n.type==='tap'?'●':n.type==='hold'?'H':n.type==='dual'?'↕':n.type==='burst'?`×${n.target}`:n.type==='gear'?'✶':n.type==='hammer'?'T':'+',x-4,y+18);if(n.type==='dual'){const other=n.lane?168:111;c.fillStyle=COLORS[1-n.lane];c.beginPath();c.roundRect(x-8,other,width,28,7);c.fill();c.stroke();c.fillStyle='#fff';c.fillText('↕',x-4,other+18);this.rects.push({id:n.id,note:n,x:x-8,y:other,w:width,h:28});c.strokeStyle='#cd548f';c.lineWidth=3;c.beginPath();c.moveTo(x+1,139);c.lineTo(x+1,169);c.stroke();}if(width>28){c.fillStyle='#ffffffaa';c.fillRect(ex-5,y+4,3,20);}this.rects.push({id:n.id,note:n,x:x-8,y,w:width,h:28});}
 paintEvents(this,c,p,w);
 if(zero>72){c.fillStyle=dark?'#b3cadf':'#496d81';c.font='11px sans-serif';c.fillText('开场准备',Math.max(80,zero-74),53);}
 const start=this.x(p.chartStart);c.setLineDash([4,4]);c.strokeStyle='#318f6f';c.lineWidth=1.5;c.beginPath();c.moveTo(start,32);c.lineTo(start,211);c.stroke();c.setLineDash([]);c.fillStyle=(dark?'#69e6b9':'#217552');c.font='bold 10px sans-serif';c.fillText('谱面起始',start+4,88);if(zero>=72){c.strokeStyle=(dark?'#8bb6d3':'#37667e');c.lineWidth=2;c.beginPath();c.moveTo(zero,0);c.lineTo(zero,211);c.stroke();}if(this.drag?.kind==='box'){const d=this.drag;c.fillStyle='#009ada22';c.strokeStyle='#1189bb';c.fillRect(d.x,d.y,d.tx-d.x,d.ty-d.y);c.strokeRect(d.x,d.y,d.tx-d.x,d.ty-d.y);}c.restore();c.fillStyle=(dark?'#1b2b3c':'#f0f7fb');c.fillRect(0,0,71,h);c.fillStyle=(dark?'#a5bed3':'#527181');c.font='11px sans-serif';c.fillText('小节 / 秒',9,21);c.fillText('音频波形',9,65);c.fillStyle=(dark?'#f698c2':'#b43f78');c.fillText('空中 Q',9,132);c.fillStyle=(dark?'#62d9f2':'#087b97');c.fillText('地面 Z',9,189);c.fillStyle=(dark?'#c4b5fd':'#725494');eventLabels(c);}
}
