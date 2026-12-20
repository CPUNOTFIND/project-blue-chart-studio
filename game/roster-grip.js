// The clock already advances at the fixed character speed (0.65).
import {AIR_GRIP_CYCLE} from './animation-timing.js';
// Suspended legs drift together; these frames are not a second run cycle.
export const GLIDE_DURATIONS=Object.freeze([.26,.24,.30,.26,.24,.30]);
const glideOrder=[0,1,2,3,2,1],legacyOrder=[14,15,16,17,16,15];
export function rosterGripFrameAt(clock,relaxed=false,animate=true){
 if(!animate)return relaxed?0:14;
 if(!relaxed)return legacyOrder[Math.floor(Math.max(0,clock)/(AIR_GRIP_CYCLE/legacyOrder.length))%legacyOrder.length];
 let time=Math.max(0,clock)%GLIDE_DURATIONS.reduce((sum,d)=>sum+d,0);
 for(let i=0;i<GLIDE_DURATIONS.length;i++){if(time<GLIDE_DURATIONS[i])return glideOrder[i];time-=GLIDE_DURATIONS[i];}
 return 0;
}
