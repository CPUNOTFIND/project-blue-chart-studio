export const FADES={smooth:'柔和渐变',linear:'匀速渐变',cut:'直接切换',black:'淡黑 · 再显现',white:'淡白 · 再显现',flash:'柔光闪回',echo:'回闪 · 叠化',zoom:'推近 · 溶解'};
export const IMAGE_LIMIT=200000;
export function validBackdrop(uri){
 if(typeof uri!=='string'||uri.length>267000||!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(uri))return false;
 const data=uri.slice(uri.indexOf(',')+1);
 return data.length%4===0&&data.length*.75-(data.endsWith('==')?2:data.endsWith('=')?1:0)<IMAGE_LIMIT;
}
const ease=x=>x*x*(3-2*x);
const pvFrame=/^assets\/pv\/frame[0-9]{3}\.webp$/;
// Editor and packaged scenes share the same 0–100 value, including hard cuts.
function edgeShade(scene){return scene.vignette??0;}
export function sceneFrame(scenes,time){
 let current={scene:'campus',time:0},previous=current;
 for(const s of scenes){
  if(s.time===0){previous=current=s;continue;}
  if(s.time>time){
   if(s.image&&s.time-time<.6&&typeof Image!=='undefined')photo(s.image);
   break;
  }
  previous=current;current=s;
 }
 const mode=current.mode;
 const x=current===previous||!current.transition||mode==='cut'?1:Math.min(1,Math.max(0,(time-current.time)/current.transition));
 let mix=mode==='linear'?x:ease(x),flash=0,scale=1;
 if(x===1)return {from:previous.scene,to:current.scene,fromImage:previous.image,toImage:current.image,mix:1,flash:0,scale:1,vignette:edgeShade(current)/100,plainMix:1};
 if(mode==='black'||mode==='white'){
  mix=x<.5?0:1;flash=ease(1-Math.abs(2*x-1));
 }else if(mode==='flash')flash=.61*Math.sin(Math.PI*x)**4;
 else if(mode==='echo')mix=ease(x)+Math.sin(x*Math.PI*2)*Math.sin(x*Math.PI)*.42;
 else if(mode==='zoom')scale=1+.16*(1-mix);
 const a=edgeShade(previous),b=edgeShade(current);
 return {from:previous.scene,to:current.scene,fromImage:previous.image,toImage:current.image,mix,flash,scale,
  tint:mode==='black'?'#11172b':'#fffafa',vignette:(a+(b-a)*ease(x))/100,plainMix:ease(x)};
}
const pictures=new Map();
export function photo(uri,redraw){
 if(!uri)return null;
 if(!pictures.has(uri)){
  if(!pvFrame.test(uri)&&!validBackdrop(uri))return null;
  const img=new Image();img.decoding='async';img.onload=()=>redraw?.();img.src=uri;
  // Start decoding packaged PV images during the preceding beat.
  if(pvFrame.test(uri)&&img.decode)img.decode().catch(()=>{});
  pictures.set(uri,img);
  if(pictures.size>4)pictures.delete(pictures.keys().next().value);
 }
 const img=pictures.get(uri);
 return img.complete&&img.naturalWidth?img:null;
}
export function paintPhoto(c,img,w,h,y=0){
 c.fillStyle="#18345a";c.fillRect(0,y,w,h);
 const k=Math.max(w/img.naturalWidth,h/img.naturalHeight);
 const iw=w/k,ih=h/k;
 c.drawImage(img,(img.naturalWidth-iw)/2,(img.naturalHeight-ih)/2,iw,ih,0,y,w,h);
}
export function atmosphere(c,state,w,h,y=0,quiet=false){
 if(!state.vignette&&(!state.flash||quiet))return;
 c.save();
 if(state.flash&&!quiet){c.globalAlpha=state.flash;c.fillStyle=state.tint;c.fillRect(0,y,w,h);}
 if(state.vignette){
  c.translate(w/2,y+h/2);c.scale(w/2,h/2);
  const g=c.createRadialGradient(0,0,.38,0,0,1.28);
  g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(.58,'rgba(0,0,0,.38)');g.addColorStop(1,'#000');
  c.globalAlpha=state.vignette;c.fillStyle=g;c.fillRect(-1,-1,2,2);
 }
 c.restore();
}
