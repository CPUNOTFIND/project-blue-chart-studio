// Visual lifetime is independent of judgment/contact lifetime. These fields
// never reopen an input window or participate in Session scoring or damage.
export const NOTE_EXIT_MARGIN=200;
export function missedTarget(note){
 if(note.type==='burst')return note.status==='done'&&(note.hits??0)<note.target;
 return Boolean(note.missedHead&&!note.headHit);
}
export function shouldDrawNote(note){return !note.visualExited&&(note.status!=='done'||note.type==='gear'||missedTarget(note));}
export function noteTrackX(note,visual,pixels,judgeX=412){
 if(note.type==='burst'&&visual>=note.time)return judgeX+94-Math.max(0,visual-note.until)*pixels;
 return judgeX+(note.type==='burst'?94:0)+(note.time-visual)*pixels;
}
export function noteExitLookback(span,judgeX,pixels){return Math.max(.8,span)+(judgeX+94+NOTE_EXIT_MARGIN)/Math.max(1,pixels);}
export function markNoteExit(note,rightEdge){if(rightEdge < -NOTE_EXIT_MARGIN)note.visualExited=true;return Boolean(note.visualExited);}
export const hammerPassedLeft=orbit=>orbit.theta>=Math.PI;
