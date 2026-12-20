import {withEffects,validateEffects} from '../game/stage-events.js';
import {validateCaptions} from '../game/chart-captions.js';
export const KITS={pad:'标准鼓点',block:'木块敲击',pulse:'电子脉冲'};
import {FADES,sceneFrame,validBackdrop} from '../game/scene-fx.js';
export {FADES};
export const VERSION=1;
export const COVER_LIMIT=100000;
export const TYPES={tap:'单击',hold:'长按',dual:'双押',burst:'连打',gear:'齿轮',hammer:'飞锤',heal:'补给'};
export const SCENES={campus:'阿拜多斯校园',rooftop:'放课后天台',seaside:'晴空海边',festival:'学园舞台',lantern:'灯火夜祭',aquarium:'深海水族馆'};
export const clone=x=>structuredClone(x);
export const uid=()=>globalThis.crypto?.randomUUID?.()??`${Date.now()}-${Math.random().toString(16).slice(2)}`;
export function newProject(){return {format:'project-blue-studio',version:VERSION,id:uid(),metadata:{title:'未命名乐曲',artist:'',charter:'',description:'',difficulty:'NORMAL',level:5,version:'1.0',source:''},beatOffset:0,beatsPerBar:4,tempos:[{beat:0,bpm:120}],leadIn:3,chartStart:0,duration:120,hitVoice:'pad',hitVolume:.8,captions:[],effects:[],notes:[],scenes:[{id:uid(),time:0,scene:'campus',mode:'cut',transition:0}],tracks:[],cover:null};}
export function tempoMap(p){return [...p.tempos].sort((a,b)=>a.beat-b.beat);}
export function beatToTime(p,beat){const ts=tempoMap(p);let time=p.beatOffset,prev=0,bpm=ts[0].bpm;for(const t of ts.slice(1)){if(beat<t.beat)break;time+=(t.beat-prev)*60/bpm;prev=t.beat;bpm=t.bpm;}return time+(beat-prev)*60/bpm;}
export function timeToBeat(p,time){const ts=tempoMap(p);let start=p.beatOffset,prev=0,bpm=ts[0].bpm;for(const t of ts.slice(1)){const end=start+(t.beat-prev)*60/bpm;if(time<end)break;start=end;prev=t.beat;bpm=t.bpm;}return prev+(time-start)*bpm/60;}
export function snapTime(p,time,division=4){return division?beatToTime(p,Math.round(timeToBeat(p,time)*division)/division):time;}
export function beatLabel(p,time){const b=timeToBeat(p,time),whole=Math.floor(b+1e-7),bar=Math.floor(whole/p.beatsPerBar)+1,beat=((whole%p.beatsPerBar)+p.beatsPerBar)%p.beatsPerBar+1;return `${bar}:${beat} · ${b.toFixed(3)} 拍`;}
export function duration(p){let end=Math.max(1,p.duration);for(const t of p.tracks)end=Math.max(end,t.offset+t.duration);for(const n of p.notes)end=Math.max(end,n.end??n.until??n.time);return end;}
export function makeNote(type,lane,time,p,division=4){time=Math.max(0,snapTime(p,time,division));const n={id:uid(),type,lane,time};if(type==='hold')n.end=beatToTime(p,timeToBeat(p,time)+1);if(type==='burst'){n.until=beatToTime(p,timeToBeat(p,time)+2);n.target=8;}return n;}
export function noteUnits(n){return n.type==='burst'?n.target:n.type==='dual'?2:n.end?2:1;}
export function runtimeChart(p){let id=0;const notes=[...p.notes].sort((a,b)=>a.time-b.time).flatMap(n=>{const base={...n,id:id++,skin:n.voice??p.hitVoice??'pad',voice:n.voice??p.hitVoice??'pad'};if(n.type==='burst')base.duration=n.until-n.time;if(n.type==='dual')return [{...base,pairId:`pair-${n.id}`,lane:0},{...base,id:id++,pairId:`pair-${n.id}`,lane:1}];return [base];});return {format:'project-blue-chart',version:1,laneLayout:'as-authored',ruleset:'blue-v023-contact-damage-hold-assist-mirrored',metadata:clone(p.metadata),notes,units:p.notes.reduce((s,n)=>s+noteUnits(n),0),duration:duration(p),beat:60/p.tempos[0].bpm,bpm:p.tempos[0].bpm,offset:p.beatOffset,tempos:clone(p.tempos),beatsPerBar:p.beatsPerBar,leadIn:p.leadIn,chartStart:p.chartStart,hitVoice:p.hitVoice??'pad',hitVolume:p.hitVolume??.8,effects:clone(validateEffects(p.effects)),captions:clone(p.captions??[]),scenes:clone(p.scenes).sort((a,b)=>a.time-b.time).map(s=>({...s,transition:s.mode==='cut'?0:s.transition})),audioTracks:p.tracks.map(({blobKey,...t})=>({...t,file:`audio/${t.id}.${t.extension}`})),cover:p.cover?{file:`cover.${p.cover.extension}`,width:500,height:500}:null};}
export function initialScene(p){
 return p.scenes.filter(s=>s.time===0).at(-1)?.scene??'campus';
}
export function setInitialScene(p,scene){
 if(!Object.hasOwn(SCENES,scene))throw Error('未知场景');
 const prev=p.scenes.find(s=>s.time===0),id=prev?.id??uid();
 p.scenes=[{...prev,id,time:0,scene,mode:'cut',transition:0},...p.scenes.filter(s=>s.time!==0)];
}
export function sceneAt(p,time,sorted){
 const state=withEffects(sceneFrame(sorted??[...p.scenes].sort((a,b)=>a.time-b.time),time),time,p.effects);
 return {...state,energy:.6,beat:60/p.tempos[0].bpm,pulse:Math.exp(-(((timeToBeat(p,time)%1)+1)%1)*9),name:state.toImage?'自定义图片':SCENES[state.to]};
}
export function validate(p){const issues=[];const add=(severity,text,id)=>issues.push({severity,text,id});
 try{validateEffects(p.effects);if(p.effects?.some(v=>v.time>=p.duration))add('warning','有舞台事件在音乐结束后才出现。');validateCaptions(p.captions??[]);if(p.captions?.some(v=>v.time>=p.duration))add('warning','有文字在音乐结束后才出现。');}catch(e){add('error',e.message);}if(!p.tracks.length)add('error','请添加歌曲音频。');if(!p.metadata.title.trim())add('error','请填写歌曲名称。');if(!p.metadata.charter.trim())add('warning','尚未填写谱师署名。');if(!p.cover)add('warning','尚未设置歌曲封面。');if(!p.notes.length)add('warning','当前谱面没有音符。');const ns=[...p.notes].sort((a,b)=>a.time-b.time);for(let i=0;i<ns.length;i++){const n=ns[i];if(!Number.isFinite(n.time)||n.time<0||![0,1].includes(n.lane))add('error','音符时间或轨道无效。',n.id);if(n.time<p.chartStart-.001)add('warning',`${n.time.toFixed(3)}s 的音符早于谱面起始标记。`,n.id);if(n.type==='hold'&&!(n.end>n.time))add('error','长按尾必须在头部之后。',n.id);if(n.type==='burst'&&(!(n.until>n.time)||!(n.target>=1&&Number.isInteger(n.target))))add('error','连打需要有效时长和整数次数。',n.id);for(let j=i+1;j<ns.length&&ns[j].time<=(n.until??n.time)+.16;j++){const b=ns[j];if(n.type==='burst'&&b.time<=n.until)add('warning','连打窗口应留空两条轨道。',b.id);if(n.lane===b.lane&&Math.abs(n.time-b.time)<.001)add('warning','同一时刻同轨目标重叠。',b.id);if(n.lane===b.lane&&(n.type==='gear'||b.type==='gear')&&Math.abs(n.time-b.time)<.16)add('warning','齿轮与同轨击打目标过近。',b.id);}}return issues;}
export function sanitizeProject(input){if(!input||input.format!=='project-blue-studio'||input.version!==1)throw Error('无法识别的写谱工程版本。');const p=clone(input);p.effects=validateEffects(p.effects);p.captions=validateCaptions(p.captions??[]);if(!Array.isArray(p.notes)||p.notes.length>100000||!Array.isArray(p.tracks)||p.tracks.length>24)throw Error('工程数据超出限制。');p.metadata={...newProject().metadata,...p.metadata};for(const k of Object.keys(p.metadata))if(k!=='level')p.metadata[k]=String(p.metadata[k]??'');if(!Array.isArray(p.tempos)||!p.tempos.length||p.tempos.length>2000||p.tempos.some(t=>!Number.isFinite(t.beat)||t.beat<0||!(t.bpm>=20&&t.bpm<=600))||tempoMap(p)[0].beat!==0||new Set(p.tempos.map(t=>t.beat)).size!==p.tempos.length)throw Error('BPM 事件无效。');for(const n of p.notes)if(!TYPES[n.type]||![0,1].includes(n.lane)||!Number.isFinite(n.time)||n.time<0||(n.end!==undefined&&(!Number.isFinite(n.end)||n.end<=n.time))||(n.type==='hold'&&!n.end)||(n.type==='burst'&&(!Number.isFinite(n.until)||n.until<=n.time||!Number.isInteger(n.target)||n.target<1||n.target>1000)))throw Error('工程中含有无效音符。');for(const k of ['beatOffset','chartStart','leadIn','duration'])if(!Number.isFinite(p[k]))throw Error('工程时间设置无效。');if(p.leadIn<3||p.leadIn>15||p.duration>14400||p.duration<1||p.chartStart<0)throw Error('工程时间超出范围。');if(!Array.isArray(p.scenes)||p.scenes.some(s=>!SCENES[s.scene]||!Number.isFinite(s.time)||!Number.isFinite(s.transition)||s.transition<0))throw Error('场景设置无效。');const validKit=v=>v===undefined||Object.keys(KITS).includes(v);
if(!validKit(p.hitVoice)||p.notes.some(n=>!validKit(n.voice))||(p.hitVolume!==undefined&&(!Number.isFinite(p.hitVolume)||p.hitVolume<0||p.hitVolume>1)))throw Error('打击音效设置无效。');
if(p.scenes.some(s=>s.image!=null&&!validBackdrop(s.image)||s.vignette!=null&&(!Number.isFinite(s.vignette)||s.vignette<0||s.vignette>100)))throw Error('背景图片须小于 200 KB，黑晕范围 0–100%。');
if(p.scenes.some(s=>s.mode!==undefined&&!Object.keys(FADES).includes(s.mode)))throw Error('背景切换方式无效。');
for(const t of p.tracks)if(!t.id||!Number.isFinite(t.offset)||!Number.isFinite(t.duration)||!(t.gain>=0&&t.gain<=2))throw Error('音轨设置无效。');return p;}
// Background data URLs are immutable strings. structuredClone on a whole
// project otherwise allocates another copy of every image for each undo.
export function snapshotProject(p){
 const {scenes,effects,notes,captions,...rest}=p;
 const copy=rows=>rows?.map(row=>({...row}));
 return {...clone(rest),scenes:copy(scenes),effects:copy(effects),notes:copy(notes),captions:copy(captions)};
}
export class History{constructor(limit=100){this.limit=limit;this.undoStack=[];this.redoStack=[];}push(p){this.undoStack.push(snapshotProject(p));const cap=Math.min(this.limit,Math.max(2,Math.floor(180000/Math.max(1,p.notes.length))));if(this.undoStack.length>cap)this.undoStack.splice(0,this.undoStack.length-cap);this.redoStack=[];}undo(p){if(!this.undoStack.length)return p;this.redoStack.push(snapshotProject(p));return this.undoStack.pop();}redo(p){if(!this.redoStack.length)return p;this.undoStack.push(snapshotProject(p));return this.redoStack.pop();}}
