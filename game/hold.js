// Holds tolerate acquisition and small finger slips; tap timing stays unchanged.
export const HOLD=Object.freeze({perfect:.060,great:.110,good:.180,tailGrace:.200,regrab:.240,maxGap:.600});
// A slip is recoverable for 240ms; repeatedly tapping cannot replace a hold.
export const holdGapBudget=note=>Math.max(HOLD.regrab,Math.min(HOLD.maxGap,(note.end-note.time)*.25));
export const canRegrabHold=(note,time)=>note.releasedAt!==null&&time-note.releasedAt<=HOLD.regrab+1e-9&&note.gapUsed+Math.max(0,time-note.releasedAt)<=holdGapBudget(note)+1e-9;
