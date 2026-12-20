import {updater} from './update.mjs';
import http from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),port=Number(process.env.BLUE_STUDIO_PORT||4617);
const version=JSON.parse(await readFile(path.join(root,'chart-studio/package.json'),'utf8')).version;
const updates=updater(process.env.BLUE_STUDIO_BASE||root,version,process.platform==='win32'&&path.resolve(process.execPath)===path.join(root,'runtime','node.exe'));
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.mp3':'audio/mpeg','.wav':'audio/wav','.ogg':'audio/ogg','.md':'text/plain; charset=utf-8'};
// Each live document owns one stream. Browser shutdown also closes it on a crash.
let windows=0,idleTimer;
function armExit(ms){
 clearTimeout(idleTimer);
 if(windows)return;
 idleTimer=setTimeout(()=>{
  if(windows)return;
  updates.close();server.close();
  server.closeAllConnections();
 },ms);
}
function watchWindow(req,res){
 if(req.method!=='GET'||req.headers.accept!=='text/event-stream'||
    req.headers.host!=='127.0.0.1:'+port&&req.headers.host!=='localhost:'+port||
    req.headers['sec-fetch-site']&&req.headers['sec-fetch-site']!=='same-origin'){
  res.writeHead(403).end();return;
 }
 clearTimeout(idleTimer);
 windows++;
 res.once('close',()=>{if(--windows===0)armExit(5000);});
 res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-store'});
 res.write('retry: 750\n: open\n\n');
}
const server=http.createServer(async(req,res)=>{try{
if(req.url==='/studio-update'){
 const host=req.headers.host;
 if(!['127.0.0.1:'+port,'localhost:'+port].includes(host)||req.headers['x-studio-check']!=='1'||req.headers['sec-fetch-site']!=='same-origin'||!['POST','GET'].includes(req.method)||(req.method==='POST'&&req.headers.origin!=='http://'+host)){
  res.writeHead(403).end();return;
 }
 res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify(updates.status(req.method==='POST')));return;
}
if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405).end();return;}const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);if(pathname==='/studio-window')return watchWindow(req,res);
if(req.url==='/studio-health?launch'&&req.method==='GET')armExit(30000);
if(pathname==='/favicon.ico'){res.writeHead(204).end();return;}if(pathname==='/studio-health'){res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify({app:'project-blue-chart-studio',root,version,autoExit:true,windows}));return;}let rel=pathname==='/'?'chart-studio/index.html':pathname.replace(/^\//,'');if(rel.endsWith('/'))rel+='index.html';if(!/^(chart-studio|game|assets)\//.test(rel)||rel.split('/').some(p=>p==='..'||p.includes('\\'))){res.writeHead(403).end();return;}let target=path.resolve(root,rel);if(!target.startsWith(root+path.sep)){res.writeHead(403).end();return;}if(rel.startsWith('game/')||rel.startsWith('assets/')){const published=path.resolve(root,'dist/project-blue',rel);try{if((await stat(published)).isFile())target=published;}catch{}}const data=await readFile(target);res.writeHead(200,{'Content-Type':types[path.extname(target)]||'application/octet-stream','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});res.end(req.method==='HEAD'?undefined:data);}catch{res.writeHead(404).end('Not found');}}).listen(port,'127.0.0.1',()=>{armExit(30000);console.log(`蔚蓝计划写谱器 http://127.0.0.1:${port}/chart-studio/`);});
