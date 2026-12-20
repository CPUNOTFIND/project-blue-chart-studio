import {WINDOWS} from './core.js';
export const TAP_LATE=Object.freeze({perfect:.060,great:.115,good:.175});
export const isOrdinaryTap=n=>!n.end&&(!n.type||n.type==='tap');
// Laser-linked ends are two independent taps; the link is presentation only.
export const usesTapJudgment=n=>isOrdinaryTap(n)||!n.end&&n.type==='dual';
export function tapJudgment(delta,bonus=0,skill={},windows=delta>=0?TAP_LATE:WINDOWS){
 const d=Math.abs(delta),extra=bonus===true?.008:Number(bonus);
 if(d<=windows.perfect+extra+1e-9)return 'perfect';
 if(d<=windows.great+(skill.greatBonus??0)+1e-9)return 'great';
 return d<=windows.good+(skill.goodBonus??0)+1e-9?'good':'miss';
}
export function lateWindow(note){return usesTapJudgment(note)?TAP_LATE.good:WINDOWS.good;}
export function acceptsTapTime(note,delta,extra=0){return delta>=-WINDOWS.good-extra-1e-9&&delta<=lateWindow(note)+extra+1e-9;}
