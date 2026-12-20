import {HOLD} from './hold.js';
import {lateWindow} from './tap-timing.js';
export const CONTACT_DAMAGE=10;
export function hasContact(note){return !['heal','burst','gear'].includes(note.type);}
// Collision is behind the input line and after the complete late hit window.
export function contactTime(note){return note.time+Math.max(.20,(note.end?HOLD.good:lateWindow(note))+.025);}
export function lingeringMiss(note){return Boolean(note.missedHead&&!note.collisionProcessed&&hasContact(note));}
