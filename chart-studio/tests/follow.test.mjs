import test from 'node:test';
import assert from 'node:assert/strict';
import {Timeline} from '../timeline.js';

test('continuous follow and return from a manual scrub',()=>{
 const track=Object.assign(Object.create(Timeline.prototype),{api:{project:()=>({leadIn:3})},w:972,left:-3,scale:100});
 for(let i=0;i<1200;i++){
  const prev=track.left,t=i/60-3;
  track.follow(t,1/60);
  assert.ok(track.left>=prev&&track.left-prev<.017);
  assert.ok(track.x(t)<=469);
 }
 track.drag={kind:'seek'};
 const left=track.left;
 track.follow(left+8,1/60);
 assert.equal(track.left,left);
 track.drag=null;
 track.follow(left+8,1/60);
 assert.ok(track.left-left<.55);
 track.follow(-3);
 assert.equal(track.left,-3);
});
