import {RUN_STEP_TIMES,RUN_CYCLE,PUNCH_TIMES} from './animation-timing.js';
export const STRIDE_TIMES=RUN_STEP_TIMES;
export const STRIDE_CYCLE=RUN_CYCLE;
export function stridePhase(clock=0){let t=Math.max(0,clock)%STRIDE_CYCLE;for(let i=0;i<STRIDE_TIMES.length;i++){if(t<STRIDE_TIMES[i])return i;t-=STRIDE_TIMES[i];}return 0;}
export function strideSprite(clock,action,age){const phase=stridePhase(clock),bank=action==='punch'?(age<PUNCH_TIMES.contactEnd?1:age<PUNCH_TIMES.end?2:0):0;return {phase,bank,index:bank*6+phase};}
