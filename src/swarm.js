// Separate v2 protocol: explicit delegation/dependency evidence, no free text.
import { newId, sha, LIMIT, readBounded, writeNew } from './index.js';
const ZERO='0'.repeat(64), MAX=10000;
const fail=m=>{throw new Error(m);};
const id=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(x);
const hash=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const int=x=>Number.isSafeInteger(x)&&x>=0;
const one=(...a)=>x=>a.includes(x);
const plain=x=>x!==null&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype;
const own=(x,k)=>{const d=Object.getOwnPropertyDescriptor(x,k);return d?.enumerable===true&&Object.hasOwn(d,'value');};
const exact=(x,s)=>plain(x)&&Reflect.ownKeys(x).length===Object.keys(s).length&&Object.entries(s).every(([k,f])=>own(x,k)&&f(x[k]));
const ids=x=>Array.isArray(x)&&x.length<=32&&Reflect.ownKeys(x).length===x.length+1&&Array.from({length:x.length},(_,i)=>own(x,String(i))&&id(x[i])).every(Boolean)&&new Set(x).size===x.length;
const status=one('completed','failed','cancelled');
const spec={
 'mission.start':{scenario:one('demo','custom')},
 'agent.register':{agent:id,role:one('coordinator','worker','reviewer','other')},
 'task.assign':{task:id,from:id,to:id,dependsOn:ids},
 'task.start':{task:id,agent:id},
 'task.end':{task:id,agent:id,outcome:status},
 'task.blocked':{task:id,agent:id,blocker:id},
 'tool.start':{task:id,agent:id,call:id,operation:one('read','write','test','build','search','model','network','other')},
 'tool.end':{task:id,agent:id,call:id,outcome:one('ok','error','cancelled'),error:one('none','timeout','permission','dependency','validation','resource','unknown')},
 'mission.end':{outcome:status}
};
const canonical=x=>Array.isArray(x)?'['+x.map(canonical).join(',')+']':plain(x)?'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}':JSON.stringify(x);
const validateData=(type,d)=>{if(!Object.hasOwn(spec,type)||!exact(d,spec[type]))fail('Invalid or non-allowlisted swarm data');if(type==='tool.end'&&((d.outcome==='error')===(d.error==='none')))fail('Inconsistent error outcome');};
const state=()=>({seq:0,ms:0,head:ZERO,mission:null,ended:false,agents:new Map(),tasks:new Map(),calls:new Map()});
const terminal=t=>['completed','failed','cancelled','blocked'].includes(t.status);
function validateEvent(e){if(!exact(e,{v:x=>x===2,mission:id,seq:x=>int(x)&&x>0,ms:int,type:x=>typeof x==='string'&&Object.hasOwn(spec,x),data:plain,prev:hash,hash}))fail('Invalid swarm envelope');validateData(e.type,e.data);const {hash:h,...body}=e;if(sha(canonical(body))!==h)fail('Swarm hash mismatch');}
function apply(s,e){
 if(s.ended||e.seq!==s.seq+1||e.prev!==s.head||e.ms<s.ms||s.seq&&s.mission!==e.mission)fail('Invalid swarm sequence or mission lifecycle');
 if(!s.seq&&e.type!=='mission.start')fail('Missing mission start');
 const d=e.data,t=s.tasks.get(d.task),c=s.calls.get(d.call);
 const assigned=()=>{if(!t||t.assign.data.to!==d.agent)fail('Unknown task or wrong assigned agent');};
 switch(e.type){
 case 'mission.start':if(s.seq||e.ms!==0)fail('Invalid mission start');s.mission=e.mission;break;
 case 'agent.register':if(s.agents.has(d.agent))fail('Duplicate agent');s.agents.set(d.agent,e);break;
 case 'task.assign':if(t||!s.agents.has(d.from)||!s.agents.has(d.to)||d.dependsOn.some(x=>!s.tasks.has(x)))fail('Invalid task assignment or forward dependency');s.tasks.set(d.task,{assign:e,start:null,end:null,status:'assigned',open:0});break;
 case 'task.start':assigned();if(t.status!=='assigned'||t.assign.data.dependsOn.some(x=>s.tasks.get(x).status!=='completed'))fail('Task prerequisites not completed');t.start=e;t.status='running';break;
 case 'task.end':assigned();if(t.status!=='running'||t.open)fail('Task not running or has open calls');t.end=e;t.status=d.outcome;break;
 case 'task.blocked':assigned();if(t.status!=='assigned'||!t.assign.data.dependsOn.includes(d.blocker)||!['failed','cancelled','blocked'].includes(s.tasks.get(d.blocker).status))fail('Invalid explicit blocker');t.end=e;t.status='blocked';break;
 case 'tool.start':assigned();if(t.status!=='running'||c)fail('Invalid tool start');s.calls.set(d.call,{start:e,end:null});t.open++;break;
 case 'tool.end':assigned();if(t.status!=='running'||!c||c.end||c.start.data.task!==d.task||c.start.data.agent!==d.agent)fail('Invalid tool end');c.end=e;t.open--;break;
 case 'mission.end':if([...s.tasks.values()].some(x=>!terminal(x)))fail('Mission has unfinished tasks');s.ended=true;break;
 }
 s.seq=e.seq;s.ms=e.ms;s.head=e.hash;
}
function checked(events,expectedHead){if(!Array.isArray(events)||!events.length||events.length>MAX)fail('Invalid swarm event count');const s=state();for(const e of events){validateEvent(e);apply(s,e);}if(expectedHead!==undefined&&(!hash(expectedHead)||s.head!==expectedHead))fail('Trusted head mismatch');return s;}
function summary(s,expectedHead){return {integrity:'valid',anchor:expectedHead===undefined?'not_checked':'matched',head:s.head,complete:s.ended,events:s.seq,openTasks:[...s.tasks.values()].filter(t=>!terminal(t)).map(t=>t.assign.seq),openCalls:[...s.calls.values()].filter(c=>!c.end).map(c=>c.start.seq)};}
export class SwarmRecorder {
 #s=state();#events=[];#enabled;#mission=newId();#bytes=0;
 constructor({enabled=false,scenario='custom'}={}){if(typeof enabled!=='boolean')fail('enabled must be boolean');this.#enabled=enabled;if(enabled)this.record('mission.start',{scenario},0);}
 record(type,data,ms){if(!this.#enabled)return null;validateData(type,data);if(this.#events.length>=MAX)fail('Event limit exceeded');const body={v:2,mission:this.#mission,seq:this.#s.seq+1,ms,type,data:structuredClone(data),prev:this.#s.head};const e={...body,hash:sha(canonical(body))};validateEvent(e);const bytes=Buffer.byteLength(JSON.stringify(e)+'\n');if(bytes>4096||this.#bytes+bytes>LIMIT)fail('Swarm size limit exceeded');apply(this.#s,e);this.#bytes+=bytes;this.#events.push(e);return structuredClone(e);}
 events(){return structuredClone(this.#events);}
 save(path){if(!this.#events.length)fail('No authorized recording');return writeNew(path,this.#events.map(e=>JSON.stringify(e)).join('\n')+'\n');}
}
export function verifySwarm(events,{expectedHead}={}){return summary(checked(events,expectedHead),expectedHead);}
export function loadSwarm(path){const text=readBounded(path);if(!text.endsWith('\n'))fail('Missing final newline');const lines=text.slice(0,-1).split('\n');if(lines.length>MAX)fail('Event limit exceeded');const events=lines.map(l=>{if(!l||Buffer.byteLength(l)>4096)fail('Invalid swarm line');const e=JSON.parse(l);if(JSON.stringify(e)!==l)fail('Trace must use compact AFR JSONL');return e;});verifySwarm(events);return events;}
export function swarmGraph(events,{expectedHead}={}){
 const s=checked(events,expectedHead),edges=[],findings=[],gaps=[];
 const edge=(a,b,kind)=>edges.push({from:a.seq,to:b.seq,kind,basis:'explicit_protocol_reference'});
 for(const t of s.tasks.values()){
  const d=t.assign.data;edge(s.agents.get(d.from),t.assign,'delegated_by');if(d.from!==d.to)edge(s.agents.get(d.to),t.assign,'assigned_to');
  for(const dep of d.dependsOn)edge(s.tasks.get(dep).assign,t.assign,'declared_dependency');
  if(t.start){edge(t.assign,t.start,'acknowledged_assignment');for(const dep of d.dependsOn)edge(s.tasks.get(dep).end,t.start,'satisfied_prerequisite');}
  if(t.end){edge(t.start??t.assign,t.end,'task_lifecycle');if(t.status==='blocked'){
    const blocker=s.tasks.get(t.end.data.blocker);edge(blocker.end,t.end,'declared_blocker');
    // Direct blocker, not causal proof or attribution of blame.
    findings.push({rule:'declared_blockage',status:'observed_reference',task:t.assign.seq,blocker:blocker.assign.seq,evidence:[blocker.assign.seq,blocker.end.seq,t.assign.seq,t.end.seq].sort((a,b)=>a-b),limitation:'The producer explicitly linked the blockage; this does not establish real-world root cause.'});
  }}
  if(!terminal(t))gaps.push({kind:'unfinished_task',evidence:[t.assign.seq,...(t.start?[t.start.seq]:[])],outcome:'unknown'});
 }
 for(const c of s.calls.values()){const t=s.tasks.get(c.start.data.task);edge(t.start,c.start,'task_scoped_tool');if(c.end)edge(c.start,c.end,'tool_lifecycle');else gaps.push({kind:'open_tool',evidence:[c.start.seq],outcome:'unknown'});}
 if(!s.ended)gaps.push({kind:'incomplete_capture',evidence:[events.at(-1).seq],outcome:'unknown'});
 return {schema:'afr.swarm/1',mission:s.mission,integrity:summary(s,expectedHead),outcome:s.ended?events.at(-1).data.outcome:'unknown',agents:[...s.agents.values()].map(e=>({agent:e.data.agent,role:e.data.role,evidence:e.seq})),tasks:[...s.tasks.values()].map(t=>({task:t.assign.data.task,from:t.assign.data.from,to:t.assign.data.to,status:terminal(t)?t.status:'unknown',lastRecordedState:t.status,assignment:t.assign.seq,start:t.start?.seq??null,end:t.end?.seq??null})),edges,findings,gaps,limitations:['All links and outcomes are producer-reported protocol evidence, not proof of causality or blame.','No dependency critical path, distributed clock synchronization or live agent adapters are implemented.']};
}
export function swarmDemo(kind='incident'){
 if(!['incident','recovery','incomplete'].includes(kind))fail('Unknown swarm demo');const r=new SwarmRecorder({enabled:true,scenario:'demo'});let ms=0;const emit=(type,data)=>r.record(type,data,ms+=100);
 const a=newId(),b=newId(),c=newId(),d=newId(),t=newId(),u=newId(),v=newId(),call=newId();
 for(const [agent,role] of [[a,'coordinator'],[b,'worker'],[c,'reviewer'],[d,'worker']])emit('agent.register',{agent,role});
 emit('task.assign',{task:t,from:a,to:b,dependsOn:[]});emit('task.assign',{task:u,from:a,to:c,dependsOn:[t]});emit('task.assign',{task:v,from:a,to:d,dependsOn:[u]});
 emit('task.start',{task:t,agent:b});emit('tool.start',{task:t,agent:b,call,operation:'test'});if(kind==='incomplete')return r;
 const ok=kind==='recovery';emit('tool.end',{task:t,agent:b,call,outcome:ok?'ok':'error',error:ok?'none':'dependency'});emit('task.end',{task:t,agent:b,outcome:ok?'completed':'failed'});
 if(ok){for(const [task,agent] of [[u,c],[v,d]]){emit('task.start',{task,agent});emit('task.end',{task,agent,outcome:'completed'});}}else{emit('task.blocked',{task:u,agent:c,blocker:t});emit('task.blocked',{task:v,agent:d,blocker:u});}
 emit('mission.end',{outcome:ok?'completed':'failed'});return r;
}
// Self-contained report. Values are escaped even though the protocol is restricted.
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function renderSwarmReport(events){
 const g=swarmGraph(events),names=new Map(g.agents.map((a,i)=>[a.agent,`${a.role} ${i+1}`]));
 const link=n=>`<a href="#e${n}">#${n}</a>`;
 const badge=s=>`<span class="status ${esc(s)}">${esc(s)}</span>`;
 const tasks=g.tasks.map(t=>`<article><div class="over">TASK ${link(t.assignment)}</div><h3>${esc(names.get(t.to))}</h3><p>Assigned by ${esc(names.get(t.from))}</p>${badge(t.status)}<p>Start ${t.start?link(t.start):'—'} · End ${t.end?link(t.end):'—'}</p></article>`).join('');
 const findings=g.findings.map(f=>`<article><div class="over">OBSERVED REFERENCE</div><h3>Task ${link(f.task)} blocked by task ${link(f.blocker)}</h3><p>${esc(f.limitation)}</p><p>Evidence: ${f.evidence.map(link).join(' · ')}</p></article>`).join('')||'<p>No explicit blockage recorded.</p>';
 const gaps=g.gaps.map(f=>`<p>${esc(f.kind)} · ${f.evidence.map(link).join(' · ')} · outcome unknown</p>`).join('')||'<p>No unfinished lifecycle recorded.</p>';
 return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><title>AFR / Multi-agent forensic report</title><style>html{color-scheme:dark;scroll-behavior:smooth}body{background:#101317;color:#e5e8ef;font:15px system-ui,sans-serif;margin:0}main{max-width:1080px;margin:auto;padding:40px 24px}h1{font-size:36px;letter-spacing:-1px;margin:8px 0}h2{margin-top:40px;font-size:21px}h3{font-size:17px}p{color:#b5bdcb;line-height:1.55}a{color:#8bbfe6}article{border:1px solid #323942;background:#191e25;border-radius:10px;padding:18px}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}.over{font-size:12px;letter-spacing:1.5px;color:#e6aa6c}.status{border:1px solid #636d7c;border-radius:4px;padding:4px 8px;font-size:12px}.failed,.blocked{color:#ffaaaa;border-color:#a75c5c}.completed{color:#8ce2bd;border-color:#397e62}table{width:100%;border-collapse:collapse;table-layout:fixed}td,th{padding:10px 8px;text-align:left;border-bottom:1px solid #323942;overflow-wrap:anywhere}th:first-child{width:65px}th:nth-child(2){width:135px}tr:target{background:#393e28;outline:1px solid #bdb36f}code{font-size:12px;white-space:pre-wrap;overflow-wrap:anywhere}.muted{font-size:12px}</style></head><body><main><div class="over">AGENT FLIGHT RECORDER / SWARM FORENSICS</div><h1>Mission evidence map</h1><p>${badge(g.outcome)} · ${g.agents.length} agents · ${g.tasks.length} tasks · ${events.length} events · ${esc(g.integrity.anchor)}</p><p class="muted">Producer-reported evidence, not proof of root cause. Demo scenario: ${esc(events[0].data.scenario)}. Internal hash chain valid; no external head was supplied to this report.</p><h2>Task assignments</h2><div class="grid">${tasks}</div><h2>Explicit blockage references</h2><div class="grid">${findings}</div><h2>Evidence gaps</h2>${gaps}<details><summary>Protocol relationships (${g.edges.length})</summary>${g.edges.map(e=>`<p>${link(e.from)} → ${link(e.to)} · ${esc(e.kind)}</p>`).join('')}</details><h2>Recorded timeline</h2><table><thead><tr><th>Event</th><th>Type</th><th>Metadata</th></tr></thead><tbody>${events.map(e=>`<tr id="e${e.seq}"><td>${link(e.seq)}<br><small>+${e.ms}ms</small></td><td>${esc(e.type)}</td><td><code>${esc(JSON.stringify(e.data))}</code></td></tr>`).join('')}</tbody></table><h2>Limitations</h2>${g.limitations.map(x=>`<p>${esc(x)}</p>`).join('')}</main></body></html>`;
}
