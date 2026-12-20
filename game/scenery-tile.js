// Paint into the existing scrolling tiles once. Keep detail away from the seam.
const skies={
 campus:['#56b7ff88','#fffbc633'],rooftop:['#816bd58f','#ffb77855'],
 seaside:['#20a8ea99','#d1fffb38'],festival:['#33206ed9','#ff639632'],
 lantern:['#1a134ecc','#ff9a6233'],aquarium:['#0b649a99','#75ffea20']
};
export function sceneryTile(img,id,layer,scale=1){
 const canvas=document.createElement('canvas'),h=[520,400,200][layer];
 canvas.width=Math.round(1600*scale);canvas.height=Math.round(h*scale);
 const c=canvas.getContext('2d');
 c.scale(canvas.width/1600,canvas.height/h);c.drawImage(img,0,0,1600,h);
 c.lineCap=c.lineJoin='round';
 const fill=(color)=>{c.fillStyle=color;c.fill();};
 function line(x,y,X,Y,color,w=2){c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();}
 function rect(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h);}
 function oval(x,y,w,h,col,a=0){c.beginPath();c.ellipse(x,y,w,h,a,0,Math.PI*2);fill(col);}
 function poly(p,col){c.beginPath();c.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.closePath();fill(col);}
 function glow(x,y,r,col){
  const g=c.createRadialGradient(x,y,1,x,y,r);g.addColorStop(0,col+'99');g.addColorStop(1,col+'00');rect(x-r,y-r,2*r,2*r,g);
 }
 const dark=['lantern','festival','aquarium'].includes(id);
 const light=dark?'#fff3b9':'#fffdf2';
 if(layer===0){
  const grad=c.createLinearGradient(0,0,0,345);
  grad.addColorStop(0,skies[id][0]);grad.addColorStop(.75,skies[id][1]);grad.addColorStop(1,'#ffffff00');rect(0,0,1600,345,grad);
  if(!dark){
   const sun=id==='rooftop'?1210:444;
   glow(sun,123,151,'#fff2ae');oval(sun,123,39,39,'#fffbe4da');
   for(let i=0;i<3;i++)oval(sun,123,55+i*21,55+i*21,'#ffffff14');
   for(let i=0;i<8;i++){
    const x=82+i*192,y=78+i*57%109;
    c.beginPath();c.moveTo(x-14,y);c.quadraticCurveTo(x-5,y-2,x,y+6);c.quadraticCurveTo(x+5,y-4,x+15,y-5);
    c.strokeStyle='#5489ab85';c.lineWidth=2.6;c.stroke();
   }
   for(let i=0;i<18;i++)oval(95+i*83,48+i*83%217,18+i%5*11,2+i%3,'#fffef560',-.06);
  }
  if(id==='campus'){
   // Clock tower, paired turrets and pennant.
   const x=1060;
   rect(x-53,158,106,164,'#a2c7da');rect(x-44,154,88,169,'#fff5dc');
   rect(x-8,226,17,92,'#93c8de');line(x,77,x,132,'#5592ae',4);
   poly([x,76,x+54,86,x,98],'#f692a6');
   poly([x-66,159,x,99,x+66,159],'#568aaf');poly([x,99,x+66,159,x+21,159],'#43779b');
   rect(x-56,158,112,8,'#79adc7');oval(x,191,23,23,'#659abb');oval(x,191,19,19,light);
   line(x,191,x,178,'#497e9e',3);line(x,191,x+10,196,'#497e9e',3);
   for(const i of [-1,1]){rect(x+i*63-13,211,26,111,'#ffefd8');poly([x+i*63-18,211,x+i*63,180,x+i*63+18,211],'#6398b7');}
  }else if(id==='rooftop'){
   // Observatory dome over the evening skyline.
   oval(565,254,89,89,'#ae9cbc');rect(468,248,194,50,'#887fa8');
   c.save();c.translate(565,245);c.rotate(-.62);
   rect(0,-19,130,38,'#695f94');rect(26,-15,90,19,'#e8d5df');rect(113,-24,18,48,'#5b5483');c.restore();
   rect(470,297,190,104,'#9b90ad');rect(482,299,145,102,'#c1a8b8');
   for(let j=0;j<3;j++)for(let i=0;i<5;i++){
    rect(494+i*26,309+j*30,17,19,'#837e9c');
    rect(496+i*26,312+j*30,13,10,(i+j)%3?'#f8d5ab':'#a8a0bb');
   }
   rect(457,293,216,9,'#786f90');rect(460,245,209,9,'#f3caaa');
   for(let i=0;i<10;i++)rect(478+i*18,265,9,13,i%3?'#ffc993':'#675f86');
   for(let i=0;i<10;i++)line(785+i*45,151-i*7,810+i*45,147-i*7,'#fff3e294',3);
  }else if(id==='seaside'){
   for(const [x,y,s] of [[625,318,1],[763,331,.6],[1364,310,.86]]){
    c.save();c.translate(x,y);c.scale(s,s);
    poly([-44,0,45,0,30,14,-32,14],'#347fa8');line(0,0,0,-90,'#438aa7',3);
    poly([-39,-5,-5,-82,-5,-5],light);poly([5,-6,5,-74,35,-6],'#ffaba4');
    poly([5,-25,5,-45,23,-25],light);line(-48,19,54,19,'#ffffffe0',4);c.restore();
   }
  }else if(id==='festival'){
   for(let i=0;i<6;i++){
    const x=148+i*253;
    poly([x-12,0,x+12,0,x+185,317,x-104,317],i%2?'#ffcee235':'#9ff9ff3d');
    glow(x,51,76,i%2?'#ff97c8':'#97f4ff');
   }
   for(let i=0;i<75;i++){
    const h=15+Math.round(8+6*Math.sin(i*.34)+3*Math.cos(i*.81))*6;
    for(let j=0;j<h;j+=10)rect(56+i*20,223-j,13,6,j>90?'#ffe49b99':'#b8f4ff73');
   }
  }else if(id==='lantern'){
   glow(974,119,113,'#ffddb0');
   for(let i=0;i<4;i++){
    const x=i*400+100;line(x,28,x,88,'#524373',2);
    oval(x,87,23,29,'#ee956c');oval(x,87,16,26,'#ffd493');glow(x,87,55,'#ffd479');
    for(const y of [58,112])rect(x-12,y,24,6,'#553453');
    line(x,118,x,139,'#f5976d',4);
   }
  }else{
   for(let i=0;i<62;i++){
    const x=40+i*149%1510,y=8+i*67%360,r=3+i%10;
    oval(x,y,r,r,'#b6fffe20');oval(x-r*.29,y-r*.48,r*.38,r*.18,'#ebfffeaa',-.5);
   }
   for(const x of [187,708,1276])glow(x,16,160,'#8cffff');
  }
  if(dark)for(let i=0;i<44;i++){
   const x=44+i*35,y=21+i*79%203,w=i%3+2;
   line(x-w,y,x+w,y,'#fff5cf99',1.5);line(x,y-w-1,x,y+w+1,'#fff5cf99',1.5);
  }
 }
 if(layer===1){
  if(id==='lantern')for(let j=0;j<4;j++)for(const x of [58,152,248,342])glow(400*j+x,x===58||x===342?121:151,39,'#ffb553');
  if(id==='aquarium')for(const [x,y] of [[320,90],[407,140],[1074,175]])glow(x,y,65,'#98fff4');
  if(id==='festival')for(let i=0;i<16;i++)glow(50+100*i,353,40,i%2?'#ff93d9':'#7befff');
  if(!dark)for(let i=0;i<26;i++){
   const x=54+i*59,y=32+(i*113)%263;
   oval(x,y,6,2.6,id==='seaside'?'#ffffeee0':'#ffb2c1c9',i*.79);
  }
  // Keep the scoring lanes quiet, concentrate the foreground silhouettes at the base.
  for(let i=0;i<8;i++){
   const x=94+i*200;
   if(!dark&&i%3===2)continue;
   if(id==='aquarium'){
    for(let j=-2;j<=2;j++)oval(x+j*9,391,6,21+j*4,'#44b9b6',j*.39);
   }else if(id==='campus'||id==='rooftop'){
    rect(x-33,378,66,22,'#7794a9');rect(x-35,378,70,6,'#e2e6d9');
    for(let j=-2;j<=2;j++){
     oval(x+j*12,374,12,8,j%2?'#7ebbb0':'#9dd4a5');
     oval(x+j*12,369+j%2*4,4,4,j%2?'#ffb7ac':'#fff3a4');
    }
   }else if(id==='seaside'&&i%3===1){
    oval(x,367,18,18,'#eb8776');oval(x,367,12,12,light);oval(x,367,7,7,'#609cb5');
   }
  }
 }
 if(layer===2){
  // Ten complete candy tiles per repeat. Quiet runway above, emblems below.
  const [rim,top,shade,ink]={
   campus:['#42c4ef','#d1f7ff','#89d9ff','#305987'],
   rooftop:['#ff99a2','#ffead6','#ffc1ab','#905678'],
   festival:['#ff67a6','#9372d9','#7155af','#372e78'],
   seaside:['#24c9cc','#fff2c6','#ffd598','#24759c'],
   lantern:['#ff9955','#a55782','#754579','#442f64'],
   aquarium:['#41ebdf','#4ab8cd','#3796c8','#235681']
  }[id];
  rect(0,0,1600,200,ink);rect(0,3,1600,10,rim);rect(0,4,1600,3,'#fffef3');
  rect(0,16,1600,55,top);rect(0,56,1600,15,shade);rect(0,69,1600,4,ink);
  for(let i=0;i<10;i++){
   const x=i*160;
   line(x+6,28,x+58,28,'#ffffff91',5);line(x+68,28,x+74,28,'#ffffff91',5);
   line(x+151,18,x+151,53,shade,4);
   c.beginPath();c.roundRect(x+2,76,156,117,17);fill(i%2?shade:top);
   line(x+17,84,x+139,84,'#ffffff66',4);
   for(const dx of [35,125])oval(x+dx,106,6,6,ink);
   const cx=x+80;
   if(i%2){
    c.beginPath();c.moveTo(cx-16,109);c.quadraticCurveTo(cx,124,cx+16,109);c.strokeStyle=ink;c.lineWidth=5;c.stroke();
    for(const dx of [55,105])oval(x+dx,102,4,6,ink);
    for(const dx of [35,125])oval(x+dx,106,7,6,'#ff91ac');
   }else{
    const points=[];
    for(let k=0;k<10;k++){const r=k%2?10:20,a=k*Math.PI/5-Math.PI/2;points.push(cx+Math.cos(a)*r,108+Math.sin(a)*r);}
    poly(points,'#ffde61');c.strokeStyle=ink;c.lineWidth=3;c.stroke();
   }
  }
 }
 // Close antialiased borders at native cache resolution, including fractional DPR.
 if(layer===2||(layer===0&&id==='lantern')){
  c.setTransform(1,0,0,1,0,0);
  c.clearRect(canvas.width-1,0,1,canvas.height);
  c.drawImage(canvas,0,0,1,canvas.height,canvas.width-1,0,1,canvas.height);
 }
 return canvas;
}
