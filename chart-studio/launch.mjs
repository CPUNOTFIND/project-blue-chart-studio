import {spawn} from 'node:child_process';
import {access} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),port=4617,url=`http://127.0.0.1:${port}/chart-studio/`;
async function health(){try{const r=await fetch(`http://127.0.0.1:${port}/studio-health?launch`,{signal:AbortSignal.timeout(1000)});if(!r.ok)return 'occupied';const h=await r.json();if(h.app!=='project-blue-chart-studio')return 'occupied';if(!h.autoExit)return 'legacy';return path.resolve(h.root)===root?'ready':'occupied';}catch{return 'offline';}}
// Only the original portable launcher follows the staged pointer.
if(!process.env.BLUE_STUDIO_BASE&&path.resolve(process.execPath)===path.join(root,'runtime','node.exe')){
 const {selectedVersion}=await import('./update.mjs');
 const current=JSON.parse(await (await import('node:fs/promises')).readFile(path.join(root,'chart-studio/package.json'),'utf8')).version;
 const next=await selectedVersion(root,current);
 if(next){
  const child=spawn(path.join(next.dir,'runtime/node.exe'),[path.join(next.dir,'chart-studio/launch.mjs')],{cwd:next.dir,windowsHide:true,env:{...process.env,BLUE_STUDIO_BASE:root}});
  const code=await new Promise(resolve=>{child.once('error',()=>resolve(1));child.once('exit',resolve);});
  if(code===0||code===2)process.exit(code);
 }
}
const state=await health();if(state==='legacy')process.exit(2);if(state==='occupied')throw Error('写谱器端口4617已被其他程序占用，请关闭占用后再打开。');if(state!=='ready'){const child=spawn(process.execPath,[path.join(root,'chart-studio/server.mjs')],{cwd:root,detached:true,windowsHide:true,stdio:'ignore'});child.unref();let ready=false;for(let i=0;i<40;i++){if(await health()==='ready'){ready=true;break;}await new Promise(r=>setTimeout(r,100));}if(!ready)throw Error('写谱器启动失败。');}
const paths=[path.join(process.env['ProgramFiles(x86)']||'C:/Program Files (x86)','Microsoft/Edge/Application/msedge.exe'),path.join(process.env.ProgramFiles||'C:/Program Files','Microsoft/Edge/Application/msedge.exe')];let edge;for(const p of paths){try{await access(p);edge=p;break;}catch{}}if(edge){const child=spawn(edge,[`--app=${url}`,'--new-window'],{detached:true,stdio:'ignore'});child.unref();}else{const child=spawn('powershell.exe',['-NoProfile','-Command',`Start-Process '${url}'`],{windowsHide:true,detached:true,stdio:'ignore'});child.unref();}
