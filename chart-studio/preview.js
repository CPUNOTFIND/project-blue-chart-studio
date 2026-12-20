import {photo,paintPhoto,atmosphere} from '../game/scene-fx.js';
import {noteTravel} from '../game/song-tuning.js';
import {sceneryTile} from '../game/scenery-tile.js';
import {drawCaptions} from '../game/chart-captions.js';
import {NoteMotionClock,visibleNotes} from '../game/performance-profile.js';
import {shouldDrawNote,noteTrackX,noteExitLookback,hammerPassedLeft,NOTE_EXIT_MARGIN} from '../game/note-visibility.js';
import {AIR_GRIP} from '../game/hold-pose.js';
import {characterSkill} from '../game/skills.js';
const view={width:1280,height:640,offsetY:0,mobile:false},ys=[470,325],JUDGE_X=412;
import {Session} from '../game/session.js';
import {PlayerCharacter} from '../game/player-character.js';
import {DEFAULT_SETTINGS} from '../game/core.js';
import {drawNote,drawReceptor,drawHold,drawLaser,loadNoteAssets,ImpactFX} from '../game/feedback.js';
import {hammerPose} from '../game/hammer.js';
import {STAGE_ASSETS,STAGE_PALETTES} from '../game/stage-direction.js';
import {runtimeChart,sceneAt} from './model.js';
export class Preview{
 constructor(canvas,api){this.canvas=canvas;this.c=canvas.getContext('2d');
 this.backdrop=document.createElement('canvas');
 this.resize=()=>{
  const w=Math.min(1280,Math.max(480,2*Math.ceil((canvas.clientWidth||640)*Math.min(2,devicePixelRatio||1)/2)));
  if(this.backdrop.width===w)return;
  this.backdrop.width=canvas.width=w;this.backdrop.height=canvas.height=w/2;
  this.c.setTransform(w/1280,0,0,w/1280,0,0);
  this.backdropTime=null;this.repaint=true;
 };
 this.resize();this.observer=new ResizeObserver(this.resize);this.observer.observe(canvas);
 this.api=api;this.actor=new PlayerCharacter('shiroko');this.fx=new ImpactFX();this.mode='auto';this.settings={...DEFAULT_SETTINGS,skillId:'none'};this.clock=new NoteMotionClock();this.reduced=matchMedia('(prefers-reduced-motion: reduce)');this.lastTime=-Infinity;this.sceneImages={};this.silent=false;}
 async load(){await Promise.all([this.actor.load(),loadNoteAssets(),...Object.entries(STAGE_ASSETS).map(async([id,names])=>{this.sceneImages[id]=await Promise.all(names.map((name,index)=>new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(sceneryTile(i,id,index));i.onerror=()=>rej(Error('预览背景加载失败。'));i.src=new URL('../assets/backgrounds/'+name,import.meta.url);})));})]);this.ready=true;this.reset(this.api.time());}
 async character(id){await this.actor.setCharacter(id);this.settings.characterId=id;this.reset(this.api.time());}
 chart(){
  const revision=this.api.revision();
  if(this.revision!==revision||!this.compiled){
   // Background and caption rendering reads the live project directly.
   this.compiled=runtimeChart({...this.api.project(),scenes:[],effects:[],captions:[]});this.revision=revision;
   this.contained=new Set();this.owners=new Set();
   const holds=[null,null];
   for(const n of this.compiled.notes){
    const h=holds[n.lane];
    if(n.end)holds[n.lane]=n;
    else if(h&&n.time<=h.end+1e-9&&['dual','tap'].includes(n.type)){this.contained.add(n.id);this.owners.add(h.id);}
   }
   this.longest=this.compiled.notes.reduce((m,n)=>Math.max(m,(n.end??n.until??n.time)-n.time),0);
  }
  return this.compiled;
 }
 first(time){
  const notes=this.chart().notes,min=time-this.longest-.2;
  let lo=0,hi=notes.length;
  while(lo<hi){const mid=(lo+hi)>>>1;if(notes[mid].time<min)lo=mid+1;else hi=mid;}
  return lo;
 }
 reset(time=0){this.clock.reset();this.repaint=true;this.actor.reset();this.fx.reset();this.silent=true;const chart=this.chart(),start=Math.max(-this.api.project().leadIn,time-3);
 // Do not replay expired notes or rebuild their collision and hold indices.
 const notes=chart.notes.slice(this.first(start)).filter(n=>(n.end??n.until??n.time)>=start-.2);
 const settings=this.settings;
 this.session=new Session({...chart,notes},{...settings,skillId:settings.skills?characterSkill(settings.characterId).id:'none'},{
  demo:true,practice:true,
  onAction:(lane,n)=>{this.actor.setHolds(this.session.holdingLanes);this.actor.trigger(lane);if(!this.silent)this.fx.input(lane);},
  onJudge:({note:n,tail,grade,delta})=>{
   const t=this.api.time(),reduced=this.reduced.matches;
   n.visualTapTime=t;n.visualGrade=grade;
   if(n.type==='hammer'){
    const pose=hammerPose(this.mode==='auto'?0:n.time-t-settings.visualOffset/1000,view,ys[n.lane],JUDGE_X);
    n.visualImpact={x:pose.x-JUDGE_X,y:pose.y-ys[n.lane],angle:pose.angle};
   }
   if(!this.silent)this.fx.hit(n,grade,tail,settings.effects,reduced,delta);
   if(grade==='miss')return;
   if(n.type==='burst')this.actor.flurryStrike();
   if(n.autoHold){this.actor.setHolds(this.session.holdingLanes);this.actor.holdTap(n.lane);}
   else if(!tail&&n.type!=='gear'&&settings.effects!=='off'&&!reduced)this.actor.impact(n.lane,n.accent,n.type==='burst');
   if(!this.silent&&this.api.sound())this.api.hit(n,tail);
  },
  onBurstEnd:n=>{if(!this.silent&&n.hits>=n.target){
   this.fx.hit({...n,burstEnd:true},'perfect',false,settings.effects,this.reduced.matches);
   if(this.api.sound())this.api.hit({...n,burstEnd:true});
  }},
  onDamage:e=>{this.actor.hurt(e.fatal);if(!this.silent){this.fx.hurt(settings.effects,this.reduced.matches,e.fatal);if(this.api.sound())this.api.hit({type:'hurt'});}}
 });
 for(let t=start;t<=time;t+=1/60){this.session.update(t);this.actor.setHolds(this.session.holdingLanes);this.actor.update(1/60,.65);}this.session.update(time);this.session.demo=this.mode==='auto';this.lastTime=time;this.silent=false;}
 press(lane,time){if(this.mode!=='manual'||!this.ready||time<0)return;this.session.press(lane,time);}
 release(lane,time){if(this.mode!=='manual'||!this.ready)return;this.session.release(lane,time);}
 stage(c,id,motion,uri){
  const img=photo(uri,()=>{this.repaint=true;this.backdropTime=null;});
  if(img){paintPhoto(c,img,1280,640);return;}
  const p=STAGE_PALETTES[id],layers=this.sceneImages[id];
  c.fillStyle=p.sky;c.fillRect(0,0,1280,640);
  for(let i=0;i<3;i++){
   if(i===2){c.fillStyle=p.ground;c.fillRect(0,520,1280,120);}
   const image=layers?.[i];if(!image)continue;
   const speed=[11,36,190][i],y=[0,120,520][i],h=[520,400,200][i];
   const offset=((motion*speed%1600)+1600)%1600;
   for(let x=-offset;x<1280;x+=1600)c.drawImage(image,x,y,1600.5,h);
  }
 }
 paintBackground(state,motion,live){
  const bg=this.backdrop,k=bg.width/1280,quiet=this.reduced.matches||this.settings.effects==='off';
  if(quiet)state.mix=state.plainMix;
  if(!live||this.backdropTime==null||motion<this.backdropTime||motion-this.backdropTime>=.031||state.to!==this.dest||state.from!==this.source||this.revision!==this.bgRevision){
   const ctx=bg.getContext('2d');ctx.setTransform(k,0,0,k,0,0);
   this.stage(ctx,state.mix>=1?state.to:state.from,motion,state.mix>=1?state.toImage:state.fromImage);
   if((state.to!==state.from||state.toImage!==state.fromImage)&&state.mix>0&&state.mix<1){
    const tmp=this.transitionCanvas??=document.createElement('canvas');
    if(tmp.width!==bg.width||tmp.height!==bg.height){tmp.width=bg.width;tmp.height=bg.height;}
    const overlay=tmp.getContext('2d');overlay.setTransform(k,0,0,k,0,0);
    overlay.save();overlay.translate(640,320);overlay.scale(quiet?1:state.scale,quiet?1:state.scale);overlay.translate(-640,-320);
    this.stage(overlay,state.to,motion,state.toImage);overlay.restore();
    ctx.globalAlpha=state.mix;ctx.drawImage(tmp,0,0,1280,640);ctx.globalAlpha=1;
   }
   atmosphere(ctx,state,1280,640,0,quiet);
   this.backdropTime=motion;this.dest=state.to;this.source=state.from;this.bgRevision=this.revision;
  }
  this.c.drawImage(bg,0,0,1280,640);
 }
 draw(time,dt,playing,scrubbing=false,now=performance.now(),rate=1){
  if(!playing&&!this.repaint&&this.lastDraw===time&&scrubbing===this.wasScrubbing)return;
  this.lastDraw=time;this.wasScrubbing=scrubbing;this.repaint=false;
  const c=this.c;if(!this.ready){c.fillStyle='#dff5ff';c.fillRect(0,0,1280,640);return;}if(!scrubbing){if(time-this.lastTime>1||time<this.lastTime-.001)this.reset(time);this.session.update(time);this.actor.setHolds(this.session.holdingLanes);const burst=this.session.bursts.find(n=>n.status!=='done'&&time>=n.time-.18&&time<=n.until);this.actor.setBurst(!!burst,playing?dt:0);if(playing){this.actor.update(dt,.65);this.fx.update(dt);}this.lastTime=time;}const p=this.api.project();
  if(this.stageRevision!==this.api.revision()){
   this.sortedScenes=[...p.scenes].sort((a,b)=>a.time-b.time);this.stageRevision=this.api.revision();
  }
  const state=sceneAt(p,time,this.sortedScenes),motion=time+p.leadIn;this.paintBackground(state,motion,playing&&!scrubbing);
 const {settings,reduced}=this,t=time,burstY=(ys[0]+ys[1])/2;
 if(settings.dim){c.fillStyle='rgba(0,0,0,'+settings.dim/100+')';c.fillRect(0,0,1280,640);}
 drawCaptions(c,p.captions,time,1280,640,this.reduced.matches);
 if(!playing||scrubbing)this.clock.reset();
 const visual=(playing&&!scrubbing?this.clock.sample(time,now*rate,rate):time)+settings.visualOffset/1000;
 const lead=noteTravel(settings.speed),pixels=(view.width-JUDGE_X+70)/lead;
 const rendered=visibleNotes(scrubbing?this.chart().notes:this.session.notes,visual,lead,noteExitLookback(this.longest,JUDGE_X,pixels));
 const {contained,owners}=this;
 for(let lane=0;lane<2;lane++){
  const down=!scrubbing&&this.session.held[lane];
  drawReceptor(c,JUDGE_X,ys[lane],lane,lane?'Q':'Z',scrubbing?0:Math.max(this.fx.inputs[lane],down?.35:0),{level:settings.effects,reduced:reduced.matches});
 }
 if(!scrubbing)this.fx.draw(c,JUDGE_X,ys,{layer:'underlay',view});
  const beams=new Set();for(const n of rendered)if(n.type==='dual'&&shouldDrawNote(n)&&!beams.has(n.pairId)){beams.add(n.pairId);const x=noteTrackX(n,visual,pixels,JUDGE_X);if(x>-NOTE_EXIT_MARGIN&&x<view.width+100)drawLaser(c,x,ys[0],ys[1],this.session.pairNotes.get(n.pairId)?.some(p=>p.headHit),this.reduced.matches?0:t,'Q + Z');}
 for(const n of rendered){
  if(!shouldDrawNote(n))continue;
  let x=noteTrackX(n,visual,pixels,JUDGE_X),y=n.type==='burst'?burstY:n.type==='gear'&&n.lane===0?484:ys[n.lane],orbit=null;
  if(n.type==='hammer'){if(n.time-visual>1.8)continue;orbit=hammerPose(n.time-visual,view,ys[n.lane],JUDGE_X);x=orbit.x;y=orbit.y;if(hammerPassedLeft(orbit))continue;}
  const endX=n.end?JUDGE_X+(n.end-visual)*pixels:x;
  if(endX < -NOTE_EXIT_MARGIN||x>view.width+110)continue;
  const feedbackOptions={level:settings.effects,lowCost:view.mobile,orbit,passed:n.status==='done',feedbackTime:t,react:settings.effects!=='off'&&!reduced.matches,reduced:reduced.matches,beat:this.session.chart.beat,judgeTime:t-(this.mode==='auto'?0:settings.inputOffset/1000),containedHold:contained.has(n.id),hasContainedTaps:owners.has(n.id)};
  if(n.end)drawHold(c,n,n.status==='holding'?JUDGE_X:x,Math.max(n.status==='holding'?JUDGE_X:x,endX),y,t,feedbackOptions);
  c.save();drawNote(c,n,n.status==='holding'?JUDGE_X:x,y,visual,feedbackOptions);c.restore();
 }

 const hover=this.actor.burstMix;
 this.actor.draw(c,265+hover*3,378.1-hover*72.5+hover*Math.sin(time*13)*2,.57,{jumpHeight:220,kickLunge:26,gripPoint:{x:JUDGE_X+AIR_GRIP.contactX,y:ys[1]+AIR_GRIP.contactY},flurryEffects:settings.effects!=='off'&&!reduced.matches});
 if(!scrubbing)this.fx.draw(c,JUDGE_X,ys,{layer:'labels',view});
 c.fillStyle='#173f57';c.font='bold 20px sans-serif';c.fillText(state.name,35,45);c.font='bold 15px sans-serif';c.fillText(this.mode==='auto'?'AUTO PREVIEW':'Q 空中 / Z 地面',35,72);if(time<0){c.fillStyle='#ffffffd9';c.beginPath();c.roundRect(495,190,290,150,24);c.fill();c.textAlign='center';c.fillStyle='#168ab4';c.font='900 65px sans-serif';c.fillText(String(Math.ceil(-time)),640,270);c.font='16px sans-serif';c.fillText('准备 · 音频尚未开始',640,308);c.textAlign='left';}else if(time<p.chartStart){c.fillStyle='#ffffffcc';c.fillRect(485,245,310,60);c.fillStyle='#31725d';c.font='bold 18px sans-serif';c.textAlign='center';c.fillText(`谱面起始 ${p.chartStart.toFixed(3)}s`,640,282);c.textAlign='left';}}
}
