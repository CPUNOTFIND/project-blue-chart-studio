export class Transport{
 constructor(){this.buffers=new Map();this.sources=[];this.position=0;this.playing=false;this.rate=1;this.generation=0;this.tracks=[];this.masterVolume=.8;this.ticks=new Set();}
 context(){return this.ctx??=new AudioContext({latencyHint:'interactive'});}
 async decode(id,blob){const b=await this.context().decodeAudioData(await blob.arrayBuffer());this.buffers.set(id,b);return b;}
 get time(){return this.playing?this.position+Math.max(0,this.ctx.currentTime-this.origin)*this.rate:this.position;}
 stopSources(){this.stopTicks();for(const s of this.sources)try{s.stop();s.disconnect();}catch{}this.sources=[];this.outputs=[];}
 pause(){this.position=this.time;this.playing=false;this.generation++;this.stopSources();}
 beginScrub(){
  if(this.scrubbing)return;
  this.resumeOnDrop=this.playing;
  this.pause();this.scrubbing=true;
 }
 scrub(time){this.beginScrub();this.position=time;}
 async endScrub(){
  if(!this.scrubbing)return;
  this.scrubbing=false;
  if(this.resumeOnDrop)await this.play(this.tracks,.004);
 }
 setVolume(volume){
  this.masterVolume=volume;
  for(const {gain,track} of this.outputs??[])gain.gain.setTargetAtTime(track.gain*volume,this.ctx.currentTime,.006);
 }
 mixKey(tracks){return JSON.stringify(tracks.map(t=>[t.id,t.offset,t.muted,t.solo,t.gain]));}
 async play(tracks=this.tracks,delay=.025){const token=++this.generation;this.tracks=tracks;this.mix=this.mixKey(tracks);if(this.context().state!=='running')await this.ctx.resume();if(token!==this.generation)return;this.stopSources();this.playing=true;this.origin=this.ctx.currentTime+delay;const solo=tracks.some(t=>t.solo);for(const t of tracks){if(t.muted||(solo&&!t.solo))continue;const buffer=this.buffers.get(t.id);if(!buffer)continue;const local=this.position-t.offset;if(local>=buffer.duration)continue;const source=this.ctx.createBufferSource(),gain=this.ctx.createGain();source.buffer=buffer;source.playbackRate.value=this.rate;gain.gain.value=t.gain*this.masterVolume;source.connect(gain).connect(this.ctx.destination);source.onended=()=>gain.disconnect();source.start(this.origin+Math.max(0,-local)/this.rate,Math.max(0,local));this.sources.push(source);this.outputs.push({gain,track:t});}}
 seek(time){const playing=this.playing;this.pause();this.position=time;if(playing)void this.play();}
 setRate(rate){const time=this.time,playing=this.playing;this.pause();this.position=time;this.rate=rate;if(playing)void this.play();}
 refresh(tracks){this.tracks=tracks;if(this.playing&&this.mix!==this.mixKey(tracks))this.seek(this.time);}
 stopTicks(){
  for(const source of this.ticks){source.stop();source.disconnect();}
  this.ticks.clear();
 }
 tick(accent=false,songTime=this.time){const ctx=this.context();if(ctx.state!=='running')return;const s=ctx.createOscillator(),g=ctx.createGain(),t=Math.max(ctx.currentTime,this.origin+(songTime-this.position)/this.rate);s.frequency.value=accent?1500:1000;g.gain.setValueAtTime(.1*this.masterVolume,t);g.gain.exponentialRampToValueAtTime(.001,t+.035);s.connect(g).connect(ctx.destination);s.start(t);s.stop(t+.04);this.ticks.add(s);s.onended=()=>{this.ticks.delete(s);g.disconnect();};}
 hit(volume=this.masterVolume){const ctx=this.context();if(ctx.state!=='running')return;const s=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime;s.type='triangle';s.frequency.setValueAtTime(270,t);s.frequency.exponentialRampToValueAtTime(95,t+.045);g.gain.setValueAtTime(.15*volume,t);g.gain.exponentialRampToValueAtTime(.001,t+.06);s.connect(g).connect(ctx.destination);s.start(t);s.stop(t+.07);s.onended=()=>g.disconnect();}
 clear(){this.scrubbing=false;this.pause();this.buffers.clear();}
}
export function peaks(buffer){const data=buffer.getChannelData(0),step=Math.max(1,Math.ceil(data.length/60000)),out=new Float32Array(Math.ceil(data.length/step));for(let i=0;i<out.length;i++){let max=0;for(let j=i*step;j<Math.min(data.length,(i+1)*step);j++)max=Math.max(max,Math.abs(data[j]));out[i]=max;}return {data:out,duration:buffer.duration};}
export async function mixAudio(project,transport){const active=project.tracks.filter(t=>!t.muted&&(!project.tracks.some(x=>x.solo)||t.solo)),end=Math.max(1,...project.tracks.map(t=>t.offset+t.duration)),rate=44100;if(end>1800)throw Error('混音导出当前限制30分钟，请缩短工程或分段。');const ctx=new OfflineAudioContext(2,Math.ceil(end*rate),rate);for(const t of active){const b=transport.buffers.get(t.id);if(!b)throw Error('缺少音轨音频。');if(-t.offset>=b.duration)continue;const s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=b;g.gain.value=t.gain;s.connect(g).connect(ctx.destination);s.start(Math.max(0,t.offset),Math.max(0,-t.offset));}const b=await ctx.startRendering(),l=b.getChannelData(0),r=b.getChannelData(1);let peak=0;for(let i=0;i<l.length;i++)peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]));const attenuation=peak>1?.98/peak:1,bytes=new ArrayBuffer(44+l.length*4),v=new DataView(bytes);const str=(p,s)=>[...s].forEach((c,i)=>v.setUint8(p+i,c.charCodeAt(0)));str(0,'RIFF');v.setUint32(4,36+l.length*4,true);str(8,'WAVE');str(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,2,true);v.setUint32(24,rate,true);v.setUint32(28,rate*4,true);v.setUint16(32,4,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,l.length*4,true);for(let i=0;i<l.length;i++){v.setInt16(44+i*4,Math.round(Math.max(-1,Math.min(1,l[i]*attenuation))*32767),true);v.setInt16(46+i*4,Math.round(Math.max(-1,Math.min(1,r[i]*attenuation))*32767),true);}return new Blob([bytes],{type:'audio/wav'});}
