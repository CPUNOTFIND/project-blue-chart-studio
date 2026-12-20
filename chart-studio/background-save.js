import {saveDraft} from './storage.js';

// flushDraft serializes writes. Only acknowledge an edit after IndexedDB commits.
let worker,prior=[],disabled=false;
export function backgroundSave(project,media,version){
 if(disabled||document.hidden||typeof Worker==='undefined')return saveDraft(project,media,version);
 return new Promise((resolve,reject)=>{
  function fallback(){
   disabled=true;worker?.terminate();worker=null;prior=[];
   saveDraft(project,media,version).then(resolve,reject);
  }
  try{
   worker??=new Worker(new URL('./draft-worker.js',import.meta.url),{type:'module'});
   const reuse=[],images=project.scenes.map(s=>s.image);
   const scenes=project.scenes.map((s,i)=>{
    if(!s.image||s.image!==prior[i])return s;
    reuse.push(i);return {...s,image:undefined};
   });
   worker.onmessage=({data})=>{
    worker.onmessage=worker.onerror=worker.onmessageerror=null;
    if(data.error){reject(Error(data.error));return;}
    prior=images;resolve(data.saved);
   };
   worker.onerror=worker.onmessageerror=fallback;
   worker.postMessage({project:{...project,scenes},media,version,reuse});
  }catch{fallback();}
 });
}
