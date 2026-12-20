import {createHash} from 'node:crypto';
import {mkdir,readdir,readFile,copyFile,writeFile,stat,rename,rm} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const version=JSON.parse(await readFile(new URL('./package.json',import.meta.url),'utf8')).version;
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),dist=path.join(root,'dist'),out=path.join(dist,'project-blue-chart-studio'),stage=path.join(dist,'.chart-studio-building'),release=root,zip=path.join(dist,'project-blue-chart-studio-v'+version+'.zip');
async function clear(p){if(![out,stage].includes(path.resolve(p))||path.dirname(path.resolve(p))!==dist)throw Error('Unsafe build path');await rm(p,{recursive:true,force:true});}
await stat(path.join(release,'chart-studio/index.html'));await mkdir(dist,{recursive:true});await clear(stage);await mkdir(stage);
async function copyTree(src,dst,filter=()=>true){await mkdir(dst,{recursive:true});for(const item of await readdir(src,{withFileTypes:true})){if(item.isDirectory()){if(item.name==='tests'||(src===path.join(release,'assets')&&['covers','pv'].includes(item.name)))continue;await copyTree(path.join(src,item.name),path.join(dst,item.name),filter);}else if(filter(item.name)){await copyFile(path.join(src,item.name),path.join(dst,item.name));}}}
await copyTree(path.join(root,'chart-studio'),path.join(stage,'chart-studio'),name=>!['build.mjs','qa.mjs'].includes(name));
await copyTree(path.join(release,'game'),path.join(stage,'game'),name=>/\.(js|json)$/.test(name));
await copyTree(path.join(release,'assets'),path.join(stage,'assets'),name=>!/\.(mp3|wav|ogg|flac|m4a)$/.test(name));
const exampleCover='assets/covers/ba-unwelcome-school.webp';
await mkdir(path.dirname(path.join(stage,exampleCover)),{recursive:true});
await copyFile(path.join(release,exampleCover),path.join(stage,exampleCover));
const samples='assets/audio/sfx/md-v1';await copyTree(path.join(release,samples),path.join(stage,samples),name=>name.endsWith('.wav'));
const music='assets/audio/performance-v039/ba-unwelcome-school.mp3';await mkdir(path.dirname(path.join(stage,music)),{recursive:true});await copyFile(path.join(release,music),path.join(stage,music));
await mkdir(path.join(stage,'runtime'));await copyFile(process.execPath,path.join(stage,'runtime/node.exe'));await copyFile(path.join(root,'打开写谱器.cmd'),path.join(stage,'打开写谱器.cmd'));
await writeFile(path.join(stage,'使用说明.txt'),'蔚蓝计划写谱器 '+version+'\r\n\r\n解压整个文件夹，双击 打开写谱器.cmd。\r\n自带Node运行环境，使用系统Edge打开独立软件窗口，无需联网。\r\n详细操作见 chart-studio/README.md。\r\n封面固定500×500，WebP不超过100 KB。工程保存为.bluechart，请及时备份。\r\n此工具是独立创作软件，不属于游戏上传包。\r\n');
let bytes=0,files=0;async function total(dir){for(const i of await readdir(dir,{withFileTypes:true})){const p=path.join(dir,i.name);if(i.isDirectory())await total(p);else{bytes+=(await stat(p)).size;files++;}}}await total(stage);if(bytes>=140000000)throw Error('Editor package exceeds140 MB');
// Archive to a temporary path first, preserving any previous good release on failure.
const tempZip=zip+'.building';const py='import pathlib,zipfile,sys\np=pathlib.Path(sys.argv[1])\nwith zipfile.ZipFile(sys.argv[2],"w",zipfile.ZIP_DEFLATED,compresslevel=6) as z:\n for f in p.rglob("*"):\n  if f.is_file(): z.write(f,f.relative_to(p).as_posix())\nwith zipfile.ZipFile(sys.argv[2]) as z:\n assert z.testzip() is None\n';const result=spawnSync('python',['-c',py,stage,tempZip],{encoding:'utf8',windowsHide:true});if(result.status!==0)throw Error(result.stderr||'ZIP failed');if((await stat(tempZip)).size>=140000000)throw Error('Editor ZIP exceeds140 MB');await clear(out);await rename(stage,out);await rename(tempZip,zip);console.log(JSON.stringify({directory:out,zip,files,bytes,zipBytes:(await stat(zip)).size},null,2));

await writeFile(path.join(dist,'studio-update.json'),JSON.stringify({version,size:(await stat(zip)).size,sha256:createHash('sha256').update(await readFile(zip)).digest('hex')},null,2));
