import {airGripLayout,airGripFrameAt,airGripLean,gripWindSegments} from './hold-pose.js';
import {CHARACTER_SPEED,SHIROKO_RUN_TIMES as runTimes,RUN_CYCLE,PUNCH_FRAME_TIMES} from './animation-timing.js';
import {SHIROKO_ART} from './character-art.js';
import {loadImage} from './image-resources.js';
export const RUN_OFFSETS=[[26.5,14],[26.25,14],[26.5,14],[25.75,14],[26.25,14.5],[26,13],[26.25,14],[25.75,14]];
export const RUN_HALOS=[[160,24],[160,28],[160,24],[160,23],[160,25],[160,27],[160,24],[160,24]];
const attackHalos=[[[166,32],[161,26],[161,22],[165,31],[166,13],[168,13]],[[150,42],[157,17],[141,28],[142,23],[163,13],[169,14]],[[156,21],[152,47],[158,27],[161,13],[163,20],[171,9]]];
const clips={punch:PUNCH_FRAME_TIMES.map((time,i)=>[i+2,time]),kick:[[2,.085],[3,.055],[4,.060],[5,.070]],land:[[0,.025],[1,.075],[2,.035],[3,.035],[4,.035],[5,.035]]};
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
const load=loadImage;
export class Shiroko {
  constructor(){this.ready=false;this.action='run';this.time=0;this.clock=0;this.halo={x:160,y:24};this.holdLane=null;this.stopTime=0;this.impactAge=1;this.impactStrength=0;this.burstMix=0;this.burstStrikeAge=1;this.burstCombo=0;this.hurtAge=Infinity;this.hurtCooldown=0;this.falling=false;this.fallLift=0;this.sustainLane=null;this.holdBeat=null;this.holdStrike=null;this.groundGhosts=[];this.gripRelease=null;this.gripLift=113;this.gripClock=0;}
  async load(){[this.run,this.attacks,this.ring,this.fall,this.grip,this.chase]=await Promise.all(['run','attacks','ring','fall','grip','chase'].map(key=>load(new URL('../assets/'+SHIROKO_ART[key],import.meta.url))));this.ready=true;}
  get airGripActive(){return !this.falling&&this.sustainLane===1&&this.burstMix<.05;}
  setHolds(lanes){const next=lanes.includes(1)?1:lanes.includes(0)?0:null;if(next!==this.sustainLane)this.holdBeat=null;if(this.sustainLane===1&&next!==1&&!this.falling)this.gripRelease={age:0,lift:this.gripLift??113};if(next===1){this.gripRelease=null;if(this.sustainLane!==1)this.gripClock=0;}if(this.holdStrike&&next!==this.sustainLane){const s=this.holdStrike,lift=this.liftRatio;s.end=next===1?1:0;if(s.age>=.085){s.returnStart=lift;s.returnAt=s.age;s.endAt=Math.max(s.endAt,s.age+.10);}}this.sustainLane=next;}
  get liftRatio(){
    if(this.holdStrike){const s=this.holdStrike,peak=s.lane?1:0,from=s.returnStart??peak,at=s.returnAt??.085;return s.age<.035?s.start+(peak-s.start)*smooth(s.age/.035):s.age<at?peak:from+(s.end-from)*smooth((s.age-at)/(s.endAt-at));}
    if(this.holdLane===1)return 1;
    return this.action==='kick'?Math.max(0,1-Math.min(1,this.time/.27)**2):0;
  }
  hurt(fatal=false){
    if(this.falling)return;
    if(!fatal){if(this.hurtCooldown>0)return;this.hurtAge=0;this.hurtCooldown=.18;return;}
    const lift=this.airGripActive?(this.gripLift??113):this.gripRelease?this.gripRelease.lift*(1-smooth(this.gripRelease.age/.20)):this.liftRatio*220;
    this.hurtAge=0;this.falling=true;this.fallLift=this.burstMix*127+lift;this.holdLane=null;this.sustainLane=null;this.holdBeat=null;this.holdStrike=null;this.gripRelease=null;this.groundGhosts=[];this.burstMix=0;this.stopTime=0;
  }
  trigger(lane){if(this.falling)return;if(this.sustainLane===1&&lane===0){this.groundGhosts.push({age:0,confirmed:false,strength:.65});this.groundGhosts=this.groundGhosts.slice(-4);this.hurtAge=Infinity;return;}this.gripRelease=null;const start=this.liftRatio;this.holdStrike=this.sustainLane!=null&&lane!==this.sustainLane?{lane,age:0,start,end:this.sustainLane===1?1:0,endAt:.28}:null;this.hurtAge=Infinity;this.stopTime=0;this.action=lane?'kick':'punch';this.time=0;this.halo.x=lane?141:161;this.halo.y=lane?28:22;}
  impact(lane,accent=false,burst=false){if(this.falling)return;if(this.sustainLane===1&&lane===0&&!burst){let ghost=this.groundGhosts.at(-1);if(!ghost||ghost.age>0||ghost.confirmed){this.trigger(lane);ghost=this.groundGhosts.at(-1);}ghost.confirmed=true;ghost.strength=accent?1:.8;return;}this.trigger(lane);this.stopTime=burst?.014:accent?.043:.029;this.impactAge=0;this.impactStrength=accent?1:.65;}
  holdTap(lane){if(this.falling)return;if(this.sustainLane===1){this.groundGhosts.push({age:0,lane,confirmed:true,strength:1,automatic:true});this.groundGhosts=this.groundGhosts.slice(-4);this.hurtAge=Infinity;}else this.impact(lane);this.holdBeat={age:0,lane};}
  flurryStrike(){if(this.falling)return;this.hurtAge=Infinity;this.stopTime=0;this.burstCombo++;this.burstStrikeAge=0;this.action='punch';this.time=.07;}
  setBurst(active,dt){const goal=active?1:0;this.burstMix+=(goal-this.burstMix)*(1-Math.exp(-dt*(active?24:18)));if(this.burstMix<.001)this.burstMix=0;}
  reset(){this.action='run';this.time=0;this.holdLane=null;this.sustainLane=null;this.holdBeat=null;this.holdStrike=null;this.gripRelease=null;this.gripLift=113;this.gripClock=0;this.groundGhosts=[];this.stopTime=0;this.impactAge=1;this.burstMix=0;this.burstStrikeAge=1;this.burstCombo=0;this.hurtAge=Infinity;this.hurtCooldown=0;this.falling=false;this.fallLift=0;}
  update(dt,speed=CHARACTER_SPEED){
    this.hurtAge=(this.hurtAge??Infinity)+dt;
    this.hurtCooldown=Math.max(0,this.hurtCooldown-dt);
    if(this.falling)return;
    if(this.holdBeat){this.holdBeat.age+=dt;if(this.holdBeat.age>=.24)this.holdBeat=null;}
    if(this.airGripActive)this.gripClock+=dt*speed;
    if(this.gripRelease){this.gripRelease.age+=dt;if(this.gripRelease.age>=.20){this.gripRelease=null;this.action='land';this.time=0;}}
    let live=0;
    for(const g of this.groundGhosts){g.age+=dt;if(g.age<.24)this.groundGhosts[live++]=g;}
    this.groundGhosts.length=live;
    this.impactAge+=dt;this.burstStrikeAge+=dt;this.clock+=dt*speed;
    const movement=Math.max(0,dt-this.stopTime);this.stopTime=Math.max(0,this.stopTime-dt);this.time+=movement*speed;
    if(this.holdStrike){this.holdStrike.age+=dt;if(this.holdStrike.age<this.holdStrike.endAt)return;const lane=this.holdStrike.lane;this.holdStrike=null;this.action=this.sustainLane!==null?(this.sustainLane?'kick':'punch'):lane?'land':'run';this.time=this.sustainLane!==null?.03:0;}
    if(this.action!=='run'){
      const duration=clips[this.action].reduce((s,x)=>s+x[1],0);
      if(this.holdLane!==null&&this.time>=duration){this.action=this.holdLane?'kick':'punch';this.time=.03;}
      else if(this.time>=duration){this.action=this.action==='kick'?'land':'run';this.time=0;}
    }
  }
  pose(){
    if(this.sustainLane===0&&!this.holdStrike&&this.burstMix<.05){const age=this.holdBeat?.age;return {row:1,frame:age===undefined?1:age<.075?2:age<.145?3:age<.215?4:5};}
    if(this.action==='run'){
      let t=(this.runClock ?? this.time)%RUN_CYCLE;
      for(let f=0;f<8;f++){if(t<runTimes[f])return{row:0,frame:f};t-=runTimes[f];}
      return{row:0,frame:0};
    }
    const clip=clips[this.action];let t=this.time;
    for(const [f,len] of clip){if(t<len)return{row:this.action==='punch'?1:this.action==='kick'?2:3,frame:f};t-=len;}
    return{row:this.action==='punch'?1:this.action==='kick'?2:3,frame:5};
  }
  draw(ctx,x=150,y=270,scale=1,options={}){
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality=options.mobile?'medium':'high';
    if(!this.ready)return;
    if(this.falling||(this.hurtAge<.085&&this.action==='run'&&this.holdLane===null&&this.burstMix<.05)){this.drawHurt(ctx,x,y,scale);return;}
    if(this.airGripActive){this.drawAirGrip(ctx,x,y,scale,options);return;}
    let {row,frame}=this.pose();let lift=options.visualLift??0,lunge=0;const burst=this.burstMix,hit=Math.max(0,1-this.burstStrikeAge/.115),side=this.burstCombo%2?1:-1;
    if(this.action==='kick'){const p=Math.min(1,this.time/.27),jump=options.jumpHeight??110;lift=options.visualLift??(this.holdLane===1?jump:jump*(1-p*p));lunge=(options.kickLunge??0)*Math.exp(-this.time*5);}
    if(this.action==='punch')lunge=20*Math.exp(-this.time*13);
    if(this.holdStrike){const s=this.holdStrike;row=s.lane?2:1;frame=s.age<.075?3:s.age<.145?4:5;lift=options.visualLift??(options.jumpHeight??110)*this.liftRatio;lunge=22*Math.exp(-s.age*12);}
    if(burst>.05){row=1;frame=this.burstStrikeAge<.065?3:this.burstStrikeAge<.115?4:2;lift*=1-burst;lunge=burst*(8+24*hit);}
    if(this.gripRelease){row=3;frame=Math.min(5,Math.floor(this.gripRelease.age/.20*6));lift=options.visualLift??this.gripRelease.lift*(1-smooth(this.gripRelease.age/.20));lunge=0;}
    const halo=row===0?RUN_HALOS[frame]:attackHalos[row-1][frame];
    const ease=1-Math.exp(-1/60*25);this.halo.x+=(halo[0]-this.halo.x)*ease;this.halo.y+=(halo[1]-this.halo.y)*ease;
    ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
    this.drawGroundGhosts(ctx,options);
    if(burst>.05){ctx.translate(128,140);ctx.rotate(side*hit*.065*burst);ctx.translate(-128,-140);}
    const squash=Math.max(0,1-this.impactAge/.12)*this.impactStrength;
    if(squash){ctx.translate(128,249);ctx.scale(1+squash*.045,1-squash*.025);ctx.translate(-128,-249);}
    ctx.fillStyle='#366f9026';ctx.beginPath();ctx.ellipse(128,249,60-lift*.1,7-lift*.015,0,0,Math.PI*2);if(burst<.1)ctx.fill();
    if(this.holdStrike&&this.holdStrike.age<.14&&options.flurryEffects){const s=this.holdStrike;cappedTrail(ctx,s,lift,options.jumpHeight??110);}
    ctx.save();ctx.translate(lunge+this.halo.x,this.halo.y-5-lift+Math.sin(this.clock*2.7)*.7);ctx.rotate(.13);ctx.scale(1,.53);if(!options.mobile){ctx.shadowColor='#39eaf1';ctx.shadowBlur=3;}ctx.drawImage(this.ring,-60,-60,120,120);ctx.restore();
    if(row===0){const [ox,oy]=RUN_OFFSETS[frame];ctx.drawImage(this.run,frame%4*384,Math.floor(frame/4)*512,384,512,ox,oy-lift,192,256);}
    else {
      if(burst>.1&&hit>0&&options.flurryEffects){ctx.save();ctx.globalAlpha=hit*.24;ctx.drawImage(this.attacks,3*256,256,256,256,lunge-17,-lift+side*11,256,256);ctx.restore();ctx.save();ctx.strokeStyle='#fff9d8';ctx.lineWidth=7;ctx.lineCap='round';for(let i=0;i<3;i++){ctx.beginPath();ctx.moveTo(150-i*12,130+side*(i*11+4));ctx.quadraticCurveTo(195,108+side*i*8,249+hit*16,126+side*i*12);ctx.stroke();}ctx.restore();}
      if (burst > .05 && this.chase) {
        const phase = this.burstStrikeAge < .11 ? 1 + this.burstCombo % 2 : 0;
        this.drawChasePose(ctx, phase, 1, lunge, -lift);
      } else {
        ctx.drawImage(this.attacks,frame*256,row*256,256,256,lunge,-lift,256,256);
      }
    }
    ctx.restore();
  }
  drawAirGrip(c,x,y,scale,options){
    const frame=airGripFrameAt(this.gripClock,Boolean(options.flurryEffects)),layout=airGripLayout(x,y,scale,options.gripPoint,frame),s=layout.spriteScale,beat=this.holdBeat&&options.flurryEffects?Math.sin(Math.min(1,this.holdBeat.age/.24)*Math.PI)*.04:0,sway=airGripLean(this.gripClock,Boolean(options.flurryEffects))-beat;this.gripLift=layout.feetLift;
    c.save();c.translate(x,y);c.scale(scale,scale);this.drawGroundGhosts(c,options);if(options.gripEntering&&options.visualLift!==undefined)c.translate(0,Math.max(0,layout.feetLift-options.visualLift));
    if(options.flurryEffects){c.save();c.translate(layout.handX,layout.handY);c.lineCap='round';for(const w of gripWindSegments(this.gripClock)){c.globalAlpha=w.alpha;c.beginPath();c.moveTo(w.fromX,w.y);c.quadraticCurveTo((w.fromX+w.toX)/2,w.y+w.bend,w.toX,w.y);c.strokeStyle='#6bc9df';c.lineWidth=4;c.stroke();c.strokeStyle='#f5fdff';c.lineWidth=1.8;c.stroke();}c.restore();}
    c.save();c.translate(layout.handX,layout.handY);c.rotate(sway);
    c.save();c.translate((frame.haloX-frame.anchorX)*s,(frame.haloY-frame.anchorY)*s);c.rotate(.13);c.scale(1,.53);c.drawImage(this.ring,-60,-60,120,120);c.restore();
    c.drawImage(this.grip,frame.sx,frame.sy,512,512,-frame.anchorX*s,-frame.anchorY*s,layout.width,layout.height);c.restore();c.restore();
  }
  drawChasePose(ctx, phase, row, x, y) {
    const width = this.chase.width / 3;
    const height = this.chase.height / 2;
    ctx.drawImage(this.chase, phase * width, row * height, width, height, x, y, 256, 256);
  }
  drawGroundGhosts(c,options){
    for(const g of this.groundGhosts){
      const fade=1-smooth(g.age/.24),frame=g.automatic?(g.age<.075?2:g.age<.145?3:g.age<.215?4:5):g.age<.065?3:g.age<.13?4:5,lunge=12+26*Math.exp(-g.age*18)*g.strength;
      c.save();if(g.lane===1)c.translate(0,-(options.jumpHeight??110));c.globalAlpha=(g.automatic?.68:.52)*fade;if(!options.mobile&&!options.lowCost)c.filter='brightness(1.25) saturate(.65)';
      if (this.chase) {
        const phase = g.age < .035 ? 0 : g.age < .14 ? 1 : 2;
        this.drawChasePose(c,phase,0,lunge,0);
      } else {
        c.drawImage(this.attacks,frame*256,256,256,256,lunge,0,256,256);
      }
      if(!options.mobile&&!options.lowCost)c.filter='none';
      if(options.flurryEffects&&g.age<.12){c.globalAlpha=fade*.65;c.lineCap='round';c.strokeStyle='#8ce5f0';c.lineWidth=5;c.beginPath();c.moveTo(158,g.automatic?128:128-(options.jumpHeight??110));c.quadraticCurveTo(g.automatic?208:116,g.automatic?110:42,237,128);c.stroke();c.strokeStyle='#fff7d9';c.lineWidth=g.automatic?5:3;c.beginPath();c.moveTo(172,125);c.lineTo(248+g.strength*15,125);c.stroke();}c.restore();
    }
  }
  drawHurt(c,x,y,scale){
    const age=this.hurtAge??0,cuts=[.17,.36,.59,.84,1.08],frame=this.falling?cuts.filter(t=>age>=t).length:0;
    const baseline=[506,508,506,487,485,487][frame],head=[[132,12],[144,28],[149,53],[145,56],[171,80],[185,103]][frame];
    const p=Math.min(1,age/.55),lift=this.falling?this.fallLift*(1-p)*(1-p):0,recoil=-Math.sin(Math.min(1,age/(this.falling?.38:.085))*Math.PI)*(this.falling?12:4);
    c.save();c.translate(x+recoil,y-lift*scale);c.scale(scale,scale);
    c.fillStyle='#366f9038';c.beginPath();c.ellipse(128,249,frame>3?103:66,7,0,0,Math.PI*2);c.fill();
    c.drawImage(this.fall,frame%3*512,Math.floor(frame/3)*512,512,512,0,249-baseline/2,256,256);
    c.save();c.translate(head[0],249-baseline/2+head[1]-12+Math.sin(age*5)*2);c.rotate(.13+(this.falling?Math.min(1,age)*.34:0));c.scale(1,.53);c.globalAlpha=this.falling?.65:1;c.drawImage(this.ring,-60,-60,120,120);c.restore();c.restore();
  }
}
function cappedTrail(c,strike,lift,jump){c.save();c.globalAlpha=(1-strike.age/.14)*.65;c.lineCap='round';c.strokeStyle='#74dce9';c.lineWidth=9;c.beginPath();c.moveTo(167,132-strike.start*jump);c.quadraticCurveTo(218,132-(strike.start*jump+lift)/2,241,132-lift);c.stroke();c.strokeStyle='#fff7ce';c.lineWidth=3;c.stroke();c.restore();}
function rect(c,x,y,w,h,r,fill){c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();}
export function drawCampus(c,time=0,theme='sky',dim=0){
 const colors=theme==='peach'?['#fce9dd','#fff8ed','#e6c6b8']:theme==='lilac'?['#e4e5fa','#f6f5ff','#c8cee6']:['#d8f2fc','#f3fbff','#bbdfe9'];
 const g=c.createLinearGradient(0,0,0,520);g.addColorStop(0,colors[0]);g.addColorStop(1,colors[1]);c.fillStyle=g;c.fillRect(0,0,1280,640);
 const ellipse=(x,y,rx,ry,col)=>{c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fillStyle=col;c.fill();};
 for(let k=-1;k<3;k++){let x=260+k*630-(time*9)%630;ellipse(x,105,76,19,'#ffffffa0');ellipse(x-25,92,35,28,'#ffffffa0');ellipse(x+20,88,40,34,'#ffffffa0');}
 const shift=(time*23)%1480;
 for(let k=-1;k<2;k++)for(const [bx,by,w,h] of [[40,290,230,180],[320,235,285,235],[650,315,165,155],[1030,270,290,200]]){
  const x=bx+k*1480-shift;rect(c,x,by,w,h,2,'#e8f1f3');rect(c,x-5,by-6,w+10,7,1,colors[2]);
  for(let yy=by+18;yy<by+h-18;yy+=32)for(let xx=x+16;xx<x+w-16;xx+=27)rect(c,xx,yy,14,19,1,colors[2]+'99');
 }
 c.fillStyle='#deeee5';c.fillRect(0,470,1280,50);
 c.strokeStyle=colors[2];c.lineWidth=3;
 for(const y of [459,494]){c.beginPath();c.moveTo(0,y);c.lineTo(1280,y);c.stroke();}
 for(let x=-(time*55)%100;x<1280;x+=100)c.fillRect(x,459,3,61);
 c.fillStyle='#f6f0e5';c.fillRect(0,520,1280,120);c.fillStyle=colors[2];c.fillRect(0,518,1280,5);
 c.strokeStyle='#e6decd';c.lineWidth=1;
 for(let x=-(time*180)%180;x<1280;x+=180){c.beginPath();c.moveTo(x,523);c.lineTo(x-40,640);c.stroke();}
 c.fillStyle='#ffffffbb';c.fillRect(0,577,1280,4);
 if(dim){c.fillStyle=`rgba(15,33,51,${dim/100})`;c.fillRect(0,0,1280,640);}
}
