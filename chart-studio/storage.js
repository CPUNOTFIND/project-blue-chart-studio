import {uid} from './model.js';
const stores=['library','versions','media','drafts'];
let connection;
function db(){
 if(!connection)connection=new Promise((resolve,reject)=>{
  const req=indexedDB.open('project-blue-chart-studio',2);
  req.onupgradeneeded=()=>{for(const name of stores)if(!req.result.objectStoreNames.contains(name))req.result.createObjectStore(name);};
  req.onsuccess=()=>{
   req.result.onversionchange=()=>{req.result.close();connection=null;};
   resolve(req.result);
  };
  req.onerror=()=>{connection=null;reject(req.error);};
  req.onblocked=()=>{connection=null;reject(Error('请关闭旧版写谱器窗口后重试。'));};
 });
 return connection;
}
const read=req=>new Promise((resolve,reject)=>{
 req.onsuccess=()=>resolve(req.result);
 req.onerror=()=>reject(req.error);
});
async function transaction(mode,work){
 const database=await db();
 const t=database.transaction(stores,mode);
 const finished=new Promise((resolve,reject)=>{
  t.oncomplete=resolve;
  t.onabort=()=>reject(t.error??Error('项目写入中断'));
 });
 const tables=Object.fromEntries(stores.map(k=>[k,t.objectStore(k)]));
 try{const value=await work(tables);await finished;return value;}
 catch(error){try{t.abort();}catch{}await finished.catch(()=>{});throw error;}
}
export function mediaIds(p){
 const ids=p.tracks.map(t=>t.id);
 if(p.cover)ids.push(p.cover.key??'cover');
 return ids;
}
export function saveDraft(project,assets,expected=0,activate=true){
 return transaction('readwrite',async({library,versions,media,drafts})=>{
  const id=project.id,old=await read(library.get(id));
  if((old?.version??0)!==expected)throw Error('项目已在其他窗口修改，请另存副本。');
  const now=Date.now(),version=expected+1;
  const history=old?.history??[];
  // Keep a rollback point before a burst of edits instead of rotating on every keystroke.
  if(old&&(!history.length||now-history[0].time>=30000)){
   history.unshift({version:old.version,time:old.time,ids:old.ids});
  }else if(old)versions.delete([id,old.version]);
  if(history.length>3)versions.delete([id,history.pop().version]);
  const ids=mediaIds(project),retained=[...new Set([...ids,...history.flatMap(h=>h.ids)])];
  const prior=new Set(old?.retained??[]);
  for(const k of ids){
   if(prior.has(k))continue;
   const blob=assets.get(k);
   if(!(blob instanceof Blob))throw Error('缺少音频或封面，请先导出备份。');
   media.put(blob,[id,k]);
  }
  for(const k of prior)if(!retained.includes(k))media.delete([id,k]);
  versions.put(project,[id,version]);
  library.put({id,time:now,version,history,ids,retained,title:project.metadata.title,
   artist:project.metadata.artist,tracks:project.tracks.length,notes:project.notes.length},id);
  if(activate)drafts.put(id,'active');
  return version;
 });
}
export const listProjects=()=>transaction('readonly',async({library})=>
 (await read(library.getAll())).sort((a,b)=>b.time-a.time));
export const loadProject=(id,version)=>transaction('readonly',async({library,versions,media})=>{
 const entry=await read(library.get(id));
 if(!entry)throw Error('找不到该项目，请刷新项目列表。');
 const project=await read(versions.get([id,version??entry.version]));
 if(!project)throw Error('该版本已更新，请重新打开项目列表。');
 const assets=await Promise.all(mediaIds(project).map(async key=>[key,await read(media.get([id,key]))]));
 return {project,assets,version:version??entry.version};
});
export const activate=id=>transaction('readwrite',({drafts})=>drafts.put(id,'active'));
export const deleteProject=(id,version)=>transaction('readwrite',async({library,versions,media,drafts})=>{
 const entry=await read(library.get(id));
 if(!entry||entry.version!==version)throw Error('项目已变更，请刷新后重试。');
 for(const k of entry.retained)media.delete([id,k]);
 for(const item of [entry,...entry.history])versions.delete([id,item.version]);
 library.delete(id);
 if(await read(drafts.get('active'))===id)drafts.delete('active');
});
export async function loadDraft(){
 const active=await transaction('readonly',({drafts})=>read(drafts.get('active')));
 if(active)return loadProject(active);
 // Only remove the old single-slot draft after its replacement is committed.
 const legacy=await transaction('readonly',({drafts})=>read(drafts.get('latest')));
 if(!legacy)return null;
 legacy.project.id=uid();
 legacy.version=await saveDraft(legacy.project,new Map(legacy.assets));
 await transaction('readwrite',({drafts})=>drafts.delete('latest'));
 return legacy;
}
