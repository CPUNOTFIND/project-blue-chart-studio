// Shiroko's approved eight-pose run is the common animation-time reference.
// Values are logical seconds; only the character clock applies the speed once.
export const CHARACTER_SPEED=.65;
export const SHIROKO_RUN_TIMES=Object.freeze([.060,.045,.045,.070,.060,.045,.045,.070]);
export const RUN_CYCLE=SHIROKO_RUN_TIMES.reduce((sum,t)=>sum+t,0);
export const RUN_STEP_TIMES=Object.freeze([.080,.060,.080,.080,.060,.080]);
// Both rows contain a complete six-pose gait, rather than half a gait each.
export const MOVEMENT_RUN_CYCLE=RUN_CYCLE*2;
export const PUNCH_FRAME_TIMES=Object.freeze([.070,.035,.055,.065]);
export const PUNCH_TIMES=Object.freeze({contactEnd:.105,end:.225});
export const AIR_GRIP_CYCLE=.8;
