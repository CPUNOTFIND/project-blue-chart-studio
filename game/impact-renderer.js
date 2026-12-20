import {isHandheld} from './performance-profile.js';
import {LANE_LIGHT,impactEnvelope} from './impact-style.js';
const lights=new Map();
function light(color){
 if(lights.has(color))return lights.get(color);
 if(typeof document==='undefined')return null;
 const canvas=document.createElement('canvas');canvas.width=canvas.height=192;const c=canvas.getContext('2d'),g=c.createRadialGradient(96,96,2,96,96,94);
 g.addColorStop(0,'#ffffffec');g.addColorStop(.12,color+'cf');g.addColorStop(.35,color+'78');g.addColorStop(.65,color+'24');g.addColorStop(1,color+'00');c.fillStyle=g;c.fillRect(0,0,192,192);lights.set(color,canvas);return canvas;
}
export function drawGlow(c,color,x,y,radius,alpha=1){if(alpha<=.001)return;const sprite=light(color);if(!sprite)return;c.save();c.globalAlpha=Math.min(1,c.globalAlpha*alpha);if(!isHandheld())c.globalCompositeOperation='screen';c.drawImage(sprite,x-radius,y-radius,radius*2,radius*2);c.restore();}
function ring(c,radius,width,color,start=0,end=Math.PI*2,angle=0){c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.ellipse(0,0,radius,radius*.73,angle,start,end);c.stroke();}
function cross(c,x,y,size,color){c.strokeStyle=color;c.lineWidth=Math.max(2,size*.4);c.beginPath();c.moveTo(x-size,y);c.lineTo(x+size,y);c.moveTo(x,y-size);c.lineTo(x,y+size);c.stroke();}
export function drawImpactLight(c,f){
 const s=f.style;if(!s||s.quiet)return;const {p,alpha,core,ring:spread}=impactEnvelope(f.age,s.life);if(p>=1)return;
 c.save();const col=s.color,k=s.intensity;c.lineCap='round';
 // Cached small sprites, never per-hit shadowBlur or a full-canvas bloom pass.
 // Fit the transparent rim inside the lane clip, even on heavy strikes.
 const burst=s.kind==='burst'||s.kind==='finish';
 drawGlow(c,col,burst?28:22,0,Math.min(burst?80:68,s.radius*(.8+spread*.35)),alpha*k*.94);
 c.globalAlpha=Math.min(1,alpha*k);
 if(s.kind==='heal'){
  ring(c,22+spread*46,4,col);for(let i=0;i<3;i++)cross(c,(i-1)*28,-12-f.age*(65+i*20),7,col);cross(c,0,0,15,'#f3fffb');
 }else if(s.kind==='dodge'){
  for(let i=0;i<2;i++){c.save();c.rotate((f.note.lane?1:-1)*(.7+i*.2));ring(c,31+spread*42+i*9,5-i*2,col,-1.3,1.1);c.restore();}
  c.strokeStyle='#f5fdff';c.lineWidth=4;c.beginPath();c.moveTo(-13,0);c.lineTo(-3,10);c.lineTo(18,-13);c.stroke();
 }else if(s.kind==='latch'||s.kind==='regrab'){
  for(let i=0;i<4;i++){const a=i*Math.PI/2+spread*.15;c.save();c.rotate(a);c.strokeStyle=col;c.lineWidth=5*(1-p)+1;c.beginPath();c.moveTo(35+spread*17,-12);c.lineTo(35+spread*17,12);c.stroke();c.restore();}ring(c,23+spread*25,3,'#f3fdff');
 }else{
  ring(c,18+spread*(s.kind==='finish'?91:66),4.5*(1-p)+.8,col,-1.25,1.25,-.15);
  ring(c,18+spread*(s.kind==='finish'?91:66),3.5*(1-p)+.7,'#f4fdff',1.9,4.25,-.15);
  if(!s.mobile)for(let i=0;i<3;i++){const a=-1.1+i*.8,r=37+spread*29;cross(c,Math.cos(a)*r,Math.sin(a)*r,2*(1-p)+1,'#f8feff');}
  if(s.kind==='finish'||s.kind==='release'||s.kind==='hammer'){ring(c,12+spread*48,2,'#f8fdff');for(let i=0;i<(s.mobile?4:6);i++){const a=i*Math.PI/3+.15;c.save();c.rotate(a);c.strokeStyle=col;c.lineWidth=3;c.beginPath();c.moveTo(33+spread*34,0);c.lineTo(49+spread*53,0);c.stroke();c.restore();}}
  if(core>0){c.globalAlpha=Math.min(1,core*k);c.fillStyle='#f9feff';c.beginPath();c.moveTo(-32,-8);c.lineTo(25,-5);c.lineTo(86,0);c.lineTo(25,5);c.lineTo(-32,8);c.closePath();c.fill();}
 }
 c.restore();
}
export function drawDualLink(c,x,ys,f){
 if(f.style?.quiet||f.note.lane!==0||f.age>=.23)return;const p=f.age/.23,alpha=(1-p)**1.6,top=ys[1],bottom=ys[0];c.save();c.translate(x,0);c.globalAlpha=Math.min(1,alpha*f.style.intensity);
 const g=c.createLinearGradient(0,top,0,bottom);g.addColorStop(0,'#ffa6d8');g.addColorStop(.5,'#e4e0ff');g.addColorStop(1,'#64e4ff');c.strokeStyle=g;c.lineWidth=7*(1-p)+1.5;c.lineCap='round';c.beginPath();c.moveTo(0,top+10);for(let i=1;i<6;i++)c.lineTo((i%2?1:-1)*(3+5*p),(top+(bottom-top)*i/6));c.lineTo(0,bottom-10);c.stroke();c.strokeStyle='#fbfdff';c.lineWidth=2*(1-p)+.7;c.stroke();
 for(const y of ys)drawGlow(c,y===top?'#ffa6d8':'#64e4ff',0,y,58,alpha*.55);
 c.restore();
}
export function drawHoldEnergy(c,n,from,to,y,time,state,options){
 if(!state.active||!state.locked||options.react===false||options.level==='off'||options.reduced)return;
 const soft=options.level==='soft',col=LANE_LIGHT[n.lane],beat=Math.max(.12,options.beat??.5),phase=((((options.judgeTime??time)-n.time)/beat)%1+1)%1,pulse=Math.exp(-phase*9),r=51+pulse*13+state.latch*15;
 drawGlow(c,col,from,y,r,(soft?.35:.58)+pulse*.12);c.save();c.lineCap='round';c.globalAlpha=soft?.5:.8;c.strokeStyle=col;c.lineWidth=3.5+pulse*2;
 for(const side of [-1,1]){c.beginPath();c.moveTo(from-21,y+side*(20-pulse*4));c.quadraticCurveTo(from+7,y+side*31,from+29,y+side*14);c.stroke();}
 const span=Math.min(Math.max(0,to-from-28),options.lowCost?220:380),count=options.lowCost?2:3;
 for(let i=0;i<count;i++){const q=(phase+i/count)%1,x=from+24+(1-q)*span,a=Math.sin(q*Math.PI);c.globalAlpha=a*(soft?.45:.85);c.strokeStyle='#f6fdff';c.lineWidth=4;c.beginPath();c.moveTo(x+17,y);c.lineTo(x,y);c.stroke();}
 c.restore();
}
export function drawInputLight(c,x,y,lane,pulse,options={}){
 if(pulse<.42||options.level==='off'||options.reduced)return;
 drawGlow(c,LANE_LIGHT[lane],x,y,46,pulse*.5*(options.level==='soft'?.5:1));
}
export function drawTargetBreak(c,image,size,age,{lane=0,mobile=false,soft=false}={}){
 if(!image||age<.04||age>.25)return;const t=age-.04,p=t/.21,count=mobile?2:3,h=size*image.naturalHeight/image.naturalWidth;
 for(let i=0;i<count;i++){const a=i*Math.PI*2/count+.15,dx=52+t*260+Math.abs(Math.cos(a))*t*size*1.2,dy=Math.sin(a)*(.3+t*4)*size*.22-t*65;c.save();c.globalAlpha=(1-p)**1.8*(soft?.3:.52);c.translate(dx,dy);c.rotate((i%2?1:-1)*t*2.4);c.beginPath();c.moveTo(0,0);const r=Math.max(size,h);c.lineTo(Math.cos(a-Math.PI/count)*r,Math.sin(a-Math.PI/count)*r);c.arc(0,0,r,a-Math.PI/count,a+Math.PI/count);c.closePath();c.clip();c.drawImage(image,-size/2,-h/2,size,h);c.restore();}
}
