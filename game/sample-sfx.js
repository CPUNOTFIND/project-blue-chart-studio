import {boundedAudio,decodeBuffer} from './audio-decode-queue.js';
const levels={'stage-enter':.8,'result-open':.75,'count-tick':1.05,'count-go':1.05,'result-clear':1,'result-fullcombo':1,'result-fullperfect':1,ground:1,air:1,accent:1,hammer:.95,burst:1,finish:.95,hold:.9,tail:.8,heal:.85,dodge:.65,hurt:.85,'swing-ground':.4,'swing-air':.45,'ui-tap':.8,'ui-hover':.36,'ui-select':.75,'ui-back':.8,'ui-confirm':.8,'ui-deny':.8,'kit-block':1.06,'kit-block-burst':1.06,'kit-pulse':1,'kit-pulse-burst':1};
export const SFX_CLIPS=Object.freeze(Object.fromEntries(Object.entries(levels).map(([id,gain])=>[id,Object.freeze({file:`assets/audio/sfx/md-v1/${id}.wav`,gain})])));
// Musical voice is authored into the chart; lane never chooses the instrument.
export function hitClip(lane,{voice='pad',tail=false,burst=false,finish=false,hammer=false,heal=false,hold=false}={}){
 const kit=['block','pulse'].includes(voice)?`kit-${voice}`:null;
 return heal?'heal':finish?'finish':hammer?'hammer':tail?'tail':burst?kit?`${kit}-burst`:'burst':kit??(hold?'hold':'ground');
}

export class SampleSfx{
 constructor(context,fetcher=url=>globalThis.fetch(url)){this.context=context;this.fetcher=fetcher;this.buffers=new Map();this.voices=new Set();this.ready=false;this.loading=null;}
 load(){
  if(this.ready)return Promise.resolve(this);if(this.loading)return this.loading;
  this.loading=Promise.all(Object.entries(SFX_CLIPS).map(async([id,clip])=>{if(this.buffers.has(id))return;const buffer=await boundedAudio(async()=>{const response=await this.fetcher(new URL('../'+clip.file,import.meta.url));if(!response.ok)throw Error('音效素材加载失败，请刷新重试。');return decodeBuffer(this.context,await response.arrayBuffer());},8000,'音效加载超时');this.buffers.set(id,buffer);})).then(()=>{this.ready=true;return this;}).finally(()=>{this.loading=null;});return this.loading;
 }
 play(id,{bus,volume=1,when=this.context.currentTime,rate=1}={}){
  if(!this.buffers.has(id)||this.context.state!=='running'||!SFX_CLIPS[id]||volume<=0)return null;
  const c=this.context,source=c.createBufferSource(),gain=c.createGain(),voice={source,gain,id};source.buffer=this.buffers.get(id);source.playbackRate.value=rate;gain.gain.value=SFX_CLIPS[id].gain*volume;source.connect(gain).connect(bus);this.voices.add(voice);
  source.onended=()=>{source.disconnect();gain.disconnect();this.voices.delete(voice);};
  if(this.voices.size>32)this.retire(this.voices.values().next().value);
  voice.when=Math.max(c.currentTime,when);source.start(voice.when);return voice;
 }
 retire(voice){if(!voice||!this.voices.delete(voice))return;const t=this.context.currentTime;
  if(voice.when>t){try{voice.source.stop(t);}catch{}voice.source.disconnect();voice.gain.disconnect();return;}
  voice.gain.gain.cancelScheduledValues(t);voice.gain.gain.setTargetAtTime(0,t,.003);try{voice.source.stop(t+.012);}catch{};}
 stop(){for(const voice of [...this.voices])this.retire(voice);}
}
