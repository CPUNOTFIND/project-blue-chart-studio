const clamp=t=>Math.max(0,Math.min(1,t));
export function targetFlightEligible(note,tail=false){
 if(note.fxRegrab||note.type==='gear'||note.type==='heal')return false;
 if(note.type==='burst')return Boolean(note.burstEnd);
 return note.end?tail:true;
}
export function targetFlightPose(age,{lane=0,burst=false,accent=false,hammer=false,judgeX=412,viewWidth=1280,originX=0,originY=0,laneY=lane?325:470,viewTop=0,viewBottom=640,soft=false}={}){
 age=Math.max(0,age);const distance=Math.max(150,viewWidth-76-judgeX-originX),life=Math.max(.94,Math.min(1.32,.82+distance/2500));
 const p=clamp((age-.035)/(life-.035)),ease=p*(2-p),compression=Math.max(0,1-age/.04),shrink=1-.34*p;
 const endY=lane?viewTop+100:Math.max(laneY+55,viewBottom-68),vertical=endY-laneY-originY;
 return {x:distance*ease,y:vertical*ease-(lane?22:38)*Math.sin(p*Math.PI),
  angle:(lane?-1:1)*(soft?1.1:hammer?7:5.5)*Math.PI*p,
  scaleX:(1-compression*.27)*shrink,scaleY:(1+compression*.17)*shrink,
  alpha:age>=life?0:(age<.035?1:soft?.65:.88)*(1-clamp((p-.82)/.18)),
  flash:Math.max(0,1-age/.075),progress:p,life};
}
// A single hit-shaped pulse. It never restarts from an idle beat or animation clock.
export function targetHitPose(age,{lane=0,accent=false,burst=false}={}){
 age=Math.max(0,age);const p=clamp(age/.24),compression=Math.max(0,1-age/.045),rebound=Math.sin(clamp((age-.035)/.085)*Math.PI)*.075;
 const flight=Math.max(0,age-.035),force=accent?1.18:1;
 return {x:burst?114+flight*570:flight*450*force,y:-flight*(lane?260:195)*force+flight*flight*160,
  scaleX:(1-compression*.27+rebound)*(1-p*.2),scaleY:(1+compression*.17-rebound*.6)*(1-p*.2),
  angle:(lane?-1:1)*flight*4.8,alpha:1-clamp((age-.065)/.175),flash:Math.max(0,1-age/.055)};
}
export function burstHitPose(age,hits=0){
 age=Math.max(0,age);const compression=Math.max(0,1-age/.045),rebound=Math.sin(clamp((age-.035)/.085)*Math.PI)*.065,pulse=compression-rebound;
 return {x:pulse*18,y:-Math.abs(pulse)*5,scaleX:1-pulse*.19,scaleY:1+pulse*.13,angle:(hits%2?1:-1)*pulse*.05,flash:Math.max(0,1-age/.05)};
}
