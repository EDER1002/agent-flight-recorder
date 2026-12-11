import { createHash, randomUUID } from 'node:crypto';
import { openSync, closeSync, writeFileSync, readSync, fstatSync, fsyncSync, constants } from 'node:fs';
export const VERSION = 1;
export const LIMIT = 8 * 1024 * 1024;
const MAX_EVENTS = 10000;
const MAX_LINE = 4096;
const ZERO = '0'.repeat(64);
const id = v => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(v);
const digest = v => typeof v === 'string' && /^[0-9a-f]{64}$/.test(v);
const int = v => Number.isSafeInteger(v) && v >= 0;
const one = (...xs) => v => xs.includes(v);
const ops = one('read','write','test','build','search','model','network','other');
const errors = one('none','timeout','permission','dependency','validation','resource','unknown');
const spec = {
  'mission.start': { scenario: one('demo','custom') },
  'tool.start': { call: id, operation: ops, group: id, retryOf: v => v === null || id(v) },
  'tool.end': { call: id, outcome: one('ok','error','cancelled'), error: errors },
  'checkpoint': { state: one('advanced','unchanged','regressed'), verification: one('observed','declared') },
  'decision': { action: one('retry','change_strategy','stop','continue') },
  'mission.end': { outcome: one('completed','failed','cancelled') }
};
const fail = msg => { throw new Error(msg); };
const plain = x => x !== null && typeof x === 'object' && !Array.isArray(x) && Object.getPrototypeOf(x) === Object.prototype;
function exact(x, fields) {
  return plain(x) && Reflect.ownKeys(x).length === Object.keys(fields).length && Object.entries(fields).every(([k,fn]) => Object.hasOwn(x,k) && Object.getOwnPropertyDescriptor(x,k)?.enumerable === true && Object.hasOwn(Object.getOwnPropertyDescriptor(x,k),'value') && fn(x[k]));
}
function canonical(x) {
  if (Array.isArray(x)) return '[' + x.map(canonical).join(',') + ']';
  if (plain(x)) return '{' + Object.keys(x).sort().map(k => JSON.stringify(k)+':'+canonical(x[k])).join(',') + '}';
  return JSON.stringify(x);
}
export const sha = x => createHash('sha256').update(x).digest('hex');
function validData(type, data) {
  if (!Object.hasOwn(spec,type) || !exact(data,spec[type])) fail('Invalid or non-allowlisted event data');
  if (type === 'tool.end' && ((data.outcome === 'error') === (data.error === 'none'))) fail('Inconsistent error outcome');
}
function makeState() { return { mission:null, started:false, ended:false, calls:new Map(), groups:new Map(), lastTime:0, seq:0, head:ZERO }; }
function apply(s,e) {
  if (s.ended) fail('Event after mission end');
  if (e.seq !== s.seq+1 || e.prev !== s.head || e.ms < s.lastTime) fail('Broken sequence, link or monotonic timestamp');
  if (s.started && s.mission !== e.mission) fail('Mixed mission IDs');
  if (!s.started && e.type !== 'mission.start') fail('Missing mission start');
  const d=e.data;
  if(e.type==='mission.start') {
    if(s.started || e.ms!==0) fail('Invalid mission start');
    s.started=true;s.mission=e.mission;
  } else if(e.type==='tool.start') {
    if(s.calls.has(d.call)) fail('Duplicate tool call');
    if(s.groups.has(d.group) && s.groups.get(d.group)!==d.operation) fail('Group operation mismatch');
    if(d.retryOf!==null) {
      const p=s.calls.get(d.retryOf);
      if(!p || !p.end || p.end.data.outcome!=='error' || p.start.data.group!==d.group || p.start.data.operation!==d.operation) fail('Invalid retry lineage');
    }
    s.groups.set(d.group,d.operation);s.calls.set(d.call,{start:e,end:null});
  } else if(e.type==='tool.end') {
    const c=s.calls.get(d.call);if(!c||c.end) fail('Unknown or closed tool call');c.end=e;
  } else if(e.type==='mission.end') {
    if([...s.calls.values()].some(c=>!c.end)) fail('Mission ended with open tool calls');s.ended=true;
  }
  s.seq=e.seq;s.head=e.hash;s.lastTime=e.ms;
}
function validateEvent(e) {
  if(!exact(e,{v:v=>v===VERSION,mission:id,seq:v=>int(v)&&v>0,ms:int,type:v=>typeof v==='string'&&Object.hasOwn(spec,v),data:plain,prev:digest,hash:digest})) fail('Invalid event envelope');
  validData(e.type,e.data);
  const {hash,...body}=e;
  if(sha(canonical(body))!==hash) fail('Event hash mismatch');
}
export function newId(){return randomUUID();}
export class Recorder {
  #events=[]; #state=makeState(); #enabled; #clock; #start; #mission; #fd=null; #closed=false; #bytes=0;
  constructor({enabled=false,clock=()=>performance.now(),scenario='custom',path}={}) {
    if(typeof enabled!=='boolean') fail('enabled must be boolean');
    this.#enabled=enabled;this.#clock=clock;this.#mission=newId();
    if(enabled){
      validData('mission.start',{scenario});this.#start=clock();
      if(path!==undefined)this.#fd=openSync(path,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,0o600);
      try{this.record('mission.start',{scenario},0);}catch(e){this.close();throw e;}
    }
  }
  record(type,data,elapsed) {
    if(!this.#enabled) return null;
    if(this.#closed) fail('Recorder closed');
    validData(type,data);
    if(this.#events.length>=MAX_EVENTS) fail('Event limit exceeded');
    const ms=elapsed??Math.floor(this.#clock()-this.#start);
    const body={v:VERSION,mission:this.#mission,seq:this.#state.seq+1,ms,type,data:structuredClone(data),prev:this.#state.head};
    const event={...body,hash:sha(canonical(body))};validateEvent(event);apply(this.#state,event);
    if(this.#fd!==null){
      const line=JSON.stringify(event)+'\n';
      try{if(this.#bytes+Buffer.byteLength(line)>LIMIT)fail('Journal limit exceeded');writeFileSync(this.#fd,line);fsyncSync(this.#fd);this.#bytes+=Buffer.byteLength(line);}catch(e){this.close();throw e;}
    }
    this.#events.push(event);return structuredClone(event);
  }
  close(){this.#closed=true;if(this.#fd!==null){const fd=this.#fd;this.#fd=null;closeSync(fd);}}
  events(){return structuredClone(this.#events);}
  save(path){if(!this.#enabled||!this.#events.length) fail('No authorized recording');return writeNew(path,this.#events.map(e=>JSON.stringify(e)).join('\n')+'\n');}
}
export function writeNew(path,text){
  const buf=Buffer.from(text);if(buf.length>LIMIT) fail('Output exceeds limit');
  const fd=openSync(path,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,0o600);
  try{writeFileSync(fd,buf);}finally{closeSync(fd);}return path;
}
export function readBounded(path){
  const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
  try{const st=fstatSync(fd);if(!st.isFile()||st.size>LIMIT) fail('Input must be a bounded regular file');const buf=Buffer.alloc(LIMIT+1);let total=0;while(total<buf.length){const n=readSync(fd,buf,total,buf.length-total,null);if(!n)break;total+=n;}if(total>LIMIT)fail('Input exceeds limit');return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(buf.subarray(0,total));}finally{closeSync(fd);}
}
export function verify(events,{expectedHead}={}){
  if(!Array.isArray(events)||events.length===0||events.length>MAX_EVENTS) fail('Invalid event count');
  const s=makeState();for(const e of events){validateEvent(e);apply(s,e);}
  if(expectedHead!==undefined&&(!digest(expectedHead)||expectedHead!==s.head)) fail('Trusted head mismatch');
  return { integrity:'valid',anchor:expectedHead===undefined?'not_checked':'matched',complete:s.ended,head:s.head,events:s.seq,openCalls:[...s.calls.values()].filter(c=>!c.end).map(c=>c.start.seq) };
}
export function load(path){
  const text=readBounded(path);if(!text.endsWith('\n')) fail('Missing final newline: possible interrupted write');
  const lines=text.slice(0,-1).split('\n');if(lines.length>MAX_EVENTS)fail('Event limit exceeded');
  const events=lines.map((line,i)=>{if(!line||Buffer.byteLength(line)>MAX_LINE)fail(`Invalid line ${i+1}`);let obj;try{obj=JSON.parse(line);}catch{fail(`Malformed JSON at line ${i+1}`);}if(JSON.stringify(obj)!==line)fail(`Noncompact or ambiguous JSON at line ${i+1}`);return obj;});verify(events);return events;
}
function finding(rule,confidence,evidence,statement,limitations,next){return {rule,confidence,evidence:[...new Set(evidence)].sort((a,b)=>a-b),statement,limitations,next};}
export function autopsy(events){
  const integrity=verify(events);const findings=[];const calls=new Map(),groups=new Map();let lastCheckpoint=null;
  for(const e of events){const d=e.data;
    if(e.type==='tool.start'){calls.set(d.call,{start:e,end:null});}
    if(e.type==='tool.end'){const c=calls.get(d.call);c.end=e;if(d.outcome==='error'){
      const g=c.start.data.group;const arr=groups.get(g)??[];arr.push(c);groups.set(g,arr);
    }}
    if(e.type==='checkpoint')lastCheckpoint=e;
  }
  for(const group of groups.values()){
    // Explicit retry lineage only: never infer equality from tool category alone.
    const byId=new Map(group.map(c=>[c.start.data.call,c]));
    const depth=new Map();let longest=null,max=0;
    for(const c of [...group].sort((a,b)=>a.start.seq-b.start.seq)){
      const n=1+(depth.get(c.start.data.retryOf)??0);depth.set(c.start.data.call,n);if(n>max){max=n;longest=c;}
    }
    if(max>=3){const chain=[];let c=longest;while(c){chain.push(c);c=byId.get(c.start.data.retryOf);}chain.reverse();
      const lo=chain[0].start.seq,hi=chain.at(-1).end.seq;
      const advanced=events.filter(e=>e.seq>lo&&e.seq<hi&&e.type==='checkpoint'&&e.data.state==='advanced');
      const unchanged=events.filter(e=>e.seq>lo&&e.seq<hi&&e.type==='checkpoint'&&e.data.state==='unchanged'&&e.data.verification==='observed');
      const sameError=chain.every(c=>c.end.data.error===chain[0].end.data.error);
      const refs=chain.flatMap(c=>[c.start.seq,c.end.seq]);
      findings.push(finding('retry_chain','observed',refs,`${max} failed attempts linked by explicit retry references.`, 'Retry linkage is supplied by the producer; it does not prove identical inputs.', 'Inspect the linked calls and change the failing condition.'));
      if(!advanced.length&&sameError){findings.push(finding('possible_stall','inferred',[...refs,...unchanged.map(e=>e.seq)],'Repeated error class without a recorded advancement in the retry interval.', unchanged.length?'Observed unchanged checkpoint recorded; unrecorded progress may exist.':'No unchanged checkpoint observed; absence of progress evidence is not proof of stagnation.', 'Record an independently measured checkpoint before the next retry.'));}
    }
  }
  for(const c of calls.values())if(c.end?.data.outcome==='ok'&&c.start.data.retryOf){const prev=calls.get(c.start.data.retryOf);findings.push(finding('retry_recovered','observed',[prev.end.seq,c.start.seq,c.end.seq],'A linked retry succeeded after a recorded failure.','Success is tool-reported, not proof that the whole mission succeeded.','Verify the mission outcome independently.'));}
  if(!integrity.complete)findings.push(finding('incomplete_capture','observed',[events.at(-1).seq,...integrity.openCalls],'No terminal mission event was recorded.','A valid prefix may have been truncated; its outcome is unknown.','Obtain the producer terminal event or a previously trusted head.'));
  const lastToolEnd=events.findLast(e=>e.type==='tool.end');
  if(!lastCheckpoint||lastCheckpoint.data.verification!=='observed'||(lastToolEnd&&lastCheckpoint.seq<lastToolEnd.seq))findings.push(finding('progress_evidence_gap','observed',lastCheckpoint?[lastCheckpoint.seq]:[1],'No observed final checkpoint is available.','Checkpoint labels are producer-reported; a missing, declared or outdated checkpoint cannot establish completion.','Capture a measurable completion check.'));
  const terminal=integrity.complete?events.at(-1).data.outcome:'unknown';
  return {schema:'afr.autopsy/1',mission:events[0].mission,integrity,outcome:terminal,metrics:{events:events.length,toolCalls:calls.size,toolErrors:[...calls.values()].filter(c=>c.end?.data.outcome==='error').length,elapsedMs:events.at(-1).ms},findings};
}
export function compare(a,b){verify(a);verify(b);const signature=es=>{const calls=new Map(),groups=new Map();return es.map(e=>{const d={...e.data};if(e.type==='tool.start'){calls.set(d.call,calls.size+1);if(!groups.has(d.group))groups.set(d.group,groups.size+1);d.call=calls.get(d.call);d.group=groups.get(d.group);d.retryOf=d.retryOf===null?null:calls.get(d.retryOf);}else if(e.type==='tool.end')d.call=calls.get(d.call);return canonical({type:e.type,data:d});});};const x=signature(a),y=signature(b);let i=0;while(i<x.length&&i<y.length&&x[i]===y[i])i++;const aa=autopsy(a),bb=autopsy(b);return {schema:'afr.compare/1',firstDivergence:i===x.length&&i===y.length?null:{left:a[i]?.seq??null,right:b[i]?.seq??null},delta:{toolErrors:bb.metrics.toolErrors-aa.metrics.toolErrors,toolCalls:bb.metrics.toolCalls-aa.metrics.toolCalls,elapsedMs:bb.metrics.elapsedMs-aa.metrics.elapsedMs},limitations:'Structural comparison only; IDs and timing ignored for divergence. No semantic equivalence claim.'};}
export function demo(kind='incident'){
  if(!['incident','recovery','incomplete'].includes(kind))fail('Unknown demo scenario');
  const r=new Recorder({enabled:true,scenario:'demo'});let ms=0;const emit=(t,d)=>r.record(t,d,ms+=100);const group=newId();let prev=null;
  for(let i=0;i<(kind==='incident'?4:2);i++){const call=newId();emit('tool.start',{call,operation:'test',group,retryOf:prev});if(kind==='incomplete'&&i===1)return r;const ok=kind==='recovery'&&i===1;emit('tool.end',{call,outcome:ok?'ok':'error',error:ok?'none':'dependency'});emit('checkpoint',{state:ok?'advanced':'unchanged',verification:'observed'});if(!ok){prev=call;emit('decision',{action:'retry'});}}
  emit('mission.end',{outcome:kind==='recovery'?'completed':'failed'});return r;
}
