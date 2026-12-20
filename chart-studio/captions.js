import {caption} from '../game/chart-captions.js';
import {uid} from './model.js';

export function mountCaptions({project,now,pause,before,changed,seek,message,repaint}){
 const $=id=>document.getElementById(id),stage=$('stage'),list=$('captionList');
 const fields=[...document.querySelectorAll('[data-caption]')];
 let id,drag;
 const items=()=>project().captions??[];
 const current=()=>items().find(v=>v.id===id);
 function render(){
  const ordered=[...items()].sort((a,b)=>a.time-b.time);
  id=current()?.id??ordered[0]?.id;
  list.replaceChildren(...ordered.map(v=>new Option(v.time.toFixed(3)+'s · '+v.text.slice(0,26),v.id)));
  list.disabled=!id;
  $('captionFields').hidden=!id;
  if(!id)return;
  list.value=id;
  for(const field of fields)field.value=current()[field.dataset.caption];
 }
 function locate(){
  const v=current();
  if(v){pause();seek(v.time+Math.min(.5,v.duration/2));repaint();}
 }
 function commit(){changed({reset:false});locate();}
 function add(lines){
  const start=Math.max(0,Math.round(now()*1000)/1000);
  if(!lines.length)return message('请先在乐曲页填写编辑说明。',true);
  if(lines.length+items().length>256||lines.some(s=>s.length>120)||start+(lines.length-1)*3>14400)return message('最多 256 条，每句最多 120 字，时间不超过 4 小时。',true);
  before();
  const additions=lines.map((s,i)=>({...caption(s,start+i*3),id:uid()}));
  (project().captions??=[]).push(...additions);
  id=additions[0].id;commit();
 }
 $('addCaption').onclick=()=>add(['新的节拍']);
 $('fromDescription').onclick=()=>add((project().metadata.description||'').split(/\r?\n/).filter(s=>s.trim()));
 $('locateCaption').onclick=locate;
 $('delCaption').onclick=()=>{if(!current())return;before();project().captions=items().filter(v=>v.id!==id);commit();repaint();};
 list.onchange=()=>{id=list.value;render();locate();};
 for(const f of fields)f.onchange=()=>{
  const v=current(),key=f.dataset.caption;
  if(!v)return;
  if(key==='text'&&f.value.split('\n').length>3){message('请将超过三行的文字拆成多句。',true);render();return;}
  const value=f.type==='number'?Math.max(+f.min,Math.min(+f.max,+f.value)):f.value;
  if(v[key]===value)return render();
  before();v[key]=value;commit();
 };
 const tab=document.querySelector('[data-tab=text]');
 $('textTab').onclick=()=>tab.click();
 for(const b of document.querySelectorAll('[data-tab]'))b.addEventListener('click',()=>{
  stage.classList.toggle('placing',b===tab);
  if(b===tab){render();locate();}
 });
 function move(e){
  if(!drag||drag.pointer!==e.pointerId||drag.item!==current())return;
  const r=stage.getBoundingClientRect(),w=Math.min(r.width,2*r.height);
  const percent=x=>Math.max(0,Math.min(100,Math.round(500+x*1000)/10));
  drag.item.x=percent((e.clientX-r.left-r.width/2)/w);
  drag.item.y=percent((e.clientY-r.top-r.height/2)*2/w);
  for(const f of fields)if(['x','y'].includes(f.dataset.caption))f.value=drag.item[f.dataset.caption];
  repaint();
 }
 stage.addEventListener('pointerdown',e=>{
  if($('tab-text').hidden||!current()||drag||e.button!==0)return;
  e.preventDefault();stage.setPointerCapture(e.pointerId);locate();before();
  drag={pointer:e.pointerId,item:current()};move(e);
 });
 stage.addEventListener('pointermove',move);
 stage.addEventListener('lostpointercapture',e=>{
  if(drag?.pointer!==e.pointerId)return;
  const same=drag.item===current();drag=null;if(same)commit();
 });
 return {render,select(item){id=item.id;render();locate();}};
}
