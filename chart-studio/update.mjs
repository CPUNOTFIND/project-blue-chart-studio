import {createHash,randomUUID} from 'node:crypto';
import {access,mkdir,readFile,writeFile,rename,rm} from 'node:fs/promises';
import {createWriteStream} from 'node:fs';
import {pipeline} from 'node:stream/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import path from 'node:path';
const repo='CPUNOTFIND/project-blue-chart-studio';
const releases='https://github.com/'+repo+'/releases/';
const pattern=/^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/;
const limit=140000000;
export const filename=v=>'project-blue-chart-studio-v'+v+'.zip';
export function newer(v,base){
 if(!pattern.test(v)||!pattern.test(base))return false;
 const a=v.split('.').map(Number),b=base.split('.').map(Number);
 for(let i=0;i<3;i++)if(a[i]!==b[i])return a[i]>b[i];
 return false;
}
export function validateRelease(data){
 const {version,sha256,size}=data;
 if(typeof version!=='string'||!pattern.test(version)||!Number.isInteger(size)||size<=0||size>=limit||
    typeof sha256!=='string'||!/^[a-f0-9]{64}$/.test(sha256))throw Error('更新清单无效');
 return {version,sha256,size,url:releases+'download/v'+version+'/'+filename(version)};
}
async function latest(signal){
 let response;
 try{
  response=await fetch('https://api.github.com/repos/'+repo+'/releases/latest',{signal,headers:{'User-Agent':'ProjectBlueChartStudio'}});
  if(response.status===404)return null;
  if(response.ok){
   const r=await response.json();
   const version=r.tag_name?.replace(/^v/,'');
   if(r.draft||r.prerelease||!pattern.test(version)||r.tag_name!=='v'+version)throw Error();
   const a=r.assets?.find(a=>a.name===filename(version));
   if(a?.digest?.startsWith('sha256:'))return validateRelease({version,size:a.size,sha256:a.digest.slice(7)});
  }
 }catch{}
 // The public API has a shared rate limit. Only accept the same repo's release asset.
 const r=await fetch(releases+'latest/download/studio-update.json',{signal});
 if(r.status===404)return null;
 if(!r.ok)throw Error('更新源不可用');
 return validateRelease(await r.json());
}
export async function fetchZip(info,dest,signal,request=fetch){
 const {size,sha256,url}=validateRelease(info);
 const r=await request(url,{signal});
 if(!r.ok||!r.body)throw Error('未下载到更新包');
 let bytes=0;
 const hash=createHash('sha256');
 await pipeline(r.body,async function*(source){
  for await(const chunk of source){
   bytes+=chunk.length;if(bytes>size)throw Error('更新包超限');
   hash.update(chunk);yield chunk;
  }
 },createWriteStream(dest,{flags:'wx'}),{signal});
 if(bytes!==size||hash.digest('hex')!==sha256)throw Error('更新校验失败');
}
async function verifyTree(dir,version){
 const meta=JSON.parse(await readFile(path.join(dir,'chart-studio/package.json'),'utf8'));
 if(meta.name!=='project-blue-chart-studio'||meta.version!==version)throw Error('版本不匹配');
 for(const name of ['runtime/node.exe','chart-studio/launch.mjs','chart-studio/server.mjs','chart-studio/index.html','chart-studio/app.js','game/core.js'])await access(path.join(dir,name));
}
export async function selectedVersion(root,current){
 try{
  const v=(await readFile(path.join(root,'.studio-current'),'utf8')).trim();
  if(newer(v,current)){
   const dir=path.join(root,'.studio-versions',v);
   await verifyTree(dir,v);
   return {dir,version:v};
  }
 }catch{}
}
export async function install(root,release,signal,request){
 const {version}=validateRelease(release);
 const base=path.join(root,'.studio-versions'),id=randomUUID();
 await mkdir(base,{recursive:true});
 const work=path.join(base,id),target=path.join(base,version);
 await mkdir(work);
 try{
  const zip=path.join(work,'update.zip'),tree=path.join(work,'app');
  await fetchZip(release,zip,signal,request);
  await promisify(execFile)('powershell.exe',['-NoProfile','-NonInteractive','-Command',`
   $ErrorActionPreference='Stop'
   Add-Type -AssemblyName System.IO.Compression.FileSystem
   $z=[IO.Compression.ZipFile]::OpenRead($env:STUDIO_ZIP)
   try{
    $sum=0
    foreach($entry in $z.Entries){
     $sum+=$entry.Length
     if($sum -ge 140000000 -or $entry.FullName -match '[:\\\\]' -or $entry.FullName.StartsWith('/') -or $entry.FullName.Split('/') -contains '..'){throw 'Invalid package'}
    }
    [IO.Compression.ZipFileExtensions]::ExtractToDirectory($z,$env:STUDIO_TREE)
   }finally{$z.Dispose()}
  `],{windowsHide:true,timeout:120000,signal,env:{...process.env,STUDIO_ZIP:zip,STUDIO_TREE:tree}});
  await verifyTree(tree,version);
  await rename(tree,target);
  const pointer=path.join(work,'current');
  await writeFile(pointer,version);
  await rename(pointer,path.join(root,'.studio-current'));
 }finally{await rm(work,{recursive:true,force:true});}
}
export function updater(root,current,portable){
 let state={current,status:'idle'},pending,last=0;
 const controller=new AbortController();
 async function run(){
  const staged=await selectedVersion(root,current);
  if(staged)return {status:'ready',version:staged.version};
  const r=await latest(AbortSignal.any([controller.signal,AbortSignal.timeout(15000)]));
  if(!r)return {status:'empty'};
  if(!newer(r.version,current))return {status:'latest'};
  if(!portable)return {status:'manual',version:r.version};
  state={current,status:'downloading',version:r.version};
  await install(root,r,AbortSignal.any([controller.signal,AbortSignal.timeout(300000)]));
  return {status:'ready',version:r.version};
 }
 return {
  close(){controller.abort();},
  status(check){
   if(check&&!pending&&Date.now()-last>30000){
    last=Date.now();state={current,status:'checking'};
    pending=run().then(info=>state={current,...info}).catch(()=>state={current,status:'failed'}).finally(()=>pending=null);
   }
   return state;
  }
 };
}
