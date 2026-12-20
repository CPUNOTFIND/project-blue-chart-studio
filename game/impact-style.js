// Effect timings are visual only: no input window, score or music clock changes.
export const IMPACT_LIMITS=Object.freeze({impacts:20,desktopParticles:192,mobileParticles:72,desktopFlights:14,mobileFlights:10});
export const LANE_LIGHT=Object.freeze(['#64e4ff','#ffa6d8']);
export function impactKind(note,tail=false){
 if(note.fxRegrab)return 'regrab';
 if(note.type==='gear')return 'dodge';
 if(note.type==='heal')return 'heal';
 if(note.type==='burst')return note.burstEnd?'finish':'burst';
 if(note.type==='dual')return 'dual';
 if(note.type==='hammer')return 'hammer';
 if(note.end)return tail?'release':'latch';
 return note.autoHold?'assist':'tap';
}
export function impactProfile(note,grade,tail=false,{level='normal',reduced=false,mobile=false}={}){
 const kind=impactKind(note,tail),quiet=grade==='miss'||level==='off'||reduced,soft=level==='soft';
 const heavy=['hammer','dual','finish','release'].includes(kind)||note.accent;
 const count=kind==='dodge'?0:kind==='heal'?12:kind==='assist'?8:heavy?24:16;
 return {kind,quiet,soft,mobile,color:kind==='heal'?'#87f2c3':kind==='finish'?'#b9bcff':LANE_LIGHT[kind==='dodge'?1-note.lane:note.lane],
  intensity:(grade==='perfect'?1.32:grade==='great'?1.1:.86)*(soft?.56:1),
  life:kind==='finish'?.42:kind==='heal'?.42:kind==='dodge'?.27:heavy?.34:.29,
  radius:kind==='finish'?112:heavy?96:kind==='assist'?60:kind==='latch'||kind==='regrab'?76:88,
  particles:quiet?0:Math.round(count*(mobile?.42:soft?.45:1)),
  shake:quiet||soft||kind==='heal'||kind==='dodge'||kind==='regrab'?0:kind==='finish'?8:kind==='burst'?4.2:heavy?4:kind==='assist'?1.6:2.6};
}
export function impactEnvelope(age,life){const p=Math.max(0,Math.min(1,age/life));return {p,alpha:(1-p)**1.25,core:1-Math.max(0,Math.min(1,(age-.025)/.075)),ring:1-(1-p)**3};}
export function impactOrigin(note){return note.type==='hammer'&&note.visualImpact?{x:note.visualImpact.x,y:note.visualImpact.y}:{x:0,y:0};}
export function visualLane(note){return note.type==='gear'?1-note.lane:note.lane;}
export function impactLabelLane(note){return note.type==='burst'?0:visualLane(note);}
export function contactBounds(note){return note.type==='burst'?{x:-52,y:-87,w:184,h:174}:{x:-46,y:-72,w:158,h:144};}
