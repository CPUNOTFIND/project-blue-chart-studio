import {backgroundSave} from './background-save.js';
import {mountEvents} from './event-track.js';
import {sceneEditor} from './scene-editor.js';
import {STAGE_SCORES} from '../game/stage-direction.js';
import {SampleSfx,hitClip} from '../game/sample-sfx.js';
import {KITS,FADES,newProject,uid,clone,snapshotProject,History,TYPES,SCENES,initialScene,setInitialScene,duration,beatLabel,beatToTime,timeToBeat,snapTime,noteUnits,runtimeChart,validate,sanitizeProject,COVER_LIMIT} from './model.js';
import {pack,unpack,saveFile} from './archive.js';
import {Transport,peaks,mixAudio} from './audio.js';
import {CoverCrop} from './crop.js';
import {Timeline} from './timeline.js';
import {Preview} from './preview.js';
import {saveDraft,loadDraft,mediaIds,listProjects,loadProject,deleteProject,activate} from './storage.js';
const $=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),fmt=t=>`${t<0?'-':''}${String(Math.floor(Math.abs(t)/60)).padStart(2,'0')}:${(Math.abs(t)%60).toFixed(3).padStart(6,'0')}`;
let project=newProject(),assets=new Map(),peakMap=new Map(),history=new History(),revision=0,savedRevision=0,autoTimer,clipboard=[],coverUrl,nextBeat=null,loading=false,loop=false,rafTime=performance.now(),dirty=false;
const audio=new Transport();
const samples=new SampleSfx(audio.context());
void samples.load().catch(()=>message('打击采样加载失败，暂用提示音。',true));
function playHit(n={},tail=false){
 const volume=audio.masterVolume*(project.hitVolume??.8)*Math.max(0,Math.min(1.5,Number.isFinite(n.voiceLevel)?n.voiceLevel:1));
 if(!volume)return;
 const clip=n.type==='hurt'?'hurt':n.type==='gear'?'dodge':hitClip(n.lane,{finish:n.burstEnd,voice:n.voice??project.hitVoice??'pad',tail,burst:n.type==='burst',hammer:n.type==='hammer',heal:n.type==='heal',hold:n.type==='hold'});
 if(!samples.ready){audio.hit(volume);return;}
 samples.play(clip,{bus:audio.context().destination,volume});
}
async function audition(n){
 try{await audio.context().resume();await samples.load();playHit(n);}
 catch{message('音效加载失败，请检查音频设备与素材。',true);}
}
function options(map){return Object.entries(map).map(([id,text])=>'<option value="'+id+'">'+text+'</option>').join('');}
$('kit').innerHTML=options(KITS);
$('kit').onchange=()=>{before();project.hitVoice=$('kit').value;changed();void audition();};
$('hitGain').oninput=()=>$('hitLevel').textContent=$('hitGain').value+'%';
$('hitGain').onchange=()=>{before();project.hitVolume=+$('hitGain').value/100;changed({reset:false});void audition();};
$('testKit').onclick=()=>audition();
const overridesKit=n=>n.voice!=null&&!['hammer','heal','gear'].includes(n.type);
$('applyKit').onclick=()=>{
 if(!project.notes.some(overridesKit))return;
 before();
 for(const note of project.notes)if(overridesKit(note))delete note.voice;
 changed();
 message('已统一音色，后续更改全曲默认音色会直接生效。Ctrl+Z 可撤销。');
 void audition();
};
$('testNote').onclick=()=>audition(project.notes.find(n=>timeline.selected.has(n.id)));
$('noteKit').onchange=()=>{
 const voice=$('noteKit').value;
 before();
 for(const n of project.notes)if(timeline.selected.has(n.id)){
  if(voice)n.voice=voice;else delete n.voice;
 }
 changed();void $('testNote').onclick();
};
function renderSound(ns){
 $('kit').value=project.hitVoice??'pad';
 const overrides=project.notes.reduce((count,n)=>count+Number(overridesKit(n)),0);
 $('applyKit').disabled=!overrides;
 $('kitOverrides').textContent=overrides?overrides+' 个音符已单独指定音色，不受默认音色影响。可一键重置，Ctrl+Z 撤销。':'所有可调音符都跟随全曲默认音色。';
 $('hitGain').value=Math.round((project.hitVolume??.8)*100);
 $('hitGain').oninput();
 $('kitCount').textContent=ns.length?'已选 '+ns.length+' 个音符':'请先在时间轴选择音符';
 const voices=new Set(ns.map(n=>n.voice??''));
 $('noteKit').innerHTML=(voices.size>1?'<option disabled selected>多种音色</option>':'')+'<option value="">跟随全曲</option>'+options(KITS);
 if(voices.size===1)$('noteKit').value=ns[0].voice??'';
 $('testNote').disabled=$('noteKit').disabled=!ns.length;
}
let length=duration(project),rangePointer=null;
function scrub(time){
 audio.scrub(Math.max(-project.leadIn,Math.min(length,time)));
 nextBeat=null;
}
function drop(){
 if(!audio.scrubbing)return;
 audio.endScrub().catch(e=>message('恢复播放失败：'+e.message,true));
 if(preview.ready)preview.reset(audio.time);
}

function message(text,error=false){$('message').textContent=text;$('message').classList.toggle('error',error);}
function before(){history.push(project);}
let draftVersion=0,protectedRevision=0,saveJob=null,firstPending=null;
function status(value,state=''){
 $('saveState').textContent=value;
 $('projects').title=value;
 $('projects').dataset.state=state;
}
function autosave(){
 const now=performance.now();
 firstPending??=now;
 clearTimeout(autoTimer);
 autoTimer=setTimeout(()=>void flushDraft().catch(()=>{}),Math.min(450,Math.max(0,1800-(now-firstPending))));
}
async function flushDraft(){
 clearTimeout(autoTimer);firstPending=null;
 if(saveJob)await saveJob;
 if(protectedRevision===revision)return;
 if(saveJob)return flushDraft();
 const snapshot=snapshotProject(project),rev=revision;
 const media=new Map(mediaIds(snapshot).map(k=>[k,assets.get(k)]));
 status('正在自动保存…','pending');
 saveJob=backgroundSave(snapshot,media,draftVersion).then(v=>{
  draftVersion=v;protectedRevision=rev;
  if(rev===revision)status('已自动保存 · '+new Date().toLocaleTimeString('zh-CN'),'saved');
 }).catch(error=>{
  status('自动保存失败，请保存工程文件','error');
  message('自动保存失败，请先导出 .bluechart 备份。'+error.message,true);
  throw error;
 }).finally(()=>{saveJob=null;});
 await saveJob;
}
function releaseUnusedMedia(){
 const keep=new Set();
 for(const p of [project,...history.undoStack,...history.redoStack])for(const k of mediaIds(p))keep.add(k);
 for(const k of assets.keys())if(!keep.has(k)){assets.delete(k);audio.buffers.delete(k);peakMap.delete(k);}
}
async function protectBeforeSwitch(){
 try{await flushDraft();return true;}
 catch{return confirm('自动保存失败，继续切换将丢失未保存的修改。确定继续吗？');}
}
const stamp=time=>new Date(time).toLocaleString('zh-CN',{hour12:false});
let catalog=[];
function showCatalog(){
 const list=$('projectList'),query=$('findProject').value.trim().toLowerCase();
 list.replaceChildren();
 for(const item of catalog){
  if(![item.title,item.artist].join(' ').toLowerCase().includes(query))continue;
  const row=document.createElement('article'),title=document.createElement('strong'),summary=document.createElement('small');
  title.textContent=(item.id===project.id?'当前 · ':'')+(item.title||'未命名乐曲');
  summary.textContent=[item.artist,item.tracks+' 条音轨',item.notes+' 个音符',stamp(item.time)].filter(Boolean).join(' · ');
  const controls=document.createElement('div');
  function button(label,action,disabled=false){
   const b=document.createElement('button');b.textContent=label;b.disabled=disabled;
   b.onclick=async()=>{
    if(loading)return;
    loading=true;
    try{await action();}
    catch(e){$('projectAlert').textContent=e.message;}
    finally{loading=false;}
   };
   controls.append(b);return b;
  }
  const open=async version=>{
   const draft=await loadProject(item.id,version);
   const p=sanitizeProject(draft.project);
   if(version){p.id=uid();p.metadata.title=(p.metadata.title||'未命名')+' · 恢复副本';}
   if(version)await saveDraft(p,new Map(draft.assets),0,false);
   await installProject(p,new Map(draft.assets),{version:version?1:draft.version,restored:true});
   $('projectDialog').close();
   await activate(p.id);
  };
  button('打开',()=>open(),item.id===project.id).className='primary';
  button('复制',async()=>{
   const {project:p,assets:media}=await loadProject(item.id);
   p.id=uid();p.metadata.title=(p.metadata.title||'未命名')+' · 副本';
   await saveDraft(p,new Map(media),0,false);await refreshCatalog();
  });
  if(item.history.length){
   const versions=document.createElement('select');versions.setAttribute('aria-label','历史版本');
   for(const h of item.history)versions.add(new Option(stamp(h.time),h.version));
   controls.append(versions);
   button('恢复为副本',()=>open(+versions.value));
  }
  button('删除',async()=>{
   if(!confirm('删除本机项目「'+item.title+'」和它的历史版本？已导出的文件不会受影响。'))return;
   await deleteProject(item.id,item.version);await refreshCatalog();
  },item.id===project.id).className='removeProject';
  row.append(title,summary,controls);list.append(row);
 }
 if(!list.childElementCount)list.textContent=query?'没有匹配的项目。':'还没有项目。开始编辑后会自动保存在这里。';
}
async function refreshCatalog(){
 catalog=await listProjects();showCatalog();
}
$('findProject').oninput=showCatalog;
$('closeProjects').onclick=()=>{if(!loading)$('projectDialog').close();};
$('projectDialog').oncancel=e=>{if(loading)e.preventDefault();};
$('projects').onclick=async()=>{
 if(loading)return;
 audio.pause();loading=true;
 $('findProject').value='';$('projectAlert').textContent='';
 try{
  if(!await protectBeforeSwitch())return;
  await refreshCatalog();$('projectDialog').showModal();
 }catch(e){message('无法打开项目管理。'+e.message,true);}
 finally{loading=false;}
};
document.addEventListener('visibilitychange',()=>{if(document.hidden)void flushDraft().catch(()=>{});});
window.addEventListener('pagehide',()=>void flushDraft().catch(()=>{}));

function changed({reset=true,notesOnly=false}={}){preview.repaint=true;preview.backdropTime=null;revision++;dirty=true;autosave();status('正在编辑 · 等待自动保存','pending');releaseUnusedMedia();if(reset&&preview.ready)preview.reset(audio.time);if(!notesOnly)audio.refresh(project.tracks);render(notesOnly);}
function seek(t){audio.seek(Math.max(-project.leadIn,Math.min(length,t)));if($('follow').checked)timeline.seekVisible(audio.time);if(preview.ready)preview.reset(audio.time);nextBeat=null;timeline.draw();}
const noteLimit=()=>message('工程最多支持 100,000 个音符，请减少选择数量。',true);
const timeline=new Timeline($('timeline'),{event:(...args)=>eventsUI.action(...args),length:()=>length,stopFollowing:()=>$('follow').checked=false,limit:noteLimit,project:()=>project,time:()=>audio.time,peaks:id=>peakMap.get(id),snap:()=>+$('snap').value,before,changed:()=>changed({notesOnly:true}),selection:renderInspector,revision:()=>revision,scrub,drop,zoom:v=>$('zoomLabel').textContent=`${Math.round(v)} px/s`});
import {mountCaptions} from './captions.js';
const captionEditor=mountCaptions({project:()=>project,now:()=>audio.time,pause:()=>audio.pause(),before,changed,seek,message,repaint:()=>preview.repaint=true});
const preview=new Preview($('stage'),{project:()=>project,revision:()=>revision,time:()=>audio.time,sound:()=>$('hitSound').checked,hit:playHit});
const crop=new CoverCrop(async blob=>{before();const key=uid();assets.set(key,blob);project.cover={key,extension:'webp',width:500,height:500,bytes:blob.size};changed({reset:false});message(`封面已裁切为500×500，${(blob.size/1000).toFixed(1)} KB。`);},message);
const eventsUI=mountEvents({project:()=>project,now:()=>audio.time,seek,pause:()=>audio.pause(),before,changed,message,captionEditor});
function render(notesOnly=false){if(notesOnly!==true){captionEditor.render();eventsUI.render();}
 const timing=JSON.stringify([project.beatOffset,project.beatsPerBar,project.tempos]);
 if(timing!==tickMap){tickMap=timing;resetTicks();}
 length=duration(project);for(const input of document.querySelectorAll('[data-meta]'))if(document.activeElement!==input)input.value=project.metadata[input.dataset.meta];for(const id of ['beatOffset','beatsPerBar','leadIn','chartStart'])if(document.activeElement!==$(id))$(id).value=project[id];$('projectDuration').value=+project.duration.toFixed(3);$('seek').min=-project.leadIn;$('seek').max=length;$('rangeStart').textContent=`-${project.leadIn.toFixed(1)}s`;$('rangeEnd').textContent=fmt(length).slice(0,-4);$('emptyStage').hidden=project.tracks.length>0;$('startSummary').textContent=`准备：-${project.leadIn.toFixed(1)} → 0s；首个目标：${project.notes.length?project.notes.reduce((t,n)=>Math.min(t,n.time),Infinity).toFixed(3)+'s':'尚未放置'}`;$('projectStats').textContent=`${project.notes.length} 个目标 · ${project.notes.reduce((s,n)=>s+noteUnits(n),0)} 计分单位`;$('undo').disabled=!history.undoStack.length;$('redo').disabled=!history.redoStack.length;if(notesOnly!==true){renderCover();renderTracks();renderEvents();}renderInspector();timeline.draw();}
function renderCover(){if(coverUrl)URL.revokeObjectURL(coverUrl);coverUrl=project.cover&&assets.has(project.cover.key??'cover')?URL.createObjectURL(assets.get(project.cover?.key??'cover')):null;$('coverImage').hidden=!coverUrl;$('coverPlaceholder').hidden=!!coverUrl;if(coverUrl)$('coverImage').src=coverUrl;$('coverSize').textContent=coverUrl?`${(assets.get(project.cover?.key??'cover').size/1000).toFixed(1)} KB`:'尚未设置';}
function renderInspector(){const ns=project.notes.filter(n=>timeline.selected.has(n.id));renderSound(ns);$('selectionCount').textContent=`${ns.length} 个已选`;if(!ns.length){$('inspector').innerHTML='<p class="hint">点击音符编辑精确参数。长按 / 连打可以拖动尾端。</p>';return;}if(ns.length>1){$('inspector').innerHTML=`<p class="callout">已选 ${ns.length} 个目标，可整体拖动、复制、删除或上下翻转。</p>`;return;}const n=ns[0];$('inspector').innerHTML=`<span class="note-kind">${TYPES[n.type]}</span><label>时间 / 秒<input data-note="time" type="number" min="0" step=".001" value="${n.time.toFixed(3)}"></label><p class="hint">${beatLabel(project,n.time)}</p>${n.type!=='dual'?`<label>轨道<select data-note="lane"><option value="1" ${n.lane===1?'selected':''}>空中 Q</option><option value="0" ${n.lane===0?'selected':''}>地面 Z</option></select></label>`:''}${n.end?`<label>长按尾 / 秒<input data-note="end" type="number" min="${n.time+.001}" step=".001" value="${n.end.toFixed(3)}"></label>`:''}${n.type==='burst'?`<label>窗口结束 / 秒<input data-note="until" type="number" min="${n.time+.001}" step=".001" value="${n.until.toFixed(3)}"></label><label>连击次数<input data-note="target" type="number" min="1" max="1000" step="1" value="${n.target}"></label>`:''}<button id="locateSelected" class="wide dashed">定位到音符前 2 秒</button>`;$('locateSelected').onclick=()=>{seek(n.time-2);timeline.seekVisible(audio.time);};for(const field of $('inspector').querySelectorAll('[data-note]'))field.onchange=()=>{const key=field.dataset.note,v=+field.value;if(!Number.isFinite(v)||(key==='target'&&(!Number.isInteger(v)||v<1||v>1000))||(key==='time'&&v<0)||((key==='end'||key==='until')&&v<=n.time)){message('参数无效，请检查时间和次数。',true);renderInspector();return;}before();if(key==='time'){const delta=v-n.time;if(n.end)n.end+=delta;if(n.until)n.until+=delta;}n[key]=v;changed();};}
function renderTracks(){$('audioTracks').innerHTML=project.tracks.map(t=>`<div class="audio-card" data-id="${esc(t.id)}"><strong title="${esc(t.name)}">${esc(t.name)}</strong><div class="controls"><label><input data-track="muted" type="checkbox" ${t.muted?'checked':''}>静音</label><label><input data-track="solo" type="checkbox" ${t.solo?'checked':''}>独奏</label><button data-remove-track="${esc(t.id)}" aria-label="移除${esc(t.name)}">移除</button></div><label class="gain">音量 <input data-track="gain" type="range" min="0" max="2" step=".01" value="${t.gain}"><span>${Math.round(t.gain*100)}%</span></label><div class="two-col"><label>进入偏移 / 秒<input data-track="offset" type="number" step=".001" value="${t.offset}"></label><label>音轨时长<input readonly value="${t.duration.toFixed(3)}s"></label></div></div>`).join('');for(const card of $('audioTracks').querySelectorAll('.audio-card')){const t=project.tracks.find(t=>t.id===card.dataset.id);for(const input of card.querySelectorAll('[data-track]')){if(input.type==='range')input.oninput=()=>input.nextElementSibling.textContent=Math.round(+input.value*100)+'%';input.onchange=()=>{const value=input.type==='checkbox'?input.checked:+input.value;if(typeof value==='number'&&(!Number.isFinite(value)||(input.dataset.track==='offset'&&Math.abs(value)>14400)))return;before();t[input.dataset.track]=value;changed({reset:false});};}card.querySelector('[data-remove-track]').onclick=()=>{before();project.tracks=project.tracks.filter(x=>x.id!==t.id);changed({reset:false});};}}
function addSceneFx(host,s){
 sceneEditor(host,s,{before,changed:()=>{revision++;dirty=true;autosave();preview.repaint=true;preview.backdropTime=null;renderEvents();timeline.draw();},message,active:()=>project.scenes.includes(s)});
}
function renderEvents(){$('tempoList').innerHTML=[...project.tempos].sort((a,b)=>a.beat-b.beat).map(t=>`<div class="event-row" data-beat="${t.beat}"><div class="event-head"><b>${t.beat===0?'初始 BPM':`${t.beat.toFixed(2)} 拍 · ${beatToTime(project,t.beat).toFixed(3)}s`}</b>${t.beat!==0?'<button data-remove-tempo aria-label="删除BPM事件">×</button>':''}</div><label>BPM<input data-bpm type="number" min="20" max="600" step=".001" value="${t.bpm}"></label></div>`).join('');for(const row of $('tempoList').querySelectorAll('.event-row')){const t=project.tempos.find(t=>t.beat===+row.dataset.beat);row.querySelector('[data-bpm]').onchange=e=>{const v=+e.target.value;if(v<20||v>600||!Number.isFinite(v)){renderEvents();return;}before();t.bpm=v;changed();};row.querySelector('[data-remove-tempo]')?.addEventListener('click',()=>{before();project.tempos=project.tempos.filter(x=>x!==t);changed();});}$('initialScene').value=initialScene(project);
 $('initialFx').replaceChildren();
 const first=project.scenes.find(s=>s.time===0);
 if(first)addSceneFx($('initialFx'),first);
 $('sceneList').innerHTML=project.scenes.filter(s=>s.time!==0).sort((a,b)=>a.time-b.time).map(s=>`<div class="event-row" data-scene-id="${esc(s.id)}"><div class="event-head"><b>${s.time.toFixed(3)}s · ${beatLabel(project,s.time).split(' · ')[0]}</b><button data-remove-scene aria-label="删除场景事件">×</button></div><label>场景<select data-scene="scene">${Object.entries(SCENES).map(([id,name])=>`<option value="${id}" ${s.scene===id?'selected':''}>${name}</option>`).join('')}</select></label><label>切换方式<select data-scene="mode">${options(FADES)}</select></label><div class="two-col"><label>进入 / 秒<input data-scene="time" type="number" step=".001" min="0" value="${s.time}"></label><label>过渡 / 秒<input data-scene="transition" type="number" step=".1" min="0" max="30" value="${s.transition}"></label></div><button data-locate-scene class="small">从切换前 1 秒试听</button></div>`).join('');for(const row of $('sceneList').querySelectorAll('.event-row')){const s=project.scenes.find(s=>s.id===row.dataset.sceneId);row.querySelector('[data-scene="mode"]').value=s.mode??'smooth';
addSceneFx(row,s);
row.querySelector('[data-scene="transition"]').disabled=s.mode==='cut';
for(const f of row.querySelectorAll('[data-scene]'))f.onchange=()=>{const key=f.dataset.scene,v=key==='scene'||key==='mode'?f.value:+f.value;if(key!=='scene'&&key!=='mode'&&(!Number.isFinite(v)||v<0||key==='transition'&&v>30)){renderEvents();return;}if(key==='time'&&(v===0||project.scenes.some(other=>other!==s&&other.time===v))){status('请使用初始场景或选择尚未编排的时间。');renderEvents();return;}before();s[key]=v;changed();};row.querySelector('[data-remove-scene]').onclick=()=>{before();project.scenes=project.scenes.filter(x=>x.id!==s.id);changed();};row.querySelector('[data-locate-scene]').onclick=()=>{seek(s.time-1);timeline.seekVisible(audio.time);if(!audio.playing)void togglePlay();};}}
async function addAudio(files){if(loading)return;loading=true;message('正在解码音频与生成波形…');try{const staged=[];for(const file of files){if(project.tracks.length+staged.length>=24)throw Error('最多支持24条音轨。');if(file.size>250000000)throw Error('单条音轨请控制在250 MB以内。');const id=uid(),buffer=await audio.decode(id,file),extension=(file.name.split('.').pop()||'wav').toLowerCase().replace(/[^a-z0-9]/g,'')||'wav';assets.set(id,file);peakMap.set(id,peaks(buffer));staged.push({id,name:file.name,duration:buffer.duration,offset:0,gain:1,muted:false,solo:false,extension});}if(staged.length){before();if(!project.tracks.length&&project.metadata.title==='未命名乐曲')project.metadata.title=staged[0].name.replace(/\.[^.]+$/,'');project.tracks.push(...staged);project.duration=Math.max(...project.tracks.map(t=>t.offset+t.duration));changed();message(`已添加${staged.length}条音轨，波形已就绪。`);}}catch(e){message(`音频导入失败：${e.message}`,true);}finally{releaseUnusedMedia();loading=false;}}
function check(){const issues=validate(project);$('validation').innerHTML=issues.length?issues.slice(0,80).map(i=>`<div class="issue ${i.severity}" ${i.id?`data-issue="${esc(i.id)}"`:''}>${i.severity==='error'?'错误':'提醒'} · ${esc(i.text)}</div>`).join(''):'<div class="issue ok">通过。没有发现格式或明显排布问题。</div>';for(const el of $('validation').querySelectorAll('[data-issue]'))el.onclick=()=>{const n=project.notes.find(n=>n.id===el.dataset.issue);timeline.selected=new Set([n.id]);if(!n)return;seek(n.time);timeline.seekVisible(n.time);renderInspector();};return issues;}
async function installProject(p,media,{restored=false,version=0}={}){p=sanitizeProject(p);audio.pause();message('正在读取工程音轨…');const decoded=new Map(),waves=new Map();for(const t of p.tracks){const blob=media.get(t.id);if(!blob)throw Error(`工程缺少音轨：${t.name}`);const buffer=await audio.context().decodeAudioData(await blob.arrayBuffer());decoded.set(t.id,buffer);waves.set(t.id,peaks(buffer));}if(p.cover){const b=media.get(p.cover?.key??'cover');if(!b||b.size>COVER_LIMIT)throw Error('封面缺失或超过100 KB。');const image=await createImageBitmap(b);if(image.width!==500||image.height!==500){image.close();throw Error('封面必须是500×500。');}image.close();}clearTimeout(autoTimer);firstPending=null;draftVersion=version;
 project=p;assets=media;audio.clear();audio.buffers=decoded;audio.tracks=project.tracks;peakMap=waves;history=new History();timeline.selected.clear();timeline.left=-project.leadIn;$('validation').replaceChildren();revision++;savedRevision=revision;dirty=restored;audio.position=0;if(preview.ready)preview.reset(0);render();
 if(version){protectedRevision=revision;status('已恢复本机项目','saved');}
 else{status('正在保存本机项目','pending');autosave();}
 message(restored?'已恢复最近的本机工程，请及时保存文件。':'工程已打开，音频与谱面同步就绪。');}
async function openFile(file){if(loading)return;if(!await protectBeforeSwitch())return;loading=true;try{const entries=await unpack(file),manifest=entries.get('project.json');if(!manifest)throw Error('请选择 .bluechart 工程；谱面包仅用于游戏导入。');const p=sanitizeProject(JSON.parse(await manifest.text())),media=new Map();for(const t of p.tracks){const b=entries.get(`audio/${t.id}.${t.extension}`);if(b)media.set(t.id,b);}if(p.cover)media.set(p.cover.key??'cover',entries.get(`cover.${p.cover.extension}`));p.id=uid();await installProject(p,media);}catch(e){message(`打开失败：${e.message}`,true);}finally{loading=false;}}
function safeName(){return (project.metadata.title||'未命名').replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').slice(0,70);}
async function projectBlob(snapshot=clone(project),media=new Map(assets)){const entries=[['project.json',new Blob([JSON.stringify(snapshot,null,2)],{type:'application/json'})]];for(const t of snapshot.tracks){const b=media.get(t.id);if(!b)throw Error(`缺少音轨${t.name}`);entries.push([`audio/${t.id}.${t.extension}`,b]);}if(snapshot.cover)entries.push([`cover.${snapshot.cover.extension}`,media.get(snapshot.cover?.key??'cover')]);return pack(entries);}
async function save(){void flushDraft().catch(()=>{});const rev=revision,p=clone(project),media=new Map(assets);try{if(await saveFile(safeName()+'.bluechart',()=>projectBlob(p,media))){savedRevision=rev;dirty=revision!==savedRevision;$('saveState').textContent=dirty?'有更新尚未保存':'工程文件已保存';message('工程已保存，包含音频、封面与全部编辑信息。');}}catch(e){message(`保存失败：${e.message}`,true);}}
async function exportChart(){const issues=check();if(issues.some(i=>i.severity==='error')){message('请先处理检查中的错误。',true);return;}const p=clone(project),media=new Map(assets);try{await saveFile(safeName()+'.bluepack.zip',async()=>{message('正在导出谱面包，请稍候…');const chart=runtimeChart(p),single=p.tracks.length===1&&p.tracks[0].offset===0&&p.tracks[0].gain===1&&!p.tracks[0].muted&&['mp3','wav'].includes(p.tracks[0].extension);const t=p.tracks[0],music=single?media.get(t.id):await mixAudio(p,audio),ext=single?t.extension:'wav';chart.audio=`music.${ext}`;chart.audioTracks=p.tracks.map(t=>({...t,mixedInto:chart.audio}));const entries=[['chart.json',new Blob([JSON.stringify(chart,null,2)],{type:'application/json'})],[chart.audio,music],['IMPORT.txt',new Blob(['蔚蓝计划谱面包 v1\nchart.json 的 notes 可直接交给游戏 Session；时间单位为音频秒，lane 0地面/1空中，保持编辑器可见方向，不再 mirrorChart。\nleadIn 是音频开始前的准备时间，不加到 note.time。双押已拆成 pairId 相同的两条，连打含 duration/target。\nhitVoice / notes[].voice 为全曲及逐键音色，hitVolume 为打击音量 0–1。scenes 的 mode 可选 smooth、linear、cut、black、white、echo、flash、zoom，image 是图片数据地址，vignette 为边缘黑晕 0–100，transition 为过渡秒数，tempos 为节拍位置/BPM事件。原版游戏歌曲注册表需要额外接入此包，本文件不是游戏安装包。\n单音轨无处理时保留原始音频；多轨按音量/静音/独奏合成44.1kHz PCM WAV，超峰值时整体衰减防削波。\n'])]];if(p.cover)entries.push([`cover.${p.cover.extension}`,media.get(p.cover?.key??'cover')]);const b=await pack(entries);message(`谱面包已生成 ${(b.size/1000000).toFixed(2)} MB。${single?'原音频未重复编码。':'多音轨已混合为 WAV，发布游戏时可再转 MP3。'}`);return b;});}catch(e){message(`导出失败：${e.message}`,true);}}
$('expandPreview').onclick=()=>{const panel=document.querySelector('.preview-panel');panel.classList.toggle('expanded');$('expandPreview').textContent=panel.classList.contains('expanded')?'还原':'放大';};
for(const b of document.querySelectorAll('[data-tab]'))b.onclick=()=>{for(const t of document.querySelectorAll('[data-tab]'))t.classList.toggle('active',t===b);for(const s of document.querySelectorAll('.tab-content'))s.hidden=s.id!=='tab-'+b.dataset.tab;};
// Persist typing before blur, grouping each edit into one undo step.
for(const f of document.querySelectorAll('input[type=text][data-meta],input:not([type])[data-meta],textarea[data-meta]')){
 let editing=false;
 f.oninput=()=>{
  if(loading)return;
  if(!editing)before();
  editing=true;project.metadata[f.dataset.meta]=f.value;revision++;dirty=true;
  $('undo').disabled=false;$('redo').disabled=true;
  status('正在编辑 · 等待自动保存','pending');autosave();
 };
 f.onblur=()=>{editing=false;};
}
for(const f of document.querySelectorAll('[data-meta]'))f.onchange=()=>{let v=f.value;if(f.dataset.meta==='level'){v=Math.min(20,Math.max(1,+v||1));}if(project.metadata[f.dataset.meta]===v)return;before();project.metadata[f.dataset.meta]=v;changed({reset:false});};
for(const id of ['beatOffset','beatsPerBar','leadIn','chartStart','projectDuration'])$(id).onchange=()=>{const v=+$(id).value;if(!Number.isFinite(v)||(id==='leadIn'&&(v<3||v>15))||(id==='chartStart'&&v<0)||(id==='beatOffset'&&(v<-60||v>600))||(id==='projectDuration'&&(v<1||v>14400))){message('时间设置超出允许范围。',true);render();return;}before();project[id==='projectDuration'?'duration':id]=v;changed();};
$('addTempo').onclick=()=>{const beat=Math.max(0,Math.round(timeToBeat(project,audio.time)*4)/4);if(project.tempos.some(t=>t.beat===beat)){message('当前位置已有BPM事件，可直接修改。');return;}before();project.tempos.push({beat,bpm:project.tempos[0].bpm});changed();};
let taps=[];$('tapTempo').onclick=()=>{const now=performance.now();if(now-(taps.at(-1)??0)>2500)taps=[];taps.push(now);if(taps.length>8)taps.shift();if(taps.length>=3){const bpm=60000/((taps.at(-1)-taps[0])/(taps.length-1));if(bpm>=20&&bpm<=600){before();project.tempos.find(t=>t.beat===0).bpm=+bpm.toFixed(3);changed();message(`测速 ${bpm.toFixed(2)} BPM；建议配合波形微调首拍。`);}}else message('继续均匀点击，至少3次。');};
$('setChartStart').onclick=()=>{before();project.chartStart=Math.max(0,audio.time);changed();};
$('initialScene').replaceChildren(...Object.entries(SCENES).map(([id,name])=>new Option(name,id)));
$('initialScene').onchange=e=>{before();setInitialScene(project,e.target.value);changed();};
$('addScene').onclick=()=>{
 const time=Math.max(0,snapTime(project,audio.time,+$('snap').value));
 if(!time){$('initialScene').focus();status('请在上方选择初始场景。');return;}
 const existing=project.scenes.find(s=>s.time===time);
 if(existing){document.querySelector('[data-scene-id="'+CSS.escape(existing.id)+'"] select')?.focus();status('该位置已有场景，可直接修改。');return;}
 const last=project.scenes.filter(s=>s.time<time).sort((a,b)=>b.time-a.time)[0]?.scene;
 const id=uid();before();project.scenes.push({id,time,scene:last==='rooftop'?'campus':'rooftop',transition:1.5});changed();
 document.querySelector('[data-scene-id="'+CSS.escape(id)+'"]')?.scrollIntoView({block:'nearest'});
};
function setTheme(dark){
 document.documentElement.dataset.theme=dark?'dark':'light';
 timeline.dark=dark;timeline.draw();
 $('themeToggle').textContent=dark?'浅色':'暗色';
 $('themeToggle').setAttribute('aria-pressed',String(dark));
}
setTheme(document.documentElement.dataset.theme==='dark');
$('themeToggle').onclick=()=>{
 setTheme(!timeline.dark);
 try{localStorage.setItem('studio-theme',document.documentElement.dataset.theme);}catch{}
};
$('follow').onchange=()=>{if($('follow').checked)timeline.follow(audio.time);};
function setTool(tool){timeline.tool=tool;for(const b of document.querySelectorAll('[data-tool]'))b.classList.toggle('active',b.dataset.tool===tool);$('toolHint').textContent=tool==='select'?'左键选择 · 右键删除 · 空白拖动框选 · 中键平移':`${TYPES[tool]}：点击轨道放置${['hold','burst'].includes(tool)?'，向右拖动确定长度':''} · 点已有键选中，右键删除 · Alt 点长按条内加键`;}
for(const b of document.querySelectorAll('[data-tool]'))b.onclick=()=>setTool(b.dataset.tool);
function removeSelected(){if(!timeline.selected.size)return;before();project.notes=project.notes.filter(n=>!timeline.selected.has(n.id));timeline.selected.clear();changed();}
$('deleteSelected').onclick=removeSelected;$('mirrorSelected').onclick=()=>{if(!timeline.selected.size)return;before();for(const n of project.notes)if(timeline.selected.has(n.id))n.lane=1-n.lane;changed();};
$('undo').onclick=()=>{if(!history.undoStack.length)return;project=history.undo(project);timeline.selected.clear();changed();};$('redo').onclick=()=>{if(!history.redoStack.length)return;project=history.redo(project);timeline.selected.clear();changed();};
$('zoomIn').onclick=()=>timeline.zoom(1.4);$('zoomOut').onclick=()=>timeline.zoom(1/1.4);$('snap').onchange=()=>timeline.draw();
async function togglePlay(){if(audio.scrubbing)return;try{if(audio.playing)audio.pause();else{if(audio.time>=length){audio.position=-project.leadIn;timeline.left=-project.leadIn;if(preview.ready)preview.reset(audio.position);}await audio.play(project.tracks);}nextBeat=null;}catch(e){message('播放失败：'+e.message,true);}}
$('play').onclick=togglePlay;$('stop').onclick=()=>{audio.pause();seek(0);};$('rewind').onclick=()=>{seek(-project.leadIn);timeline.seekVisible(audio.time);};const range=$('seek');
range.onpointerdown=e=>{
 if(e.button!==0||rangePointer!==null)return;
 rangePointer=e.pointerId;range.setPointerCapture(e.pointerId);audio.beginScrub();
};
range.oninput=()=>{
 if(rangePointer!==null)scrub(+range.value);else seek(+range.value);
 if($('follow').checked)timeline.follow(audio.time);
};
function releaseRange(e){
 if(rangePointer===null||e&&rangePointer!==e.pointerId)return;
 rangePointer=null;drop();
}
range.onpointerup=range.onpointercancel=range.onlostpointercapture=releaseRange;
window.addEventListener('blur',()=>{releaseRange();if(timeline.drag)timeline.up({pointerId:timeline.pointer},true);});
for(const field of document.querySelectorAll('[data-tune]'))field.onchange=()=>{
 const key=field.dataset.tune;
 if(field.type==='number'&&!field.checkValidity()||field.value===''){field.value=preview.settings[key];return;}
 preview.settings[key]=field.type==='checkbox'?field.checked:field.type==='number'?+field.value:field.value;
 if(preview.ready)preview.reset(audio.time);
};
$('playRate').onchange=()=>{audio.setRate(+$('playRate').value);nextBeat=null;};$('masterVolume').oninput=()=>{audio.setVolume(+$('masterVolume').value);};$('previewMode').onchange=()=>{preview.mode=$('previewMode').value;if(preview.ready)preview.reset(audio.time);};$('previewCharacter').onchange=async()=>{try{await preview.character($('previewCharacter').value);}catch(e){message(e.message,true);}};
$('loopToggle').onclick=()=>{if(+$('loopB').value<=+$('loopA').value){message('循环终点B需要大于起点A。',true);return;}loop=!loop;$('loopToggle').textContent=loop?'循环 开':'循环 关';$('loopToggle').classList.toggle('active',loop);};$('setLoopA').onclick=()=>$('loopA').value=audio.time.toFixed(3);$('setLoopB').onclick=()=>$('loopB').value=audio.time.toFixed(3);
for(const id of ['initialAudio','addAudio'])$(id).onclick=()=>$('audioInput').click();$('audioInput').onchange=e=>{void addAudio([...e.target.files]);e.target.value='';};$('changeCover').onclick=()=>$('coverInput').click();$('coverInput').onchange=async e=>{try{if(e.target.files[0])await crop.open(e.target.files[0]);}catch(e){message(e.message,true);}e.target.value='';};$('saveProject').onclick=save;$('exportChart').onclick=exportChart;$('openProject').onclick=()=>$('projectInput').click();$('projectInput').onchange=e=>{if(e.target.files[0])void openFile(e.target.files[0]);e.target.value='';};$('newProject').onclick=async()=>{if(loading||!await protectBeforeSwitch())return;await installProject(newProject(),new Map());message('已新建空白工程。');};$('checkChart').onclick=()=>{const issues=check();message(`检查完成：${issues.filter(x=>x.severity==='error').length}项错误，${issues.filter(x=>x.severity==='warning').length}项提醒。`);};
$('example').onclick=async()=>{if(loading||!await protectBeforeSwitch())return;loading=true;try{audio.pause();message('正在载入示例音频与谱面…');const {TRACKS,chartFor}=await import('../game/core.js'),track=TRACKS.find(t=>t.id==='ba-unwelcome-school'),chart=chartFor(track,0),p=newProject();p.metadata={...p.metadata,title:'Unwelcome School',artist:'ミツキヨ',charter:'示例导入（原导入谱）',description:'现有游戏谱面用于演示编辑器；上下轨按当前游玩方向保留。',difficulty:'EASY',source:'现有项目导入谱面，保留其来源信息。'};p.tempos=[{beat:0,bpm:track.bpm??180}];const score=STAGE_SCORES[track.id];
if(score)p.scenes=score.parts.map(([bar,scene],i)=>({id:uid(),scene,time:i?score.offset+bar*240/score.bpm:0,transition:i?240/score.bpm:0,mode:'smooth'}));
p.notes=chart.notes.filter(n=>n.type!=='dual'||n.lane===0).map(n=>{const note={id:uid(),type:n.type??(n.end?'hold':'tap'),time:n.time,lane:n.lane,accent:n.accent,compactTarget:n.compactTarget,voice:n.voice,voiceLevel:n.voiceLevel};if(n.end){note.type='hold';note.end=n.end;}if(n.type==='burst'){note.until=n.until;note.target=n.target;}return note;});p.duration=chart.duration;const r=await fetch(new URL('../assets/audio/performance-v039/ba-unwelcome-school.mp3',import.meta.url));if(!r.ok)throw Error('缺少示例音乐，请先构建写谱器或改为导入自己的音频。');const blob=await r.blob(),id=uid();p.tracks=[{id,name:'Unwelcome School.mp3',extension:'mp3',duration:chart.duration,offset:0,gain:1,muted:false,solo:false}];const media=new Map([[id,blob]]);try{const r=await fetch(new URL('../assets/covers/ba-unwelcome-school.webp',import.meta.url));if(r.ok){const b=await r.blob(),im=await createImageBitmap(b);if(im.width===500&&im.height===500&&b.size<=COVER_LIMIT){p.cover={extension:'webp',width:500,height:500,bytes:b.size};media.set('cover',b);}im.close();}}catch{}await installProject(p,media);project.tracks[0].duration=audio.buffers.get(id).duration;project.duration=project.tracks[0].duration;dirty=true;render();message('示例已打开，可拖动波形、播放并编辑。');}catch(e){message(e.message,true);}finally{loading=false;}};
const pressed=new Set();window.addEventListener('keydown',e=>{if(loading||audio.scrubbing)return;if(e.code==='Escape'){document.querySelector('.preview-panel').classList.remove('expanded');document.querySelector('#expandPreview').textContent='放大';}if(e.target.closest('input,textarea,select')||document.querySelector('dialog[open]'))return;const ctrl=e.ctrlKey||e.metaKey;if(!ctrl&&!e.altKey&&!e.repeat&&!e.isComposing&&eventsUI.shortcut(e.code)){e.preventDefault();return;}if(ctrl&&e.code==='KeyS'){e.preventDefault();void save();return;}if(ctrl&&e.code==='KeyZ'){e.preventDefault();$(e.shiftKey?'redo':'undo').click();return;}if(ctrl&&e.code==='KeyY'){e.preventDefault();$('redo').click();return;}if(ctrl&&e.code==='KeyA'){e.preventDefault();timeline.selected=new Set(project.notes.map(n=>n.id));renderInspector();return;}if(ctrl&&e.code==='KeyC'){clipboard=clone(project.notes.filter(n=>timeline.selected.has(n.id)));e.preventDefault();return;}if(ctrl&&e.code==='KeyV'){if(!clipboard.length)return;e.preventDefault();if(project.notes.length+clipboard.length>100000)return noteLimit();before();const start=clipboard.reduce((m,n)=>Math.min(m,n.time),Infinity),delta=Math.max(0,snapTime(project,audio.time,+$('snap').value))-start;const ns=clipboard.map(n=>({...n,id:uid(),time:n.time+delta,...(n.end?{end:n.end+delta}:{}),...(n.until?{until:n.until+delta}:{})}));for(const n of ns)project.notes.push(n);timeline.selected=new Set(ns.map(n=>n.id));changed();return;}if(e.code==='Space'){e.preventDefault();if(!e.repeat)void togglePlay();return;}if(e.code==='Delete'||e.code==='Backspace'){e.preventDefault();removeSelected();return;}if(e.code==='KeyV'&&!ctrl)setTool('select');const digit=+e.key;if(digit>=1&&digit<=7)setTool(['tap','hold','dual','burst','gear','hammer','heal'][digit-1]);if(e.code.startsWith('Arrow')){e.preventDefault();const ns=project.notes.filter(n=>timeline.selected.has(n.id));if(ns.length){before();for(const n of ns){if(e.code==='ArrowUp')n.lane=1;else if(e.code==='ArrowDown')n.lane=0;else{const dir=e.code==='ArrowRight'?1:-1,next=e.altKey?n.time+dir*.001:beatToTime(project,timeToBeat(project,n.time)+dir/(+$('snap').value||4)),delta=Math.max(0,next)-n.time;n.time+=delta;if(n.end)n.end+=delta;if(n.until)n.until+=delta;}}changed();}else if(e.code==='ArrowLeft'||e.code==='ArrowRight'){seek(beatToTime(project,timeToBeat(project,audio.time)+(e.code==='ArrowRight'?1:-1)/(+$('snap').value||4)));timeline.seekVisible(audio.time);}return;}if(['KeyQ','KeyZ'].includes(e.code)&&audio.playing&&preview.mode==='manual'&&!e.repeat){pressed.add(e.code);preview.press(e.code==='KeyQ'?1:0,audio.time);}});
window.addEventListener('keyup',e=>{if(pressed.delete(e.code))preview.release(e.code==='KeyQ'?1:0,audio.time);});window.addEventListener('blur',()=>{for(const code of pressed)preview.release(code==='KeyQ'?1:0,audio.time);pressed.clear();});window.addEventListener('beforeunload',e=>{if(protectedRevision!==revision)void flushDraft().catch(()=>{});if(dirty&&protectedRevision!==revision){e.preventDefault();e.returnValue='';}});
document.addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('Files'))e.preventDefault();});document.addEventListener('drop',e=>{if(!e.dataTransfer.files.length)return;e.preventDefault();const files=[...e.dataTransfer.files],f=files[0];if(/\.(bluechart|zip)$/i.test(f.name))void openFile(f);else if(f.type.startsWith('image/'))void crop.open(f).catch(e=>message(e.message,true));else void addAudio(files);});
let tickGeneration=-1,tickMap='';
function resetTicks(){nextBeat=null;audio.stopTicks();}
$('metronome').onchange=resetTicks;
function scheduleTicks(t){
 if(!$('metronome').checked)return;
 if(tickGeneration!==audio.generation){
  tickGeneration=audio.generation;nextBeat=null;
 }
 if(nextBeat===null||nextBeat.time<t-.045){
  const beat=Math.ceil(timeToBeat(project,Math.max(0,t))-.000001);
  nextBeat={beat,time:beatToTime(project,beat)};
 }
 const end=loop&&+$('loopB').value>+$('loopA').value?Math.min(length,+$('loopB').value):length;
 while(nextBeat.time<=t+.09*audio.rate&&nextBeat.time<end){
  const beat=nextBeat.beat;
  if(nextBeat.time>=-1e-6)audio.tick(beat%project.beatsPerBar===0,nextBeat.time);
  nextBeat={beat:beat+1,time:beatToTime(project,beat+1)};
 }
}
function setText(id,value){const el=$(id);if(el.textContent!==value)el.textContent=value;}
let readoutAt=-Infinity;
function frame(now){
 timeline.flush();
 document.body.classList.toggle('busy',loading);const dt=Math.min(.08,(now-rafTime)/1000);rafTime=now;let t=audio.time;if(audio.playing){if(loop&&+$('loopB').value>+$('loopA').value&&t>=+$('loopB').value){seek(+$('loopA').value);t=audio.time;}else if(t>=length){audio.pause();seek(length);t=audio.time;}if($('follow').checked)timeline.follow(t,dt);scheduleTicks(t);}
 setText('play',audio.scrubbing?'定位中…':audio.playing?'Ⅱ 暂停':'▶ 播放');
 if(!audio.playing||now-readoutAt>32){readoutAt=now;setText('timeReadout',fmt(t));setText('beatReadout',beatLabel(project,t));
 if(rangePointer===null&&Math.abs(+range.value-t)>.0005)range.value=t;}
 timeline.present(t);
 try{preview.draw(t,dt,audio.playing,audio.scrubbing,now,audio.rate);}
 catch(error){
  audio.pause();preview.ready=false;
  message('预览已暂停，请先保存工程并重新加载。'+error.message,true);
  void flushDraft().catch(()=>{});
 }
 requestAnimationFrame(frame);}
render();requestAnimationFrame(frame);void preview.load().then(()=>$('previewStatus').textContent='实际音符规则 · 动作倍率0.65').catch(e=>{$('previewStatus').textContent='素材加载失败';message(e.message,true);});
void loadDraft().then(async draft=>{if(draft&&!dirty&&!loading&&revision===0){
  loading=true;
  try{
   const marker='studio-opening-v1';
   if(sessionStorage.getItem(marker)===draft.project.id){
    message('上次恢复可能中断。请在项目管理中选择项目或恢复历史版本。',true);
    return;
   }
   sessionStorage.setItem(marker,draft.project.id);
   await installProject(draft.project,new Map(draft.assets),{restored:true,version:draft.version});
   sessionStorage.removeItem(marker);
  }finally{loading=false;}
 }}).catch(e=>message('自动恢复不可用：'+e.message,true));
// Read-only diagnostics and reusable import entry point for local validation.
window.BlueStudio={get project(){return clone(project);},get time(){return audio.time;},get playing(){return audio.playing;},get selected(){return [...timeline.selected];},get ready(){return preview.ready;},projectBlob,installProject,addAudio,seek,validate:()=>validate(project),runtime:()=>runtimeChart(project)};
