import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync,readFileSync,chmodSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {load} from '../src/index.js';
import {loadSwarm} from '../src/swarm.js';
import {loadRegressionTrace} from '../src/regression.js';
const fixtures=['examples/demo/incident.jsonl','examples/swarm/incident.jsonl'];
for(const [i,fixture] of fixtures.entries()){
  const loader=i===0?load:loadSwarm;
  for(const [name,mutate] of [
    ['duplicate field',s=>s.replace('"v":'+(i+1),'"v":999,"v":'+(i+1))],
    ['BOM',s=>'\ufeff'+s],
    ['ambiguous whitespace',s=>s.replace('{','{ ')],
  ])test(`RC protocol ${i+1} rejects ${name} consistently`,()=>{
    const dir=mkdtempSync(join(tmpdir(),'afr-rc-'));
    try {const p=join(dir,'trace.jsonl');writeFileSync(p,mutate(readFileSync(fixture,'utf8')));assert.throws(()=>loader(p));assert.throws(()=>loadRegressionTrace(p));const r=spawnSync(process.execPath,['bin/afr.js',i?'swarm-verify':'verify',p],{encoding:'utf8'});assert.equal(r.status,1);}
    finally {rmSync(dir,{recursive:true,force:true});}
  });
}
test('RC version is consistent with package metadata',()=>{const p=JSON.parse(readFileSync('package.json'));const r=spawnSync(process.execPath,['bin/afr.js','--version'],{encoding:'utf8'});assert.equal(r.status,0);assert.equal(r.stdout.trim(),p.version);});
test('RC real instrumented computation records failure and verified recovery',()=>{
  const dir=mkdtempSync(join(tmpdir(),'afr-real-'));
  try{const p=join(dir,'mission.jsonl');const r=spawnSync(process.execPath,['examples/instrumented.js',p],{encoding:'utf8'});assert.equal(r.status,0,r.stderr);const es=load(p);assert.deepEqual(es.filter(e=>e.type==='tool.end').map(e=>e.data.outcome),['error','ok']);assert.equal(es.at(-1).data.outcome,'completed');assert.equal(es.filter(e=>e.type==='checkpoint')[0].data.verification,'observed');assert.equal(es.filter(e=>e.type==='tool.start')[1].data.retryOf,es.filter(e=>e.type==='tool.start')[0].data.call);}
  finally{rmSync(dir,{recursive:true,force:true});}
});

// npm wrappers emulate output format differences without requiring a specific npm release.
function smokeWithNpm(body){
  const dir=mkdtempSync(join(tmpdir(),'afr-npm-wrapper-'));
  try {
    const npm=join(dir,'npm');writeFileSync(npm,'#!/bin/bash\nset -eu\n'+body+'\n');chmodSync(npm,0o700);
    return spawnSync('bash',['test/package-smoke.sh'],{encoding:'utf8',env:{...process.env,PATH:dir+':'+process.env.PATH},timeout:60000});
  } finally {rmSync(dir,{recursive:true,force:true});}
}
test('RC package smoke rejects success without a tarball',()=>{
  const r=smokeWithNpm('echo "{}"');assert.equal(r.status,1);assert.match(r.stderr,/expected exactly one tarball, found 0/);
});
test('RC package smoke rejects multiple tarballs',()=>{
  const r=smokeWithNpm('while [[ "$1" != --pack-destination ]]; do shift; done; touch "$2/a.tgz" "$2/b.tgz"');assert.equal(r.status,1);assert.match(r.stderr,/expected exactly one tarball, found 2/);
});
test('RC package smoke ignores arbitrary npm stdout and checks real unpacked distribution',()=>{
  const real=spawnSync('bash',['-c','command -v npm'],{encoding:'utf8'}).stdout.trim();assert.ok(real);
  const r=smokeWithNpm('"'+real.replaceAll('"','\\"')+'" "$@" >/dev/null 2>&1; printf "{\\"unexpected\\":true}\\n"');
  assert.equal(r.status,0,r.stderr);assert.match(r.stdout,/PASS: unpacked npm distribution/);
});
