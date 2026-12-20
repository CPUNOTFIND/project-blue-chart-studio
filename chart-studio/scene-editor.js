import {IMAGE_LIMIT,validBackdrop} from '../game/scene-fx.js';

export function sceneEditor(host,scene,{before,changed,message,active}){
 const box=document.createElement('div');box.className='scene-effects';
 box.innerHTML=`<label title="从首条独立黑晕事件开始，黑晕强度由事件轨控制">场景黑晕 <output></output><input type="range" min="0" max="100" step="1" aria-label="边缘黑晕强度"></label>
 <div class="scene-art"><img alt="自定义背景预览" hidden><label class="small">上传背景图<input type="file" accept="image/jpeg,image/png,image/webp"></label><button type="button" class="small" hidden>恢复场景</button></div>`;
 host.append(box);
 const slider=box.querySelector('input'),out=box.querySelector('output'),file=box.querySelector('[type=file]'),img=box.querySelector('img'),remove=box.querySelector('button');
 slider.value=scene?.vignette??0;
 const read=()=>out.textContent=slider.value+'%';
 slider.oninput=read;read();
 slider.onchange=()=>{before();scene.vignette=+slider.value;changed();};
 if(scene.image){img.src=scene.image;img.hidden=remove.hidden=false;}
 remove.onclick=()=>{before();delete scene.image;changed();};
 file.onchange=async()=>{
  const f=file.files[0];file.value='';if(!f)return;
  if(f.size>=IMAGE_LIMIT||!f.size){message('背景图必须小于 200,000 字节。',true);return;}
  try{
   const uri=await new Promise((resolve,reject)=>{const r=new FileReader();r.onerror=reject;r.onload=()=>resolve(r.result);r.readAsDataURL(f);});
   if(!validBackdrop(uri))throw Error('请选择 JPG、PNG 或 WebP 图片。');
   const test=new Image();test.src=uri;await test.decode();
   if(!active())return;
   before();scene.image=uri;changed();message('背景图已加入，将随谱面导出。');
  }catch(e){message(e.message||'图片无法读取。',true);}
 };
}
