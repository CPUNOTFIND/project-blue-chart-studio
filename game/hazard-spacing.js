// Musical taps retain source timestamps; crowded obstacles receive a small clearance adjustment.
export function prepareHazardSpacing(chart){
 const notes=chart.notes,gears=notes.filter(n=>n.type==='gear');let shifted=0,compact=0;
 for(const gear of gears){const original=gear.time,near=notes.filter(n=>n.lane===gear.lane&&n.type!=='gear'&&n.type!=='burst'&&Math.abs(n.time-original)<1),distance=t=>Math.min(...near.map(n=>Math.abs(n.time-t)),10);let best={time:original,gap:distance(original)};
  // A simultaneous opposite-lane tap is the dodge cue. Keep both on the same beat.
  const paired=chart.laneLayout==='as-authored'&&notes.some(n=>(n.type==='tap'||n.type==='heal')&&n.lane!==gear.lane&&Math.abs(n.time-original)<1e-6);
  if(!paired&&best.gap<.16){const range=Math.min(.25,chart.beat*.75);for(let shift=-range;shift<=range;shift+=.002){const time=original+shift,gap=distance(time);if(time<=0||time>=chart.duration||gears.some(g=>g!==gear&&g.lane!==gear.lane&&Math.abs(g.time-time)<.14))continue;const clear=gap>=.16,bestClear=best.gap>=.16;if((clear&&!bestClear)||(clear&&bestClear&&Math.abs(shift)<Math.abs(best.time-original))||(!clear&&!bestClear&&gap>best.gap+.001))best={time,gap};}
   if(best.gap>distance(original)+.008){gear.originalHazardTime=original;gear.time=best.time;shifted++;}
  }
  const gap=distance(gear.time);if(gap<.16){gear.visualWidth=50;compact++;
   if(paired&&gap<.11){
    gear.visualWidth=36;gear.visualHeight=58;
    for(const n of near)if(n.type==='dual'&&Math.abs(n.time-original)<.09){
     gear.visualWidth=30;
     for(const end of notes)if(end.pairId===n.pairId)end.tightDual=true;
    }
    for(const n of near)if(n.type==='tap'&&Math.abs(n.time-original)<.11)n.tightTarget=true;
   }}
  // Fold wide wings/appendages near an obstacle, retaining the musical head and its contact point.
  for(const n of near)if(Math.abs(n.time-gear.time)<.24&&(!n.type||['tap','dual','heal'].includes(n.type)||n.end)){n.compactTarget=true;if(n.type==='dual')for(const p of notes)if(p.pairId===n.pairId)p.compactTarget=true;}
  if(gear.originalHazardTime!==undefined&&gear.comboId!=null){for(const n of notes){if(n.gearCueFor===gear.comboId)delete n.gearCueFor;if(n.gearRecoveryFor===gear.comboId)delete n.gearRecoveryFor;}const cue=notes.filter(n=>!n.type&&!n.end&&n.lane!==gear.lane&&gear.time-n.time>=.15&&gear.time-n.time<=.45).at(-1),reply=notes.find(n=>!n.type&&!n.end&&n.time-gear.time>=.24&&n.time-gear.time<=.65);if(cue)cue.gearCueFor=gear.comboId;if(reply)reply.gearRecoveryFor=gear.comboId;}
 }
 notes.sort((a,b)=>a.time-b.time||a.lane-b.lane);return {...chart,notes,hazardSpacing:{shifted,compact}};
}
