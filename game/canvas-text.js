// Bounded, mobile-only callers reuse outlined glyphs instead of rasterizing the
// same strings on every frame. Font size and every paint attribute are keyed.
export class CanvasTextCache{
 constructor({maxEntries=96,maxPixels=524288,create=()=>document.createElement('canvas')}={}){this.entries=new Map();this.pixels=0;this.maxEntries=maxEntries;this.maxPixels=maxPixels;this.create=create;}
 draw(c,value,x,y,size,color,{weight=900,align='center',stroke='#22465d',lineWidth=4}={}){
  value=String(value);const font=`${weight} ${size}px "Arial Black","Microsoft YaHei",sans-serif`,key=[value,font,color,stroke,lineWidth].join('|');let item=this.entries.get(key);
  if(!item){
   const canvas=this.create(),b=canvas.getContext('2d');b.font=font;const m=b.measureText(value),pad=lineWidth+3,ascent=Math.ceil(m.actualBoundingBoxAscent??size),descent=Math.ceil(m.actualBoundingBoxDescent??size*.3);
   canvas.width=Math.max(1,Math.ceil(m.width+pad*2));canvas.height=Math.max(1,ascent+descent+pad*2);
   const pixels=canvas.width*canvas.height;if(pixels>this.maxPixels)return false;
   b.font=font;b.lineJoin='round';b.lineWidth=lineWidth;b.strokeStyle=stroke;b.fillStyle=color;
   if(stroke&&lineWidth)b.strokeText(value,pad,pad+ascent);b.fillText(value,pad,pad+ascent);
   item={canvas,width:m.width,ascent,pad,pixels};
   while(this.entries.size&&(this.entries.size>=this.maxEntries||this.pixels+pixels>this.maxPixels)){const oldest=this.entries.keys().next().value;this.pixels-=this.entries.get(oldest).pixels;this.entries.delete(oldest);}
   this.entries.set(key,item);this.pixels+=pixels;
  }else{this.entries.delete(key);this.entries.set(key,item);}
  const offset=align==='center'?item.width/2:align==='right'?item.width:0;
  c.drawImage(item.canvas,x-offset-item.pad,y-item.ascent-item.pad);return true;
 }
}
export const canvasTextCache=new CanvasTextCache();

// A combo can change hundreds of times per song. Keep one scratch surface
// for its current value so it never evicts recurring judgments and prompts.
export class ComboDisplay{
 constructor(create=()=>document.createElement('canvas')){this.create=create;}
 draw(c,value){
  if(!this.canvas){
   const canvas=this.create();
   canvas.width=256;canvas.height=88;
   const ctx=canvas.getContext('2d');if(!ctx)return false;
   ctx.textAlign='center';ctx.font='900 55px "Arial Black","Microsoft YaHei",sans-serif';
   ctx.strokeStyle='#174760';ctx.lineWidth=5;ctx.lineJoin='round';ctx.fillStyle='#fffdf1';
   this.canvas=canvas;this.ctx=ctx;
  }
  if(value!==this.value){
   const text=String(value),ctx=this.ctx;
   if(ctx.measureText(text).width>244)return false;
   ctx.clearRect(0,0,256,88);ctx.strokeText(text,128,64);ctx.fillText(text,128,64);
   this.value=value;
  }
  c.drawImage(this.canvas,-128,-64);
  return true;
 }
}
