import {withEffects} from './stage-events.js';
import {sceneFrame} from './scene-fx.js';
import {SONG_EDIT_STAGES} from './charts/song-edits.js';
export const STAGE_ASSETS=Object.freeze({campus:['abydos-far-v5.svg','abydos-mid-v5.svg','abydos-ground-v5.svg'],rooftop:['rooftop-far-v6.svg','rooftop-mid-v6.svg','rooftop-ground-v6.svg'],seaside:['seaside-far-v6.svg','seaside-mid-v6.svg','seaside-ground-v6.svg'],festival:['festival-far-v6.svg','festival-mid-v6.svg','festival-ground-v6.svg'],lantern:['lantern-far.svg','lantern-mid.svg','lantern-ground.svg'],aquarium:['aquarium-far.svg','aquarium-mid.svg','aquarium-ground.svg']});
export const STAGE_PALETTES=Object.freeze({campus:{name:'阿拜多斯校园',sky:'#c7effa',ground:'#e9d7af',light:'#ffe79f'},rooftop:{name:'放课后天台',sky:'#f1dce0',ground:'#e6d5c4',light:'#fff1b9'},seaside:{name:'晴空海边步道',sky:'#c6edf5',ground:'#e6d4b3',light:'#b9f2f5'},festival:{name:'学园演出舞台',sky:'#758bc0',ground:'#bccce1',light:'#f7df8e'},lantern:{name:'灯火夜祭',sky:'#514a85',ground:'#985970',light:'#ffcb79'},aquarium:{name:'深海水族馆',sky:'#4fbcd9',ground:'#38779c',light:'#86fff1'}});
// Reuse existing phrase boundaries without mutating the chart's sound/energy map.
const sceneryByBar={
 'ba-unwelcome-school':{36:'campus',64:'campus',84:'rooftop'},
 'kawaii-tutoring':{32:'seaside',64:'campus',76:'rooftop'},
 'constant-moderato':{8:'campus',12:'seaside',36:'campus'},
 'hifumi-daisuki':{24:'seaside',44:'rooftop',60:'seaside',76:'rooftop'},
 'nerineri-challenge':{16:'rooftop',32:'seaside',56:'rooftop'},
 'dennou-new-year-march':{0:'lantern',8:'festival',44:'lantern'},
 'ba-operation-dotabata':{28:'lantern',48:'rooftop'},
 'summer-bounce':{0:'seaside',16:'campus',68:'rooftop',72:'lantern',96:'seaside'},
 'blue-canvas':{0:'seaside',32:'campus',48:'aquarium',80:'rooftop'},
 'neo-city-dive':{0:'aquarium',24:'rooftop',40:'aquarium',64:'rooftop'},
 'hello-to-halo':{0:'rooftop',12:'seaside'},
 'pixel-time':{0:'aquarium',36:'rooftop'},
 'ba-re-aoharu':{0:'rooftop',32:'seaside',72:'rooftop',100:'seaside'},
 'ba-usagi-flap':{0:'seaside',68:'seaside'},
 'colorful-mess':{0:'seaside',64:'rooftop'},
 'ggf':{0:'rooftop',64:'seaside'},
 'watashitachi-no-quest':{0:'lantern',48:'rooftop'},
 'memories-of-kindness':{36:'aquarium',60:'rooftop'},
};
const arrangedStages=Object.fromEntries(Object.entries(SONG_EDIT_STAGES).map(([id,score])=>{
 const scenes=sceneryByBar[id];
 return [id,scenes?{...score,parts:score.parts.map(([bar,scene,energy])=>[bar,scenes[bar]??scene,energy])}:score];
}));
export const STAGE_SCORES=Object.freeze({

 'tutorial-shooting-stars':{bpm:147.04,offset:.2894,parts:[[0,'campus',.25],[24,'rooftop',.35],[52,'seaside',.48],[66,'campus',.25]]},
 morning:{bpm:112,offset:0,parts:[[0,'campus',.45],[10,'rooftop',.72],[16,'campus',.38]]},
 breeze:{bpm:128,offset:0,parts:[[0,'seaside',.35],[10,'rooftop',.62],[16,'seaside',.30]]},
 afterglow:{bpm:144,offset:0,parts:[[0,'rooftop',.35],[2,'festival',.82],[10,'festival',1],[16,'rooftop',.45]]},
 'unwelcome-school':{bpm:180,offset:.21905,parts:[[0,'campus',.35],[8,'rooftop',.60],[24,'festival',.95],[38,'seaside',.30],[48,'campus',.65],[72,'festival',1],[86,'rooftop',.25]]},
 'colorful-mess':{bpm:172.031,offset:.12521,parts:[[0,'campus',.35],[8,'rooftop',.6],[24,'festival',.9],[48,'festival',1],[64,'seaside',.35],[72,'festival',.95],[80,'rooftop',.35]]},
 'ba-unwelcome-school':{bpm:180,offset:0,parts:[[0,'campus',.35],[8,'rooftop',.65],[24,'festival',.95],[38,'seaside',.35],[48,'campus',.65],[72,'festival',1],[86,'rooftop',.3]]},
 'ba-usagi-flap':{bpm:170,offset:0,parts:[[0,'seaside',.35],[8,'campus',.65],[24,'festival',.85],[40,'rooftop',.45],[48,'campus',.7],[64,'festival',.95],[80,'seaside',.35]]},
 'ba-re-aoharu':{bpm:180,offset:0,parts:[[0,'rooftop',.25],[16,'campus',.55],[32,'festival',.8],[48,'seaside',.4],[64,'festival',.9],[88,'rooftop',.3]]},
 'ba-operation-dotabata':{bpm:140,offset:0,parts:[[0,'campus',.55],[8,'festival',.8],[24,'rooftop',.6],[32,'festival',.95],[48,'campus',.65],[60,'festival',1]]},
 ...arrangedStages,
});
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
export function stageState(time,trackId='morning',chart=null){
 if(chart?.scenes?.length){
  const state=withEffects(sceneFrame(chart.scenes,time),time,chart.effects);
  const beat=chart.beat,phase=((time/beat)%1+1)%1;
  return {...state,energy:.6,beat,pulse:Math.exp(-phase*9)*.6,name:state.toImage?'自定义图片':STAGE_PALETTES[state.to].name};
 }
 const score=STAGE_SCORES[trackId]??STAGE_SCORES.morning,beat=60/score.bpm,t=Math.max(0,time-score.offset),bar=t/(beat*4);let index=0;
 for(let i=1;i<score.parts.length;i++)if(bar>=score.parts[i][0])index=i;
 const current=score.parts[index],previous=score.parts[Math.max(0,index-1)],mix=index?smooth((t-current[0]*4*beat)/(4*beat)):1,energy=previous[2]+(current[2]-previous[2])*mix,phase=((t/beat)%1+1)%1;
 return {from:previous[1],to:current[1],mix,energy,beat,pulse:Math.exp(-phase*9)*energy,name:STAGE_PALETTES[current[1]].name};
}
