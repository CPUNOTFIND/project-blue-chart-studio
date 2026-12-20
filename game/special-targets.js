// Rasterize once at load. Logical coordinates preserve the existing collision centres.
export function specialTarget(kind,air=false){
 const hammer=kind==='hammer',size=hammer?180:120;
 const canvas=document.createElement('canvas');canvas.width=canvas.height=size*2;
 const c=canvas.getContext('2d'),ink='#162c50',white='#fffefa',gold='#ffdb57',pink='#ff70ac',ice='#47dcff';
 const color=air?pink:ice,deep=air?'#c63682':'#1483c1',pale=air?'#ffe3f1':'#dbfaff';
 c.scale(2,2);c.lineJoin=c.lineCap='round';
 function paint(fill,stroke=ink,w=3.6){
  if(fill){c.fillStyle=fill;c.fill();}
  if(stroke){c.lineWidth=w;c.strokeStyle=stroke;c.stroke();}
 }
 function box(x,y,w,h,r,...style){c.beginPath();c.roundRect(x,y,w,h,r);paint(...style);}
 function dot(x,y,r,...style){c.beginPath();c.arc(x,y,r,0,Math.PI*2);paint(...style);}
 function path(xy,...style){
  c.beginPath();c.moveTo(xy[0],xy[1]);for(let j=2;j<xy.length;j+=2)c.lineTo(xy[j],xy[j+1]);if(style[0])c.closePath();paint(...style);
 }
 function radial(n,fn){for(let i=0;i<n;i++){c.save();c.rotate(i*2*Math.PI/n);fn(i);c.restore();}}
 function shine(x,y,r){path([x,y-r,x+r*.28,y-r*.28,x+r,y,x+r*.28,y+r*.28,x,y+r,x-r*.28,y+r*.28,x-r,y,x-r*.28,y-r*.28],white,null);}
 if(hammer){
  // The pivot renderer inverts local Y. Draw the charge crest in its final orientation.
  box(56,64,22,108,10,white,ink,5);box(60,87,14,28,4,color,null);
  box(53,112,28,57,10,ink);for(let y=121;y<=154;y+=11)path([58,y+6,75,y],null,color,5);
  box(49,76,36,15,5,gold);box(50,159,34,12,6,deep);
  box(12,14,108,71,17,deep,ink,5);box(30,11,73,74,13,white,ink,4);
  for(const x of [7,99]){
   box(x,17,27,64,10,color,ink,5);box(x+5,56,17,16,5,pale,null);
   for(let i=0;i<3;i++)path([x+8,29+i*9,x+18,29+i*9],null,deep,4);
  }
  dot(66,49,26,ink);dot(66,49,21,deep,null);
  path([71,70,49,46,63,46,58,29,84,54,68,54],gold,white,2);
  for(const x of [40,92])for(const y of [20,77])dot(x,y,2.8,ink);
  return canvas;
 }
 c.translate(60,60);
 switch(kind){
 case 'dual':
  c.rotate(Math.PI/4);box(-38,-38,76,76,15,deep,ink,4);box(-33,-33,66,66,12,pale,null);
  box(-28,-28,56,56,10,ink,null);c.rotate(-Math.PI/4);
  for(const side of [-1,1]){
   box(side*44-8,-12,16,24,6,color);
   path([side*44-3,0,side*44+3,0],null,white,3);
  }
  c.scale(1,air?1:-1);
  for(const y of [-13,2])path([-15,y,0,y+11,15,y],null,y===2?gold:color,7);
  box(-12,42,24,10,4,gold,ink,3);break;
 case 'hold':
  box(-42,-30,84,60,18,deep);box(-38,-28,76,49,15,white,null);
  for(const x of [-37,21]){
   box(x,-35,16,70,7,color);box(x+4,-28,8,20,4,pale,null);
   for(const y of [5,13,21])path([x+5,y,x+11,y],null,deep,3);
  }
  box(-19,-22,38,40,10,ink,null);
  for(const x of [-7,6])path([x+4,-10,x-4,-2,x+4,6],null,gold,4.8);
  box(-11,22,22,6,3,white,null);break;
 case 'burst':
  radial(12,i=>box(-7,-54,14,21,5,i%2?gold:'#ff8d50',ink,3));
  dot(0,0,46,'#f76d45');dot(0,0,40,gold);dot(0,0,34,white,null);
  for(const x of [-49,33])box(x,-20,16,40,8,'#fa755a');
  box(-31,-19,62,40,17,ink);
  for(const side of [-1,1]){
   path([side*21,-8,side*8,-2,side*18,3],null,gold,5);
   path([side*22,8,side*18,9],null,pink,3);
  }
  path([-5,8,0,5,5,8],null,white,3);
  path([-21,-29,-24,-47,-10,-41,0,-54,10,-41,24,-47,21,-29],gold,ink,3);dot(0,-39,4,'#ff6e54',null);break;
 case 'gear':
  radial(10,()=>path([-14,-40,-7,-56,11,-57,8,-41,14,-34], '#ffc64e',ink,5));
  dot(0,0,43,'#ff7355',ink,5);dot(0,0,34,ink,null);
  radial(6,()=>{path([-6,-26,1,-37,10,-35,3,-25],gold,null);});
  dot(0,0,21,'#c53c48',white,3);break;
 case 'heal':
  for(const sign of [-1,1]){
   c.save();c.scale(sign,1);path([22,-14,54,-27,49,-11,43,-8,46,-4,31,9,20,5],white);c.restore();
  }
  box(-16,-37,32,20,8,'#67e6bc');box(-8,-31,16,9,3,ink,null);
  box(-35,-23,70,59,15,'#35bbab');box(-32,-22,64,51,13,white,null);
  dot(0,3,22,'#85f4c8',ink,3);
  path([-11,3,11,3,0,3,0,-8,0,14],null,'#137a75',10);
  path([-11,3,11,3,0,3,0,-8,0,14],null,white,6);
  shine(31,-34,8);shine(-38,24,6);break;
 default:throw Error('Unknown note art '+kind);
 }
 return canvas;
}
