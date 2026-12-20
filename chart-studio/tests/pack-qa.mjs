import {TRACKS,DIFFICULTIES,chartFor} from '../../dist/project-blue/game/core.js';
import {STAGE_SCORES} from '../../dist/project-blue/game/stage-direction.js';
import {pack,unpack} from '../archive.js';
import {newProject,runtimeChart,sanitizeProject,validate} from '../model.js';
import net from 'node:net';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
const root=process.cwd(),serveRoot=process.env.BLUE_STUDIO_QA_ROOT||root,out=path.join(root,'.preview/studio-qa'),wait=ms=>new Promise(r=>setTimeout(r,ms));
await fs.mkdir(out,{recursive:true});
async function port(){const s=net.createServer();await new Promise(r=>s.listen(0,'127.0.0.1',r));const n=s.address().port;await new Promise(r=>s.close(r));return n;}
const serverPort=await port(),debugPort=await port(),profile=await fs.mkdtemp(path.join(out,'browser-')),errors=[],report={};let browser,socket,call;
const server=spawn(serveRoot===root?process.execPath:path.join(serveRoot,'runtime/node.exe'),[path.join(serveRoot,'chart-studio/server.mjs')],{env:{...process.env,BLUE_STUDIO_PORT:String(serverPort)},windowsHide:true,stdio:'ignore'});
try{
 for(let i=0;i<40;i++){try{if((await fetch(`http://127.0.0.1:${serverPort}/studio-health`)).ok)break;}catch{}await wait(100);}
 browser=spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',['--headless=new','--disable-gpu','--mute-audio','--no-first-run','--disable-extensions','--autoplay-policy=no-user-gesture-required','--remote-debugging-port='+debugPort,'--user-data-dir='+profile,'about:blank'],{windowsHide:true,stdio:'ignore'});
 let targets;for(let i=0;i<80;i++){try{targets=await(await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json();if(targets.length)break;}catch{}await wait(100);}if(!targets?.length)throw Error('Browser not ready');
 socket=new WebSocket(targets.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise(r=>socket.addEventListener('open',r,{once:true}));let id=0;const pending=new Map();socket.onmessage=e=>{const d=JSON.parse(e.data);if(d.id){const p=pending.get(d.id);pending.delete(d.id);d.error?p?.reject(Error(JSON.stringify(d.error))):p?.resolve(d.result);}else if(d.method==='Runtime.exceptionThrown')errors.push(d.params.exceptionDetails);else if(d.method==='Network.responseReceived'&&d.params.response.status>=400)errors.push(d.params.response.url+' '+d.params.response.status);};
 call=(method,params={})=>new Promise((resolve,reject)=>{const n=++id;pending.set(n,{resolve,reject});socket.send(JSON.stringify({id:n,method,params}));});
 const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
 const until=async(expression,ms=20000)=>{for(let n=0;n<ms/100;n++){if(await ev(expression))return;await wait(100);}throw Error('Timeout: '+expression+' '+JSON.stringify(await ev('document.querySelector("#message")?.textContent'))+' '+JSON.stringify(errors));};
 const click=selector=>ev(`document.querySelector(${JSON.stringify(selector)}).click()`);
 const shot=async name=>{const r=await call('Page.captureScreenshot',{format:'png'});await fs.writeFile(path.join(out,name+'.png'),Buffer.from(r.data,'base64'));};
 const change=(selector,value)=>ev(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});e.value=${JSON.stringify(String(value))};e.dispatchEvent(new Event('change',{bubbles:true}));})()`);
 const pointer=async(type,x,y,extra={})=>call('Input.dispatchMouseEvent',{type,x,y,button:'left',buttons:type==='mouseReleased'?0:1,...extra});
 await call('Runtime.enable');await call('Page.enable');await call('Network.enable');await call('Emulation.setDeviceMetricsOverride',{width:1600,height:1000,deviceScaleFactor:1,mobile:false});
 await call('Page.navigate',{url:`http://127.0.0.1:${serverPort}/chart-studio/`});await until('window.BlueStudio?.ready');await shot('01-empty');
const output=path.join(root,'dist','chart-projects-v0561');
await fs.mkdir(output,{recursive:true});
const groups=[[],[],[],[]],featured=[];
for(const [index,track] of TRACKS.entries()){
 const audio=await fs.readFile(path.join(root,'dist/project-blue',track.audio));
 const cover=await ev(`(async()=>{
  const img=new Image();img.src='/'+${JSON.stringify(track.cover)};await img.decode();
  const c=document.createElement('canvas');c.width=c.height=500;
  const ctx=c.getContext('2d'),size=Math.min(img.naturalWidth,img.naturalHeight);
  ctx.imageSmoothingQuality='high';ctx.drawImage(img,(img.naturalWidth-size)/2,(img.naturalHeight-size)/2,size,size,0,0,500,500);
  for(const quality of [.90,.82,.74,.66,.58,.50,.42,.34]){
   const data=c.toDataURL('image/webp',quality).split(',')[1];if(data.length<133328)return data;
  }
 })()`);
 const coverBytes=Buffer.from(cover,'base64');
 assert.ok(coverBytes.length<=100000);
 for(const [d,level] of track.levels.entries()){
  const original=chartFor(track,d),p=newProject(),score=STAGE_SCORES[track.id];
  const label=DIFFICULTIES[d],id=track.id;
  Object.assign(p.metadata,{title:track.title,artist:track.artist,difficulty:label,level,charter:original.author||'蔚蓝计划 · 新手教学',source:'蔚蓝计划 v0.56.1 · '+id+' · '+original.revision+(original.source?' · '+original.source:'')+(Number.isFinite(original.sourceStart)?' · 原曲起点 '+original.sourceStart+' s':''),description:'按实际游玩方向保留轨道，勿再次镜像。'+(track.tutorial?'仅含教学音符及音频，不含分步提示和语音。':'')});
  p.duration=original.duration;p.tempos[0].bpm=track.bpm;p.beatOffset=score?.offset??0;
  if(score)p.scenes=score.parts.map(([bar,scene,energy],i)=>({id:'bg'+i,time:i?score.offset+bar*240/score.bpm:0,scene,energy,transition:i?240/score.bpm:0,mode:'smooth'}));
  p.notes=original.notes.filter(n=>n.type!=='dual'||n.lane===0).map((n,i)=>{
   const {pairId,id,duration,...note}=n;
   return {...note,id:'n'+i};
  });
  p.cover={key:'cover',extension:'webp',width:500,height:500,bytes:coverBytes.length};
  p.tracks=[{id,name:track.title+'.mp3',extension:'mp3',duration:p.duration,offset:0,gain:1,muted:false,solo:false}];
  const file=await pack([['project.json',new Blob([JSON.stringify(p)])],['audio/'+id+'.mp3',new Blob([audio])],['cover.webp',new Blob([coverBytes])]]);
  const entries=await unpack(file),restored=sanitizeProject(JSON.parse(await entries.get('project.json').text())),chart=runtimeChart(restored);
  assert.deepEqual(validate(restored).filter(e=>e.severity==='error'),[]);
  assert.equal(chart.units,original.units);
  const signature=notes=>notes.map(n=>JSON.stringify([n.type,n.lane,n.time,n.end,n.until,n.target,n.voice])).sort();
  assert.deepEqual(signature(chart.notes),signature(original.notes));assert.equal(Buffer.compare(audio,Buffer.from(await entries.get('audio/'+id+'.mp3').arrayBuffer())),0);
  const name=String(index+1).padStart(2,'0')+' '+track.title.replace(/[<>:"/\\|?*]/g,'_')+' - '+label+'.bluechart';
  groups[d].push([name,file]);if(index<3)featured.push([name,file]);
 }
 console.log(track.id,'OK');
}
for(const [key,group] of [['EASY',groups[0]],['NORMAL',groups[1]],['HARD-EXTRA',groups[2].concat(groups[3])],['first-three',featured]]){
 const zip=await pack(group);assert.ok(zip.size<140000000);assert.ok(group.reduce((s,[,f])=>s+f.size,0)<140000000);assert.equal((await unpack(zip)).size,group.length);
 await fs.writeFile(path.join(output,key+'.zip'),new Uint8Array(await zip.arrayBuffer()));console.log(key,group.length,zip.size);
}
}finally{if(call)await Promise.race([call('Browser.close').catch(()=>{}),wait(800)]);socket?.close();server.kill();}