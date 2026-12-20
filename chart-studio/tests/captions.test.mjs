import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,runtimeChart,sanitizeProject} from '../model.js';
import {caption} from '../../game/chart-captions.js';
test('stage text round-trip and legacy metadata',()=>{
 const p=newProject();delete p.captions;
 p.metadata.description='仅供编辑';
 assert.deepEqual(sanitizeProject(p).captions,[]);
 p.captions=[{...caption('光',10,'impact'),id:'intro',x:30,size:55}];
 const c=runtimeChart(sanitizeProject(JSON.parse(JSON.stringify(p))));
 assert.deepEqual(c.captions,p.captions);
 p.captions[0].x=110;
 assert.throws(()=>sanitizeProject(p));
 assert.equal(c.captions[0].x,30);
});
