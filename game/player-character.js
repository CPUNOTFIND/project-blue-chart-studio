import {RUN_CYCLE} from './animation-timing.js';
import {drawSwimmer,swimGhosts,SWIM_RUN_FRAMES} from './swimmer.js';
import {HOOK_ATLAS,HOOK_CELLS} from './character-art.js';
import {HaloMotion} from './halo-motion.js';
import {registerHoshinoCells} from './hoshino-cells.js';
import {Shiroko,RUN_OFFSETS,RUN_HALOS} from './character.js';
import {characterInfo} from './characters.js';
import {gripWindSegments} from './hold-pose.js';
import {rosterGripFrameAt} from './roster-grip.js';
import {strideSprite} from './stride.js';
import {hookPose,AvatarMotion,runCurve,slideFrame,landingFrame} from './avatar-motion.js';
import {CHARACTER_SPEED} from './animation-timing.js';
import {loadImage} from './image-resources.js';
const image=file=>loadImage(new URL('../assets/'+file,import.meta.url));
function frames(file){return fetch(new URL('../assets/'+file,import.meta.url)).then(r=>{if(!r.ok)throw Error('角色动作尚未载入。');return r.json();});}
export class PlayerCharacter extends Shiroko{
 constructor(characterId='shiroko'){super();this.characterId=characterInfo(characterId).id;this.haloMotion=new HaloMotion();this.runClock=0;this.bodyMotion=new AvatarMotion();this.slideAge=Infinity;this.slideClock=0;this.slideReleaseAge=Infinity;this.gripEntryAge=Infinity;}
 async load(){
  await Promise.all([this.loadBody(),image(HOOK_ATLAS).then(sheet=>this.hookSheet=sheet)]);
 }
 async loadBody(){const p=characterInfo(this.characterId);this.matchedRun=null;const runImage=p.runAtlas?image(p.runAtlas):null;this.glide=null;this.stride=null;this.movement=null;this.profile=p;const movement=p.movementAtlas?Promise.all([image(p.movementAtlas),frames(p.movementFrames)]).then(([atlas,metadata])=>({atlas,frames:metadata.frames})):Promise.resolve(null);if(p.id==='shiroko'){await Promise.all([super.load(),movement.then(bank=>this.movement=bank),Promise.resolve(runImage).then(atlas=>this.matchedRun=atlas)]);return;}[this.atlas,this.ring,this.atlasFrames,this.glide,this.stride,this.movement]=await Promise.all([image(p.atlas),image(p.halo),frames(p.gameFrames),p.gripAtlas?Promise.all([image(p.gripAtlas),frames(p.gripFrames)]).then(([atlas,metadata])=>({atlas,frames:metadata.frames})):null,p.motionAtlas?Promise.all([image(p.motionAtlas),frames(p.motionFrames)]).then(([atlas,metadata])=>({atlas,frames:metadata.frames})):null,movement]);
  if (p.id === 'hoshino') {
    this.atlas = registerHoshinoCells(this.atlas);
    this.stride.atlas = this.atlas;
  }
  this.matchedRun=await runImage;
  this.ready=true;}
 async setCharacter(id){id=characterInfo(id).id;if(id===this.characterId&&this.ready)return;this.characterId=id;this.ready=false;this.reset();this.run=this.attacks=this.fall=this.grip=this.chase=null;await this.load();}
 reset(){super.reset();this.recoverHook=false;this.hook=null;this.haloMotion?.reset();this.victory=false;this.runClock=0;this.bodyMotion?.reset();this.slideAge=Infinity;this.slideClock=0;this.slideReleaseAge=Infinity;this.gripEntryAge=Infinity;}
 setHolds(lanes){const previous=this.sustainLane;super.setHolds(lanes);if(this.sustainLane===1&&previous!==1)this.gripEntryAge=0;if(this.sustainLane===0&&previous!==0){this.slideAge=0;this.slideClock=0;this.slideReleaseAge=Infinity;}if(previous===0&&this.sustainLane!==0){this.slideReleaseAge=0;if(this.sustainLane===null&&!this.holdStrike&&this.action==='punch'){this.action='run';this.time=0;}}}
 holdTap(lane){if((this.movement||this.characterId==='swim')&&this.sustainLane===0&&lane===0&&!this.falling){this.groundGhosts.push({age:0,lane,confirmed:true,strength:1,automatic:true});this.groundGhosts=this.groundGhosts.slice(-4);this.holdBeat={age:0,lane};this.hurtAge=Infinity;return;}super.holdTap(lane);}
 hurt(fatal=false){this.hook=null;const lift=this.bodyMotion?.initialized?this.bodyMotion.lift+this.burstMix*127:null;super.hurt(fatal);if(fatal&&lift!==null)this.fallLift=lift;}
 trigger(lane){
  const lift=this.bodyMotion?.lift??0;
  this.hook=!this.falling&&!this.victory&&this.sustainLane===null&&this.burstMix<.05&&(lane?lift<55:lift>65)?{lane,age:0}:null;
  this.recoverHook=Boolean(this.hook&&lane);
  super.trigger(lane);
 }
 pose(){
  // Return from a rising punch through the airborne recovery pose, never a second kick.
  if(this.recoverHook&&this.action==='kick'&&this.sustainLane===null&&!this.holdStrike)return {row:2,frame:5};
  return super.pose();
 }
 drawHook(c,x,y,scale,options){
  const lift=this.bodyMotion.lift*(options.jumpHeight??220)/220;
  const {frame,reach,sign,flash}=hookPose(this.hook.lane,this.hook.age);
  const [sx,sy,w,h,eye,sole]=HOOK_CELLS[this.characterId][frame];
  const size=this.characterId==='hina'?1:.765,left=178+reach-(eye-sx)*size,top=249-lift-(sole-sy)*size;
  c.save();c.translate(x,y);c.scale(scale,scale);this.ghosts(c,options);
  c.fillStyle='#366f9026';c.beginPath();c.ellipse(128,249,56-lift*.1,7,0,0,Math.PI*2);c.fill();
  if(options.flurryEffects&&flash>0&&this.hook.age>=.013){
   // A tapered trail follows the fist, leaving the face and incoming notes clear.
   const fx=258,fy=sign<0?54:226;
   c.save();c.translate(fx,fy-lift);c.scale(1,sign);
   c.globalAlpha=flash*.92;
   c.fillStyle=sign<0?'#ff81bd':'#27dfea';
   c.beginPath();c.moveTo(-78,-134);c.quadraticCurveTo(49,-73,7,13);
   c.quadraticCurveTo(16,-58,-78,-134);c.fill();
   c.strokeStyle='white';c.lineWidth=5;c.lineCap='round';
   c.beginPath();c.moveTo(-34,-96);c.quadraticCurveTo(22,-43,7,3);c.stroke();
   if(this.hook.age>=.03){
    c.lineWidth=6*flash;
    for(const dy of [-27,0,27]){
     c.beginPath();c.moveTo(24,dy*.55);c.lineTo(24+flash*(dy?16:27),dy);c.stroke();
    }
   }
   c.restore();
  }
  this.haloAt(c,154+reach,top-2);
  c.drawImage(this.characterId==='hina'?this.atlas:this.hookSheet,sx,sy,w,h,left,top,w*size,h*size);
  c.restore();
 }
 update(dt,speed=CHARACTER_SPEED){
  if(this.hook&&((this.hook.age+=dt*speed)>=(this.hook.lane?.20:.158)||this.sustainLane!==null||this.burstMix>.05))this.hook=null;
 if(!this.falling&&!this.airGripActive&&this.sustainLane===null&&!this.gripRelease&&this.burstMix<.05&&this.action!=='kick')this.runClock=(this.runClock??0)+dt*speed;super.update(dt,speed);this.haloMotion.update(dt);if(this.falling)return;this.gripEntryAge+=dt;if(this.sustainLane===0){this.slideAge+=dt;this.slideClock+=dt*speed;}this.slideReleaseAge+=dt;const target=this.airGripActive?(this.gripLift??113):this.gripRelease?this.gripRelease.lift*Math.max(0,1-this.gripRelease.age/.2):this.liftRatio*220;this.bodyMotion.update(dt,target,this.sustainLane===null&&this.burstMix<.05);}
 sprite(c,index,dx=0,dy=0){const f=this.atlasFrames.frames[index];c.drawImage(this.atlas,f.x,f.y,256,256,dx-8,dy+249-238*1.06,256*1.06,256*1.06);}
 haloAt(c,x,y,angle=.1){
  const followsGround=this.matchedRun&&!this.falling&&this.sustainLane===null&&!this.gripRelease&&this.burstMix<.05&&this.bodyMotion.lift<3&&['run','punch'].includes(this.action);
  if(followsGround){
    this.haloMotion.target(x,y,angle+Math.sin(this.clock*4)*.018);
    x=this.haloMotion.x;y=this.haloMotion.y;angle=this.haloMotion.angle;
  }else this.haloMotion.reset();
  c.save();c.translate(x,y);c.rotate(angle);c.scale(1,.5);c.drawImage(this.ring,-58,-58,116,116);c.restore();}
 ghosts(c,options){if(this.characterId==='swim')return swimGhosts(this,c,options);if(this.characterId==='shiroko'){this.drawGroundGhosts(c,options);return;}for(const g of this.groundGhosts){const p=Math.max(0,1-g.age/.24);c.save();c.globalAlpha=(g.automatic?.68:.52)*p;if(!options.mobile&&!options.lowCost)c.filter='brightness(1.2) saturate(.7)';this.sprite(c,g.age<.075?9:g.age<.145?10:8,12+22*p,g.lane===1?-(options.jumpHeight??220):0);if(!options.mobile&&!options.lowCost)c.filter='none';if(options.flurryEffects){c.strokeStyle='#eafcff';c.lineWidth=5;c.lineCap='round';c.beginPath();c.moveTo(173,128-(g.lane===1?(options.jumpHeight??220):0));c.lineTo(263,128-(g.lane===1?(options.jumpHeight??220):0));c.stroke();}c.restore();}}
 draw(c,x=150,y=270,scale=1,options={}){
  c.imageSmoothingEnabled=true;c.imageSmoothingQuality=options.mobile?'medium':'high';
  if(this.ready&&this.characterId==='swim')return drawSwimmer(this,c,x,y,scale,options);
  if(this.ready&&!this.falling){
   this.drawMovementFX(c,x,y,scale,options);
   if(this.hook&&this.hookSheet&&this.sustainLane===null&&this.burstMix<.05&&!this.victory)return this.drawHook(c,x,y,scale,options);
   if(this.movement&&!this.victory&&this.burstMix<.05&&!(this.hurtAge<.085&&this.action==='run'&&this.holdLane===null)){
    if(this.sustainLane===0&&!this.holdStrike&&this.bodyMotion.lift<8)return this.drawMovement(c,x,y,scale,slideFrame(this.slideAge,this.slideClock),options,'slide');
    if(this.sustainLane===null&&!this.gripRelease&&this.bodyMotion.landAge<.18&&['run','land'].includes(this.action))return this.drawMovement(c,x,y,scale,landingFrame(this.bodyMotion.landAge),options,'land');
    if(this.sustainLane===null&&this.action==='run'&&this.slideReleaseAge<.10)return this.drawMovement(c,x,y,scale,23,options,'slide-exit');
    
   }
  }
  if(this.bodyMotion.initialized)options={...options,visualLift:this.bodyMotion.lift*(options.jumpHeight??220)/220,gripEntering:this.gripEntryAge<.11};
  if(this.characterId==='shiroko'&&this.ready&&this.matchedRun&&!this.falling&&
   !(this.hurtAge<.085)&&!this.victory&&this.action==='run'&&this.sustainLane===null&&
   !this.gripRelease&&this.burstMix<.05&&(options.visualLift??0)<3)
   return this.drawMatchedRun(c,x,y,scale,options);
  if(this.characterId==='shiroko')return super.draw(c,x,y,scale,options);if(!this.ready)return;
  if(this.falling||(this.hurtAge<.085&&this.action==='run'&&this.holdLane===null&&this.burstMix<.05))return this.drawRosterHurt(c,x,y,scale);
  if(this.airGripActive)return this.drawRosterGrip(c,x,y,scale,options);
  if(this.stride&&!this.victory&&(options.visualLift??0)<3&&this.sustainLane===null&&!this.holdStrike&&!this.gripRelease&&this.burstMix<.05&&['run','punch','land'].includes(this.action))return this.drawStride(c,x,y,scale,options);
  const pose=this.pose(),run=[0,1,2,3,4,5,7,1],punch=[8,8,9,10,8,8],kick=this.characterId==='hina'?[12,13,14,14,13,13]:[11,11,12,13,11,13];let index=pose.row===0?run[pose.frame]:pose.row===1?punch[pose.frame]:pose.row===2?kick[pose.frame]:13;
  let lift=options.visualLift??(this.action==='kick'?(options.jumpHeight??220)*this.liftRatio:0),lunge=this.action==='punch'?20*Math.exp(-this.time*13):this.action==='kick'?(options.kickLunge??26)*Math.exp(-this.time*5):0;
  if(this.holdStrike){index=this.holdStrike.lane?(this.characterId==='hina'?14:12):9;lift=options.visualLift??(options.jumpHeight??220)*this.liftRatio;}
  if(this.gripRelease){index=13;lift=options.visualLift??this.gripRelease.lift*Math.max(0,1-this.gripRelease.age/.2);}
  if(this.burstMix>.05){index=this.burstStrikeAge<.08?9:this.burstStrikeAge<.14?10:8;lift*=1-this.burstMix;lunge=this.burstMix*(8+24*Math.max(0,1-this.burstStrikeAge/.115));}
  if(this.victory){index=22;lift=0;lunge=0;}
  c.save();c.translate(x,y);c.scale(scale,scale);this.ghosts(c,options);
  const hit=Math.max(0,1-this.burstStrikeAge/.115),side=this.burstCombo%2?1:-1;
  if(this.burstMix>.05){c.translate(128,140);c.rotate(side*hit*.065*this.burstMix);c.translate(-128,-140);}
  const squash=Math.max(0,1-this.impactAge/.12)*this.impactStrength;if(squash){c.translate(128,249);c.scale(1+squash*.045,1-squash*.025);c.translate(-128,-249);}
  c.fillStyle='#366f9026';c.beginPath();c.ellipse(128,249,57,7,0,0,Math.PI*2);if(this.burstMix<.1)c.fill();
  if(options.flurryEffects&&(this.burstMix>.1&&hit>0||this.action==='punch'&&this.time<.12)){const strength=this.burstMix>.1?hit:Math.max(0,1-this.time/.12);c.save();c.globalAlpha=strength*.68;c.strokeStyle='#fff8dd';c.lineWidth=6;c.lineCap='round';for(let i=0;i<3;i++){c.beginPath();c.moveTo(155-i*12,128-lift+side*i*8);c.quadraticCurveTo(207,110-lift+side*i*8,267+strength*12,128-lift+side*i*11);c.stroke();}c.restore();}
  this.haloAt(c,155+lunge,4-lift+Math.sin(this.clock*2.7)*1.2);this.sprite(c,index,lunge,-lift);c.restore();
 }
 drawMovement(c,x,y,scale,index,options,kind){
  const f=this.movement.frames[index],curve=runCurve(this.runClock,kind==='run'&&Boolean(options.flurryEffects)),beat=this.holdBeat&&options.flurryEffects?Math.sin(Math.min(1,this.holdBeat.age/.24)*Math.PI):0;
  c.save();c.translate(x,y);c.scale(scale,scale);if(this.characterId==='shiroko')this.drawGroundGhosts(c,options);else this.ghosts(c,options);
  c.fillStyle='#366f9026';c.beginPath();c.ellipse(128,249,kind==='slide'?75:57,7,0,0,Math.PI*2);c.fill();
  c.translate(128,249);c.rotate(curve.lean+(kind==='slide'?-beat*.012:0));c.scale(1+curve.squash,1-curve.squash);c.translate(-128,-249);
  const dy=249-(f.foot??238)*1.06+curve.lift,dx=-8+(kind==='slide'?beat*4:0);this.haloAt(c,(f.halo?.x??148)+dx,(f.halo?.y??0)+curve.lift+(238-(f.foot??238))*1.06);c.drawImage(this.movement.atlas,f.x,f.y,f.w,f.h,dx,dy,256*1.06,256*1.06);
  if(kind==='slide'&&options.flurryEffects){c.strokeStyle='#e9fcff';c.lineWidth=3;c.lineCap='round';for(let i=0;i<3;i++){const drift=(this.slideClock*80+i*17)%50;c.beginPath();c.moveTo(16-drift,220+i*9);c.lineTo(60-drift,220+i*9);c.stroke();}}
  c.restore();
 }
 drawMovementFX(c,x,y,scale,options){if(!options.flurryEffects||!this.bodyMotion.initialized)return;const m=this.bodyMotion;c.save();c.translate(x,y);c.scale(scale,scale);c.lineCap='round';
  if(m.landAge<.18){const p=m.landAge/.18;c.globalAlpha=(1-p)*.55;c.strokeStyle='#e9fcff';c.lineWidth=3;for(const side of [-1,1]){c.beginPath();c.moveTo(128+side*(15+p*25),249);c.quadraticCurveTo(128+side*(38+p*35),236-p*8,128+side*(64+p*37),246);c.stroke();}}
  else if(Math.abs(m.velocity)>230){c.globalAlpha=.32;c.strokeStyle='#dafaff';c.lineWidth=3;for(let i=0;i<2;i++){const base=210-m.lift+i*17;c.beginPath();c.moveTo(85-i*18,base+18);c.quadraticCurveTo(62-i*16,base,76-i*18,base-26);c.stroke();}}
  c.restore();}
 drawMatchedRun(c,x,y,scale,options){
  const phase=this.pose().frame,atlas=this.matchedRun;
  const frame=this.characterId==='swim'?SWIM_RUN_FRAMES[phase]:phase;
  const width=atlas.width/4,height=atlas.height/2;
  const [ox,oy]=RUN_OFFSETS[frame],[hx,hy]=RUN_HALOS[frame];
  c.save();
  c.translate(x,y);
  c.scale(scale,scale);
  this.ghosts(c,options);
  c.fillStyle='#366f9026';
  c.beginPath();
  c.ellipse(128,249,60,7,0,0,Math.PI*2);
  c.fill();
  if(this.profile?.runStyle==='punch'){
   // The swimmer's planted sole sits at 250/256 of a cell.
   const swim=this.characterId==='swim';
   const spriteScale=this.characterId==='shiroko'?1:1.06;
   const dx=this.characterId==='shiroko'?0:-8,dy=249-(swim?250:238)*spriteScale;
   const curve=runCurve(this.runClock,Boolean(options.flurryEffects));
   if(this.characterId==='hina'&&options.flurryEffects){
    // Lowest at compression (82ms), highest during flight (192ms).
    const phase=(this.runClock-.0825)*4*Math.PI/RUN_CYCLE;
    const drive=(1-Math.cos(phase))*.5;
    curve.lift=-5*drive;
    curve.squash=.014*Math.cos(phase);
    curve.lean=.018*Math.sin(phase);
   }
   c.translate(128,249);c.rotate(curve.lean);c.scale(1+curve.squash,1-curve.squash);c.translate(-128,-249);
   this.haloAt(c,155,swim?-9:this.characterId==='shiroko'?15:4);
   c.drawImage(atlas,frame%4*width,Math.floor(frame/4)*height,width,height,
    dx,dy+curve.lift,256*spriteScale,256*spriteScale);
   c.restore();return;
  }
  this.haloAt(c,hx,hy-5);
  // Register complete long-hair silhouettes that extend left of a cell edge.
  const bleed=this.profile?.runLeftBleed?.[frame]??0;
  const pixelScale=192/width;
  c.drawImage(atlas,frame%4*width-bleed,Math.floor(frame/4)*height,width+bleed,height,ox-bleed*pixelScale,oy,192+bleed*pixelScale,256);
  c.restore();
 }
 drawStride(c,x,y,scale,options){
  if(this.action==='run'&&this.matchedRun)return this.drawMatchedRun(c,x,y,scale,options);
  const {index,bank}=strideSprite(this.runClock,this.action,this.time),f=this.stride.frames[index],lunge=bank===1?12*Math.exp(-this.time*18):bank===2?2:0,curve=runCurve(this.runClock,Boolean(options.flurryEffects));
  c.save();c.translate(x,y);c.scale(scale,scale);this.ghosts(c,options);c.fillStyle='#366f9026';c.beginPath();c.ellipse(128,249,57,7,0,0,Math.PI*2);c.fill();
  // The complete painted pose follows the same root curve during running and
  // striking. No body part is detached, and an attack never restarts the gait.
  c.translate(128,249);c.rotate(curve.lean);c.scale(1+curve.squash,1-curve.squash);c.translate(-128,-249+curve.lift);
  const squash=Math.max(0,1-this.impactAge/.12)*this.impactStrength;if(squash){c.translate(128,249);c.scale(1+squash*.035,1-squash*.02);c.translate(-128,-249);}
  if(bank===1&&options.flurryEffects){c.save();c.globalAlpha=Math.max(0,1-this.time/.10)*.65;c.strokeStyle='#fff8dd';c.lineWidth=5;c.lineCap='round';for(let i=0;i<3;i++){c.beginPath();c.moveTo(166-i*9,125+i*8);c.quadraticCurveTo(214,113+i*7,266,125+i*9);c.stroke();}c.restore();}
  this.haloAt(c,(f.halo?.x??155)+lunge,f.halo?.y??4);c.drawImage(this.stride.atlas,f.x,f.y,f.w,f.h,lunge-8,249-238*1.06,256*1.06,256*1.06);c.restore();
 }
 drawRosterGrip(c,x,y,scale,options){const relaxed=Boolean(this.glide),index=rosterGripFrameAt(this.gripClock,relaxed,Boolean(options.flurryEffects)),f=relaxed?this.glide.frames[index]:this.atlasFrames.frames[index],atlas=relaxed?this.glide.atlas:this.atlas,hand=f.hand,point=options.gripPoint??{x:x+99,y:y-39.1},hx=(point.x-x)/scale,baseHy=(point.y-y)/scale,recoil=this.holdBeat&&options.flurryEffects?Math.sin(Math.min(1,this.holdBeat.age/.24)*Math.PI)*(relaxed?.012:.04):0;this.gripLift=249-(baseHy+((f.feetY??238)-hand.y)*1.06);const hy=baseHy+(!options.gripEntering||options.visualLift===undefined?0:Math.max(0,this.gripLift-options.visualLift));
  c.save();c.translate(x,y);c.scale(scale,scale);this.ghosts(c,options);
  if(options.flurryEffects){c.save();c.translate(hx,hy);c.lineCap='round';for(const w of gripWindSegments(this.gripClock)){c.globalAlpha=w.alpha;c.strokeStyle='#8ad9ed';c.lineWidth=3;c.beginPath();c.moveTo(w.fromX,w.y);c.quadraticCurveTo((w.fromX+w.toX)/2,w.y+w.bend,w.toX,w.y);c.stroke();}c.restore();}
  c.translate(hx,hy);c.rotate(.10+(options.flurryEffects?Math.sin(this.gripClock*(relaxed?1.8:2.3))*(relaxed?.015:.025):0)-recoil);c.scale(1.06,1.06);c.translate(-hand.x,-hand.y);this.haloAt(c,f.halo?.x??145,f.halo?.y??-5);c.drawImage(atlas,f.x,f.y,f.w??256,f.h??256,0,0,256,256);c.restore();
 }
 drawRosterHurt(c,x,y,scale){const a=this.hurtAge??0,index=this.falling?(a<.36?18:a<.6?19:a<1.1?20:21):18,lift=this.falling?this.fallLift*(1-Math.min(1,a/.55))**2:0;c.save();c.translate(x,y-lift*scale);c.scale(scale,scale);this.sprite(c,index);this.haloAt(c,index>=20?147:155,index>=20?143:1);c.restore();}
}
