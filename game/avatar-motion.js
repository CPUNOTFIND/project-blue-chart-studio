import {STRIDE_CYCLE,stridePhase} from './stride.js';
import {MOVEMENT_RUN_CYCLE} from './animation-timing.js';
export function runFrame12(clock=0){const t=Math.max(0,clock)%MOVEMENT_RUN_CYCLE;return (t>=STRIDE_CYCLE?6:0)+stridePhase(t>=STRIDE_CYCLE?t-STRIDE_CYCLE:t);}
export function runCurve(clock=0,animate=true){if(!animate)return {lift:0,lean:0,squash:0};const p=clock/STRIDE_CYCLE*Math.PI*4;return {lift:-(Math.sin(p/2)**2)*2.8,lean:Math.sin(p)*.012,squash:Math.cos(p)*.009};}
export function slideFrame(age,clock=0){return age<.045?18:age<.10?19:20+Math.floor(Math.max(0,clock)/.16)%3;}
export function landingFrame(age){return 12+Math.min(5,Math.floor(Math.max(0,age)/.18*6));}
export class AvatarMotion{
 constructor(){this.reset();}
 reset(){this.lift=0;this.velocity=0;this.peak=0;this.wasAloft=false;this.landAge=Infinity;this.landCount=0;this.initialized=false;}
 update(dt,target,canLand=true){if(dt<=0)return;this.initialized=true;this.landAge+=dt;const old=this.lift;this.lift=target+(old-target)*Math.exp(-dt/.022);this.velocity=(this.lift-old)/dt;if(target>3){this.landAge=Infinity;this.peak=Math.max(this.peak,target);}if(this.lift>6||target>6)this.wasAloft=true;
  if(this.wasAloft&&target<.01&&this.lift<3&&canLand){this.lift=0;this.landAge=0;this.landCount++;this.wasAloft=false;this.strength=Math.max(.4,Math.min(1,this.peak/220));this.peak=0;}
 }
}

// Logical seconds. Extend sharply, hang at contact, then settle without
// stopping either the music clock or the lane transition.
export function hookPose(up,age){
 const strike=up?.037:.032;
 const frame=up?(age<.012?0:age<strike?1:age<.084?2:1)
               :(age<.013?2:age<strike?1:age<.105?3:0);
 const drive=Math.min(1,Math.max(0,age/strike));
 const recover=Math.min(1,Math.max(0,(age-strike-.026)/.094));
 const reach=(up?27:44)*drive*drive*(1-recover*(2-recover));
 const flash=Math.max(0,1-Math.abs(age-strike)/.061);
 return {frame,reach,flash,sign:up?-1:1};
}
