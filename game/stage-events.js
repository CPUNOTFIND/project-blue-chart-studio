// Independent of background images. Pure audio-time evaluation supports seeks.
export function validateEffects(events=[]){
 if(!Array.isArray(events)||events.length>4096)throw Error('舞台事件最多 4096 个。');
 const seen=new Set(),ids=new Set();
 for(const e of events){
  if(!e||!['shade','white','black'].includes(e.kind)||typeof e.id!=='string'||!e.id||ids.has(e.id)||
    !Number.isFinite(e.time)||e.time<0||e.time>14400||
    !Number.isFinite(e.amount)||e.amount<0||e.amount>100||
    !Number.isFinite(e.duration)||e.duration<(e.kind==='shade'?0:.08)||e.duration>30)throw Error('舞台事件的类型、时间或强度无效。');
  const key=(e.kind==='shade'?'shade':'flash')+e.time;
  if(seen.has(key))throw Error('同一时刻只允许一个黑晕和一个闪光。');
  seen.add(key);ids.add(e.id);
 }
 return [...events].sort((a,b)=>a.time-b.time);
}
const ease=t=>t>=1?1:t*t*(3-2*t);
function shadeAt(item,time){
 if(!item.duration)return item.amount;
 return item.from+(item.amount-item.from)*ease((time-item.time)/item.duration);
}
const tables=new WeakMap();
export function effectIndex(events){
 let result=tables.get(events);
 if(result)return result;
 const shade=[],flash=[];
 for(const e of events){
  if(e.kind==='shade'){
   const prev=shade.at(-1);
   shade.push({...e,from:prev?shadeAt(prev,e.time):0});
  }else flash.push(e);
 }
 result={shade,flash};tables.set(events,result);return result;
}
function active(list,t){
 let l=0,r=list.length;
 while(l<r){const m=(l+r)>>>1;if(list[m].time<=t)l=m+1;else r=m;}
 return list[l-1];
}
export function withEffects(frame,time,events){
 if(!events?.length)return frame;
 const {shade,flash}=effectIndex(events);
 const s=active(shade,time),f=active(flash,time);
 if(s)frame.vignette=shadeAt(s,time)/100;
 if(f&&time<f.time+f.duration){
  frame.flash=f.amount/100*(1-ease((time-f.time)/f.duration));
  frame.tint=f.kind==='white'?'#fff':'#000';
 }
 return frame;
}
