import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {bundle} from '@remotion/bundler';
import {selectComposition} from '@remotion/renderer';
import {browserPath} from '../dist/apps/worker/src/pcm.js';
import {board,simulate} from '../dist/apps/worker/src/text.js';

const matrix=readFileSync('docs/TESTING-PLAN.md','utf8').split('## Evaluation set')[1].split('## Scoring')[0];
const topics=matrix.split(/\r?\n/).filter(line=>line.startsWith('|')).slice(2)
  .flatMap(line=>line.split('|').slice(1,-1).map(v=>v.trim()));
assert.equal(topics.length,20);
const modes={latin:'english',devanagari:'hindi',roman:'hinglish',mixed:'hinglish'};
const captions=new Set();
async function generate(topic,script){
  const response=await simulate({operation:'storyboard',content:{topic,language:modes[script],script,notes:''}});
  return board.parse(JSON.parse(response));
}
for(const topic of topics){
  const variants={};
  for(const script of Object.keys(modes)){
    const {scenes,question}=await generate(topic,script);
    assert.equal(question,'');
    assert.ok(scenes.length>=6);
    const phrases=scenes.flatMap(s=>s.phrases);
    variants[script]=phrases;
    const text=phrases.map(p=>p.displayText).join(' ');
    for(const p of phrases)captions.add(p.displayText);
    const visual=[text,...scenes.flatMap(s=>[s.purpose,...s.labels])].join(' ');
    assert.doesNotMatch(visual,/\//);
    assert.equal(/[\u0900-\u097f]/.test(text),['devanagari','mixed'].includes(script));
    if(script==='devanagari')assert.doesNotMatch(visual,/[a-z]/i);
    if(script==='mixed')assert.match(text,/[a-z]/i);
    if(script==='roman')assert.match(text,/\b(karo|hai|hain|ko)\b/i);
    assert.doesNotMatch(visual,/Starting point|शुरुआत|Experiment repeat/);
  }
  const spoken=script=>variants[script].map(p=>p.spokenText);
  assert.deepEqual(spoken('mixed'),spoken('roman'));
  for(const [from,script] of [['roman','mixed'],['mixed','roman']]){
    const text=variants[from].map(({displayText:value},key)=>JSON.stringify({key,value}));
    const result=JSON.parse(await simulate({operation:'translate',content:{text,labels:[],script}}));
    assert.deepEqual(result.entries.map(p=>p.value),variants[script].map(p=>p.displayText));
  }
}
for(const script of Object.keys(modes)){
  for(const topic of ['Make an interactive 3D map','Use a chart template for evaporation','Show a nonexistent template']){
    const result=await generate(topic,script);
    assert.ok(result.question);
    assert.equal(result.scenes.length,0);
  }
  const ordinary=await generate('How does a sundial work?',script);
  assert.ok(ordinary.scenes.length>=6);
}
console.log('20 topics in four modes, script switches, fallback and unsupported requests passed');

// Exercise the actual composition metadata and bundled fonts once for every distinct caption.
const outDir=mkdtempSync(resolve(tmpdir(),'narratoon-captions-'));
try{
  const serveUrl=await bundle({entryPoint:resolve('dist/packages/visuals/src/scene.js'),outDir,publicDir:null});
  const phrases=[...captions].map(displayText=>({displayText}));
  const composition=await selectComposition({serveUrl,id:'Router',browserExecutable:browserPath(),
    inputProps:{data:{frames:30,scene:{phrases}}},logLevel:'error'});
  const layouts=composition.props.data.captions;
  assert.equal(layouts.length,phrases.length);
  assert.ok(layouts.every(c=>c.lines.length>0&&c.lines.length<=2));
  console.log('Fitted captions',layouts.length);
}finally{rmSync(outDir,{recursive:true,force:true,maxRetries:5});}
