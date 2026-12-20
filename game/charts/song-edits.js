import {SONG_EDITS_DATA} from './song-edits-data.js';
export const SONG_EDIT_TRACKS=SONG_EDITS_DATA.map(s=>s.track);
function expand(song,rows,d){let id=0;const notes=[];
 for(const [i,row] of rows.entries()){const[micro,lane,kind=0,param=0,other=0]=row,time=micro/1e6;const section=song.parts.filter(p=>p[0]*4*60/song.track.bpm<=time).at(-1)??song.parts[0],energy=section?.[2]??.5,voice=({x:'pulse',p:'pad',b:'block'})[song.kits[d][i]],flags=kind===1?other:kind===3?0:param;
  const base={time,lane:1-lane,accent:Boolean(flags&1),compactTarget:Boolean(flags&2),voice,skin:voice,voiceLevel:energy>.66?.94:.84,musicPhrase:energy>.66?'高潮展开':'旋律短句',section:'performance',sourceTime:song.track.sourceStart+time};
  const push=extra=>notes.push({...base,id:id++,...extra});
  if(kind===1)push({type:'hold',end:time+param/1e6});
  else if(kind===2){const pairId=song.track.id+'-'+d+'-'+id;push({type:'dual',pairId});push({type:'dual',pairId,lane});}
  else if(kind===3)push({type:'burst',duration:param/1e6,until:time+param/1e6,target:other});
  else push({type:({4:'hammer',5:'gear',6:'heal'})[kind]??'tap'});
 }
 notes.sort((a,b)=>a.time-b.time||a.id-b.id);
 return {notes,units:notes.reduce((n,p)=>n+(p.type==='burst'?p.target:p.end?2:1),0),duration:song.track.duration,beat:60/song.track.bpm,arrangement:song.track.id,revision:song.track.chartRevision??'performance-v039',sourceStart:song.track.sourceStart,sourceEnd:song.track.sourceEnd,author:'蔚蓝计划 · 自制谱',source:'foreground vocal/lead onsets in user-supplied mix; contiguous performance edit'};
}
export const SONG_EDIT_CHARTS=Object.fromEntries(SONG_EDITS_DATA.map(s=>[s.track.id,s.charts.map((r,d)=>expand(s,r,d))]));
export const SONG_EDIT_STAGES=Object.fromEntries(SONG_EDITS_DATA.map(s=>[s.track.id,{bpm:s.track.bpm,offset:s.beatPhase,parts:s.parts}]));
