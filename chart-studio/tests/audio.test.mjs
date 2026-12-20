import test from 'node:test';
import assert from 'node:assert/strict';
import {Transport} from '../audio.js';
function setup(){const starts=[],ctx={currentTime:10,state:'running',resume:async()=>{},createGain:()=>({gain:{value:0},connect(){return this;},disconnect(){}}),createBufferSource:()=>({playbackRate:{},connect(){return this;},start(...a){starts.push(a);},stop(){},disconnect(){}})};const t=new Transport();t.ctx=ctx;t.buffers.set('a',{duration:20});t.buffers.set('b',{duration:20});return {t,ctx,starts};}
test('negative preparation schedules music at audio zero using one clock',async()=>{const {t,ctx,starts}=setup();t.position=-3;await t.play([{id:'a',offset:0,gain:1},{id:'b',offset:1,gain:1}]);assert.deepEqual(starts,[[13.025,0],[14.025,0]]);ctx.currentTime=12.025;assert.ok(Math.abs(t.time+1)<1e-9);});
test('seek while playing restarts stems at matching sample positions, solo excludes other tracks',async()=>{const {t,ctx,starts}=setup();await t.play([{id:'a',offset:0,gain:1},{id:'b',offset:2,gain:1,solo:true}]);assert.equal(starts.length,1);t.seek(8);await new Promise(r=>setTimeout(r,0));assert.deepEqual(starts.at(-1),[10.025,6]);ctx.currentTime=11.025;t.pause();assert.ok(Math.abs(t.time-9)<1e-8);});
test('scrubbing coalesces rapid changes, retaining negative lead, speed and stem offsets',async()=>{
 const {t,starts}=setup();
 t.rate=.5;
 await t.play([{id:'a',offset:0,gain:1},{id:'b',offset:1,gain:.7}]);
 for(let i=0;i<100;i++)t.scrub(i/10);
 assert.equal(t.playing,false);assert.equal(starts.length,2);
 t.scrub(-1);await t.endScrub();await t.endScrub();
 assert.equal(starts.length,4);assert.equal(t.playing,true);
 assert.deepEqual(starts.slice(2),[[12.004,0],[14.004,0]]);
 t.pause();t.scrub(5);await t.endScrub();assert.equal(t.playing,false);assert.equal(t.time,5);assert.equal(starts.length,4);
});
test('chart-only edits leave the running source intact, mix changes refresh it',async()=>{
 const {t,starts}=setup(),tracks=[{id:'a',offset:0,gain:1}];
 await t.play(tracks);t.refresh(structuredClone(tracks));assert.equal(starts.length,1);
 tracks[0].offset=-.4;t.refresh(tracks);assert.equal(starts.length,2);assert.equal(starts[1][1],.4);
});
test('metronome schedules against the audio origin and cancels future beats on drag',async()=>{
 const {t,ctx}=setup();
 let at,cancelled=false;
 ctx.createOscillator=()=>({frequency:{},connect(){return this;},start(value){at=value;},stop(value){if(value===undefined)cancelled=true;},disconnect(){}});
 ctx.createGain=()=>({gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){return this;},disconnect(){}});
 t.rate=.5;t.position=3;
 await t.play([]);t.tick(true,3.25);assert.equal(at,10.525);
 t.beginScrub();assert.equal(cancelled,true);assert.equal(t.ticks.size,0);
});
