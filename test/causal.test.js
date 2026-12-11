import test from 'node:test';
import assert from 'node:assert/strict';
import { demo, Recorder, newId, verify } from '../src/index.js';
import { causalGraph } from '../src/causal.js';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { renderReport } from '../src/report.js';

test('graph links lifecycle and explicit retries without adjacency edges',()=>{
 const g=causalGraph(demo().events());
 assert.equal(g.edges.filter(e=>e.kind==='tool_lifecycle').length,4);
 assert.equal(g.edges.filter(e=>e.kind==='retry_of').length,3);
 assert.deepEqual(g.edges.filter(e=>e.kind==='retry_of').map(e=>[e.from,e.to]),[[3,6],[7,10],[11,14]]);
 assert.ok(g.edges.every(e=>e.from<e.to));
 assert.equal(g.families[0].attempts.length,4);
 assert.equal(g.families[0].branching,false);
});
test('hypotheses provide alternatives and missing evidence, never proven cause',()=>{
 const g=causalGraph(demo().events());assert.equal(g.hypotheses.length,1);
 assert.equal(g.hypotheses[0].status,'plausible_not_proven');
 assert.equal(g.hypotheses[0].alternatives.length,2);
 assert.ok(g.hypotheses[0].alternatives.every(x=>x.status==='not_assessable'&&x.missing));
 assert.ok(g.gaps.some(x=>x.kind==='unscoped_context'));
});
test('branching retries remain siblings, not a linear chain',()=>{
 const r=new Recorder({enabled:true}),group=newId(),root=newId();let ms=0;
 const record=(t,d)=>r.record(t,d,++ms);
 const start=(call,retryOf)=>record('tool.start',{call,group,operation:'test',retryOf});
 const end=call=>record('tool.end',{call,outcome:'error',error:'dependency'});
 start(root,null);end(root);const a=newId(),b=newId();start(a,root);start(b,root);end(b);end(a);
 const g=causalGraph(r.events());assert.equal(g.families[0].branching,true);
 assert.deepEqual(g.families[0].attempts.map(c=>c.parent),[null,2,2]);assert.equal(g.hypotheses.length,0);
});
test('incomplete capture preserves open attempt and unknown outcome',()=>{
 const g=causalGraph(demo('incomplete').events());assert.equal(g.integrity.complete,false);
 assert.equal(g.families[0].attempts.at(-1).outcome,'unknown');assert.equal(g.families[0].attempts.at(-1).end,null);
 assert.ok(g.gaps.some(x=>x.kind==='incomplete_capture'));
});
test('recovery is not proof of root cause or stall',()=>{
 const g=causalGraph(demo('recovery').events());assert.equal(g.hypotheses.length,0);assert.equal(g.families[0].attempts.at(-1).outcome,'ok');
});
test('graph validates trusted head and rejects tampering',()=>{
 const es=demo().events();assert.equal(causalGraph(es,{expectedHead:verify(es).head}).integrity.anchor,'matched');
 assert.throws(()=>causalGraph(es,{expectedHead:'0'.repeat(64)}));es[2].data.error='unknown';assert.throws(()=>causalGraph(es));
});
test('unrelated calls with identical group remain unrelated',()=>{
 const r=new Recorder({enabled:true}),group=newId();let ms=0;
 for(let i=0;i<3;i++){const call=newId();r.record('tool.start',{call,group,operation:'test',retryOf:null},++ms);r.record('tool.end',{call,outcome:'error',error:'dependency'},++ms);}
 const g=causalGraph(r.events());assert.equal(g.families.length,0);assert.equal(g.edges.length,3);assert.equal(g.hypotheses.length,0);
});
test('CLI graph is read-only and returns valid JSON',()=>{
 const path='examples/demo/incident.jsonl',before=readFileSync(path);
 const p=spawnSync(process.execPath,['bin/afr.js','graph',path],{encoding:'utf8'});assert.equal(p.status,0,p.stderr);assert.equal(JSON.parse(p.stdout).edges.length,7);assert.deepEqual(readFileSync(path),before);
});
test('HTML report includes causal evidence and limitations',()=>{
 const html=renderReport(demo().events());assert.match(html,/afr.causal\/1/);assert.match(html,/Causal evidence/);assert.match(html,/plausible_not_proven/);
});
