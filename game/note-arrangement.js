import {UNWELCOME} from './charts/unwelcome-school.js';
// Authored musical arrangements. Lane affects silhouette/controls, never instrument choice.
export const NOTE_VOICES=Object.freeze(['pad','block','pulse']);
export const MUSIC_ARRANGEMENTS=Object.freeze({
 morning:{name:'轻快合成',ranges:[{from:0,to:10,name:'起跑主题',voice:'pad',level:.94},{from:10,to:16,name:'高音区回应',voice:'pad',reply:'block',level:.94},{from:16,to:20,name:'主题收束',voice:'pad',level:.88}]},
 breeze:{name:'轻柔合成',ranges:[{from:0,to:10,name:'轻盈主题',voice:'block',level:.88},{from:10,to:16,name:'高音区回应',voice:'block',reply:'pad',level:.88},{from:16,to:20,name:'柔和收束',voice:'block',level:.82}]},
 afterglow:{name:'电子跃动',ranges:[{from:0,to:10,name:'低音律动',voice:'pulse',level:.95},{from:10,to:16,name:'高音区回应',voice:'pulse',reply:'block',level:.98},{from:16,to:20,name:'节奏收束',voice:'pulse',level:.88}]},
 'colorful-mess':{name:'学园电子律动',offset:.12521,ranges:[{from:0,to:8,name:'开场',voice:'block',level:.86},{from:8,to:24,name:'律动展开',voice:'pad',level:.94},{from:24,to:48,name:'主段',voice:'pulse',level:.98},{from:48,to:64,name:'节奏变化',voice:'pad',level:.94},{from:64,to:72,name:'间奏',voice:'block',level:.84},{from:72,to:80,name:'主段再现',voice:'pulse',level:.98},{from:80,to:88,name:'收尾',voice:'pad',level:.80}]},
 'unwelcome-school':{name:'轻快切分',offset:UNWELCOME.offset,ranges:[{from:0,to:8,name:'前奏',voice:'pad',level:.86},{from:8,to:24,name:'主歌',voice:'pad',reply:'block',level:.96},{from:24,to:38,name:'副歌',voice:'pulse',reply:'block',level:1},{from:38,to:48,name:'间歇',voice:'block',reply:'pulse',level:.86},{from:48,to:72,name:'再现',voice:'pad',reply:'block',level:.96},{from:72,to:86,name:'终副歌',voice:'pulse',reply:'block',level:1},{from:86,to:90,name:'收尾',voice:'pad',level:.8}]},
});
// Selected from the supplied onset analysis: one prominent offbeat reply per phrase.
// Actual matching cues are stored explicitly so no lane/modulo/random rule can create a melody.
export const UNWELCOME_REPLY_CUES=[[12,14],[20,14],[28,6],[32,14],[39,10],[41,14],[48,14],[52,14],[76,10],[80,14]];
const replyCues=new Set(UNWELCOME_REPLY_CUES.map(([bar,step])=>`${bar}:${step}`));
function melodyPeakStep(track,bar){
 if(!Array.isArray(track?.melody)||!track.melody.length)return null;
 const notes=Array.from({length:8},(_,i)=>track.melody[((bar%4)*4+i)%track.melody.length]);
 return notes.indexOf(Math.max(...notes))*2;
}
export function arrangeChart(track,chart){
 const trackId=typeof track==='string'?track:track?.id;
 const score=MUSIC_ARRANGEMENTS[trackId];if(!score)return chart;
 const notes=chart.notes.map(n=>{
  const tick=Math.round((n.time-(score.offset??0))/chart.beat*4),bar=Math.floor((tick+1e-6)/16),step=((tick%16)+16)%16;
  const phrase=score.ranges.find(p=>bar>=p.from&&bar<p.to)??score.ranges.at(-1);
  const ordinary=!n.type||n.type==='tap',reply=ordinary&&phrase.reply&&(trackId==='unwelcome-school'?replyCues.has(`${bar}:${step}`):step===melodyPeakStep(track,bar));
  const voice=reply?phrase.reply:phrase.voice;
  return {...n,voice,skin:voice,voiceLevel:phrase.level,musicRole:reply?'reply':'pulse',musicPhrase:phrase.name};
 });
 return {...chart,notes,arrangement:trackId};
}
export function noteSkin(n){
 if(['burst','dual','gear','hammer','heal'].includes(n.type))return n.type;
 if(NOTE_VOICES.includes(n.skin))return `${n.skin}-${n.lane?'air':'ground'}`;
 return n.lane?'air':(n.variant??n.id)%3===1?'courier':'ground';
}
