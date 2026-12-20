import {noteTravel} from './song-tuning.js';
export const TIER_ORDER=Object.freeze({failed:0,clear:1,fullcombo:2,fullperfect:3});
export const TIER_LABEL=Object.freeze({failed:'TRY AGAIN',clear:'CLEAR',fullcombo:'FULL COMBO',fullperfect:'FULL PERFECT'});
export function completionTier(result){
 if(!result?.cleared)return 'failed';
 const total=['perfect','great','good','miss'].reduce((sum,k)=>sum+(Number(result[k])||0),0),complete=!Number.isFinite(result.units)||total===result.units;
 if(!complete||!total||result.miss!==0)return 'clear';
 return result.great===0&&result.good===0&&result.perfect===total?'fullperfect':'fullcombo';
}
export function awardFor(save,track,difficulty){const key=`${track}:${difficulty}`,stored=save.awards?.[key]?.tier,legacy=completionTier(save.best?.[key]);return TIER_ORDER[stored]>TIER_ORDER[legacy]?stored:legacy;}
export function entryDelay(chart,settings){const first=chart.notes[0]?.time??0,travel=noteTravel(settings.speed);return Math.max(3,travel+.4+Math.max(0,settings.visualOffset/1000)-first);}
export const COUNTDOWN_SECONDS=3;
export function entryState(time){const ready=time < -COUNTDOWN_SECONDS,count=Math.ceil(-time),phase=time<0?(time+COUNTDOWN_SECONDS)-Math.floor(time+COUNTDOWN_SECONDS):Math.min(1,time/.38);return {visible:time<.38,label:ready?'READY':time>=0?'GO!':String(Math.max(1,count)),detail:ready?'深呼吸，准备出发。':time>=0?'出发！':'跟着提示，准备出发。',phase,progress:1-phase};}
export function countdownCues(end,now){return [3,2,1,0].map(count=>({count,id:count?'count-tick':'count-go',when:end-count})).filter(c=>c.when>=now-.04).map(c=>({...c,when:Math.max(now,c.when)}));}
export class StageMotionClock{
 constructor(){this.reset(0,0);}
 reset(now,song){this.value=0;this.sync(now,song);}
 sync(now,song){this.wall=now;this.song=song;}
 update(now,song,transport,pace=0){if(['playing','resuming','intro'].includes(transport))this.value+=Math.max(0,now-this.wall);else if(transport==='celebrating')this.value+=Math.max(0,now-this.wall)*pace;else if(transport==='defeating')this.value+=Math.max(0,song-this.song);this.sync(now,song);return this.value;}
}
export function canJudgeTime(time,settings){return time>=Math.min(0,settings.inputOffset/1000);}
export class CompletionSequence{
 constructor(tier,voiceDuration=0){this.tier=tier;this.age=0;this.runOut=tier==='failed'?0:.72;this.voiceAt=this.runOut+.36;this.awardSent=false;this.voiceSent=false;this.coverAt=tier==='failed'?0:Math.max(this.runOut+3.1,this.voiceAt+voiceDuration+.25);this.switchAt=this.coverAt+.38;this.duration=this.switchAt+.48;this.switched=false;}
 advance(dt){this.age+=Math.max(0,dt);const reveal=!this.switched&&this.age>=this.switchAt,award=!this.awardSent&&this.tier!=='failed'&&this.age>=this.runOut&&this.age<this.switchAt,voice=!this.voiceSent&&this.tier!=='failed'&&this.age>=this.voiceAt&&this.age<this.switchAt;if(reveal)this.switched=true;if(voice)this.voiceSent=true;if(award)this.awardSent=true;return {reveal,award,voice,done:this.age>=this.duration,cover:Math.min(1,Math.max(0,(this.age-this.coverAt)/.38)),uncover:Math.min(1,Math.max(0,(this.age-this.switchAt)/.48))};}
}
export function completionPace(age,runOut=.72){return runOut>0?(1-Math.max(0,Math.min(1,age/runOut)))**2:0;}
export function completionPose(age,quiet=false,stageHeight=192){
 if(quiet)return {h:stageHeight-8,cx:338,feet:520,frame:2,lean:0,bounce:0};
 const enter=Math.min(1,Math.max(0,age/.38)),p=enter*enter*(3-2*enter),loop=Math.max(0,age-.38)%2.4;
 // Full painted poses: greeting, blink, small cheer, greeting. Never split limbs.
 const frame=age<.18?0:loop<.86?2:loop<1.06?1:loop<1.7?4:2;
 return {h:150+(stageHeight-150)*p,cx:338+6*p,feet:520,frame,lean:Math.sin(age*3.8)*.018*p,bounce:Math.sin(enter*Math.PI)*7+Math.max(0,Math.sin(loop*2.6))*3};
}
