// A real, small local computation instrumented with AFR. No model, network or shell.
import { Recorder, newId, autopsy } from '../src/index.js';
const output=process.argv[2];
if(!output){console.error('Usage: node examples/instrumented.js <new-output.jsonl>');process.exit(2);}
const recorder=new Recorder({enabled:true,path:output});
try {
  const group=newId(); let previous=null; let verified=false;
  // Run a real division operation; first input deliberately invalid.
  for (const denominator of [0,2]) {
    const call=newId();
    recorder.record('tool.start',{call,group,operation:'test',retryOf:previous});
    let ok=false;
    try {if(denominator===0)throw new RangeError('invalid divisor');ok=10/denominator===5;}
    catch {ok=false;}
    recorder.record('tool.end',{call,outcome:ok?'ok':'error',error:ok?'none':'validation'});
    if(ok){verified=true;recorder.record('checkpoint',{state:'advanced',verification:'observed'});break;}
    recorder.record('decision',{action:'retry'});previous=call;
  }
  recorder.record('mission.end',{outcome:verified?'completed':'failed'});
  console.log(JSON.stringify(autopsy(recorder.events()),null,2));
}finally{recorder.close();}
