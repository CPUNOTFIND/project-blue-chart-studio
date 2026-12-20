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

 const url='http://127.0.0.1:'+serverPort;
 async function count(n){
  for(let i=0;i<50;i++){
   const health=await (await fetch(url+'/studio-health')).json();
   if(health.windows===n)return;
   await wait(100);
  }
  throw Error('Expected '+n+' live windows');
 }
 await call('Page.enable');
 await call('Page.navigate',{url:url+'/chart-studio/'});
 await count(1);
 const other=await call('Target.createTarget',{url:url+'/chart-studio/'});
 await count(2);
 await call('Page.navigate',{url:'about:blank'});
 await count(1);
 await wait(5500);await count(1);
 await call('Target.closeTarget',{targetId:other.targetId});
 await count(0);
 await wait(650);
 await call('Page.navigate',{url:url+'/chart-studio/'});
 await count(1);
 await call('Page.reload');
 await wait(5500);await count(1);
 const start=Date.now();
 await call('Page.navigate',{url:'about:blank'});
 await count(0);
 while(server.exitCode===null&&Date.now()-start<8000)await wait(100);
 assert.equal(server.exitCode,0);
 await assert.rejects(fetch(url+'/studio-health'));
 console.log('Multiple windows, reopen, refresh, clean exit and released port verified',Date.now()-start);
}finally{if(call)await Promise.race([call('Browser.close').catch(()=>{}),wait(800)]);socket?.close();server.kill();}