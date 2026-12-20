export const SPEED_MIN=1,SPEED_MAX=15;
// Continue the original travel curve at 9 with the same slope, always positive.
export function noteTravel(speed){return speed<=9?2.8-(speed-1)*.22:1.04/(1+(speed-9)*.22/1.04);}
export function parseNoteSpeed(value){
 if(value===null||value===undefined||String(value).trim()==='')return null;
 const number=Number(value);return Number.isFinite(number)?Math.round(Math.max(SPEED_MIN,Math.min(SPEED_MAX,number))*100)/100:null;
}
export function noteSpeedText(value){return (parseNoteSpeed(value)??5).toFixed(2).replace(/0$/,'');}
export function offsetText(value){return `${value>0?'+':''}${value} ms`;}
