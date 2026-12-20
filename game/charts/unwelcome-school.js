import {UNWELCOME_PATTERNS} from './unwelcome-patterns.js';
// Analysis peaks lead real transients by about 14ms; retain the verified music grid.
export const UNWELCOME = {bpm:180,offset:.21905,duration:120.349025,revision:'audio-v3'};
const sectionFor=bar=>bar<8?'intro':bar<24?'theme':bar<38?'chorus':bar<48?'breakdown':bar<72?'reprise':bar<86?'finale':'fade';
export function unwelcomeChart(difficulty){
 const d=Math.max(0,Math.min(2,Math.trunc(difficulty)||0)),beat=60/UNWELCOME.bpm;
 let notes=[];
 const at=(bar,step)=>UNWELCOME.offset+(bar*4+step/4)*beat;
 const add=(bar,step,lane,extra={})=>notes.push({time:at(bar,step),lane,end:null,accent:step===0,variant:(bar+step)%3,section:sectionFor(bar),...extra});
 const clear=(start,end,lane=null)=>{notes=notes.filter(n=>(lane!==null&&n.lane!==lane)||n.time<start-1e-8||n.time>end+1e-8);};
 for(let bar=2;bar<88;bar++){
  const steps=UNWELCOME_PATTERNS[bar][d];
  for(let i=0;i<steps.length;i++){
   const step=steps[i],lane=d===0?(step<8?0:1):i%2;
   add(bar,step,lane,{accent:step%8===0});
  }
 }
 // Phrase-end rolls: preparation, a bounded flurry, then space to land.
 for(const bar of [7,23,47,71,85]){
  const start=at(bar,2),until=at(bar,14);
  clear(start-beat/2,until+beat/2-1e-6);
  add(bar,2,0,{type:'burst',target:[4,6,8][d],duration:until-start,until,accent:true});
 }
 // Sustained answers retain ground replies for the independent ghost.
 for(const bar of [15,31,55,63,79]){
  const start=at(bar,8),end=at(bar,14);
  clear(start-beat/2,end+beat/2,1);
  for(const n of notes)if(n.time>=start-1e-8&&n.time<=end+1e-8)n.lane=0;
  clear(start,start);add(bar,8,1,{type:'hold',end,accent:false});
  if(!notes.some(n=>n.lane===0&&Math.abs(n.time-at(bar,12))<1e-8))add(bar,12,0,{accent:false});
 }
 // Full-band accents rather than a bar-number modulo pattern.
 for(const [bar,step]of [[8,0],[24,8],[48,8],[72,0],[84,12]]){
  const time=at(bar,step);clear(time-beat/2,time+beat/2);
  for(const lane of [0,1])add(bar,step,lane,{type:'dual',pairId:`dual-${bar}-${step}`,accent:true});
 }
 // A full beat separates the safe-lane TAP from the gear. Leave contact and
 // the first recovery beat clear, then mark just the first ordinary reply.
 for(const bar of [11,19,43,59,65,83]){
  const time=at(bar,14),lane=d===2&&[65,83].includes(bar)?1:0,comboId=`gear-${bar}`;
  clear(time-beat*1.5,time+beat-1e-6);
  add(bar,10,1-lane,{accent:false,gearCueFor:comboId});add(bar,14,lane,{type:'gear',accent:false,comboId});
 }
 for(const [bar,step]of [[16,0],[28,0],[50,8],[68,0],[80,8]]){
  const time=at(bar,step);clear(time-beat/2,time+beat/2);
  add(bar,step,0,{type:'hammer',accent:true});
 }
 for(const [bar,step]of [[20,4],[40,0],[60,4],[78,0],[86,0]]){
  const time=at(bar,step);clear(time,time);add(bar,step,0,{type:'heal',accent:false});
 }
 notes.sort((a,b)=>a.time-b.time||a.lane-b.lane);
 for(const gear of notes.filter(n=>n.type==='gear')){
  const reply=notes.find(n=>n.time>=gear.time+beat-1e-8&&n.time<=gear.time+.65&&!n.type&&!n.end);
  if(reply)reply.gearRecoveryFor=gear.comboId;
 }
 notes.forEach((n,i)=>{n.id=i;});
 return {notes,units:notes.reduce((s,n)=>s+(n.type==='burst'?n.target:n.end?2:1),0),duration:UNWELCOME.duration,beat,revision:UNWELCOME.revision};
}
