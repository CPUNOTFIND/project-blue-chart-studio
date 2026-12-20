const clamp=x=>Math.max(0,Math.min(1,x));
export function holdVisualState(note,time,{judgeTime=time,beat=.5,reduced=false}={}){
 const active=note.status==='holding',grace=active&&note.releasedAt!=null&&!note.tailReady,progress=clamp((judgeTime-note.time)/Math.max(.001,note.end-note.time));
 return {active,grace,locked:active&&!grace,progress,remaining:Math.max(0,note.end-judgeTime),energy:active&&!grace?(reduced?.75:.75+Math.sin(time/beat*Math.PI*2)*.15):.35,latch:Math.max(0,1-Math.max(0,time-(note.visualTapTime??-Infinity))/.12),regrab:Math.max(0,1-Math.max(0,time-(note.regrabbedAt??-Infinity))/.16),hint:grace?'重接':note.tailReady?'收尾':'保持'};
}
