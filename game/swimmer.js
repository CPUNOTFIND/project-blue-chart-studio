// Whole-body frames, measured from the same grid so crouching never enlarges the head.
// Contact, compression, knee drive, flight. Switch rows at passing,
// so the near arm moves forward as the near leg pushes back.
export const SWIM_RUN_FRAMES=Object.freeze([0,1,6,7,4,5,2,3]);
const size=.82;
function paint(a,c,i,left,top){
 const f=a.atlasFrames.frames[i];
 c.drawImage(a.atlas,f.x,f.y,f.w,f.h,left,top,f.w*size,f.h*size);
}
export function swimGhosts(a,c,options){
 for(const g of a.groundGhosts){
  const t=Math.max(0,1-g.age/.24);
  c.save();c.globalAlpha*=t*.62;
  const i=g.age<.11?3:2;
  paint(a,c,i,49+26*t,249-a.atlasFrames.frames[i].h*size-(g.lane?(options.jumpHeight??220):0));
  c.restore();
 }
}
export function drawSwimmer(a,c,x,y,scale,o){
 const jump=o.jumpHeight??220;
 let lift=a.bodyMotion.lift*jump/220,i=0,lunging=0;
 if(!a.falling)a.drawMovementFX(c,x,y,scale,o);
 if(a.falling){
  i=a.hurtAge<.29?12:a.hurtAge<.62?13:14;
  lift=a.fallLift*Math.max(0,1-a.hurtAge/.29);
 }else if(a.victory)i=15;
 else if(a.airGripActive)i=o.flurryEffects&&a.gripClock%.8>=.4?9:8;
 else if(a.burstMix>.05){
  i=a.burstStrikeAge<.068?3:a.burstStrikeAge<.13?2:1;
  lift*=1-a.burstMix;lunging=i===3?40:15;
 }else if(a.hook)i=a.hook.lane?5:7;
 else if(a.sustainLane===0&&!a.holdStrike)i=a.slideAge<.06?4:a.slideClock%.5<.25?10:11;
 else if(a.action==='punch'){
  i=[1,2,3,3,2,0][a.pose().frame]??0;lunging=i===3?35:i===2?18:0;
 }else if(a.action==='kick')i=6;
 else if(a.hurtAge<.085)i=12;
 else if(a.bodyMotion.landAge<.105||a.slideReleaseAge<.075)i=4;
 else if(lift<3&&a.action==='run'&&a.matchedRun)return a.drawMatchedRun(c,x,y,scale,o);
 const f=a.atlasFrames.frames[i];
 let left=128-f.w*size/2+lunging,top=249-lift-f.h*size;
 if(f.hand){
  const grip=o.gripPoint??{x:x+99,y:y-39.1};
  left=(grip.x-x)/scale-f.hand.x*size;top=(grip.y-y)/scale-f.hand.y*size;
  a.gripLift=249-top-f.h*size;
  if(a.gripEntryAge<.11)top+=Math.max(0,a.gripLift-lift);
 }
 c.save();c.translate(x,y);c.scale(scale,scale);
 swimGhosts(a,c,o);
 a.haloAt(c,left+f.w*size*(i===14?.66:i===10||i===11?.41:.55),top-4);
 paint(a,c,i,left,top);c.restore();
}
