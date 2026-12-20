// Lesson boundaries retain the old progress grid. Playable times follow the actual performance, in seconds.
// Definitions below describe playable lanes; source notes are inverted once so
// the game's shared mirrorChart pipeline restores those exact teaching lanes.
export const TUTORIAL_ID='tutorial-shooting-stars';
export const TUTORIAL_BPM=147.04;
export const TUTORIAL_BEAT=60/TUTORIAL_BPM;
export const TUTORIAL_OFFSET=.2894;
export const TUTORIAL_DURATION=113.78525;
export const TUTORIAL_TRACK=Object.freeze({id:TUTORIAL_ID,title:'Shooting Stars',artist:'白羽hano',subtitle:'白羽hano · 白子的节奏入门',collection:'新手教室',bpm:TUTORIAL_BPM,theme:'campus',levels:[1],initiallyUnlocked:true,audio:'assets/audio/tutorial-shooting-stars.mp3',cover:'assets/cover-shooting-stars.svg',previewStart:86,tutorial:true});
const definitions=[
 ['ground',0,16,'地面点击','青色目标来到下方判定圈时，轻点{ground}。','不用一直按着。让第一拳跟上音乐。','tap',0,'老师，青色目标到圈里，轻点地面键。'],
 ['air',16,32,'空中点击','粉色目标来到上方判定圈时，轻点{air}。','角色会跳起来攻击。上下两轨各用自己的按键。','tap',1,'粉色目标到上方，轻点空中键。'],
 ['ground-hold',32,48,'地面长按 · 滑铲','长条头部到达时按住{ground}，滑到尾部再松开。','这次只练长按，不用连续点击。','hold',0,'地面长条要按住，等尾部过去再松手。'],
 ['air-hold',48,64,'空中长按 · 抓握','长条头部到达时按住{air}，抓稳后保持到尾部。','看见长条结束，再自然松手落地。','hold',1,'空中长条也要按住，抓稳以后再松开。'],
 ['dual',64,80,'激光双押','上下目标之间有激光时，两端各轻点一次{ground}与{air}，分别按点击判定。','可以略有先后；一端漏掉不会影响另一端。','dual',0,'激光两端各点一下，两边分别判定。'],
 ['burst',80,96,'连打目标','大目标到达后，快速交替点击两个按键，打满5次。','看目标上的剩余次数；达标后会立即击飞。','burst',0,'大目标来了，快速点击五次，把它击飞。'],
 ['hammer',96,112,'把飞锤打回去','青色飞锤用{ground}，粉色飞锤用{air}，到达时击回。','留意锤头接近判定位置的时机。','hammer',0,'飞锤打回去，青色地面，粉色空中。'],
 ['gear',112,136,'齿轮要躲开','齿轮不能打。地面齿轮按住{air}跳过；空中齿轮留在地面。','空中时点{ground}可以快速落地。碰到障碍才会受伤。','gear',0,'齿轮不能打。下方的跳过，上方的留在地面。'],
 ['heal',136,152,'绿色补给','绿色补给也可以击打，按对应轨道的按键，恢复8点体力。','漏掉补给不会扣血。训练中不会失败，放心试。','heal',0,'绿色补给能回血，按对应的键接住它。'],
 ['hold-auto',152,168,'长按里 · 同轨点击','保持按住{ground}。长条里面同一轨的点击会自动追击。','不用一边长按一边重按，虚影会替你出拳。','hold',0,'长条里的同轨目标会自动打中，继续按住就好。'],
 ['hold-cross',168,188,'长按里 · 另一轨点击','一指按住{air}，另一指点击{ground}，击打下方目标。','空中的本体继续抓握，地面由虚影追击。','hold',1,'空中继续按住，另一根手指点击地面。'],
 ['hold-follow',188,208,'长按后 · 接回点击','按住{ground}直到长条结束，松开，再轻点后面的目标。','长按和下一次点击是两个动作，留意收尾的间隔。','hold',0,'长条结束先松手，再点击后面的目标。'],
 ['finale',208,null,'跟着音乐 · 完整小练习','现在，把点击、长按和双押连起来，跟着音乐走一小段。','这段只有少量目标。保持节奏，比追求满分更重要。','tap',0,'最后跟着音乐试试吧，别着急，跟稳节拍。'],
];
export const TUTORIAL_STEPS=Object.freeze(definitions.map(([id,bar,end,title,text,hint,kind,lane,spokenText],i)=>Object.freeze({id,index:i,start:i?TUTORIAL_OFFSET+bar*TUTORIAL_BEAT:0,end:end===null?TUTORIAL_DURATION:TUTORIAL_OFFSET+end*TUTORIAL_BEAT,beatStart:bar,title,text,hint,kind,lane,spokenText})));
export function tutorialText(text,labels){return text.replaceAll('{ground}',labels[0]).replaceAll('{air}',labels[1]);}
export function createTutorialChart(){
 const notes=[];let serial=0;
 const add=(step,time,lane,extra={})=>{const n={id:serial++,time,lane:1-lane,type:'tap',accent:false,skin:'pad',voice:'pad',voiceLevel:.85,lessonId:step.id,...extra};notes.push(n);return n;};
 const hold=(s,t,l,end)=>add(s,t,l,{end});
 const dual=(s,time)=>{const pairId='tutorial-dual-'+s.id+'-'+time;add(s,time,0,{type:'dual',pairId});add(s,time,1,{type:'dual',pairId});};
 for(const s of TUTORIAL_STEPS){switch(s.id){
  case 'ground':for(const t of [1.244,3.434,5.556])add(s,t,0);break;
  case 'air':for(const t of [8.490,9.792,11.906])add(s,t,1);break;
  case 'ground-hold':hold(s,15.074,0,18.180);break;
  case 'air-hold':hold(s,21.052,1,24.392);break;
  case 'dual':dual(s,28.522);dual(s,30.530);break;
  case 'burst':add(s,34.584,0,{type:'burst',target:5,duration:4.102,until:38.686});break;
  case 'hammer':add(s,41.474,0,{type:'hammer'});add(s,44.794,1,{type:'hammer'});break;
  case 'gear':add(s,48.838,1,{type:'gear'});add(s,52.968,0,{type:'gear'});break;
  case 'heal':add(s,57.054,0,{type:'heal'});add(s,61.046,1,{type:'heal'});break;
  case 'hold-auto':hold(s,63.636,0,67.922);add(s,65.578,0);add(s,66.656,0);break;
  case 'hold-cross':hold(s,70.472,1,74.542);add(s,72.502,0);add(s,73.774,0);break;
  case 'hold-follow':hold(s,78.574,0,81.110);add(s,81.860,0);add(s,83.798,1);break;
  // End on the last audible phrase, leaving the decaying tail free.
  case 'finale':
   for(const [t,l]of [[86.828,0],[88.108,1],[89.090,0],[90.098,1],[95.434,1],[96.200,0],[101.520,0],[102.588,1],[103.638,0],[104.696,1],[105.828,0],[106.690,0]])add(s,t,l);
   hold(s,91.306,0,93.002);add(s,92.508,0);dual(s,97.470);hold(s,98.280,1,100.432);add(s,99.544,0);break;
 }}
 notes.sort((a,b)=>a.time-b.time||a.id-b.id);
 return {notes,units:notes.reduce((n,x)=>n+(x.type==='burst'?x.target:x.end?2:1),0),duration:TUTORIAL_DURATION,beat:TUTORIAL_BEAT,arrangement:TUTORIAL_ID,revision:'shooting-stars-teaching-v1',tutorial:true};
}
export function tutorialStepChart(chart,index){const step=TUTORIAL_STEPS[index],notes=chart.notes.filter(n=>n.lessonId===step.id);return {...chart,notes,duration:step.end,units:notes.reduce((n,x)=>n+(x.type==='burst'?x.target:x.end?2:1),0)};}
export function assessTutorialStep(step,session){
 const notes=session.notes,hit=n=>Boolean(n.headHit),hold=notes.find(n=>n.end),heldToEnd=Boolean(hold?.headHit&&hold.status==='done');
 switch(step.id){
  case 'ground':case 'air':case 'heal':return notes.some(hit);
  case 'ground-hold':case 'air-hold':return heldToEnd&&session.stats.miss===0;
  case 'dual':return notes.some(n=>hit(n)&&notes.some(o=>o.pairId===n.pairId&&o.id!==n.id&&hit(o)));
  case 'burst':return notes.some(n=>n.hits>=n.target);
  case 'hammer':return notes.filter(hit).length===notes.length;
  case 'gear':return notes.some(n=>n.lane===0&&n.status==='done'&&!n.collisionHit&&n.headHit);
  case 'hold-auto':return heldToEnd&&notes.some(n=>n.autoHold&&hit(n))&&session.stats.miss===0;
  case 'hold-cross':return heldToEnd&&notes.filter(n=>!n.end).every(hit)&&session.stats.miss===0;
  case 'hold-follow':return heldToEnd&&notes.filter(n=>!n.end).every(n=>hit(n)&&!n.autoHold)&&session.stats.miss===0;
  default:return session.stats.perfect+session.stats.great+session.stats.good>=8;
 }
}
