// A deliberately tiny, opt-in example; no agent framework or network.
import { Recorder, newId, autopsy } from '../src/index.js';
const recorder = new Recorder({enabled: true});
const call = newId(), group = newId();
recorder.record('tool.start', {call, group, operation:'test', retryOf:null});
const actual = 2 + 2;
recorder.record('tool.end', {call, outcome:actual===4?'ok':'error', error:actual===4?'none':'validation'});
recorder.record('checkpoint', {state:actual===4?'advanced':'unchanged',verification:'observed'});
recorder.record('mission.end', {outcome:actual===4?'completed':'failed'});
console.log(JSON.stringify(autopsy(recorder.events()), null, 2));
