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
 await ev(`(async()=>{
 const p=BlueStudio.project;
 p.notes=Array.from({length:3000},(_,i)=>({id:'n'+i,lane:i%2,time:i*.125,type:'tap'}));
 const blob=await (await fetch('/assets/audio/performance-v039/ba-unwelcome-school.mp3')).blob();
 p.tracks=[{id:'a',duration:121,name:'a.mp3',extension:'mp3',gain:1,offset:0}];
 await BlueStudio.installProject(p,new Map([['a',blob]]));
 window.starts=0;const start=AudioBufferSourceNode.prototype.start;
 AudioBufferSourceNode.prototype.start=function(...args){if(this.buffer?.duration>5)starts++;return start.apply(this,args)};
 })()`);
 await ev(`window.stats={moves:[],resets:0};document.querySelector('#timeline').addEventListener('pointermove',e=>{window.downAt=performance.now()},{capture:true});
 document.addEventListener('pointermove',()=>{if(window.downAt)stats.moves.push(performance.now()-window.downAt)});
 import('./preview.js').then(({Preview})=>{const reset=Preview.prototype.reset;Preview.prototype.reset=function(...args){stats.resets++;return reset.apply(this,args)}})`);
 await click('#play');await wait(300);
 const r=await ev('document.querySelector("#timeline").getBoundingClientRect().toJSON()');
 const y=r.top+55;
 await pointer('mousePressed',r.left+490,y,{clickCount:1});
 const ms=[];
 for(let i=0;i<42;i++){const t=performance.now();await pointer('mouseMoved',r.left+490+i*9,y);ms.push(performance.now()-t);}
 await pointer('mouseReleased',r.left+866,y,{clickCount:1});await wait(100);
 ms.sort((a,b)=>a-b);
 const results=await ev('({playing:BlueStudio.playing,time:BlueStudio.time,starts,handler95:stats.moves.sort((a,b)=>a-b)[Math.floor(stats.moves.length*.95)],resets:stats.resets})');
 console.log({results,median:ms[21],p95:ms[39],errors});
 assert.deepEqual(errors,[]);

 assert.equal(results.starts,2);assert.equal(results.resets,1);assert.ok(results.playing);assert.ok(Math.abs(results.time-5.04)<.15);
 const slider=await ev('document.querySelector("#seek").getBoundingClientRect().toJSON()');
 async function slide(a,b){
  const y=slider.top+slider.height/2;
  await pointer('mousePressed',slider.left+slider.width*a,y,{clickCount:1});
  for(let i=1;i<=16;i++)await pointer('mouseMoved',slider.left+slider.width*(a+(b-a)*i/16),y);
  const dragged=await ev('({time:BlueStudio.time,value:+document.querySelector("#seek").value,playing:BlueStudio.playing})');
  assert.ok(!dragged.playing&&Math.abs(dragged.time-dragged.value)<.002);
  await pointer('mouseReleased',slider.left+slider.width*b,y,{clickCount:1});await wait(120);
  return {dragged,after:await ev('({time:BlueStudio.time,playing:BlueStudio.playing,starts})')};
 }
 const forward=await slide(.1,.25);
 console.log({forward});assert.ok(forward.after.playing&&forward.after.starts===3&&forward.after.time>60);
 await click('#play');
 const back=await slide(.25,.08);console.log({back});assert.equal(back.after.starts,3);assert.equal(back.after.playing,false);assert.equal(back.after.time,back.dragged.time);
 await click('#rewind');await wait(100);
 await ev("document.querySelector('#timeline').focus();document.querySelector('#timeline').dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,ctrlKey:true,code:'KeyA'}))");
 assert.equal(await ev('BlueStudio.selected.length'),3000);
 await ev("const k=document.querySelector('#noteKit');k.value='block';k.dispatchEvent(new Event('change'))");
 assert.ok(await ev("BlueStudio.runtime().notes.every(n=>n.voice==='block'&&n.skin==='block')"));
 await change('#kit','pulse');
 assert.ok(await ev("BlueStudio.runtime().notes.every(n=>n.voice==='block')"));
 await click('#applyKit');
 assert.ok(await ev("BlueStudio.runtime().notes.every(n=>n.voice==='pulse'&&n.skin==='pulse')"));
 await change('#kit','pad');
 assert.ok(await ev("BlueStudio.runtime().notes.every(n=>n.voice==='pad')"));
 await click('#undo');await click('#undo');
 assert.ok(await ev("BlueStudio.runtime().notes.every(n=>n.voice==='block')"));
 await ev("document.querySelector('#timeline').focus();document.querySelector('#timeline').dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,ctrlKey:true,code:'KeyA'}))");
 assert.equal(await ev('BlueStudio.selected.length'),3000);
 await pointer('mousePressed',r.left+372,r.top+180,{clickCount:1});
 for(let i=1;i<=14;i++)await pointer('mouseMoved',r.left+372+i*6,r.top+180);
 await pointer('mouseReleased',r.left+472,r.top+180,{clickCount:1});
 const shifted=await ev('BlueStudio.project.notes.every((n,i)=>Math.abs(n.time-(1+i*.125))<.00001)');
 assert.ok(shifted);await click('#undo');assert.equal(await ev('BlueStudio.project.notes.at(-1).time'),2999*.125);
 await wait(100);
 async function at(x,button='left',modifiers=0,y=180){
  for(const type of ['mousePressed','mouseReleased'])await pointer(type,r.left+x,r.top+y,{button,buttons:type==='mouseReleased'?0:button==='right'?2:1,modifiers,clickCount:1});
  await wait(60);
 }
 for(const tool of ['tap','hold','dual','burst','gear','hammer','heal']){
  await click('[data-tool='+tool+']');await at(372);
  assert.equal(await ev('BlueStudio.project.notes.length'),3000);
  assert.deepEqual(await ev('BlueStudio.selected'),['n0']);
 }
 await at(372,'right');assert.equal(await ev('BlueStudio.project.notes.length'),2999);
 await click('#undo');assert.equal(await ev('BlueStudio.project.notes.length'),3000);
 await shot('timeline-dark');await click('#themeToggle');
 assert.equal(await ev('document.documentElement.dataset.theme'),'light');
 await click('#themeToggle');
 await ev("const p2=BlueStudio.project;p2.id=crypto.randomUUID();p2.tracks=[];p2.notes=[{type:'hold',id:'h',time:1,end:3,lane:0},{id:'d',type:'dual',lane:0,time:4}];BlueStudio.installProject(p2,new Map())");
 await wait(130);await click('[data-tool=tap]');await at(572);
 assert.deepEqual(await ev('BlueStudio.selected'),['h']);
 await at(572,'left',1);assert.equal(await ev('BlueStudio.project.notes.length'),3);
 await at(772,'left',0,128);assert.deepEqual(await ev('BlueStudio.selected'),['d']);
 await at(772);assert.deepEqual(await ev('BlueStudio.selected'),['d']);
 assert.deepEqual(errors,[]);console.log('Multi-drag, final pointer, undo OK');
}finally{if(call)await Promise.race([call('Browser.close').catch(()=>{}),wait(800)]);socket?.close();server.kill();}