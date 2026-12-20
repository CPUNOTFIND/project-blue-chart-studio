const handheldQuery=globalThis.matchMedia?.('(any-pointer: coarse)'),mobileAgent=/Android|iPhone|iPad|Mobile/i.test(globalThis.navigator?.userAgent??'');
export function deviceClass(nav=globalThis.navigator??{},display=globalThis.screen??{}){
 const ua=nav.userAgent??'',ipad=/iPad/i.test(ua)||(/Macintosh|MacIntel/i.test(ua+' '+nav.platform)&&nav.maxTouchPoints>1);
 const apple=ipad||/iPhone|iPod/i.test(ua);
 const tablet=ipad||(/Android/i.test(ua)&&Math.min(display.width,display.height)>=600);
 return {apple,tablet};
}
const device=deviceClass();
// Touch-capable PCs also expose a coarse pointer. Keyboard UI follows the OS, not the render budget.
export function showKeyboardByDefault(nav=globalThis.navigator??{}){
 const ua=nav.userAgent??'';
 return !deviceClass(nav).tablet&&!nav.userAgentData?.mobile&&!/Android|iPhone|iPod|iPad|Mobile|Windows Phone/i.test(ua);
}
export function isHandheld(){return Boolean(device.tablet||mobileAgent||handheldQuery?.matches);}
// A touchscreen laptop can report both coarse and fine pointing devices.
const desktopPointer=globalThis.matchMedia?.('(pointer: fine) and (hover: hover)');
export function nativeNoteRefresh(mobile=isHandheld()){return !mobile||(!mobileAgent&&Boolean(desktopPointer?.matches));}

// Audio is produced in blocks, while the display presents at regular vsyncs.
// Advance by the actual frame interval. Correct phase, never smooth positions
// toward a moving target (which would introduce a speed-dependent lag).
export class NoteMotionClock{
 reset(){this.frame=null;}
 sample(audio,frame,source){
  const dt=(frame-this.frame)/1000;
  const prediction=this.visual+dt;
  const error=audio-prediction;
  if(this.frame==null||source!==this.source||dt<0||dt>.12||Math.abs(error)>.075){
   this.visual=audio;
  }else{
   // Limit the influence of any single late callback to 2% of one step.
   const correction=Math.max(-.02,Math.min(.02,error*3));
   this.visual=prediction+correction*dt;
  }
  this.frame=frame;this.source=source;
  return this.visual;
 }
}
const TIERS=[
 {name:'full',pixels:1_000_000,dpr:1.25,menuFPS:30,backgroundFPS:60,sceneryScale:1,musicBytes:64*1024*1024,musicCount:3,voiceBytes:16*1024*1024,voiceCount:32,particles:72,flights:10},
 {name:'balanced',pixels:700_000,dpr:1,menuFPS:24,backgroundFPS:30,sceneryScale:.75,musicBytes:40*1024*1024,musicCount:2,voiceBytes:10*1024*1024,voiceCount:20,particles:52,flights:8},
 {name:'light',pixels:420_000,dpr:1,menuFPS:20,backgroundFPS:30,sceneryScale:.5,musicBytes:24*1024*1024,musicCount:1,voiceBytes:6*1024*1024,voiceCount:12,particles:36,flights:6}
];
export function initialTier({mobile=isHandheld(),memory=globalThis.navigator?.deviceMemory,cores=globalThis.navigator?.hardwareConcurrency}={}){
 if(!mobile)return 0;
 if((memory>0&&memory<=2)||(cores>0&&cores<=4))return 2;
 return memory>=6&&cores>=8?0:1;
}
// Only presentation changes. Input, session updates and the audio clock stay live.
export class RenderBudget{
 constructor(tier=initialTier(),mobile=isHandheld(),hardware=device){
  this.hardware=hardware;
  this.large=mobile&&hardware.tablet&&tier<2;
  this.profiles=TIERS.map((p,i)=>{
   if(!mobile)return p;
   // Tablets that started at full/balanced keep an intermediate, readable
   // foreground before falling back to the low-memory phone resolution.
   if(i===2&&hardware.tablet&&!this.large)return {...p,constrained:true,backgroundFPS:15,particles:14,flights:4};
   if(i===2)return this.large?{...p,pixels:760000}:hardware.apple?{...p,backgroundFPS:24}:p;
   if(hardware.tablet)return {...p,pixels:i?1160000:1920000,dpr:i?1.3:1.6,sceneryScale:i?.85:1,backgroundFPS:30,menuFPS:30};
   if(hardware.apple)return {...p,pixels:Math.min(p.pixels,560000),sceneryScale:.65,backgroundFPS:24};
   return {...p,backgroundFPS:30};
  });
  this.fastProfile={...TIERS[2],constrained:true,pixels:hardware.tablet?420000:300000,backgroundFPS:15,particles:14,flights:4,menuFPS:18};
  this.stalls=0;this.forceFast=false;
  this.mobile=mobile;this.tier=tier;this.warmup=30;this.samples=0;this.slow=0;this.late=0;this.next=0;this.lastFrame=null;
  this.windowLate=0;this.previousLate=0;this.firstMiss=0;this.lastMiss=0;
 }
 get profile(){return this.forceFast?this.fastProfile:this.profiles[this.tier];}
 setSpeedMode(enabled){
  const next=this.mobile&&enabled===true;
  if(this.forceFast===next)return;
  this.forceFast=next;this.next=0;this.lastFrame=null;this.stalls=0;
 }
 shouldDrawMenu(now){
  if(!this.mobile)return true;
  const step=1000/this.profile.menuFPS;
  if(this.menuNext!=null&&now+1.5<this.menuNext)return false;
  this.menuNext=this.menuNext==null||now-this.menuNext>=step?now+step:this.menuNext+step;
  return true;
 }
 shouldDraw(now,force=false){
  if(nativeNoteRefresh(this.mobile)||(!this.forceFast&&this.tier<2))return true;
  // With normal 60 Hz callback jitter, do not turn a slightly early frame
  // into a 33 ms hole. Only throttle when callbacks actually run faster.
  const interval=now-this.lastCallback;this.lastCallback=now;
  if(interval>=13&&interval<25&&now+1.5<this.next)this.next=now;
  if(force||now+1.5>=this.next){
   const step=1000/60;
   this.next=force||!this.next||now-this.next>step*2?now+step:this.next+Math.max(1,Math.floor((now-this.next+1.5)/step)+1)*step;
   return true;
  }
  return false;
 }
 observe(cost,now){
  if(this.forceFast)return false;
  if((this.tier>=2&&this.profile.pixels<=TIERS[2].pixels&&(!this.mobile||this.hardware.tablet||this.profile.constrained))||!Number.isFinite(cost)||cost<0||cost>250)return false;
  const interval=this.lastFrame==null?0:now-this.lastFrame;
  this.lastFrame=now;
  // Persistent 40ms+ gaps can come from raster/compositing, even when JS is fast.
  this.stalls=this.mobile&&interval>40&&interval<250?this.stalls+1:0;
  if(this.stalls>=6)this.warmup=0;
  if(this.warmup>0){this.warmup--;return false;}
  this.samples++;if(cost>(this.large?9:11))this.slow++;
  // Rasterization and composition may be slow even when JS submits quickly.
  if(interval>25&&interval<150){
   this.late++;
   if(!this.windowLate)this.firstMiss=this.samples;
   this.windowLate++;this.lastMiss=this.samples;
  }
  // Catch compositor pressure in two successive blocks. A single slow
  // transition must not spend another quality tier. Reserve the last
  // tablet fallback for sustained pressure at the intermediate resolution.
  let severe=false;
  if(this.mobile&&this.tier<2&&this.samples%12===0){
   severe=this.previousLate>=3&&this.windowLate>=3&&this.previousLate+this.windowLate>=7
    &&this.lastMiss-this.previousFirstMiss>=12;
   this.previousLate=this.windowLate;this.previousFirstMiss=this.firstMiss;this.windowLate=0;
  }
  const fallback=this.mobile&&this.tier===2&&this.samples>=45&&this.late>=18;
  if(this.stalls>=12)severe=true;
  if(this.samples<90&&!severe&&!fallback)return false;
  const lower=severe||this.slow>=54||this.late>=15;
  this.samples=this.slow=this.late=this.previousLate=this.windowLate=0;
  if(lower){
   this.stalls=0;
   if(this.tier<2)this.tier++;
   else if(!this.hardware.tablet){
    // Some embedded phone GPUs still miss frames at 1x. Keep input, judgment
    // and the foreground cadence intact. Only trim auxiliary rendering.
    this.profiles[2]={...this.fastProfile,backgroundFPS:20};
   }else this.profiles[2]=this.fastProfile;
   this.warmup=severe?12:30;
  }
  return lower;
 }
}
export const renderBudget=new RenderBudget();
export const performanceProfile=()=>renderBudget.profile;
export const lowCostRendering=()=>isHandheld()&&(renderBudget.forceFast||renderBudget.tier>0);
export function canvasDensity(dpr,width,height,mobile=isHandheld()){
 const profile=performanceProfile(),cap=mobile?profile.dpr:2,area=mobile?profile.pixels:[4_000_000,2_500_000,1_800_000][renderBudget.tier];
 return Math.min(Math.max(1,dpr||1),cap,Math.sqrt(area/Math.max(1,width*height)));
}
export function stageBufferScale(view){return Math.max(.25,Math.min(1.5,(view.scale??1)*(view.dpr??1)));}
// Notes are chronologically ordered. Long holds and lingering exits remain in view.
export function visibleNotes(notes,time,lead,lookback){
 const lower=time-lookback-.8,upper=time+Math.max(lead,1.8)+.5;
 let lo=0,hi=notes.length;while(lo<hi){const m=(lo+hi)>>>1;if(notes[m].time<lower)lo=m+1;else hi=m;}
 const start=lo;hi=notes.length;while(lo<hi){const m=(lo+hi)>>>1;if(notes[m].time<=upper)lo=m+1;else hi=m;}
 return notes.slice(start,lo);
}
