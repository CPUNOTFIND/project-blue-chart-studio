const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const palette={star:'#ffffff',ribbon:'#aff7ff',impact:'#ffef67'};
export function caption(text,time=0,style='star'){
 return {text,time,duration:3,x:52,y:31,size:36,style,color:palette[style],outline:'#153865',angle:0,motion:style==='impact'?'pop':'rise'};
}
export function validateCaptions(list){
 if(!Array.isArray(list)||list.length>256)throw Error('文字最多 256 条');
 const ids=new Set();
 for(const v of list){
  if(!v||typeof v.id!=='string'||!v.id||ids.has(v.id)||typeof v.text!=='string'||v.text.length>120||
    !['star','ribbon','impact'].includes(v.style)||!['fade','rise','pop','none'].includes(v.motion)||
    ![v.color,v.outline].every(s=>typeof s==='string'&&/^#[a-f0-9]{6}$/i.test(s)))throw Error('文字内容或样式无效');
  ids.add(v.id);
  for(const [key,min,max] of [['x',0,100],['y',0,100],['time',0,14400],['duration',.1,300],['size',16,100],['angle',-30,30]]){
   if(!Number.isFinite(v[key])||v[key]<min||v[key]>max)throw Error('文字时间、大小或位置超出范围');
  }
 }
 return list;
}
function spark(c,x,y,r){
 c.beginPath();
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4,d=(i%2?.32:1)*r;
  c.lineTo(x+Math.cos(a)*d,y+Math.sin(a)*d);
 }
 c.closePath();c.fill();
}
// Positions refer to the whole viewport. Keep text below live notes in the draw order.
export function drawCaptions(c,list,time,w,h,quiet=false){
 if(!list?.length)return;
 for(const v of list){
  const age=time-v.time;
  if(age<0||age>=v.duration||!v.text.trim())continue;
  const animated=!quiet&&v.motion!=='none',f=animated?Math.min(1,age/.22,age/v.duration*3):1;
  const pop=v.motion==='pop'?1+Math.sin(f*Math.PI)*.12-.12*(1-f):1;
  const rise=v.motion==='rise'?18*(1-f)**2:0;
  const size=v.size,angle=v.angle*Math.PI/180;
  const lines=v.text.split(/\r?\n/).slice(0,3);
  c.save();c.font='900 '+size+'px "Microsoft YaHei","PingFang SC",sans-serif';
  const span=Math.max(...lines.map(s=>c.measureText(s).width),size);
  const width=span+size*2.6,height=size*(lines.length*1.22+.48);
  const a=Math.abs(Math.cos(angle)),b=Math.abs(Math.sin(angle));
  const scale=Math.min(w/1280,h/640,1.35,w*.88/(a*width+b*height),h*.42/(a*height+b*width))*pop;
  const mx=(width*a+height*b)*scale/2,my=(height*a+width*b)*scale/2;
  c.translate(clamp(v.x*w/100,mx,w-mx),clamp(v.y*h/100+rise,my,h-my));
  c.rotate(angle);c.scale(scale,scale);
  if(animated)c.globalAlpha*=Math.min(1,age/.1,(v.duration-age)/.24);
  c.textBaseline='middle';c.textAlign='center';c.lineJoin='round';c.lineCap='round';
  if(v.style==='ribbon'){
   c.save();c.transform(1,0,-.14,1,0,0);c.fillStyle=v.outline;c.globalAlpha*=.93;
   c.beginPath();c.roundRect(-width/2,-height/2,width,height,size*.32);c.fill();
   c.fillStyle=v.color;for(const side of [-1,1])for(let i=0;i<2;i++)c.fillRect(side*(width/2-size*(.32+i*.18)), -height*.27,size*.08,height*.54);
   c.restore();
  }else{
   for(const sign of [-1,1]){
    const x=sign*(span/2+size*.75);
    c.fillStyle=v.style==='star'?'#ffe46e':v.color;spark(c,x,0,size*.4);
    c.fillStyle='#fff';spark(c,x-sign*size*.25,-size*.45,size*.15);
   }
  }
  if(v.style==='impact')c.transform(1,0,-.12,1,0,0);
  lines.forEach((s,i)=>{
   const y=(i-(lines.length-1)/2)*size*1.22;
   if(v.style==='impact'){c.lineWidth=size*.25;c.strokeStyle='#ff589b';c.strokeText(s,0,y+size*.105);}
   c.lineWidth=size*.18;c.strokeStyle=v.outline;c.strokeText(s,0,y);
   c.fillStyle=v.color;c.fillText(s,0,y);
  });
  c.restore();
 }
}
