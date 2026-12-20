import {showKeyboardByDefault} from './performance-profile.js';
export const defaultTouchLayout=nav=>showKeyboardByDefault(nav)?'split':'twin';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const DEFAULT_TOUCH_POSITIONS=Object.freeze([Object.freeze({x:.89,y:.79}),Object.freeze({x:.11,y:.79})]);
export function touchSizePercent(value){return Number.isFinite(value)?clamp(value,70,140):100;}
export function sanitizeTouchPositions(value){return DEFAULT_TOUCH_POSITIONS.map((p,i)=>({x:Number.isFinite(value?.[i]?.x)?clamp(value[i].x,0,1):p.x,y:Number.isFinite(value?.[i]?.y)?clamp(value[i].y,0,1):p.y}));}
export function touchPads(settings,width,height,avoidOverlap=true){
 if(settings.touchLayout==='twin'){
  const size=clamp(Math.min(height*.218,132)*touchSizePercent(settings.touchSize)/100,44,Math.min(154,height*.33,(width-92)/4.6));
  const edge=Math.max(18,width*.04)+size/2,step=size+10;
  const y=Math.min(height-size/2-10,height*(height>=600?.865:.875));
  return [0,1,2,3].map(i=>{
   const left=Boolean(i%2)!==Boolean(settings.twinSwap),x=edge+(i>=2?step:0);
   return {x:left?x:width-x,y,size};
  });
 }
 const positions=settings.touchLayout==='custom'?sanitizeTouchPositions(settings.touchPositions):DEFAULT_TOUCH_POSITIONS;
 const size=clamp(clamp(height*.27,64,height>=600?Math.min(152,height*.18):112)*touchSizePercent(settings.touchSize)/100,44,Math.min(height*.42,(width-36)/2)),r=size/2;
 const pads=positions.map(p=>({x:clamp(p.x*width,r+12,width-r-12),y:clamp((height>=600&&settings.touchLayout==='split'?.855:p.y)*height,Math.min(64,height*.18)+r,height-r-14),size}));
 if(avoidOverlap&&Math.hypot(pads[0].x-pads[1].x,pads[0].y-pads[1].y)<size+12){pads[0].x=width-r-12;pads[1].x=r+12;}
 return pads;
}
export class TouchLayoutEditor{
 constructor(settings,onChange){
  this.settings=settings;this.onChange=onChange;
  const section=document.querySelector('[data-settings-panel="controls"]');
  section.insertAdjacentHTML('beforeend',`<section class="touch-editor"><div class="touch-editor-heading"><h3>触控位置</h3><button type="button" data-touch-swap>交换左右</button><button type="button" data-touch-reset>恢复位置</button></div><p class="setting-help">移动端默认左侧两个空中键、右侧两个地面键。同色可交替点按。选择自定义布局可拖动两个按区。</p><div class="touch-position-preview" role="group" aria-label="拖动调整手机横屏按区"><span class="touch-editor-hud">演奏信息 · 系统按钮预留区</span><i class="touch-editor-rail"></i><i class="touch-editor-rail lower"></i><button type="button" data-touch-position="1" aria-label="移动空中按区">空中</button><button type="button" data-touch-position="0" aria-label="移动地面按区">地面</button></div><p class="setting-help" data-touch-help role="status">也可选中圆形按区，用方向键微调位置。</p></section>`);
  this.root=section.querySelector('.touch-editor');this.preview=this.root.querySelector('.touch-position-preview');
  this.root.insertAdjacentHTML('beforebegin','<div class="touch-size-control"><label class="range-label" for="touchSize">操作键大小 <output id="touchSizeOutput">100%</output></label><input id="touchSize" type="range" min="70" max="140" step="5" aria-describedby="touchSizeHelp"><p id="touchSizeHelp" class="setting-help">两侧圆形按键同步缩放；空间不足时自动限制。</p></div>');
  section.querySelector('#touchSize').addEventListener('input',e=>{settings.touchSize=touchSizePercent(Number(e.target.value));onChange();});
  this.root.querySelector('[data-touch-reset]').onclick=()=>{settings.twinSwap=false;settings.touchPositions=sanitizeTouchPositions();settings.touchLayout=defaultTouchLayout();onChange();};
  this.root.querySelector('[data-touch-swap]').onclick=()=>{if(settings.touchLayout==='twin'){settings.twinSwap=!settings.twinSwap;onChange();return;}const pads=touchPads(settings,innerWidth,innerHeight);settings.touchPositions=[pads[1],pads[0]].map(p=>({x:p.x/innerWidth,y:p.y/innerHeight}));settings.touchLayout='custom';onChange();};
  for(const lane of [0,1]){
   const extra=this.preview.querySelector('[data-touch-position="'+lane+'"]').cloneNode(true);
   extra.dataset.touchPosition=lane+2;extra.hidden=true;this.preview.append(extra);
  }
  for(const button of this.root.querySelectorAll('[data-touch-position]')){
   const lane=Number(button.dataset.touchPosition);
   button.textContent=lane?'空':'地';
   button.onpointerdown=e=>{if(e.button!==0||settings.touchLayout==='lanes')return;e.preventDefault();const p=touchPads(settings,innerWidth,innerHeight)[lane],box=this.preview.getBoundingClientRect();this.drag={id:e.pointerId,lane,dx:e.clientX-box.left-p.x/innerWidth*box.width,dy:e.clientY-box.top-p.y/innerHeight*box.height};button.setPointerCapture(e.pointerId);};
   button.onpointermove=e=>{if(this.drag?.id!==e.pointerId)return;const box=this.preview.getBoundingClientRect();this.move(lane,(e.clientX-box.left-this.drag.dx)/box.width,(e.clientY-box.top-this.drag.dy)/box.height);};
   button.onpointerup=button.onpointercancel=button.onlostpointercapture=()=>{if(this.drag){this.drag=null;onChange();}};
   button.onkeydown=e=>{const d={ArrowLeft:[-.01,0],ArrowRight:[.01,0],ArrowUp:[0,-.01],ArrowDown:[0,.01]}[e.code];if(!d||settings.touchLayout==='lanes')return;e.preventDefault();e.stopPropagation();const p=touchPads(settings,innerWidth,innerHeight)[lane];this.move(lane,p.x/innerWidth+d[0],p.y/innerHeight+d[1]);onChange();};
  }
  window.addEventListener('resize',()=>this.render());
 }
 move(lane,x,y){
  const current=touchPads(this.settings,innerWidth,innerHeight),next=sanitizeTouchPositions(current.map(p=>({x:p.x/innerWidth,y:p.y/innerHeight})));next[lane]={x,y};
  const candidate=touchPads({touchLayout:'custom',touchPositions:next,touchSize:this.settings.touchSize},innerWidth,innerHeight,false);
  if(Math.hypot(candidate[lane].x-current[1-lane].x,candidate[lane].y-current[1-lane].y)<candidate[lane].size+12)return;
  this.settings.touchPositions=candidate.map(p=>({x:p.x/innerWidth,y:p.y/innerHeight}));this.settings.touchLayout='custom';this.render();
 }
 render(){
  document.getElementById('touchSize').value=touchSizePercent(this.settings.touchSize);document.getElementById('touchSizeOutput').textContent=touchSizePercent(this.settings.touchSize)+'%';
  if(innerWidth<2||innerHeight<2)return;
  this.preview.style.aspectRatio=`${innerWidth} / ${innerHeight}`;this.preview.style.setProperty('--touch-preview-ratio',innerWidth/innerHeight);this.root.dataset.mode=this.settings.touchLayout;
  const pads=touchPads(this.settings,innerWidth,innerHeight);
  for(const b of this.root.querySelectorAll('[data-touch-position]')){const lane=Number(b.dataset.touchPosition),p=pads[lane];b.hidden=!p;if(!p)continue;b.style.left=p.x/innerWidth*100+'%';b.style.top=p.y/innerHeight*100+'%';b.style.width=p.size/innerWidth*100+'%';b.disabled=['lanes','twin'].includes(this.settings.touchLayout);}
  this.root.querySelector('[data-touch-help]').textContent=this.settings.touchLayout==='twin'?'同色两键可以交替点按；允许交换左右、调整大小。四键位置自动排列。':this.settings.touchLayout==='lanes'?'轨道模式按区固定在判定轨道上，选择自定义位置后可拖动。':'拖动后自动保存；也可选中按区，用方向键微调。';
 }
}
