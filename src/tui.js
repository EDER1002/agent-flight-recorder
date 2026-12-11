// Read-only local evidence explorer. No command execution or terminal input forwarding.
import { emitKeypressEvents } from 'node:readline';
import { autopsy } from './index.js';
import { causalGraph } from './causal.js';
import { swarmGraph } from './swarm.js';
import { loadRegressionTrace, loadRegressionPolicy, regression } from './regression.js';

const safe = value => String(value).replace(/[^\x20-\x7e]/g, '?');
const refs = values => [...new Set(values)].sort((a,b)=>a-b);
const row = (label,detail,evidence=[]) => ({label,detail,evidence:refs(evidence)});
const isError = e => e.data.outcome === 'error' || e.data.outcome === 'failed' || e.type === 'task.blocked' || e.data.outcome === 'cancelled';
const formatRefs = x => x.length ? x.map(n=>`#${n}`).join(' ') : 'none';

export function openExplorer(path, {expectedHead,baselinePath,policyPath}={}) {
  const events=loadRegressionTrace(path);
  const v=events[0].v;
  const graph=(v===1?causalGraph:swarmGraph)(events,{expectedHead});
  const findings=v===1?autopsy(events).findings:graph.findings;
  const views={timeline:events.map(e=>({...row(`#${e.seq} +${e.ms}ms ${e.type}${isError(e)?' !':''}`,
    [`Event #${e.seq} | ${e.type}`,`Elapsed: ${e.ms} ms`,...Object.entries(e.data).map(([k,val])=>`${k}: ${JSON.stringify(val)}`),`Hash: ${e.hash}`],[e.seq]),error:isError(e)})),
    findings:[...findings.map(f=>row(`${f.rule} [${f.confidence??f.status}]`,[f.statement??'Declared protocol reference.',f.limitations??f.limitation,f.next??'Inspect the referenced events.'],f.evidence)),
      ...(graph.hypotheses??[]).map(h=>row(`${h.id} [${h.status}]`,[h.claim,...h.alternatives.flatMap(a=>[a.claim,`Missing: ${a.missing}`]),`Next: ${h.nextCheck}`],h.evidence)),
      ...graph.gaps.map(g=>row(`Gap: ${g.kind}`,[g.reason??'Recorded outcome is unknown.'],g.evidence))],
    links:graph.edges.map(e=>row(`#${e.from} -> #${e.to} ${e.kind}`,[`From event #${e.from}`,`To event #${e.to}`,`Basis: ${e.basis}`,'Recorded reference; not proof of causation.'],[e.from,e.to]))};
  if(v===2)views.tasks=graph.tasks.map(t=>row(`#${t.assignment} ${t.status}`,[`Task: ${t.task}`,`Delegated by: ${t.from}`,`Assigned to: ${t.to}`,`Recorded state: ${t.lastRecordedState}`,`Outcome: ${t.status}`],[t.assignment,...[t.start,t.end].filter(n=>n!==null)]));
  let verdict=null;
  if(baselinePath!==undefined || policyPath!==undefined){
    if(!baselinePath||!policyPath)throw new Error('Baseline and policy are both required');
    const r=regression(loadRegressionTrace(baselinePath),events,loadRegressionPolicy(policyPath),{candidateHead:expectedHead});
    verdict=r.verdict;
    views.policy=r.rules.map(x=>row(`${x.rule} [${x.status}]`,[`Actual: ${JSON.stringify(x.actual)} | threshold: ${JSON.stringify(x.threshold)}`,x.reason,`Baseline evidence: ${formatRefs(x.evidence.baseline)}`,'Enter jumps to candidate evidence only.'],x.evidence.candidate));
  }
  return {protocol:v,mission:events[0].mission,integrity:graph.integrity,outcome:graph.integrity.complete?events.at(-1).data.outcome:'unknown',views,verdict};
}
export const initialExplorerState = () => ({view:'timeline',index:0,offset:0,errorsOnly:false,trail:null,notice:''});
export function visibleRows(model,state){return state.view==='timeline'&&state.errorsOnly?model.views.timeline.filter(x=>x.error):model.views[state.view]??[];}
function jump(model,state,trail){const seq=trail.evidence[trail.position];const index=model.views.timeline.findIndex(x=>x.evidence[0]===seq);if(index<0)return {...state,notice:'Evidence event unavailable'};return {...state,view:'timeline',index,offset:0,errorsOnly:false,trail,notice:`Evidence ${trail.position+1}/${trail.evidence.length}: #${seq}`};}
export function explorerKey(model,state,key){
  const names=Object.keys(model.views),list=visibleRows(model,state),n=list.length;
  const select=(view)=>({...state,view,index:0,offset:0,trail:null,notice:''});
  if(key==='tab')return select(names[(names.indexOf(state.view)+1)%names.length]);
  if(/^[1-5]$/.test(key)&&names[Number(key)-1])return select(names[Number(key)-1]);
  if(key==='up'||key==='k'||key==='down'||key==='j'||key==='home'||key==='end'||key==='pageup'||key==='pagedown'){
    const delta={up:-1,k:-1,down:1,j:1,pageup:-10,pagedown:10}[key]??0;
    return {...state,index:Math.max(0,Math.min(n-1,key==='home'?0:key==='end'?n-1:state.index+delta)),offset:0,notice:''};
  }
  if(key==='f'&&state.view==='timeline')return {...state,errorsOnly:!state.errorsOnly,index:0,offset:0,trail:null,notice:''};
  if(key==='return'&&state.view!=='timeline'){
    const evidence=list[state.index]?.evidence??[];
    if(!evidence.length)return {...state,notice:'No event references available'};
    return jump(model,state,{view:state.view,index:state.index,evidence,position:0});
  }
  if(key==='n'&&state.trail){const t=state.trail;return jump(model,state,{...t,position:(t.position+1)%t.evidence.length});}
  if(key==='b'&&state.trail){return {...state,view:state.trail.view,index:state.trail.index,offset:0,trail:null,notice:''};}
  if(key==='left'||key==='right')return {...state,offset:Math.max(0,Math.min(100000,state.offset+(key==='right'?1:-1))),notice:''};
  return state;
}
function wrap(value,width){const s=safe(value??'');if(!s)return [''];const out=[];for(let i=0;i<s.length;i+=width)out.push(s.slice(i,i+width));return out;}
const fit=(s,w)=>safe(s).slice(0,w).padEnd(w,' ');
export function renderExplorer(model,state,{columns=100,rows=30,color=false}={}){
  const w=Math.max(1,Math.min(240,Math.floor(columns)||1)),h=Math.max(1,Math.min(100,Math.floor(rows)||1));
  if(w<48||h<14)return ['AFR | Resize terminal to 48x14','q: quit'].slice(0,h).map(x=>safe(x).slice(0,w)).join('\n');
  const list=visibleRows(model,state),item=list[state.index],names=Object.keys(model.views);
  const header=[`AFR / FLIGHT RECORDER | ${model.outcome.toUpperCase()}`,
    `Protocol ${model.protocol} | ${model.integrity.events} events | Integrity: valid | ${model.integrity.complete?'COMPLETE':'INCOMPLETE'}`,
    `Anchor: ${model.integrity.anchor} | ${model.verdict?`Policy: ${model.verdict.toUpperCase()} | `:''}Local / read-only`,
    names.map((n,i)=>`${i+1}:${state.view===n?'['+n.toUpperCase()+']':n}`).join('  '),'-'.repeat(w)];
  const bodyH=h-8,wide=w>=92,leftW=wide?Math.floor(w*.46):w,rightW=wide?w-leftW-3:w;
  const listH=wide?bodyH:Math.max(2,Math.floor(bodyH*.45)),detailH=wide?bodyH:bodyH-listH;
  const start=Math.max(0,Math.min(Math.max(0,list.length-listH),state.index-Math.floor(listH/2)));
  const lines=Array.from({length:listH},(_,i)=>{const at=start+i,r=list[at];if(!r)return i===0&&!list.length?'(no matching entries)':'';return `${at===state.index?'>':' '} ${r.label}`;});
  const raw=item?[...item.detail,`Evidence: ${formatRefs(item.evidence)}`]:['No entry selected.'];
  const details=raw.flatMap(x=>wrap(x,rightW));const off=Math.min(state.offset,Math.max(0,details.length-detailH));
  const body=wide?Array.from({length:bodyH},(_,i)=>`${fit(lines[i]??'',leftW)} | ${fit(details[off+i]??'',rightW)}`):[...lines,...details.slice(off,off+detailH)];
  while(body.length<bodyH)body.push('');
  const footer=[`${state.notice||`${state.view}: ${list.length?state.index+1:0}/${list.length}${state.errorsOnly&&state.view==='timeline'?' (errors only)':''}`} | detail ${off+1}/${Math.max(1,details.length)}`,
    'Tab/1-5 view | Up/Down select | Enter evidence | n next | b back',
    'f errors | Left/Right detail scroll | Home/End | q quit'];
  const result=[...header,...body,...footer].map(x=>safe(x).slice(0,w));
  if(color){result[0]='\x1b[1;38;5;208m'+result[0]+'\x1b[0m';result[3]='\x1b[36m'+result[3]+'\x1b[0m';}
  return result.join('\n');
}
export function runExplorer(model,{input=process.stdin,output=process.stdout,signals=process}={}){
  if(!input.isTTY||!output.isTTY||typeof input.setRawMode!=='function')throw new Error('Interactive TUI requires a terminal; use tui-preview instead');
  if(process.env.TERM==='dumb')throw new Error('Interactive TUI requires an ANSI terminal; use tui-preview instead');
  return new Promise((resolve,reject)=>{
    let state=initialExplorerState(),done=false,entered=false;const oldRaw=Boolean(input.isRaw),wasFlowing=input.readableFlowing===true;
    const paint=()=>output.write('\x1b[H\x1b[2J'+renderExplorer(model,state,{columns:output.columns||80,rows:output.rows||24,color:!Object.hasOwn(process.env,'NO_COLOR')}).replace(/\n/g,'\r\n'));
    const close=(err)=>{if(done)return;done=true;input.off('keypress',onKey);input.off('end',onEnd);output.off('resize',onResize);signals.off('SIGINT',onEnd);signals.off('SIGTERM',onEnd);signals.off('SIGHUP',onEnd);try{input.setRawMode(oldRaw);}catch(e){err??=e;}try{if(!wasFlowing)input.pause();if(entered)output.write('\x1b[0m\x1b[?25h\x1b[?1049l');}catch(e){err??=e;}err?reject(err):resolve();};
    const onEnd=()=>close(),onResize=()=>{try{paint();}catch(e){close(e);}};
    const onKey=(str,key={})=>{try{if((key.ctrl&&['c','d'].includes(key.name))||key.name==='q'||key.name==='escape')return close();if(key.ctrl||key.meta)return;state=explorerKey(model,state,key.name??str??'');paint();}catch(e){close(e);}};
    try{emitKeypressEvents(input);input.setRawMode(true);input.on('keypress',onKey);input.once('end',onEnd);output.on('resize',onResize);signals.once('SIGINT',onEnd);signals.once('SIGTERM',onEnd);signals.once('SIGHUP',onEnd);entered=true;output.write('\x1b[?1049h\x1b[?25l');paint();input.resume();}catch(e){close(e);}
  });
}
