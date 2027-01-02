import {fork} from 'node:child_process';
import {once} from 'node:events';
import {join,resolve} from 'node:path';
import {mkdirSync,mkdtempSync,writeFileSync,readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {planJob} from '../dist/apps/worker/src/planning.js';
import {simulate} from '../dist/apps/worker/src/text.js';
import {demoSpeech} from '../dist/apps/worker/src/synthesis.js';
import {spokenRevision,openSpeech} from '../dist/apps/worker/src/speech.js';
import {approve,validateTiming} from '../dist/packages/contracts/src/index.js';
import {roundFrame} from '../dist/packages/contracts/src/timing.js';
import {catalog} from '../dist/packages/visuals/src/registry.js';
import {spokenPhrases,style} from '../dist/packages/contracts/src/narration.js';
// Test-only mixed Hinglish export. No project, provider or user recording is opened.
mkdirSync('renders',{recursive:true});
const root=mkdtempSync(resolve('renders/demo-'));
const source=join(root,'recordings'),cache=join(root,'cache');
mkdirSync(source);
mkdirSync(cache);
const consent={projectId:'demo',draftId:'demo',operation:'storyboard',provider:'mock'};
const draft={plan:{title:'Water cycle',objective:'Water cycle',language:'hinglish',captionScript:'mixed'}};
const store={library:{projects:{open:async()=>({project:{draftId:'demo'},draft})}},
  jobs:{beginRequest:async()=>{},heartbeat:async()=>true,finishPlan:async(_,r)=>r}};
const {plan}=await planJob(store,{projectId:'demo',planning:{consent,selected:[]}},
  {action:()=>async(_,payload)=>simulate(payload)},new AbortController().signal);
writeFileSync(join(source,'plan.json'),JSON.stringify(plan));
const {pins}=approve(plan,catalog).value;
let total=0;
for(const scene of plan.scenes){
  const folder=join(source,String(scene.order));
  mkdirSync(folder);
  const {bytes,sampleCount,durationMs}=await demoSpeech({content:{phrases:spokenPhrases(scene),language:'hinglish',style,voice:'demo-hinglish'}});
  writeFileSync(join(folder,'speech.wav'),bytes);
  const {pcm,clipChecksum}=openSpeech(folder);
  // Synthetic timing fixture only. Split at the two longest internal quiet gaps.
  const gaps=[];
  let begin=0;
  for(let t=0;t<durationMs-10;t+=10){
    let sum=0;
    for(let i=48*t;i<48*(t+10);i++)sum+=pcm.readInt16LE(i*2)**2;
    if(sum/480>180**2){
      if(t-begin>=100&&begin>200&&t<durationMs-300)gaps.push({start:begin,end:t,length:t-begin});
      begin=t+10;
    }
  }
  const cuts=gaps.sort((a,b)=>b.length-a.length).slice(0,2).sort((a,b)=>a.start-b.start);
  assert.equal(cuts.length,2);
  const phrases=scene.phrases.map(({id},i)=>{
    const startMs=i?cuts[i-1].end:0,endMs=cuts[i]?.start??durationMs;
    return {id,startMs,endMs,startFrame:roundFrame(startMs),endFrame:roundFrame(endMs)};
  });
  const manifest={phrases,sceneId:scene.id,sampleCount,durationMs,frameCount:Math.ceil(sampleCount/1600),clipChecksum,
    alignment:{method:'manual',confirmed:true},dependencyVersions:{fixture:'1'},globalStartFrame:total};
  assert.ok(validateTiming(scene,manifest).ok);
  total+=manifest.frameCount;
  writeFileSync(join(folder,'timeline.json'),JSON.stringify({pins,manifest,revision:spokenRevision(scene)}));
}
const child=fork(resolve('dist/apps/worker/src/assemble.js'),[],{stdio:['ignore','pipe','pipe','ipc']});
child.stdout.on('data',chunk=>console.log(String(chunk).trim()));
child.stderr.resume();
let run;
child.on('message',m=>{if(m.run)run=m.run; if(m.recovery)console.log(m.recovery.code)});
child.send({root,cache,sourceIds:[]});
const [code]=await once(child,'exit');
assert.equal(code,0);
const dir=join(root,'renders',run);
const info=JSON.parse(readFileSync(join(dir,'master.json'),'utf8'));
assert.equal(info.frames,total);
console.log('Verified',dir,info.frames,info.seconds);
