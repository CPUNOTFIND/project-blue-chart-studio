import {SONG_EDIT_TRACKS,SONG_EDIT_CHARTS} from './charts/song-edits.js';
import {singles,singleCharts} from './charts/submissions232.js';
import {SUGAR_TRACK,SUGAR_CHARTS} from './charts/sugar-story.js';
import {GGF_RHYTHM} from './charts/rhythm-ggf.js';
import {COLORFUL_RHYTHM} from './charts/rhythm-colorful.js';
import {RE_UNWELCOME} from './charts/re-unwelcome.js';
import {PV_RHYTHM} from './charts/rhythm-pv.js';
import {UNWELCOME_RHYTHM} from './charts/rhythm-unwelcome.js';
import {AOHARU_RHYTHM} from './charts/rhythm-aoharu.js';
import {mergeDays} from './login-days.js';
import {SKILLS} from './skills.js';



import {prepareHazardSpacing} from './hazard-spacing.js';
import {DEFAULT_BINDINGS,normalizeBindings,validBinding} from './key-bindings.js';
import {completionTier,TIER_ORDER} from './run-flow.js';
import {mirrorChart,CHART_RULESET} from './chart-layout.js';
import {validCharacter} from './characters.js';
import {defaultTouchLayout,DEFAULT_TOUCH_POSITIONS,sanitizeTouchPositions} from './touch-layout.js';
import {TUTORIAL_ID,TUTORIAL_TRACK,createTutorialChart} from './tutorial-data.js';

export {CHARACTER_SPEED as FIXED_ANIMATION_SPEED} from './animation-timing.js';
import {CHARACTER_SPEED as FIXED_ANIMATION_SPEED} from './animation-timing.js';
const encores=new Map([PV_RHYTHM,RE_UNWELCOME].map(c=>[c.arrangement,c]));
// Rating weights belong to the game. Keep the submitted chart metadata intact.
const encoreLevel=chart=>chart===RE_UNWELCOME?13:chart.metadata.level;
const community=new Map([AOHARU_RHYTHM,COLORFUL_RHYTHM,GGF_RHYTHM,{...UNWELCOME_RHYTHM,charterUid:'3546610980096865'}].map(c=>[c.arrangement,c]));
export const TRACKS = [...SONG_EDIT_TRACKS.slice(0,5),TUTORIAL_TRACK,...SONG_EDIT_TRACKS.slice(5),SUGAR_TRACK,...singles].map(t=>community.has(t.id)?{...t,rhythmIndex:t.levels.length,levels:[...t.levels,community.get(t.id).metadata.level,...(encores.has(t.id)?[encoreLevel(encores.get(t.id))]:[])]}:t);
export const DIFFICULTIES = ['EASY', 'NORMAL', 'HARD', 'EXTRA', 'Rhythm', 'Re Rhythm'];
export const RHYTHM=4;
export const isReRhythm=(track,d)=>encores.has(track?.id)&&d===track.rhythmIndex+1;
export const isRhythm=(track,d)=>track?.rhythmIndex!=null&&(d===track.rhythmIndex||isReRhythm(track,d));
export const levelLabel=(track,d)=>isReRhythm(track,d)?'？':String(track.levels[d]);
export const difficultyNames=track=>track.singleDifficulty?[track.singleDifficulty]:track.levels.map((_,d)=>DIFFICULTIES[isReRhythm(track,d)?5:isRhythm(track,d)?RHYTHM:d]);
export const WINDOWS = Object.freeze({ perfect: .045, great: .090, good: .135 });
export const DEFAULT_SETTINGS = Object.freeze({ characterId:'shiroko', music: 70, hit: 75, ui:45, menuMusic:42, voice:80, autoPreview:true, clickEffects:true, speedFirst:false, touchLayout:defaultTouchLayout(), twinSwap:false, touchSize:100, touchPositions:DEFAULT_TOUCH_POSITIONS, skillId:'focus', speed: 5, inputOffset: 0, visualOffset: 0, animationSpeed: FIXED_ANIMATION_SPEED, effects: 'normal', dim: 8, keys: ['KeyZ','KeyQ'],keyBindings:DEFAULT_BINDINGS });
export const KEY = 'project-blue-game-v1';
// Retired songs are save-compatible only; they have no playable/audio registry.
const savedDifficulty=(id,d)=>Number.isInteger(d)&&d>=0&&d<(TRACKS.find(t=>t.id===id)?.levels.length??(['morning','breeze','afterglow','unwelcome-school'].includes(id)?3:0));

export function chartFor(track, difficulty = 0) {
  const d=Math.max(0,Math.min(track.levels.length-1,Math.trunc(difficulty)||0)),source=track.id===TUTORIAL_ID?createTutorialChart():SONG_EDIT_CHARTS[track.id]?.[d];
  if(track.singleDifficulty){
    const chart=structuredClone(singleCharts[track.id]);
    for(const note of chart.notes)note.voiceLevel=chart.hitVolume;
    return prepareHazardSpacing({...chart,ruleset:CHART_RULESET});
  }
  if(track.id===SUGAR_TRACK.id)return prepareHazardSpacing({...structuredClone(SUGAR_CHARTS[d]),ruleset:CHART_RULESET});
  if(isRhythm(track,d))return prepareHazardSpacing({...structuredClone(isReRhythm(track,d)?encores.get(track.id):community.get(track.id)),ruleset:CHART_RULESET});
  if(!source)throw Error('该歌曲的谱面尚未载入。');
  // Each play receives independent notes; runtime judgments cannot mutate the imported source.
  return mirrorChart(prepareHazardSpacing({...structuredClone(source),arrangement:track.id}));
}
export function judgment(delta) {
  const ms = Math.abs(delta);
  return ms <= WINDOWS.perfect + 1e-9 ? 'perfect' : ms <= WINDOWS.great + 1e-9 ? 'great' : ms <= WINDOWS.good + 1e-9 ? 'good' : 'miss';
}
export function candidate(notes, lane, time,window=WINDOWS.good) {
  let found = null, distance = Infinity;
  for (const n of notes) {
    if (n.status !== 'pending' || n.lane !== lane) continue;
    const delta = Math.abs(n.time - time);
    if (delta <= window+1e-9 && delta < distance) { found = n; distance = delta; }
    if (n.time > time + window+1e-9) break;
  }
  return found;
}
const weights = { perfect: 1, great: .75, good: .4, miss: 0 };
export function newStats(units) { return { units, resolved: 0, earned: 0, bonusEarned:0, combo: 0, maxCombo: 0, health: 100, perfect: 0, great: 0, good: 0, miss: 0, deltas: [] }; }
export function applyJudgment(stats, grade, delta = null) {
  if (!(grade in weights) || stats.resolved >= stats.units) return;
  stats.resolved++; stats[grade]++; stats.earned += weights[grade];
  stats.combo = grade === 'miss' ? 0 : stats.combo + 1;
  stats.maxCombo = Math.max(stats.maxCombo, stats.combo);
  stats.health = Math.max(0, Math.min(100, stats.health + (grade === 'miss' ? 0 : grade === 'good' ? .2 : .6)));
  if (delta !== null && grade !== 'miss') stats.deltas.push(delta * 1000);
}
export function scoreOf(stats) { return Math.min(1_000_000, Math.round((stats.earned+(stats.bonusEarned||0)) / Math.max(1, stats.units) * 1_000_000)); }
export function accuracyOf(stats) { return stats.resolved ? stats.earned / stats.resolved * 100 : 100; }
export function gradeOf(score, cleared = true) { return !cleared ? 'FAILED' : score >= 980000 ? 'S+' : score >= 950000 ? 'S' : score >= 900000 ? 'A' : score >= 800000 ? 'B' : score >= 700000 ? 'C' : 'D'; }
export function emptySave() { return { version: 1, settings: { ...DEFAULT_SETTINGS, keys: [...DEFAULT_SETTINGS.keys],keyBindings:DEFAULT_BINDINGS.map(keys=>[...keys]),touchPositions:sanitizeTouchPositions() }, best: {}, awards:{}, runs: [], plays: 0, clears: 0, loginDays: {} }; }
export function bestFor(save, trackId, difficulty) { return save.best[`${trackId}:${difficulty}`]?.score || 0; }
export const GLOBAL_DIFFICULTY_TARGET=900000;
export function globalDifficultyBest(save,difficulty){
  let score=0;
  for(const r of [...Object.values(save.best??{}),...(save.runs??[])]){
    if(!r||(singleCharts[r.track]?1:r.difficulty)!==difficulty||!r.cleared||r.demo||r.autoPerfect||r.practice||r.tutorial||r.track===TUTORIAL_ID||!savedDifficulty(r.track,r.difficulty)||!Number.isFinite(r.score)||r.score<0||r.score>1000000)continue;
    if(isRhythm(TRACKS.find(t=>t.id===r.track),difficulty))continue;
    score=Math.max(score,r.score);
  }
  return score;
}
export function unlockInfo(save, trackIndex, difficulty) {
  const track=TRACKS[trackIndex];if(!track||!Number.isInteger(difficulty)||difficulty<0||difficulty>=track.levels.length)return {unlocked:false,current:0,target:1,text:'该曲没有这一档谱面'};
  if(isRhythm(track,difficulty)){
    const hard=save.best[track.id+':2'];
    const unlocked=!!(hard?.cleared&&!hard.practice&&!hard.demo&&!hard.autoPerfect&&!hard.tutorial);
    const name=encores.has(track.id)?'Rhythm 与 Re Rhythm':'Rhythm';
    return {unlocked,current:Number(unlocked),target:1,text:unlocked?name+' 已解锁':'通关本曲 HARD 解锁 '+name};
  }
  if(!track.tutorial&&globalDifficultyBest(save,difficulty)>=GLOBAL_DIFFICULTY_TARGET)return {unlocked:true,global:true,current:GLOBAL_DIFFICULTY_TARGET,target:GLOBAL_DIFFICULTY_TARGET,text:`全曲 ${DIFFICULTIES[difficulty]} 已开放`};
  if (trackIndex > 0 && !TRACKS[trackIndex].initiallyUnlocked) {
    const prev = TRACKS[trackIndex - 1], prevDiff = trackIndex === 1 ? 0 : 1, target = trackIndex === 1 ? 750000 : 800000;
    const current = bestFor(save, prev.id, prevDiff);
    if (current < target) return { unlocked: false, current, target, text: `《${prev.title}》${DIFFICULTIES[prevDiff]} 达到 ${target.toLocaleString()} 分` };
  }
  if (difficulty > 0) {
    const target = difficulty === 1 ? 750000 : difficulty === 2 ? 850000 : 900000;
    const current = bestFor(save, TRACKS[trackIndex].id, difficulty - 1);
    if (current < target) return { unlocked: false, current, target, text: `本曲 ${DIFFICULTIES[difficulty - 1]} ${target/10000}万，或任意 ${DIFFICULTIES[difficulty]} 90万` };
  }
  return { unlocked: true, current: 1, target: 1, text: '已解锁' };
}
export function recordResult(save, result) {
  if (result.demo || result.autoPerfect || result.practice || result.tutorial || result.track===TUTORIAL_ID) return false;
  save.plays = Math.min(16777215, Math.max(Number.isSafeInteger(save.plays)?save.plays:0, save.clears??0) + 1);
  save.runs.unshift(result); save.runs = save.runs.slice(0, 100);
  if (!result.cleared) return false;
  save.clears++;
  const key = `${result.track}:${result.difficulty}`;
  save.awards??={};const tier=completionTier(result);if(TIER_ORDER[tier]>(TIER_ORDER[save.awards[key]?.tier]??0))save.awards[key]={tier,date:result.date,skillId:result.skillId};
  if (!save.best[key] || result.score > save.best[key].score) { save.best[key] = result; return true; }
  return false;
}
export function sanitizeSettings(value) {
  const s = { ...DEFAULT_SETTINGS, keys: [...DEFAULT_SETTINGS.keys] };
  const ranges = { music:[0,100], hit:[0,100], ui:[0,100], menuMusic:[0,100], voice:[0,100], touchSize:[70,140], speed:[1,15], inputOffset:[-200,200], visualOffset:[-200,200], dim:[0,60] };
  for (const [k,[min,max]] of Object.entries(ranges)) if (Number.isFinite(value?.[k])) s[k] = Math.max(min, Math.min(max, value[k]));
  if (['off','soft','normal'].includes(value?.effects)) s.effects = value.effects;
  if(value?.pet==='ray')s.pet='ray';
  s.twinSwap=value?.twinSwap===true;
  if (['split','lanes','custom','twin'].includes(value?.touchLayout)) s.touchLayout = value.touchLayout;
  s.touchPositions=sanitizeTouchPositions(value?.touchPositions);
  if (SKILLS.some(s=>s.id===value?.skillId)) s.skillId=value.skillId;
  if (validCharacter(value?.characterId)) s.characterId=value.characterId;
  for(const key of ['autoPreview','clickEffects','speedFirst'])if(typeof value?.[key]==='boolean')s[key]=value[key];
  s.keyBindings=normalizeBindings(value?.keyBindings,value?.keys);s.keys=s.keyBindings.map(keys=>keys.find(Boolean)??null);
  return s;
}
export function validKey(code) { return validBinding(code); }
export function keyName(code) { return !code?'未设置':code === 'Space' ? '空格' : ({ ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→' }[code] || code.replace(/^(Key|Digit)/,'')); }
export function loadSave(storage) {
  try {
    const raw = JSON.parse(storage.getItem(KEY));
    const save = emptySave();
    if (raw?.version !== 1) return save;
    save.loginDays=mergeDays(raw.loginDays);
    save.settings = sanitizeSettings(raw.settings);
    const valid = r => r && r.track!==TUTORIAL_ID && !r.tutorial && savedDifficulty(r.track,r.difficulty) && Number.isFinite(r.score) && r.score >= 0 && r.score <= 1_000_000 && typeof r.cleared === 'boolean' && !r.demo && !r.autoPerfect && !r.practice;
    save.runs = Array.isArray(raw.runs) ? raw.runs.filter(valid).slice(0,100) : [];
    if (raw.best && typeof raw.best === 'object') for (const [key,r] of Object.entries(raw.best)) if (valid(r) && r.cleared && key === `${r.track}:${r.difficulty}`) save.best[key] = r;
    // Recover missing best entries from real local clears without creating new runs.
    for(const r of save.runs)if(r.cleared){
      const key=r.track+':'+r.difficulty;
      if(!save.best[key]||r.score>save.best[key].score)save.best[key]=r;
    }
    if(raw.awards&&typeof raw.awards==='object')for(const [key,a]of Object.entries(raw.awards)){const split=key.lastIndexOf(':'),id=key.slice(0,split),d=Number(key.slice(split+1));if(savedDifficulty(id,d)&&TIER_ORDER[a?.tier]>0)save.awards[key]={tier:a.tier,date:a.date,skillId:a.skillId};}
    for(const r of [...Object.values(save.best),...save.runs.filter(r=>r.cleared)]){const key=`${r.track}:${r.difficulty}`,tier=completionTier(r);if(TIER_ORDER[tier]>(TIER_ORDER[save.awards[key]?.tier]??0))save.awards[key]={tier,date:r.date,skillId:r.skillId};}
    save.clears = Math.max(0, Number.isFinite(raw.clears) ? Math.floor(raw.clears) : 0);
    const recovered=save.clears+save.runs.filter(r=>!r.cleared).length;
    save.plays=Math.min(16777215,Math.max(recovered,Number.isSafeInteger(raw.plays)&&raw.plays>=0?raw.plays:0));
    return save;
  } catch { return emptySave(); }
}
export function persist(storage, save) { try { storage.setItem(KEY, JSON.stringify(save)); return true; } catch { return false; } }
export function median(values) { if (!values.length) return 0; const a=[...values].sort((x,y)=>x-y); const m=Math.floor(a.length/2); return a.length%2 ? a[m] : (a[m-1]+a[m])/2; }
