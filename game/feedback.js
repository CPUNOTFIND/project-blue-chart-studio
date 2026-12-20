import {specialTarget} from './special-targets.js';
import {beatBot,tapArtKey} from './beat-bot.js';
import {GEAR} from './obstacles.js';
import {AIR_GRIP} from './hold-pose.js';
import {hammerPose,returnPose,drawHammer} from './hammer.js';
import {targetHitPose,burstHitPose,targetFlightEligible,targetFlightPose} from './target-response.js';
import {noteSkin} from './note-arrangement.js';
import {holdVisualState} from './hold-feedback.js';
import {HOLD_BEAT,drawHoldGuide,drawHoldBeatBadge} from './hold-readability.js';
import {isHandheld,performanceProfile} from './performance-profile.js';
import {canvasTextCache} from './canvas-text.js';
import {IMPACT_LIMITS,LANE_LIGHT,impactProfile,impactOrigin,visualLane,impactLabelLane,contactBounds} from './impact-style.js';
import {drawImpactLight,drawDualLink,drawHoldEnergy,drawInputLight} from './impact-renderer.js';
const art={};
let noteAssetsLoading;
const hitMasks=new WeakMap();
const names=['ground','courier','air','burst','dual-air','dual-ground','hold-air','hold-ground','gear','hammer-ground','hammer-air','heal',...['pad','block','pulse'].flatMap(v=>[`${v}-ground`,`${v}-air`,`${v}-compact-ground`,`${v}-compact-air`])];
const colors=['#36bbdb','#ea94bb'];
function registerTarget(name,image){
 art[name]=image;
 const mask=document.createElement('canvas');
 mask.width=image.naturalWidth||image.width;mask.height=image.naturalHeight||image.height;
 const c=mask.getContext('2d');c.drawImage(image,0,0);c.globalCompositeOperation='source-in';
 c.fillStyle='#f4fdff';c.fillRect(0,0,mask.width,mask.height);hitMasks.set(image,mask);
}
export function loadNoteAssets(){
 prepareShards();
 return noteAssetsLoading??=Promise.all(names.map(name=>new Promise((resolve,reject)=>{
  const [voice]=name.split('-');
  if(['hammer','dual','hold','gear','burst','heal'].includes(voice)){
   registerTarget(name,specialTarget(voice,name.endsWith('-air')));resolve();return;
  }
  if(['pad','block','pulse'].includes(voice)){
   registerTarget(name,beatBot(voice,name.endsWith('-air'),name.includes('-compact-')));resolve();return;
  }
  const i=new Image();i.onload=()=>{registerTarget(name,i);resolve();};
  i.onerror=()=>reject(Error('音符素材加载失败，请刷新重试。'));i.src=new URL('../assets/notes/'+name+'.svg',import.meta.url);
 }))).catch(e=>{noteAssetsLoading=null;throw e;});
}
function circle(c,x,y,r,fill,stroke,line=3){c.beginPath();c.arc(x,y,r,0,Math.PI*2);if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.lineWidth=line;c.stroke();}}
function star(c,x,y,outer,inner,points=8,rotation=0){c.beginPath();for(let i=0;i<points*2;i++){const a=rotation+i*Math.PI/points,r=i%2?inner:outer;const px=x+Math.cos(a)*r,py=y+Math.sin(a)*r;i?c.lineTo(px,py):c.moveTo(px,py);}c.closePath();}
function imageFor(n,attached=false){
 const lane=n.lane?'air':'ground';
 if(n.type==='hammer'||n.type==='dual')return art[n.type+'-'+lane];
 if(n.end)return art['hold-'+lane];
 if(n.type==='tap')return art[tapArtKey(n,attached)];
 return art[noteSkin(n)];
}
function noteSize(n){if(n.tightDual)return 46;const base=n.type==='dual'?128:n.tightTarget?88:n.compactTarget?120:n.lane?156:132;return n.type==='burst'?196:n.accent?base*1.07:base;}
function paintTarget(c,im,size,flash=0){if(!im)return;const h=size*(im.naturalHeight||im.height)/(im.naturalWidth||im.width);c.drawImage(im,-size/2,-h/2,size,h);const mask=hitMasks.get(im);if(mask&&flash>0){c.save();c.globalAlpha*=flash*.8;c.drawImage(mask,-size/2,-h/2,size,h);c.restore();}}
function label(c,value,x,y,size,color='#fff7d6'){if(isHandheld()&&canvasTextCache.draw(c,value,x,y,size,color))return;c.font=`900 ${size}px "Arial Black","Microsoft YaHei",sans-serif`;c.textAlign='center';c.lineJoin='round';c.lineWidth=4;c.strokeStyle='#22465d';c.strokeText(value,x,y);c.fillStyle=color;c.fillText(value,x,y);c.textAlign='left';}
export function drawNote(c,n,x,y,time,options={}){
 const burst=n.type==='burst',attached=Boolean(options.containedHold),size=attached?HOLD_BEAT.size:noteSize(n),im=imageFor(n,attached);
 // Distant beat bots are simple blits on constrained GPUs. Only animate
 // approach near contact, where it gives the player a useful timing cue.
 if(options.constrained&&n.type==='tap'&&!attached&&!n.accent&&!n.end&&im&&n.time-time>.28){
  c.drawImage(im,x-size/2,y-size/2,size,size);return;
 }
 c.save();c.translate(x,y);
 if(attached)drawHoldBeatBadge(c,n,time,options);
 if(n.type==='gear'){const w=n.visualWidth??GEAR.width;c.save();c.scale(w/GEAR.height,(n.visualHeight??GEAR.height)/GEAR.height);c.rotate(options.react===false?0:time*2.4);if(im)c.drawImage(im,-GEAR.height/2,-GEAR.height/2,GEAR.height,GEAR.height);c.restore();circle(c,0,0,13,'#b92f49','#fff1bb',2);label(c,'!',0,6,17,'#fff7be');if(!options.passed)label(c,n.lane?'↓ 落地':'↑ 跳过',0,n.lane?65:-57,12,'#fff1c6');c.restore();return;}
 if(n.type==='hammer'){
  const pose=options.orbit??hammerPose(n.time-time);c.save();c.lineCap='round';
  for(let i=options.lowCost?1:3;i>=1;i--){const theta=pose.theta-i*.042;c.globalAlpha=.10+(3-i)*.045;drawHammer(c,im,pose.pivotX+pose.radius*Math.cos(theta)-pose.x,pose.pivotY+pose.radius*Math.sin(theta)-pose.y,theta-Math.PI/2);}
  c.globalAlpha=1;c.strokeStyle=n.lane?'#f5a9ce':'#8ee8f5';c.lineWidth=4;c.beginPath();for(let i=0;i<9;i++){const a=pose.theta-.28+i*.028,px=pose.pivotX+pose.radius*Math.cos(a)-pose.x,py=pose.pivotY+pose.radius*Math.sin(a)-pose.y;i?c.lineTo(px,py):c.moveTo(px,py);}c.stroke();
  drawHammer(c,im,0,0,pose.angle);if(!options.passed)label(c,n.lane?'空中击回！':'地面击回！',45,-143,16,n.lane?'#ffc5e2':'#a9f3ff');c.restore();c.restore();return;
 }
 if(n.type==='heal'){if(n.compactTarget)c.scale(.45,.45);if(options.react!==false){c.translate(0,Math.sin(time*4)*3);
  for(let i=0;i<3;i++){const a=time*2+i*2.094;star(c,Math.cos(a)*49,Math.sin(a)*42,5+2*Math.sin(a),2,4);c.fillStyle='#ffffca';c.fill();}}if(im)c.drawImage(im,-66,-66,132,132);label(c,'+8 HP',0,76,16,'#ffbed0');c.restore();return;}
 if(n.end&&n.status==='holding'){
  const s=holdVisualState(n,options.feedbackTime??time,options),pop=options.react===false?0:Math.max(s.latch,s.regrab)*.08;
  c.save();c.scale(1+pop,1+pop);paintTarget(c,im,88,pop*4);c.restore();
  if(s.grace)circle(c,0,0,39,null,'#ff985d',4);
  c.strokeStyle='#fff7c8';c.lineWidth=4;c.beginPath();c.arc(0,0,42,-Math.PI/2,-Math.PI/2+Math.PI*2*s.progress);c.stroke();c.restore();return;
 }
 if(n.accent&&!burst){c.strokeStyle='#fff7d5';c.lineWidth=4;c.beginPath();c.arc(0,0,35,-.8,1.1);c.stroke();c.beginPath();c.arc(0,0,35,2.4,4.3);c.stroke();}
 if(burst||n.accent)c.save();
 const age=n.visualTapTime===undefined?Infinity:Math.max(0,time-n.visualTapTime),react=options.react!==false&&n.visualGrade!=='miss';
 let flash=react?Math.max(0,1-age/.055):0;
 if(burst&&react&&Number.isFinite(age)){const pose=burstHitPose(age,n.hits);c.translate(pose.x,pose.y);c.rotate(pose.angle);c.scale(pose.scaleX,pose.scaleY);flash=pose.flash;}

 if(react&&!attached&&!burst&&!n.end&&n.type==='tap'&&time<n.time){
  // Settle before contact. Never change lane, timing, or the hit centre.
  const lead=Math.min(1,(n.time-time)/.28),swing=Math.sin((n.time-time)*10)*lead;
  if(n.lane)c.translate(0,3*swing);
  c.rotate(swing*(n.lane?.048:.025));
  const pop=Math.max(0,1-Math.abs(n.time-time-.118)/.095);
  if(pop)c.scale(1+pop*.045,1+pop*.045);
 }
 paintTarget(c,im,size,flash);if(burst||n.accent)c.restore();
 if(burst){
  const active=time>=n.time-.135&&time<=n.until,p=options.passed?0:active?Math.max(0,Math.min(1,(n.until-time)/n.duration)):1;
  circle(c,0,0,98,null,'#fff9df',6);c.strokeStyle='#d89e44';c.lineWidth=6;c.beginPath();c.arc(0,0,98,-Math.PI/2,-Math.PI/2+Math.PI*2*p);c.stroke();
  for(let i=0;i<n.target;i++){const a=-Math.PI/2+i/n.target*Math.PI*2;circle(c,Math.cos(a)*108,Math.sin(a)*108,5,i<n.hits?'#ffe27f':'#f8faff','#4a5b6c',2);}
  const pop=n.visualTapTime===undefined?0:Math.exp(-Math.max(0,time-n.visualTapTime)*22);c.save();c.translate(0,130);c.scale(1+pop*.35,1+pop*.35);label(c,options.passed?`${n.hits} / ${n.target}`:active?`还差 ${Math.max(0,n.target-n.hits)} 次`:`连打 ${n.target} 次`,0,0,24,'#ffe69b');c.restore();
 }else if(n.accent){star(c,25,-25,9,4,4,.2);c.fillStyle='#ffe38b';c.strokeStyle='#22516b';c.lineWidth=2;c.fill();c.stroke();}
 c.restore();
}
// Beam geometry and the key badge do not depend on song time. Cache only
// these parts at 2x on mobile. The two moving glints still follow the clock.
const laserBadges=new Map();
export function drawLaser(c,x,lower,upper,armed,time,keyLabel='F+J'){
 const mid=(upper+lower)*.5,height=lower-upper;
 c.save();
 let image;
 if(isHandheld()&&height>=100&&height<=320&&typeof document!=='undefined'){
  const id=Number(Boolean(armed))+'|'+height+'|'+keyLabel;
  image=laserBadges.get(id);
  if(!image){
   const canvas=document.createElement('canvas');
   canvas.width=240;canvas.height=Math.ceil(height*2);
   const ctx=canvas.getContext('2d');
   if(ctx){
    ctx.scale(2,2);paintLaser(ctx,60,height,0,armed,keyLabel);
    if(laserBadges.size>=4)laserBadges.delete(laserBadges.keys().next().value);
    laserBadges.set(id,canvas);image=canvas;
   }
  }
 }
 if(!image){paintLaser(c,x,lower,upper,armed,keyLabel,time);c.restore();return;}
 c.drawImage(image,x-60,upper,120,image.height/2);
 const t=(time*2%1+1)%1;
 c.fillStyle='#fff8cb';
 for(const side of [-1,1]){
  const y=side<0?upper+38:lower-38;
  // The opaque key badge used to cover the approaching star.
  const distance=(y-mid)*(1-t);
  if(Math.abs(distance)<=12)continue;
  const radius=Math.min(7,Math.abs(distance)-12);
  star(c,x,mid+distance,radius,radius*3/7,4);c.fill();
 }
 c.restore();
}
function paintLaser(c,x,lower,upper,armed,keyLabel,time){
 const mid=(upper+lower)*.5;
 c.lineCap='round';
 for(const side of [-1,1]){
  const y=side<0?upper+38:lower-38;
  c.beginPath();c.moveTo(x,y);c.lineTo(x,mid);
  for(const [width,tint] of [[12,'#293c69'],[7,armed?'#ffcf53':side<0?'#ff71b8':'#36dfff'],[2,'#fff']]){
   c.lineWidth=width;c.strokeStyle=tint;c.stroke();
  }
  if(time!==undefined){
   const t=(time*2%1+1)%1;
   star(c,x,y+(mid-y)*t,7,3,4);c.fillStyle='#fff8cb';c.fill();
  }
 }
 const w=Math.max(23,Math.min(55,keyLabel.length*5+5));
 c.fillStyle='#302861';c.strokeStyle=armed?'#ffea84':'#fff';c.lineWidth=2.5;
 c.beginPath();c.roundRect(x-w,mid-12,w*2,24,10);c.fill();c.stroke();
 c.textAlign='center';c.font='900 13px "Arial Black",sans-serif';c.fillStyle='#fff6ab';c.fillText(keyLabel,x,mid+5,w*2-4);
}
export function drawHold(c,n,from,to,y,time,options={}){
 const col=n.lane?'#eaa5bf':'#5ecbdf',s=holdVisualState(n,time,options),active=s.active,animate=options.react!==false;
 if(options.hasContainedTaps)drawHoldGuide(c,from,to,y,n.lane,s,options);
 c.save();c.lineWidth=active?20:15;c.lineCap='round';c.strokeStyle='#2c6075';c.beginPath();c.moveTo(from,y);c.lineTo(to,y);c.stroke();c.lineWidth=active?13:9;c.strokeStyle=active?(s.grace?'#e6b58d':'#ffe891'):col;c.beginPath();c.moveTo(from,y);c.lineTo(to,y);c.stroke();
 c.strokeStyle='#fff9e7';c.lineWidth=2.5;
 // Submit one path for the visible chevrons, retaining the phase of the
 // full ribbon even when a long Hold starts or ends well outside the view.
 let first=from+18+(animate?(28-time*105%28):0);
 if(first< -8)first+=Math.ceil((-8-first)/28)*28;
 const last=Math.min(to-9,(options.viewWidth??Infinity)+8);
 if(first<last){
  c.beginPath();
  for(let x=first;x<last;x+=28){c.moveTo(x+4,y-4);c.lineTo(x-1,y);c.lineTo(x+4,y+4);}
  c.stroke();
 }
 circle(c,to,y,15,'#f6fcff','#24416b',3);circle(c,to,y,10,active?'#ffda60':col,null);
 star(c,to,y,8,4,4,animate?time*2:0);c.fillStyle='#fff';c.fill();
 if(active){circle(c,from,y,47+(animate?s.energy*2:0),null,s.grace?'#e8b278':'#fff2a5',2.5);label(c,s.hint,from,y-57,12,s.grace?'#ffd5aa':'#fff0b2');if(animate&&s.locked)for(let i=0;i<3;i++){const x=from+((i/3+1-time*.8%1)%1)*Math.max(0,to-from);if(x>from+44)circle(c,x,y,3,'#fffdf0',null);}}
 if(n.lane===1){const hx=from+AIR_GRIP.contactX,hy=y+AIR_GRIP.contactY;c.strokeStyle='#593e61';c.lineWidth=4;c.beginPath();c.moveTo(from-27,y+2);c.lineTo(from-27,hy);c.lineTo(hx-16,hy);c.stroke();c.beginPath();c.roundRect(hx-17,hy-5,35,10,5);c.fillStyle=active?'#fff0b0':'#f7d3e4';c.fill();c.lineWidth=2.5;c.stroke();}
 drawHoldEnergy(c,n,from,to,y,time,s,options);
 c.restore();
}
const idleReceptors=new Map(),runwayMarkers=new Map();
function runway(c,x,y,active,lit){
 const key=active?(lit?2:1):0;
 if(isHandheld()&&typeof document!=='undefined'){
  let marker=runwayMarkers.get(key);
  if(!marker){
   marker=document.createElement('canvas');marker.width=304;marker.height=64;
   const b=marker.getContext('2d');b.scale(2,2);paintRunway(b,44,17,active,lit);
   runwayMarkers.set(key,marker);
  }
  c.drawImage(marker,x-44,y-17,152,32);
 }else paintRunway(c,x,y,active,lit);
}
function paintRunway(c,x,y,active,lit){
  c.save();c.translate(x,y);c.lineCap='round';c.lineJoin='round';
  c.globalAlpha=active?1:.84;
  c.beginPath();c.moveTo(-34,0);c.lineTo(-13,0);c.lineTo(0,-9);c.lineTo(13,0);c.lineTo(34,0);
  c.strokeStyle='#125578';c.lineWidth=11;c.stroke();c.strokeStyle='#fff';c.lineWidth=7;c.stroke();
  c.strokeStyle=lit?'#ffc635':'#11c7e4';c.lineWidth=4;c.stroke();
  for(let i=0;i<3;i++){
   const dx=53+19*i;
   c.globalAlpha=(active?1:.82)-i*.19;c.beginPath();c.moveTo(dx+7,-7);c.lineTo(dx,0);c.lineTo(dx+7,7);
   c.strokeStyle='#125578';c.lineWidth=8;c.stroke();c.strokeStyle=lit?'#ffe273':'#d6ffff';c.lineWidth=4;c.stroke();
  }
  c.restore();
}
export function drawReceptor(c,x,y,lane,key,pulse=0,options={}){
 if(lane===0&&!options.rasterizing)runway(c,x,y+116,pulse>0,options.level!=='off'&&pulse>0);
 const mobile=isHandheld();
 if((mobile||pulse===0||pulse===.35)&&!options.rasterizing&&typeof document!=='undefined'){
  // Reuse the ring geometry. The glow still follows the true input pulse
  // every frame and respects reduced motion independently of the cache.
  drawInputLight(c,x,y,lane,pulse,options);
  const ring=mobile&&pulse!==.35?Math.round(pulse*8)/8:pulse;
  const scale=mobile?1:2,id=lane+'|'+key+'|'+ring+'|'+scale;
  let image=idleReceptors.get(id);
  if(!image){
   image=document.createElement('canvas');image.width=84*scale;image.height=108*scale;
   const ctx=image.getContext('2d');ctx.scale(scale,scale);
   drawReceptor(ctx,42,42,lane,key,ring,{...options,rasterizing:true});
   if(idleReceptors.size>=(mobile?20:8))idleReceptors.delete(idleReceptors.keys().next().value);
   idleReceptors.set(id,image);
  }
  c.drawImage(image,x-42,y-42,84,108);return;
 }
 const col=colors[lane];c.save();
 if(!options.rasterizing)drawInputLight(c,x,y,lane,pulse,options);
 // Keep the center clear: resting markers guide timing without covering the attack.
 c.globalAlpha=.26+pulse*.25;circle(c,x,y,32+pulse*4,'#f7fdff',null);
 c.globalAlpha=.38+pulse*.36;circle(c,x,y,29,null,col,2);
 c.lineCap='round';c.strokeStyle=col;c.lineWidth=2.5;c.beginPath();
 for(let i=0;i<4;i++){
  const a=i*Math.PI/2+.785;
  c.moveTo(x+35*Math.cos(a-.12),y+35*Math.sin(a-.12));c.arc(x,y,35,a-.12,a+.12);
 }
 c.stroke();
 c.globalAlpha=.3+pulse*.2;c.strokeStyle='#1a5572';c.lineWidth=1.2;c.beginPath();c.moveTo(x-7,y);c.lineTo(x+7,y);c.moveTo(x,y-7);c.lineTo(x,y+7);c.stroke();
 // The key label is invariant during a pulse. Only reuse that strip, leaving
 // the input light and rings on the current frame's exact pulse value.
 if(!options.rasterizing){
  const scale=isHandheld()?1:2,idle=idleReceptors.get(lane+'|'+key+'|0|'+scale);
  if(idle){c.restore();c.drawImage(idle,0,80*scale,84*scale,28*scale,x-42,y+38,84,28);return;}
 }
 c.globalAlpha=.62;c.fillStyle='#f6fdff';c.strokeStyle='#2d607a';c.lineWidth=1.5;c.beginPath();c.roundRect(x-13,y+40,26,19,7);c.fill();c.stroke();c.globalAlpha=.88;c.fillStyle='#28566e';c.font='900 12px "Arial Black","Microsoft YaHei",sans-serif';c.textAlign='center';c.fillText(key,x,y+54);c.restore();
}
// Short, per-kind second motion, clipped to the same lane as the contact.
function drawSignature(c,f){
 const {kind,color}=f.style,p=f.age/.245;
 if(p>=1||kind==='tap'||kind==='assist')return;
 const t=1-(1-p)**3,side=f.note.lane?-1:1;
 c.save();c.globalAlpha=(1-p*p)*.95;c.lineJoin=c.lineCap='round';
 if(kind==='hammer'){
  c.scale(1,side);c.translate(22*t,0);
  for(let i=-1;i<=1;i++){
   c.beginPath();c.moveTo(-12,i*7);c.lineTo(23,i*29*t-6);c.lineTo(18,i*26*t+5);c.lineTo(52+t*13,i*53*t);
   c.strokeStyle=color;c.lineWidth=8*(1-p);c.stroke();c.strokeStyle='#fff9c7';c.lineWidth=3*(1-p);c.stroke();
  }
 }else if(kind==='dual'){
  c.scale(1,side);c.strokeStyle=color;c.lineWidth=5*(1-p)+1;
  for(const y of [19,33]){c.beginPath();c.moveTo(-19,-y*t);c.lineTo(0,-y*t-13);c.lineTo(19,-y*t);c.stroke();}
 }else if(kind==='finish'||kind==='burst'){
  c.rotate((f.note.hits%2?1:-1)*t*.5);
  for(let i=0;i<(kind==='finish'?6:3);i++){
   const a=i*2.4,r=20+t*(kind==='finish'?54:36);
   star(c,12+Math.cos(a)*r*.82,Math.sin(a)*r,11*(1-p),4*(1-p),5,a);
   c.fillStyle=i%2?'#fff':'#ffdd51';c.fill();c.strokeStyle='#823d59';c.lineWidth=1;c.stroke();
  }
 }else if(['latch','release','regrab'].includes(kind)){
  const gap=kind==='release'?19+24*t:16+22*(1-t);
  for(const d of [-1,1]){c.beginPath();c.moveTo(d*(gap-9),-19);c.lineTo(d*gap,-19);c.lineTo(d*gap,19);c.lineTo(d*(gap-9),19);c.strokeStyle='#ffe979';c.lineWidth=6;c.stroke();c.strokeStyle='#fff';c.lineWidth=2;c.stroke();}
 }else if(kind==='heal'){
  c.translate(13,-36*t);c.scale(.85+t*.35,.85+t*.35);
  c.beginPath();c.moveTo(0,10);c.quadraticCurveTo(-25,-7,-11,-13);c.quadraticCurveTo(-4,-16,0,-9);c.quadraticCurveTo(4,-16,11,-13);c.quadraticCurveTo(25,-7,0,10);
  c.fillStyle='#ff669b';c.fill();c.strokeStyle='#fff';c.lineWidth=2;c.stroke();
 }else if(kind==='dodge'){
  c.strokeStyle='#dfffff';c.lineWidth=4*(1-p);
  for(const y of [-16,16]){c.beginPath();c.moveTo(-31,y);c.quadraticCurveTo(9,y*3,60*t+20,y*.8);c.stroke();}
 }
 c.restore();
}
// Opening fan of tapered fragments. Stay clear of the approach lane.
function drawSplinters(c,f,heavy){
 const p=f.age/(heavy?.23:.17);
 if(p>=1||f.soft||f.note.autoHold)return;
 if(f.note.type==='tap'&&f.note.voice==='block'){
  // A short, angular spray of wood chips.
  c.save();c.globalAlpha=1-p*p;
  for(let i=0;i<(f.style.mobile?4:6);i++){
   const q=1-(1-p)**2,side=i%2?1:-1;
   c.save();c.translate(6+q*(16+i*13),side*(11+q*(27+i%3*10)));
   c.rotate(side*(i+q*3));c.fillStyle=i%3?'#ffc66d':f.style.color;c.strokeStyle='#fff7da';c.lineWidth=1.7;
   c.fillRect(-5,-3,11,6);c.strokeRect(-5,-3,11,6);c.restore();
  }
  c.restore();return;
 }
 if(f.note.type==='tap'&&f.note.voice==='pulse'){
  c.save();c.globalAlpha=1-p*p;c.lineCap='round';c.lineJoin='round';
  const q=1-(1-p)**3;
  for(const side of [-1,1]){
   c.beginPath();c.moveTo(4,side*11);c.lineTo(27*q,side*47*q);c.lineTo(36*q,side*25*q);c.lineTo(75*q,side*52*q);
   c.strokeStyle=f.style.color;c.lineWidth=8*(1-p)+1;c.stroke();
   c.strokeStyle='#ffffff';c.lineWidth=3*(1-p)+.5;c.stroke();
  }
  c.restore();return;
 }
 const reach=1-(1-p)**3, sign=f.note.lane?-1:1;
 const bend=((Number(f.note.id)||0)%3-1)*.09;
 c.save();c.scale(1,sign);
 c.globalAlpha=(1-p*p)*(f.grade==='perfect'?1:.74);
 const count=f.style.mobile?3:heavy?7:5;
 for(let i=0;i<count;i++){
  const side=i%2?-1:1,angle=side*(.38+.79*i/(count-1))+bend+side*reach*.12;
  const dx=Math.cos(angle),dy=Math.sin(angle),r=10+reach*(i%2?43:49);
  const length=(heavy?34:27)*(1-p)**1.4+2,w=(heavy?6:4)*(1-p);
  const x=6+dx*r,y=dy*r;
  c.beginPath();c.moveTo(x-dx*9,y-dy*9);c.lineTo(x-dy*w,y+dx*w);c.lineTo(x+dx*length,y+dy*length);c.lineTo(x+dy*w,y-dx*w);c.closePath();
  c.fillStyle=i%3===0?'#ffdf63':f.style.color;c.fill();
  c.strokeStyle='#fffdf2';c.lineWidth=1.6;c.stroke();
 }
 c.restore();
}
// A fast strike and a delayed rim glint. Keep the centre open as the target leaves.
function drawRecoil(c,f,heavy){
 const {note,style,age}=f;
 const p=age/(heavy?.245:.205);
 if(p>=1||f.soft||note.autoHold)return;
 const wood=note.type==='tap'&&note.voice==='block',electric=note.type==='tap'&&note.voice==='pulse';
 const tint=wood?'#ffb551':style.color,ink=wood?'#854538':note.lane?'#902865':'#124c87';
 const power=f.grade==='perfect'?1:f.grade==='great'?.8:.6;
 c.save();c.scale(1,note.lane?-1:1);c.lineJoin='round';
 for(let i=0;i<(style.mobile?1:2);i++){
  const u=(p-i*.2)/(1-i*.2);
  if(u<0)continue;
  const travel=1-(1-u)**3,r=16+travel*(heavy?50:44),x=16+travel*62-i*23;
  const w=(heavy?17:13)*(1-u)*(i?.55:1);
  c.globalAlpha=power*(1-u*u)*(i?.74:1);
  c.save();c.translate(x,0);c.rotate(-.19+.28*travel);
  c.beginPath();c.moveTo(-r*.65,-r);
  if(wood){
   c.lineTo(5,-r*.27);c.lineTo(0,0);c.lineTo(5,r*.24);c.lineTo(-r*.65,r);
   c.lineTo(-w,r*.25);c.lineTo(-w-6,0);c.lineTo(-w,-r*.25);
  }else if(electric){
   c.lineTo(6,-r*.15);c.lineTo(-5,-r*.1);c.lineTo(9,r*.23);c.lineTo(-r*.62,r);
   c.lineTo(6-w,r*.24);c.lineTo(-6-w,-r*.14);c.lineTo(-w,-r*.2);
  }else{
   c.bezierCurveTo(r*.3,-r*.57,r*.3,r*.57,-r*.65,r);
   c.bezierCurveTo(r*.3-w,r*.57,r*.3-w,-r*.57,-r*.65,-r);
  }
  c.closePath();c.strokeStyle=ink;c.lineWidth=5*(1-u);c.stroke();
  c.strokeStyle=tint;c.lineWidth=3*(1-u);c.stroke();c.fillStyle='#fffef6';c.fill();c.restore();
 }
 for(let i=0;i<(style.mobile?2:3);i++){
  const u=(p-.1-i*.095)/(.9-i*.095);
  if(u<=0)continue;
  const size=Math.sin(Math.PI*u)*(i===0?11:7)*power;
  c.globalAlpha=1-u*u;
  star(c,25+23*i+22*u,(i===1?-1:1)*(36+16*u-i*4),size,size*.31,4,u*.9);
  c.strokeStyle=ink;c.lineWidth=2*(1-u);c.stroke();c.fillStyle=i===1?'#fff':'#ffe465';c.fill();
 }
 c.restore();
}
function drawContact(c,f){
 const {age,note,grade}=f,burst=note.type==='burst',heavy=note.accent||note.type==='hammer'||note.type==='dual'||f.tail;
 const strength=(grade==='perfect'?1:grade==='great'?.85:.68)*(heavy?1.22:1)*(burst?1.15:1),p=age/.19;
 drawSplinters(c,f,heavy);
 drawRecoil(c,f,heavy);
 if(p>=1)return;
 c.save();c.globalAlpha=(1-p)*(f.soft?.65:1);c.rotate((note.lane?-1:1)*(.32-.4*p));
 const snap=f.soft?0:Math.sin(Math.PI*Math.min(1,p*2.6))*.21;
 c.scale(strength*(1+snap),strength*(1-snap*.55));
 // A fast white core, directional wedge, then open arcs: strong contact, clear next note.
 star(c,7+p*18,0,(heavy?29:22)+p*(heavy?34:24),7+p*6,heavy?6:4,.12);c.fillStyle=note.lane?'#ffdfef':'#cef5ff';c.strokeStyle='#28556e';c.lineWidth=3;c.fill();c.stroke();
 c.globalAlpha*=(1-p);star(c,2,0,25+p*16,7,4,.12);c.fillStyle='#fffef2';c.fill();
 if(heavy||burst||(!f.soft&&!note.autoHold)){c.restore();return;}
 c.lineCap='round';c.globalAlpha=(1-p)*(f.soft?.55:.9);
 for(const side of [-1,1]){c.beginPath();c.moveTo(-47-p*18,side*(9+p*8));c.quadraticCurveTo(-8,side*(25+p*24),45+p*29,side*(6+p*5));c.strokeStyle='#286480';c.lineWidth=7*(1-p)+1;c.stroke();c.strokeStyle='#effdff';c.lineWidth=4*(1-p)+.8;c.stroke();}
 c.beginPath();c.ellipse(9,0,21+p*56,33+p*32,-.18,-1.25,1.25);c.strokeStyle=colors[note.lane];c.lineWidth=5*(1-p)+1;c.stroke();
 if(age<.065){c.globalAlpha=(1-age/.065)*.95;c.beginPath();c.moveTo(-26,-7);c.lineTo(64,-2);c.lineTo(86,1);c.lineTo(-26,7);c.closePath();c.fillStyle='#fffef4';c.fill();}
 c.restore();
}
function drawFlyaway(c,f,x,ys,view){
 const n=f.note,burst=n.type==='burst',y=burst?(ys[0]+ys[1])/2:ys[n.lane],o=impactOrigin(n);
 const options={lane:n.lane,burst,hammer:n.type==='hammer',judgeX:x,viewWidth:view.width??1280,originX:o.x,originY:o.y,laneY:y,viewTop:-(view.offsetY??0),viewBottom:(view.height??640)-(view.offsetY??0),soft:f.style.soft};
 const p=targetFlightPose(f.age,options);if(p.alpha<=0)return;
 c.save();c.translate(x+o.x,y+o.y);
 if(f.age>.045&&!f.style.soft&&!performanceProfile().constrained){const prev=targetFlightPose(Math.max(.035,f.age-.052),options);c.globalAlpha=p.alpha*.48;c.lineCap='round';c.strokeStyle=f.style.color;c.lineWidth=4*(1-p.progress)+1;c.beginPath();c.moveTo(prev.x,prev.y);c.lineTo(p.x,p.y);c.stroke();c.strokeStyle='#f7fdff';c.lineWidth=1.5;c.stroke();}
 c.translate(p.x,p.y);c.globalAlpha=p.alpha;c.rotate((n.type==='hammer'?(n.visualImpact?.angle??0):0)+p.angle);c.scale(p.scaleX,p.scaleY);
 if(n.type==='hammer')drawHammer(c,imageFor(n),0,0,0);
 else if(n.end&&f.tail)paintTarget(c,imageFor(n),88,p.flash);
 else paintTarget(c,imageFor(n),n.autoHold?HOLD_BEAT.size:noteSize(n),p.flash);
 c.restore();
}
function paintImpact(c,f){
 const n=f.note,age=f.age;
    if(n.type!=='heal')drawImpactLight(c,f);
    if(!f.soft)drawSignature(c,f);
    if(n.type!=='gear'){
     if(age<.25&&n.type==='heal'){const pose=targetHitPose(age,n),im=imageFor(n);if(im){c.save();c.globalAlpha=pose.alpha*.55;c.translate(pose.x,pose.y);if(!f.soft){c.rotate(pose.angle);c.scale(pose.scaleX,pose.scaleY);}paintTarget(c,im,noteSize(n),pose.flash);c.restore();}}
     if(n.type!=='heal'&&!(n.end&&!f.tail))drawContact(c,f);
     if(age<.12&&n.type!=='heal'){c.globalAlpha=(1-age/.12)*.45;c.strokeStyle=colors[n.lane];c.lineWidth=2;c.lineCap='round';for(let i=0;i<2;i++){c.beginPath();c.moveTo(26+i*9,-20+i*39);c.lineTo(68+i*14+age*100,-20+i*39);c.stroke();}}
    }
    if(n.type==='heal')drawImpactLight(c,f);
}

// Only regular, repeated Perfect strikes have identical geometry. Lazily
// rasterize their local flashes, never the incoming notes or departing bodies.
// Two lanes × three splinter angles. Recycle the same six surfaces across
// voices instead of retaining a separate atlas for every song or note ID.
const contactSheets=new Map();
function cachedStrike(c,f,bounds){
 const n=f.note;
 if(!f.style.mobile||f.soft||f.grade!=='perfect'||f.style.kind!=='tap'||n.accent||
    n.type!=='tap'||typeof document==='undefined')return false;
 const pad=n.voice==='pad';
 if(!pad&&n.voice!=='block'&&n.voice!=='pulse')return false;
 const variant=pad?(Number(n.id)||0)%3:0;
 if(!Number.isInteger(variant)||variant<0)return false;
 const key=n.voice+':'+n.lane+':'+variant;
 let sheet=contactSheets.get(key);
 if(!sheet){
  if(contactSheets.size>=6){
   const oldest=contactSheets.keys().next().value;
   sheet=contactSheets.get(oldest);contactSheets.delete(oldest);
   sheet.ctx.clearRect(0,0,sheet.canvas.width,sheet.canvas.height);sheet.ready=0;
  }else{
   const canvas=document.createElement('canvas');
   const w=performanceProfile().name==='light'?112:158,h=w===112?102:144;
   canvas.width=w*6;canvas.height=h*3;
   const ctx=canvas.getContext('2d');if(!ctx)return false;
   sheet={canvas,ctx,w,h,ready:0};
  }
  contactSheets.set(key,sheet);
 }
 const {canvas,ctx,w,h}=sheet,frame=Math.min(17,Math.max(0,Math.round(f.age*60)));
 const sx=frame%6*w,sy=Math.floor(frame/6)*h,mask=1<<frame;
 if(!(sheet.ready&mask)){
  ctx.save();ctx.beginPath();ctx.rect(sx,sy,w,h);ctx.clip();
  ctx.translate(sx,sy);ctx.scale(w/bounds.w,h/bounds.h);ctx.translate(-bounds.x,-bounds.y);
  paintImpact(ctx,{...f,age:frame/60});
  ctx.restore();sheet.ready|=mask;
 }
 c.drawImage(canvas,sx,sy,w,h,bounds.x,bounds.y,bounds.w,bounds.h);
 return true;
}

// On mobile each shard is one small blit. The seven colours and 16 poses
// are baked once while preparing the stage, never on the first tap.
const shardColors=[...LANE_LIGHT,'#87f2c3','#b9bcff','#f5fdff',...colors];
const shardRows=new Map(shardColors.map((color,i)=>[color,i*3]));
const shardCell=24,shardAngles=16;
let shardSheet;
function prepareShards(){
 if(shardSheet||!isHandheld())return;
 const sheet=document.createElement('canvas');
 sheet.width=shardAngles*shardCell;sheet.height=shardRows.size*3*shardCell;
 const g=sheet.getContext('2d');if(!g)return;
 for(const [color,row] of shardRows){
  g.fillStyle=color;g.strokeStyle='#f5fdff';g.lineWidth=1.5;
  for(let k=0;k<3;k++)for(let a=0;a<(k===2?1:shardAngles);a++){
   g.save();g.translate((a+.5)*shardCell,(row+k+.5)*shardCell);
   g.rotate(a*Math.PI*2/shardAngles);
   if(k===2){g.fillRect(-6,-1.5,12,3);g.fillRect(-1.5,-6,3,12);}
   else if(k===1){star(g,0,0,9,3,4);g.fill();}
   else{g.fillRect(-6,-6,12,6);g.strokeRect(-6,-6,12,6);}
   g.restore();
  }
 }
 shardSheet=sheet;
}
function drawShards(c,particles,x,ys){
 c.save();
 for(const p of particles){
  const row=shardRows.get(p.color)+(p.heal?2:p.star?1:0);
  const angle=p.heal?0:Math.round(p.age*6*shardAngles/(Math.PI*2))%shardAngles;
  const r=p.size*2;
  c.globalAlpha=(1-p.age/p.life)*.8;
  c.drawImage(shardSheet,angle*shardCell,row*shardCell,shardCell,shardCell,
   x+p.x+(p.burst?6:0)-r,(p.burst?(ys[0]+ys[1])/2:ys[p.lane])+p.y-r,r*2,r*2);
 }
 c.restore();
}

export class ImpactFX{
 constructor(){this.latest=[null,null,null];this.latestLabels=[null,null];this.reset();}
 reset(){this.impacts=[];this.particles=[];this.flights=[];this.inputs=[0,0];this.camera=0;this.power=0;this.burstPulse=0;this.burstFinish=0;this.burstHits=0;this.hurtPulse=0;}
 input(lane){this.inputs[lane]=1;}
 hurt(level='normal',reduced=false,fatal=false){this.hurtPulse=1;if(level==='normal'&&!reduced&&(fatal||this.camera<=.045)){this.camera=fatal?.13:.045;this.power=fatal?6:1.6;}}
 hit(note,grade,tail=false,level='normal',reduced=false,delta=null){
  if(note.type!=='gear')this.input(note.lane);else if(grade!=='miss')this.input(1-note.lane);
  const mobile=isHandheld(),style=impactProfile(note,grade,tail,{level:mobile&&performanceProfile().constrained&&level==='normal'?'soft':level,reduced,mobile}),{quiet,soft}=style;
  const snapshot={...note};
  this.impacts.push({note:snapshot,grade,tail,age:0,quiet,soft,delta,style});if(this.impacts.length>IMPACT_LIMITS.impacts)this.impacts.shift();
  if(quiet)return;
  if(targetFlightEligible(note,tail)){this.flights.push({note:snapshot,tail,style,age:0});const limit=mobile?performanceProfile().flights:IMPACT_LIMITS.desktopFlights;if(this.flights.length>limit)this.flights.splice(0,this.flights.length-limit);}
  if(note.type==='burst'){this.burstPulse=1;this.burstHits=note.hits;if(note.burstEnd)this.burstFinish=1;}
  const count=mobile?Math.round(style.particles*performanceProfile().particles/72):style.particles,origin=impactOrigin(note),gentle=style.kind==='heal'||style.kind==='dodge',lane=style.kind==='dodge'?1-note.lane:note.lane;
  for(let i=0;i<count;i++){const a=i/count*Math.PI*2,sp=(gentle?55:style.radius*1.8)+Math.random()*100;this.particles.push({lane,burst:note.type==='burst',x:origin.x,y:origin.y,vx:Math.cos(a)*sp+(gentle?10:105),vy:Math.sin(a)*sp-(gentle?100:35),age:0,life:gentle?.3+Math.random()*.1:.18+Math.random()*.13,size:2.5+Math.random()*3,star:i%4===0,heal:style.kind==='heal',gentle,color:i%3===0?style.color:i%3===1?'#f5fdff':colors[lane]});}
  const limit=mobile?performanceProfile().particles:IMPACT_LIMITS.desktopParticles;if(this.particles.length>limit)this.particles.splice(0,this.particles.length-limit);if(style.shake){this.camera=note.type==='burst'?.095:.075;this.power=style.shake;}
 }
 regrab(note,level='normal',reduced=false){this.hit({...note,fxRegrab:true},'perfect',false,level,reduced);}
 update(dt){
  this.hurtPulse=Math.max(0,this.hurtPulse-dt*3.5);for(let i=0;i<2;i++)this.inputs[i]=Math.max(0,this.inputs[i]-dt*7);this.camera=Math.max(0,this.camera-dt);this.burstPulse=Math.max(0,this.burstPulse-dt*9);this.burstFinish=Math.max(0,this.burstFinish-dt*3);
  let count=0;for(const f of this.impacts){f.age+=dt;if(f.age<(f.note.type==='hammer'?.66:.5))this.impacts[count++]=f;}this.impacts.length=count;
  count=0;for(const f of this.flights){f.age+=dt;if(f.age<1.4)this.flights[count++]=f;}this.flights.length=count;
  count=0;for(const p of this.particles){p.age+=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=(p.gentle?40:330)*dt;if(p.age<p.life)this.particles[count++]=p;}this.particles.length=count;
 }
 shake(time){const p=this.power*this.camera/.065;return[Math.sin(time*113)*p,Math.cos(time*139)*p*.45];}
 drawScreen(c,view,mix,time,level='normal'){
  if(this.hurtPulse>0){c.save();const g=c.createLinearGradient(0,0,view.width,0);g.addColorStop(0,'#ed668655');g.addColorStop(.32,'#ed668600');g.addColorStop(.7,'#ed668600');g.addColorStop(1,'#ed668633');c.globalAlpha=this.hurtPulse;c.fillStyle=g;c.fillRect(0,-view.offsetY,view.width,view.height);c.restore();}
  const pulse=this.burstPulse,finish=this.burstFinish,amount=Math.max(mix*.55,pulse*.8,finish);if(amount<.01)return;
  const top=-view.offsetY,bottom=view.height-view.offsetY,center=397.5;c.save();
  c.globalAlpha=amount*(level==='soft'?.06:.12);const tint=c.createLinearGradient(0,0,view.width,0);tint.addColorStop(0,'#13aedb');tint.addColorStop(.26,'#13aedb00');tint.addColorStop(.7,'#13aedb00');tint.addColorStop(1,'#ffe79e');c.fillStyle=tint;c.fillRect(0,top,view.width,view.height);
  c.globalAlpha=amount*(level==='soft'?.25:.55);c.lineCap='round';
  for(let i=0;i<(isHandheld()?8:14);i++){const right=i%2,y=top+(i*.173%1)*view.height,len=28+(i*23%68)+pulse*28,edge=right?view.width:0,drift=(time*240+i*37)%110,from=right?edge-drift:edge+drift;c.strokeStyle=i%3?'#e5faff':'#ffdf87';c.lineWidth=2+i%3;c.beginPath();c.moveTo(from,y);c.lineTo(from+(right?-len:len),y+(center-y)*.04);c.stroke();}
  c.globalAlpha=mix*.8;c.fillStyle='#2c627d';c.fillRect(0,top,view.width,9*mix);c.fillRect(0,bottom-9*mix,view.width,9*mix);
  if(finish>0){c.globalAlpha=finish*.6;const r=(1-finish)*view.width*.85+80;c.strokeStyle='#fff0b1';c.lineWidth=7*finish;c.beginPath();c.ellipse(418,center,r,r*.65,0,0,Math.PI*2);c.stroke();}
  c.restore();
 }
 draw(c,x,ys,{layer='all',view={width:1280,height:640,offsetY:0}}={}){
  if(!this.impacts.length&&!this.particles.length&&!this.flights.length)return;
  const visuals=layer!=='labels',labels=layer!=='underlay';
  const latest=this.latest,latestLabels=this.latestLabels;
  latest.fill(null);latestLabels.fill(null);
  for(const f of this.impacts){
   if(visuals)latest[f.note.type==='burst'?2:visualLane(f.note)]=f;
   if(labels)latestLabels[impactLabelLane(f.note)]=f;
  }
  if(visuals)for(const f of this.flights)drawFlyaway(c,f,x,ys,view);
  if(visuals)for(const f of this.impacts)if((f.note.type==='dual'||f.note.tapPair)&&f.grade!=='miss'&&latest[visualLane(f.note)]===f)drawDualLink(c,x,ys,f);
  for(const f of this.impacts){
   const n=f.note,burst=n.type==='burst',y=burst?(ys[0]+ys[1])/2:ys[visualLane(n)],age=f.age;
   const primary=visuals&&latest[burst?2:visualLane(n)]===f&&age<f.style.life&&f.grade!=='miss'&&!f.quiet;
   const showLabel=labels&&latestLabels[impactLabelLane(n)]===f;
   const showHammer=visuals&&n.type==='hammer'&&(f.grade==='miss'||f.quiet);
   if(!primary&&!showLabel&&!showHammer)continue;
   c.save();c.translate(burst?x+6:x,y);
   if(primary){
    const origin=impactOrigin(n);
    const bounds=contactBounds(n);
    if(!cachedStrike(c,f,bounds)){
     c.save();c.translate(origin.x,origin.y);c.beginPath();c.rect(bounds.x,bounds.y,bounds.w,bounds.h);c.clip();
     paintImpact(c,f);
     c.restore();
    }
   }
   if(showHammer){
    const good=f.grade!=='miss',r=returnPose(age),o=n.visualImpact??{x:0,y:0,angle:-.22};c.save();c.globalAlpha=good?r.alpha:Math.max(0,1-age/.36);
    if(good&&!f.quiet){c.strokeStyle=colors[n.lane];c.lineWidth=4*(1-age/.7);c.lineCap='round';c.beginPath();c.moveTo(o.x+r.x-58,o.y+r.y+20);c.quadraticCurveTo(o.x+r.x-24,o.y+r.y+8,o.x+r.x+8,o.y+r.y);c.stroke();}
    drawHammer(c,imageFor(n),o.x+(good?r.x:-age*620),o.y+(good?r.y:age*120),o.angle+(good?r.angle:-age*4),good?r.scale:1);c.restore();
   }
   if(showLabel){
    const lane=impactLabelLane(n),baseline=lane===0?ys[0]+92:ys[1]-96;
    c.globalAlpha=Math.min(1,Math.max(0,(.5-age)*5));c.save();c.translate(48,baseline-y-(f.quiet?0:Math.min(7,age*18)));
    const bump=f.quiet?1:1+Math.max(0,1-age/.14)*.38;c.rotate(f.quiet?0:-.055);c.scale(bump,bump);
    const word=f.grade==='miss'?'MISS':n.fxRegrab?'REGRAB':n.type==='heal'?'+8 HP':n.type==='gear'?'DODGE!':n.type==='dual'?'DUAL!':burst?(n.burstEnd?'CLEAR!':n.hits+' HIT!'):f.tail?'HOLD CLEAR':n.autoHold?'AUTO TAP':f.grade.toUpperCase();
    label(c,word,0,0,f.grade==='perfect'?32:28,f.grade==='miss'?'#ffc0cd':n.type==='heal'?'#a5f3d0':f.grade==='perfect'?'#fff0a2':'#b5effc');
    if(f.delta!==null&&f.grade!=='miss'){
     const timing=Math.abs(f.delta)<.012?'JUST':f.delta<0?'EARLY':'LATE';
     if(!f.style.mobile||!canvasTextCache.draw(c,timing,0,21,10,'#275872',{stroke:null,lineWidth:0})){
      c.font='900 10px "Arial Black",sans-serif';c.fillStyle='#275872';c.textAlign='center';c.fillText(timing,0,21);
     }
    }
    c.restore();
   }
   c.restore();
  }
  if(visuals&&shardSheet&&this.particles.length)drawShards(c,this.particles,x,ys);
  else if(visuals)for(const p of this.particles){c.save();c.translate(x+p.x+(p.burst?6:0),(p.burst?(ys[0]+ys[1])/2:ys[p.lane])+p.y);if(!p.heal)c.rotate(p.age*6);c.globalAlpha=(1-p.age/p.life)*.8;c.fillStyle=p.color;c.strokeStyle='#f5fdff';c.lineWidth=1;if(p.heal){c.fillRect(-p.size,-1,p.size*2,2);c.fillRect(-1,-p.size,2,p.size*2);}else if(p.star){star(c,0,0,p.size*1.5,p.size*.5,4);c.fill();}else{c.fillRect(-p.size,-p.size,p.size*2,p.size);c.strokeRect(-p.size,-p.size,p.size*2,p.size);}c.restore();}
 }
}
