import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,sceneAt,runtimeChart,sanitizeProject} from '../model.js';
import {stageState} from '../../game/stage-direction.js';
import {validateEffects} from '../../game/stage-events.js';
import {newer,validateRelease,fetchZip} from '../update.mjs';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';

const shade={kind:'shade',id:'a',time:1,amount:80,duration:1};
const white={kind:'white',id:'b',time:2,amount:60,duration:.3};
test('independent vignette survives cuts, flash and seeks in game and preview',()=>{
 const src=newProject();
 src.scenes.push({id:'s',scene:'rooftop',time:2,mode:'cut',transition:0});
 src.effects=[{...shade,id:'d',time:4,duration:0,amount:0},white,shade,{...white,id:'c',kind:'black',time:3}];
 const p=sanitizeProject(JSON.parse(JSON.stringify(src))),chart=runtimeChart(p);
 for(const [t,depth,flash] of [[3,.8,.6],[1.5,.4,0],[2,.8,.6],[2.4,.8,0],[4,0,0],[.2,0,0]]){
  const game=stageState(t,'morning',chart),preview=sceneAt(p,t);
  assert.equal(game.vignette,depth);assert.equal(game.flash,flash);
  assert.equal(preview.vignette,game.vignette);assert.equal(preview.flash,game.flash);
  if(flash)assert.equal(preview.tint,t===2?'#fff':'#000');
 }
 delete src.effects;src.scenes[0].vignette=64;
 assert.equal(sceneAt(sanitizeProject(src),.8).vignette,.64);
});
test('no competing flashes, invalid durations or coercion',()=>{
 assert.throws(()=>validateEffects([white,{...white,id:'j',kind:'black'}]));
 for(const update of [{amount:101},{duration:-1},{time:'1'},{id:''},{kind:'red'}])
  assert.throws(()=>validateEffects([{...shade,...update}]));
});
test('updater only accepts newer stable versions and pinned release URLs, rejects corrupt bytes',async()=>{
 assert.equal(newer('0.10.0','0.9.9'),true);
 for(const v of ['0.8.0','0.7.0','../1.2.0','1.2.0-rc'])assert.equal(newer(v,'0.8.0'),false);
 const meta=validateRelease({version:'0.9.0',size:3,sha256:'f'.repeat(64),url:'https://example.invalid/'});
 assert.equal(meta.url,'https://github.com/CPUNOTFIND/project-blue-chart-studio/releases/download/v0.9.0/project-blue-chart-studio-v0.9.0.zip');
 const tmp=await mkdtemp(path.join(tmpdir(),'studio-test-'));
 try{await assert.rejects(fetchZip(meta,path.join(tmp,'probe.zip'),new AbortController().signal,async()=>new Response('abc')),/校验失败/);}
 finally{await rm(tmp,{recursive:true,force:true});}
});
