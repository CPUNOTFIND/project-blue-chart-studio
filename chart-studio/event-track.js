import {uid,snapTime,SCENES} from './model.js';
import {validateEffects} from '../game/stage-events.js';

const names={shade:'黑晕',white:'白闪',black:'黑闪'};
const rows=['背景 B','文字 T','黑晕 G','闪光 W/K'];
const hue=['#6453b4','#14798a','#414f76','#b24777'];
const $=id=>document.getElementById(id);
export function stageItems(p){
 const entries=[];
 const add=(v,row,duration)=>entries.push({v,row,duration:duration||0});
 for(const s of p.scenes)add(s,0,s.transition);
 for(const m of p.captions??[])add(m,1,m.duration);
 for(const e of p.effects??[])add(e,e.kind==='shade'?2:3,e.duration);
 entries.sort((a,b)=>a.v.time-b.v.time);
 let until=0;
 for(const item of entries)item.until=until=Math.max(until,item.v.time+item.duration);
 return entries;
}
export function paintEvents(t,c,p,w){
 const list=t.eventBoxes=[];
 function chip(item,row,label,length){
  const pos=t.drag?.kind==='event'&&t.drag.item===item?t.drag.time:item.time;
  const x=t.x(pos),y=213+row*21,width=Math.max(16,(length||0)*t.scale);
  if(x>w||x+width<72)return;
  c.fillStyle=hue[row];c.globalAlpha=.42;c.fillRect(x,y,width,19);
  c.globalAlpha=1;c.fillRect(x,y,Math.min(width,65),19);
  c.fillStyle='#fff';c.font='bold 11px sans-serif';
  const compact=width<30;
  c.fillText(compact?(row===0&&!item.image?'景':label[0]):label,x+3,y+14,Math.min(60,width-5));
  list.push({item,row,x,w:width});
 }
 const start=t.time(72)-16/t.scale,end=t.time(w);
 function paint(item){
  if(item.row===0)chip(item.v,0,item.v.image?'图':SCENES[item.v.scene],item.duration);
  else if(item.row===1)chip(item.v,1,item.v.text.split('\n')[0],item.duration);
  else chip(item.v,item.row,names[item.v.kind]+item.v.amount+'%',item.duration);
 }
 const entries=t.stageItems;
 let lo=0,hi=entries.length;
 while(lo<hi){const mid=(lo+hi)>>>1;if(entries[mid].until<start)lo=mid+1;else hi=mid;}
 for(let i=lo;i<entries.length&&entries[i].v.time<=end;i++){
  const item=entries[i];if(item.v.time+item.duration>=start||item.v===t.drag?.item)paint(item);
 }
}
export function eventLabels(c){rows.forEach((r,i)=>c.fillText(r,6,227+21*i));}
export function eventDown(t,e,pos){
 const row=Math.floor((pos.y-213)/21);
 const hit=t.eventBoxes?.filter(b=>b.row===row&&pos.x>=b.x&&pos.x<=b.x+b.w).sort((a,b)=>b.x-a.x)[0];
 if(!hit)return false;
 t.selected.clear();t.api.selection();
 if(e.button===2)t.api.event(hit,'remove');
 else t.drag={...hit,kind:'event',time:hit.item.time,x:pos.x};
 return true;
}
export function mountEvents({project,now,seek,pause,before,changed,message,captionEditor}){
 let selected,listed;
 const current=()=>project().effects?.find(e=>e.id===selected);
 function render(){
  const items=project().effects??[];
  selected=current()?.id??items[0]?.id;
  const e=current();
  $('effectFields').hidden=!e;
  // Edits always replace the effects array. Keep the thousands of options
  // attached while notes are edited or the cursor moves.
  if(listed!==items){
   listed=items;
   $('effectList').replaceChildren(...items.map(i=>new Option(i.time.toFixed(3)+'s · '+names[i.kind]+' '+i.amount+'%',i.id)));
  }
  $('effectList').disabled=!e;
  if(!e)return;
  $('effectList').value=e.id;
  for(const f of document.querySelectorAll('[data-effect]'))f.value=e[f.dataset.effect];
  $('effectDuration').min=e.kind==='shade'?0:.08;
 }
 function focusTab(tab){
  document.querySelector('[data-tab="'+tab+'"]').click();
 }
 function locate(e){selected=e.id;focusTab('scene');render();pause();seek(e.time);$('effectList').scrollIntoView({block:'nearest'});}
 function replace(events,id){
  let next;
  try{next=validateEffects(events);}catch(err){message(err.message,true);render();return;}
  before();project().effects=next;selected=id;changed({reset:false});
  if(current()&&id)locate(current());
 }
 function action({item,row,time},mode){
  const p=project(),key=['scenes','captions','effects','effects'][row];
  if(!p[key]?.includes(item))return;
  if(mode==='remove'){
   if(!row&&!item.time)return message('初始场景需要保留。');
   before();p[key]=p[key].filter(v=>v!==item);changed({reset:false});return;
  }
  if(time!==item.time){
   if(row>=2)return replace(p.effects.map(v=>v===item?{...v,time}:v),item.id);
   if(!row&&(!item.time||!time||p.scenes.some(s=>s.time===time)))return message('初始场景固定在零秒，同一时刻只能有一个背景。');
   before();item.time=time;changed({reset:false});
  }
  if(row===1){focusTab('text');captionEditor.select(item);}
  else if(row===0){
   focusTab('scene');pause();seek(item.time);
   const field=item.time?document.querySelector('[data-scene-id="'+CSS.escape(item.id)+'"] select'):$('initialScene');
   field?.scrollIntoView({block:'center'});
  }else locate(item);
 }
 function add(kind){
  const p=project(),time=Math.max(0,snapTime(p,now(),+$('snap').value));
  const event={id:uid(),kind,time,amount:kind==='shade'?50:65,duration:kind==='shade'?0:.35};
  const all=p.effects??[],old=all.find(v=>v.time===time&&(kind==='shade')===(v.kind==='shade'));
  if(old){
   if(old.kind!==kind)return replace(all.map(v=>v===old?{...v,kind}:v),old.id);
   return locate(old);
  }
  replace([...all,event],event.id);
 }
 $('effectList').onchange=e=>{selected=e.target.value;locate(current());};
 $('removeEffect').onclick=()=>action({item:current(),row:2},'remove');
 $('previewEffect').onclick=()=>{pause();seek(Math.max(0,current().time-.5));$('play').click();};
 for(const b of document.querySelectorAll('[data-add-effect]'))b.onclick=()=>add(b.dataset.addEffect);
 for(const f of document.querySelectorAll('[data-effect]'))f.onchange=()=>{
  if(!f.value||!f.checkValidity()){render();return;}
  const k=f.dataset.effect,e=current(),v=k==='kind'?f.value:+f.value;
  const next={...e,[k]:v};
  if(k==='kind'&&v!=='shade'&&next.duration<.08)next.duration=.35;
  replace(project().effects.map(i=>i===e?next:i),e.id);
 };
 const shortcuts={KeyB:'addScene',KeyT:'addCaption',KeyG:'shade',KeyW:'white',KeyK:'black'};
 function shortcut(code){
  const id=shortcuts[code];if(!id)return false;
  focusTab(id==='addCaption'?'text':'scene');
  if(names[id])add(id);else $(id).click();
  return true;
 }
 $('eventText').onclick=()=>shortcut('KeyT');
 return {render,action,shortcut};
}
