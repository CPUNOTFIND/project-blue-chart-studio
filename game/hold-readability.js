import {drawGlow} from './impact-renderer.js';

// Compact attached beats leave the two outside rails visible even in dense runs.
export const HOLD_BEAT=Object.freeze({size:96,rail:57});
export function holdBeatPulse(note,time,options={}){
 if(options.react===false||options.reduced||options.level==='off')return 0;
 const until=note.time-time;
 return until>=0&&until<.24?(1-until/.24)*(options.level==='soft'?.45:1):0;
}
export function drawHoldGuide(c,from,to,y,lane,state,options={}){
 if(to-from<12)return;
 const col=lane?'#f7abd1':'#72dff0';
 c.save();c.lineCap='round';c.globalAlpha*=state.active?.26:.2;
 for(const side of [-1,1]){
  const gy=y+side*HOLD_BEAT.rail;
  c.beginPath();c.moveTo(from+9,gy);c.lineTo(to,gy);
  c.strokeStyle=state.grace?'#f2c29f':col;c.lineWidth=1.5;c.stroke();
 }
 c.restore();
}
export function drawHoldBeatBadge(c,n,time,options={}){
 const col=n.lane?'#f7abd1':'#72dff0',pulse=holdBeatPulse(n,time,options);
 if(pulse>0&&!options.lowCost)drawGlow(c,col,0,0,53,pulse*.25);
 c.save();c.lineCap='round';c.lineJoin='round';
 // A single small beat mark replaces the conspicuous rail clamps.
 const y=-HOLD_BEAT.size/2-2;
 c.beginPath();c.moveTo(-5,y);c.lineTo(0,y-5);c.lineTo(5,y);c.lineTo(0,y+5);c.closePath();
 c.globalAlpha*=.85;c.fillStyle=pulse>.5?'#fffdf0':'#ffe9b0';c.strokeStyle='#6a95a6';c.lineWidth=1.5;c.fill();c.stroke();c.restore();
}
