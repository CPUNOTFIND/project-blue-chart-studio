import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,runtimeChart,sanitizeProject,sceneAt,FADES} from '../model.js';
import {stageState} from '../../game/stage-direction.js';
import {validBackdrop} from '../../game/scene-fx.js';
test('packaged images retain studio vignette values through cuts and fades',()=>{
 const p=newProject();
 p.scenes=[100,0,35,undefined,100].map((vignette,i)=>({
  time:i*2,scene:'campus',image:'data:image/png;base64,AAAA',
  vignette,mode:i===2?'smooth':'cut',transition:1
 }));
 const chart={scenes:p.scenes.map((s,i)=>({...s,image:'assets/pv/frame00'+i+'.webp'}))};
 for(const t of [0,1.999,2,3,4,4.25,4.5,5,6,7,8]){
  assert.equal(stageState(t,'ba-re-aoharu',chart).vignette,sceneAt(p,t).vignette);
 }
});
test('background size boundary, extensions and vignette validation',()=>{
 const uri=n=>'data:image/jpeg;base64,'+Buffer.alloc(n).toString('base64');
 assert.equal(validBackdrop(uri(199999)),true);
 assert.equal(validBackdrop(uri(200000)),false);
 assert.equal(validBackdrop('data:image/svg+xml;base64,AAAA'),false);
 const p=newProject();p.scenes[0].vignette=101;assert.throws(()=>sanitizeProject(p));
});
test('custom art survives round trip and transitions match game including countdown',()=>{
 for(const mode of Object.keys(FADES)){
  const p=newProject();p.scenes[0].image='data:image/png;base64,AAAA';
  p.scenes.push({id:'b',time:2,mode,transition:2,scene:'campus',vignette:80});
  const q=sanitizeProject(JSON.parse(JSON.stringify(p))),chart=runtimeChart(q);
  for(const t of [-2,0,2,2.5,3,3.5,4,5]){
   const a=sceneAt(q,t),b=stageState(t,'',chart);
   for(const prop of ['fromImage','toImage','mix','vignette','flash','scale'])assert.equal(a[prop],b[prop],mode+' '+prop);
   assert.ok(a.mix>=0&&a.mix<=1);
  }
  assert.equal(sceneAt(q,5).vignette,.8);assert.equal(sceneAt(q,-2).toImage,p.scenes[0].image);
 }
});
