import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,sanitizeProject,runtimeChart,sceneAt} from '../model.js';

test('音色按键覆盖全曲，双押两端一致，旧工程沿用标准音色',()=>{
 const p=newProject();
 p.notes=[{time:1,lane:0,type:'tap'},{time:2,lane:0,type:'dual',voice:'block'}];
 delete p.hitVoice;delete p.hitVolume;
 assert.equal(runtimeChart(sanitizeProject(p)).notes[0].voice,'pad');
 p.hitVoice='pulse';p.hitVolume=0;
 const chart=runtimeChart(sanitizeProject(p));
 assert.equal(chart.hitVolume,0);
 assert.deepEqual(chart.notes.map(n=>n.voice),['pulse','block','block']);
 assert.deepEqual(chart.notes.map(n=>n.skin),['pulse','block','block']);
 p.notes[0].voice='invalid';assert.throws(()=>sanitizeProject(p));
});
test('三种背景过渡与零秒切换，导出不覆盖原时长',()=>{
 const p=newProject(),s={id:'test',scene:'festival',time:3,transition:4};
 p.scenes.push(s);
 assert.equal(sceneAt(p,4).mix,.15625);
 s.mode='linear';assert.equal(sceneAt(p,4).mix,.25);
 s.mode='cut';assert.equal(sceneAt(p,3).mix,1);
 assert.equal(runtimeChart(p).scenes[1].transition,0);
 assert.equal(s.transition,4);
 s.mode='smooth';s.transition=0;assert.equal(sceneAt(p,3).mix,1);
 s.mode='invalid';assert.throws(()=>sanitizeProject(p));
});

test('zero-time scene is stable throughout lead-in, export and later fades',async()=>{
 const {initialScene,setInitialScene}=await import('../model.js');
 const {stageState}=await import('../../game/stage-direction.js');
 const p=newProject();
 p.scenes.push({id:'end',time:4,scene:'aquarium',transition:2,mode:'linear'});
 setInitialScene(p,'lantern');
 const q=JSON.parse(JSON.stringify(p)), c=runtimeChart(q);
 assert.equal(initialScene(q),'lantern');
 for(const time of [-3,0,1,5,9,0]){
  const a=sceneAt(q,time),b=stageState(time,'example',c);
  assert.deepEqual([a.from,a.to,a.mix],[b.from,b.to,b.mix]);
  assert.equal(a.to,time<4?'lantern':'aquarium');
 }
 assert.equal(sceneAt(q,5).mix,.5);
 q.scenes.shift();assert.equal(initialScene(q),'campus');
 setInitialScene(q,'aquarium');assert.equal(q.scenes.length,2);
});
