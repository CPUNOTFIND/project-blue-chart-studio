// The voice drives all Tap artwork, including attached beats and the flying copy.
export function tapArtKey(note,attached=false){
 const voice=note.voice==='block'||note.voice==='pulse'?note.voice:'pad';
 const compact=attached||note.autoHold||note.tightTarget||note.compactTarget;
 return voice+(compact?'-compact-':'-')+(note.lane?'air':'ground');
}
 // Build once per voice and lane. All poses share the same centre and contact box.
export function beatBot(voice,air,compact){
 const image=document.createElement('canvas');
 image.width=image.height=192;
 const c=image.getContext('2d'),ink='#173352',light=air?'#ffafd9':'#75eeff',edge=air?'#e34e96':'#048fc4',white='#faffff',gold='#ffda63';
 c.scale(2,2);c.translate(48,48);c.lineJoin=c.lineCap='round';
 const paint=(fill,line=ink,w=3)=>{if(fill){c.fillStyle=fill;c.fill();}if(line){c.strokeStyle=line;c.lineWidth=w;c.stroke();}};
 const box=(x,y,w,h,r,col,l=ink,width=3)=>{c.beginPath();c.roundRect(x,y,w,h,r);paint(col,l,width);};
 const path=(coords,col,l=ink,width=3)=>{c.beginPath();c.moveTo(coords[0],coords[1]);for(let i=2;i<coords.length;i+=2)c.lineTo(coords[i],coords[i+1]);if(col)c.closePath();paint(col,l,width);};
 const dot=(x,y,r,col,l=null,w=2)=>{c.beginPath();c.arc(x,y,r,0,Math.PI*2);paint(col,l,w);};
 if(air)c.scale(.89,.89);
 const mirror=fn=>{for(const side of [-1,1]){c.save();c.scale(side,1);fn();c.restore();}};
 // Short wings and rollers stay identical across voices to encode the lane.
 mirror(()=>{
  if(air){
   path([23,-8,51,-20,47,-6,40,-2,45,1,35,11,24,10],white);
   path([29,1,42,-7],null,edge,3);
  }else{
   box(10,21,17,14,6,ink);
   box(12,27,13,5,2,light,null);
  }
 });
 if(voice==='pad'){
  // Festival drum with a pair of cat ears and a laced shell.
  mirror(()=>{
   path([9,-20,23,-38,29,-13],white,ink,3.3);
   path([16,-21,22,-30,25,-19],edge,null);
  });
  box(-31,-18,62,48,18,edge,ink,3.5);
  mirror(()=>{
   path([2,20,9,27,17,19,24,24,29,14],null,white,2.5);
   dot(30,2,6,gold,ink,3);
  });
  box(-32,-23,64,45,20,white,ink,3.5);
  box(-27,-18,54,35,16,light,null);
  box(-24,-15,48,29,13,ink,null);
  mirror(()=>{
   path([6,0,11,-6,16,0],null,light,4);
   if(!compact)box(13,4,6,3,1.5,'#ff95b0',null);
  });
  path([-5,4,-2,6,0,4,2,6,5,4],null,white,1.8);
  dot(0,25,3,gold,ink,1.6);
 }else if(voice==='block'){
  // Wooden percussion box with two mallets and a dark resonator slot.
  mirror(()=>{
   path([6,-17,21,-34],null,ink,7);
   path([6,-17,21,-34],null,'#ffc57b',3.2);
   dot(21,-33,6,light,ink,3);
  });
  box(-32,-23,64,53,6,edge,ink,3.6);
  box(-28,-20,56,43,4,'#e9914a',ink,2);
  box(-27,-19,54,37,3,'#ffcd81',null);
  box(-32,-22,64,10,4,light,ink,2.6);
  box(-18,12,36,6,3,'#74432e',null);
  mirror(()=>{
   box(26,-9,8,29,3,light,ink,2.5);
   box(8,-7,6,13,3,ink,null);
   dot(11,-4,1.45,white);
   if(!compact){
    path([18,-6,23,-7],null,'#bc723c',1.8);
    path([17,4,22,2],null,'#bc723c',1.8);
    dot(25,-17,1.6,ink);
   }
  });
  path([-3,4,0,6,3,4],null,ink,1.8);
 }else{
  // Pulse speaker with a split LED rim, headphones and a lightning crest.
  dot(0,-1,33,edge,ink,3.6);
  dot(0,-1,27,white,ink,2.5);
  dot(0,-1,23,ink);
  mirror(()=>{
   box(27,-12,10,25,5,light,ink,3);
   if(!compact)box(30,-7,4,11,2,white,null);
   for(let i=0;i<3;i++){
    const h=[10,19,8][i];box(5+i*5,-h*.5+1,3.6,h,2,light,null);
   }
  });
  path([1,-41,12,-41,5,-31,13,-31,-4,-15,-1,-26,-11,-26],gold,ink,2.6);
  path([-5,14,0,16,5,14],null,white,2);
 }
 return image;
}
