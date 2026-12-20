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
 await call('Page.navigate',{url:`http://127.0.0.1:${serverPort}/studio-health`});
 await until("location.pathname==='/studio-health'&&document.readyState==='complete'");
 await ev(`(async()=>{
  const {newProject}=await import('/chart-studio/model.js');
  const p=newProject();p.metadata.title='旧版自动草稿';
  await new Promise((resolve,reject)=>{
   const req=indexedDB.open('project-blue-chart-studio',1);
   req.onupgradeneeded=()=>req.result.createObjectStore('drafts');
   req.onsuccess=()=>{
    const t=req.result.transaction('drafts','readwrite');
    t.objectStore('drafts').put({project:p,assets:[]},'latest');
    t.oncomplete=()=>{req.result.close();resolve()};t.onabort=()=>reject(t.error);
   };
  });
 })()`);
 await call('Page.navigate',{url:`http://127.0.0.1:${serverPort}/chart-studio/`});
 await until("window.BlueStudio?.project.metadata.title==='旧版自动草稿'");await until('window.BlueStudio?.ready');await shot('01-empty');
 await click('#example');await until('BlueStudio.project.notes.length>50&&BlueStudio.project.tracks.length===1');
 report.example=await ev('({notes:BlueStudio.project.notes.length,title:BlueStudio.project.metadata.title,duration:BlueStudio.project.duration})');
 await ev('BlueStudio.seek(8)');await click('#play');await wait(650);report.play=await ev('({time:BlueStudio.time,playing:BlueStudio.playing})');assert.equal(report.play.playing,true);assert.ok(report.play.time>8.4);
 await ev('BlueStudio.seek(45)');await wait(200);report.seekForward=await ev('BlueStudio.time');assert.ok(report.seekForward>=45&&report.seekForward<46);await ev('BlueStudio.seek(3)');await wait(150);report.seekBack=await ev('BlueStudio.time');assert.ok(report.seekBack>=3&&report.seekBack<4);await click('#play');
 await click('#rewind');await click('#play');await wait(350);report.lead=await ev('BlueStudio.time');assert.ok(report.lead< -2&&report.lead> -3);await shot('02-lead-in');await click('#play');
 await click('[data-tab="timing"]');await change('#beatOffset',.125);await change('#leadIn',4);await ev('BlueStudio.seek(8)');await click('#addTempo');report.tempos=await ev('BlueStudio.project.tempos');assert.equal(report.tempos.length,2);
 await click('[data-tab="playtest"]');await change('[data-tune="speed"]',6.25);await change('[data-tune="effects"]','soft');
 await click('[data-tab="sound"]');
 await ev('window.playedClips=[];const startClip=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(...args){if(this.buffer.duration<2)playedClips.push(this.buffer.duration);return startClip.apply(this,args)}');
 await change('#kit','pulse');await change('#hitGain',63);await click('#testKit');await until('playedClips.length>=1');assert.equal(await ev('BlueStudio.runtime().hitVolume'),.63);
 await click('[data-tab="scene"]');await click('#addScene');await change('#sceneList .event-row:last-child [data-scene="scene"]','festival');await change('#sceneList .event-row:last-child [data-scene="transition"]',2);await change('#sceneList .event-row:last-child [data-scene="mode"]','linear');assert.equal(await ev('BlueStudio.runtime().scenes.at(-1).mode'),'linear');await ev('BlueStudio.seek(9)');await shot('03-scene-transition');
 const eventKey=code=>ev('document.body.dispatchEvent(new KeyboardEvent("keydown",{bubbles:true,code:'+JSON.stringify(code)+'}))');
 await eventKey('KeyG');await change('[data-effect="amount"]',74);
 await eventKey('KeyW');await ev('BlueStudio.seek(10)');await eventKey('KeyK');
 assert.deepEqual(await ev('BlueStudio.runtime().effects.map(e=>e.kind)'),['shade','white','black']);
 assert.equal(await ev('BlueStudio.runtime().effects[0].amount'),74);
 await click('#undo');assert.equal(await ev('BlueStudio.project.effects.length'),2);
 await click('#redo');await wait(100);await shot('03-events');
 const eventPoint=()=>ev('({x:document.querySelector("#playhead").getBoundingClientRect().left+7,y:document.querySelector("#timeline").getBoundingClientRect().top+286})');
 const point=await eventPoint(),lastFlash=await ev('BlueStudio.runtime().effects.at(-1).time');
 await pointer('mousePressed',point.x,point.y,{clickCount:1});
 await pointer('mouseMoved',point.x+50,point.y);await pointer('mouseReleased',point.x+50,point.y);
 assert.ok(await ev('BlueStudio.runtime().effects.at(-1).time')>lastFlash+.25);
 await wait(80);const moved=await eventPoint();
 await pointer('mousePressed',moved.x,moved.y,{button:'right',buttons:2,clickCount:1});
 await pointer('mouseReleased',moved.x,moved.y,{button:'right',buttons:0});
 assert.equal(await ev('BlueStudio.runtime().effects.length'),2);await click('#undo');
 assert.equal(await ev("fetch('/studio-update',{headers:{'X-Studio-Check':'1'}}).then(r=>r.json()).then(x=>x.current)"),'0.8.2');
 await click('#updatesButton');assert.ok(await ev('document.querySelector("#updatesDialog").open'));
 await ev('document.querySelector("#updatesDialog").close()');
 await ev('BlueStudio.seek(9)');
 // Upload a real image and use the actual crop controls, not a pre-built test cover.
 const dom=await call('DOM.getDocument'),query=await call('DOM.querySelector',{nodeId:dom.root.nodeId,selector:'#coverInput'});await call('DOM.setFileInputFiles',{nodeId:query.nodeId,files:[path.join(serveRoot,'assets/covers/ba-unwelcome-school.webp')]});await until('document.querySelector("#cropDialog").open');await shot('04-crop');await ev('document.querySelector("#cropZoom").value=1.45;document.querySelector("#cropZoom").dispatchEvent(new Event("input"))');await click('#applyCrop');await until('!document.querySelector("#cropDialog").open&&BlueStudio.project.cover');report.cover=await ev('BlueStudio.project.cover');assert.ok(report.cover.bytes<=100000);assert.equal(report.cover.width,500);await click('#undo');assert.equal(await ev('BlueStudio.project.cover'),null);await click('#redo');assert.equal(await ev('BlueStudio.project.cover.bytes'),report.cover.bytes);
 // Audio file chooser, independent second track, offset and solo UI.
 const input=await call('DOM.querySelector',{nodeId:dom.root.nodeId,selector:'#audioInput'});await call('DOM.setFileInputFiles',{nodeId:input.nodeId,files:[path.join(serveRoot,'assets/audio/performance-v039/ba-unwelcome-school.mp3')]});await until('BlueStudio.project.tracks.length===2');await change('#audioTracks .audio-card:last-child [data-track="offset"]',.25);report.tracks=await ev('BlueStudio.project.tracks');assert.equal(report.tracks[1].offset,.25);
 // Place notes and resize a hold with real pointer events on the canvas.
 await ev('BlueStudio.seek(0)');await click('#rewind');await click('[data-tool="hold"]');const rect=await ev('(()=>{const r=document.querySelector("#timeline").getBoundingClientRect();return {x:r.x,y:r.y,width:r.width};})()');
 const n0=await ev('BlueStudio.project.notes.length');await pointer('mousePressed',rect.x+600,rect.y+178,{clickCount:1});await pointer('mouseMoved',rect.x+710,rect.y+178);await pointer('mouseReleased',rect.x+710,rect.y+178,{clickCount:1});await wait(150);report.placed=await ev('BlueStudio.project.notes.at(-1)');assert.equal(await ev('BlueStudio.project.notes.length'),n0+1);assert.equal(report.placed.type,'hold');assert.ok(report.placed.end>report.placed.time+.3);
 await click('#undo');assert.equal(await ev('BlueStudio.project.notes.length'),n0);await click('#redo');assert.equal(await ev('BlueStudio.project.notes.length'),n0+1);
 await click('[data-tab="song"]');await change('#meta-charter','QA谱师');await change('#meta-version','1.1');await click('#checkChart');await shot('05-editor-full');
 // Portable project archive round trip, original audio byte integrity and cover constraint.
 report.archive=await ev(`(async()=>{const {unpack}=await import('./archive.js');const b=await BlueStudio.projectBlob(),m=await unpack(b),p=JSON.parse(await m.get('project.json').text());return {bytes:b.size,entries:[...m.keys()],charter:p.metadata.charter,notes:p.notes.length,coverBytes:m.get('cover.webp').size};})()`);assert.equal(report.archive.charter,'QA谱师');assert.equal(report.archive.notes,n0+1);assert.ok(report.archive.coverBytes<=100000);
 for(const character of ['hoshino','arona','shiroko']){await change('#previewCharacter',character);await wait(850);await ev('BlueStudio.seek(18)');await click('#play');await wait(400);await click('#play');await shot('06-preview-'+character);}
 // Export the actual mixed package through the normal save action, intercepted at file picker only.
 await ev(`window.__savedBytes=0;window.showSaveFilePicker=async()=>({createWritable:async()=>({write:async b=>{window.__savedBytes=b.size;window.__savedBlob=b;},close:async()=>{}})});`);await click('#exportChart');await until('window.__savedBytes>1000',45000);report.export=await ev(`(async()=>{const {unpack}=await import('./archive.js');const m=await unpack(__savedBlob),c=JSON.parse(await m.get('chart.json').text());return {bytes:__savedBytes,entries:[...m.keys()],units:c.units,dual:c.notes.filter(n=>n.type==='dual').length,author:c.metadata.charter};})()`);assert.ok(report.export.entries.includes('music.wav'));assert.equal(report.export.author,'QA谱师');
 await click('#saveProject');await until('document.querySelector("#saveState").textContent.includes("已保存")');
 const downloads=path.join(out,'downloads-'+Date.now());await fs.mkdir(downloads);await call('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:downloads});await ev('window.showSaveFilePicker=undefined');await click('#saveProject');let savedFile;for(let n=0;n<100;n++){const files=await fs.readdir(downloads);savedFile=files.find(f=>f.endsWith('.bluechart'));if(savedFile)break;await wait(100);}assert.ok(savedFile);report.savedFile={name:savedFile,bytes:(await fs.stat(path.join(downloads,savedFile))).size};await click('#newProject');await until('BlueStudio.project.tracks.length===0');const upload=await call('DOM.querySelector',{nodeId:dom.root.nodeId,selector:'#projectInput'});await call('DOM.setFileInputFiles',{nodeId:upload.nodeId,files:[path.join(downloads,savedFile)]});await until('BlueStudio.project.tracks.length===2');assert.equal(await ev('BlueStudio.project.metadata.charter'),'QA谱师');await wait(850);
 await call('Page.reload',{ignoreCache:true});await until('window.BlueStudio?.ready&&BlueStudio.project.tracks.length===2');assert.equal(await ev('BlueStudio.runtime().scenes.at(-1).mode'),'linear');assert.equal(await ev('BlueStudio.runtime().hitVolume'),.63);assert.equal(await ev('BlueStudio.runtime().effects.length'),3);report.restored=await ev('({notes:BlueStudio.project.notes.length,cover:BlueStudio.project.cover,author:BlueStudio.project.metadata.charter})');assert.equal(report.restored.author,'QA谱师');
 await call('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false});await wait(200);await shot('07-compact');report.layout=await ev('({viewport:innerWidth,width:document.documentElement.scrollWidth,height:innerHeight,seekBottom:document.querySelector("#seek").getBoundingClientRect().bottom,workspaceBottom:document.querySelector(".workspace").getBoundingClientRect().bottom})');assert.ok(report.layout.width<=report.layout.viewport);assert.ok(report.layout.seekBottom<report.layout.height-25);
 // Switch immediately while the autosave debounce is pending. Keep the media and the previous title.
 const original=await ev('BlueStudio.project.id');
 await ev("const nameField=document.querySelector('#meta-title');nameField.value='切换前修改';nameField.dispatchEvent(new Event('input'))");
 await click('#newProject');await until('BlueStudio.project.tracks.length===0');
 await click('#projects');await until("document.querySelector('#projectDialog').open");
 await ev("const search=document.querySelector('#findProject');search.value='切换前修改';search.dispatchEvent(new Event('input'))");
 assert.equal(await ev("document.querySelectorAll('#projectList article').length"),1);
 await shot('08-projects');
 await click('#projectList article button:nth-child(2)');
 await until("document.querySelectorAll('#projectList article').length===2");
 await click('#projectList article:last-child button.primary');
 await until("BlueStudio.project.tracks.length===2&&!document.querySelector('#projectDialog').open");
 assert.equal(await ev('BlueStudio.project.id'),original);
 assert.equal(await ev('BlueStudio.project.metadata.title'),'切换前修改');
 await click('#projects');await until("document.querySelector('#projectDialog').open");
 await ev("Array.from(document.querySelectorAll('#projectList article')).find(a=>a.querySelector('button.primary').disabled).querySelector('select+button').click()");
 await until("!document.querySelector('#projectDialog').open&&!document.body.classList.contains('busy')");
 assert.notEqual(await ev('BlueStudio.project.id'),original);
 assert.ok(await ev("BlueStudio.project.metadata.title.endsWith('恢复副本')"));
 assert.equal(await ev("import('./storage.js').then(async m=>(await m.loadProject("+JSON.stringify(original)+")).project.metadata.title)"),'切换前修改');
 const persistence=await ev(`(async()=>{
  const m=await import('./storage.js'),catalog=await m.listProjects(),legacy=catalog.find(p=>p.title==='旧版自动草稿');
  const draft=await m.loadProject(legacy.id);
  let blocked=false;
  try{await m.saveDraft(draft.project,new Map(),0);}catch{blocked=true;}
  if(!blocked)throw Error('stale tab changed project');
  await m.deleteProject(legacy.id,legacy.version);
  return (await m.listProjects()).every(p=>p.id!==legacy.id);
 })()`);assert.ok(persistence);
 await ev(`(async()=>{
   const {backgroundSave}=await import('./background-save.js'),{newProject}=await import('./model.js');
   const {loadProject,deleteProject}=await import('./storage.js');
   const p=newProject();p.scenes[0].image='data:image/png;base64,YWJj';
   let v=await backgroundSave(p,new Map(),0);
   p.metadata.title='second';v=await backgroundSave(p,new Map(),v);
   const restored=await loadProject(p.id);
   if(restored.project.scenes[0].image!==p.scenes[0].image||restored.project.metadata.title!=='second')throw Error('image reuse failed');
   await deleteProject(p.id,v);
 })()`);
 report.library='autosave, switch, search, duplicate and restore passed';
 report.errors=errors;assert.deepEqual(errors,[]);await fs.writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}finally{if(call)await Promise.race([call('Browser.close').catch(()=>{}),wait(800)]);socket?.close();server.kill();}
