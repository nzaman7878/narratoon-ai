import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {cpus,release,totalmem} from 'node:os';
import {planJob} from '../dist/apps/worker/src/planning.js';
import {demoSpeech} from '../dist/apps/worker/src/synthesis.js';
import {openSpeech} from '../dist/apps/worker/src/speech.js';
import {schedule} from '../dist/apps/worker/src/pacing.js';
import {disclosureVersion,providerGate} from '../dist/packages/providers/src/policy.js';
import {spokenPhrases,style} from '../dist/packages/contracts/src/narration.js';
import {catalog} from '../dist/packages/visuals/src/registry.js';

// The local simulation never reads provider settings, recordings or a project database.
const modes=[['english','latin'],['hindi','devanagari'],['hinglish','roman'],['hinglish','mixed']];
const matrix=readFileSync('docs/TESTING-PLAN.md','utf8').split('## Evaluation set')[1].split('## Scoring')[0];
const rows=matrix.split(/\r?\n/).filter(s=>s.startsWith('|')).slice(2).map(s=>s.split('|').slice(1,-1).map(v=>v.trim()));
assert.equal(rows.length,5);
assert.ok(rows.every(r=>r.length===4&&r.every(Boolean)));
const fixtures=rows.flat().map((topic,i)=>({id:'Q'+String(i+1).padStart(2,'0'),topic,column:i%4}));
for(let i=1;i<4;i++)fixtures.push({id:'R0'+i,topic:rows[0][0],column:i});
const controls=[
  ['vague','Science','clarify'],
  ['unsupported','Invent a nonexistent template for a live 3D map','clarify'],
  ['conflict','Two conflicting distances for a single journey','clarify'],
  ['oversized','a'.repeat(2001),'blocked'],
  ['notation','Maya moves 1,250,000 mm in 5 s. v = d/t','plan'],
];
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
mkdirSync('renders',{recursive:true});
const dir=mkdtempSync('renders/quality-');
const candidate=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8',windowsHide:true}).trim();
const evidence={candidate,fixtureDigest:sha(JSON.stringify(fixtures)),os:release(),cpu:cpus()[0].model,ram:totalmem(),
  templates:Object.fromEntries(catalog.templates),model:'mock + espeak-ng 1.0.2',cases:[],controls:[]};
const write=()=>writeFileSync(join(dir,'results.json'),JSON.stringify(evidence,null,2));
console.log('Local evidence',dir);

async function evaluate(record,topic,control=false){
  const {id,language,captionScript}=record;
  const consent={projectId:id,draftId:id,draftVersion:1,provider:'mock',version:disclosureVersion,operation:'storyboard'};
  const draft={plan:{title:'Evaluation',objective:topic,language,captionScript}};
  // Use production validation and the real mock planner with in-memory persistence.
  const store={library:{projects:{open:async()=>({project:{draftId:id},draft})}},
    jobs:{beginRequest:async()=>{},heartbeat:async()=>true,finishPlan:async(_,result)=>result}};
  const providers={action:(grant,_,send)=>providerGate(async()=>({...grant,mode:'assisted',consent:grant}),
    {text:{kind:'mock',enabled:()=>true,send:async input=>{record.requests++;return send(input);}}})};
  const claim={projectId:id,planning:{consent,selected:[]}};
  const result=await planJob(store,claim,providers,new AbortController().signal);
  if(result.question)return 'clarify';
  if(control)return 'plan';
  const {scenes}=result.plan;
  record.templates=scenes.map(s=>s.template);
  record.clips=[];
  const grant={...consent,operation:'synthesize'};
  // Only the synthetic fixture is authorized inside this stub. Creator approval stays blank.
  const speak=providerGate(async()=>({...grant,mode:'assisted',consent:grant,approvedSpeech:true}),
    {speech:{kind:'mock',enabled:()=>true,send:demoSpeech}});
  for(const scene of scenes){
    const {bytes,sampleCount}=await speak(grant,{operation:'synthesize',
      content:{language,style,phrases:spokenPhrases(scene),pronunciation:[],voice:'demo-'+language}});
    const clip={frames:Math.ceil(sampleCount/1600),sha256:sha(bytes)};
    // Exercise the WAV input path on the first row in each language with generated data only.
    if(record.importCheck){
      const folder=mkdtempSync(join(dir,'wav-'));
      try{
        writeFileSync(join(folder,'speech.wav'),bytes);
        const opened=openSpeech(folder);
        assert.equal(opened.clipChecksum,clip.sha256);
        assert.equal(opened.pcm.length,2*sampleCount);
      }finally{rmSync(folder,{recursive:true,force:true});}
    }
    record.clips.push(clip);
  }
  const pacing=schedule(record.clips.map(c=>({speechFrames:c.frames,silenceFrames:0,transitionFrames:0})),true);
  record.frames=pacing.original;
  record.seconds=Number((pacing.original/30).toFixed(2));
  return pacing.ok?'awaiting approval':'duration blocked';
}

for(const {id,topic,column} of fixtures){
  const [language,captionScript]=modes[column];
  const record={id,topic,language,captionScript,requests:0,revisions:0,importCheck:fixtures.slice(0,4).some(f=>f.id===id)};
  evidence.cases.push(record);
  try{record.stage=await evaluate(record,topic);}
  catch(error){record.stage=['INVALID_INPUT','INVALID_OUTPUT','REJECTED'].includes(error.message)?error.message:'fixture error';}
  console.log(id,record.stage,record.frames??'-',record.requests);
  write();
}
for(const [id,topic,expected] of controls){
  const record={id,language:'english',captionScript:'latin',expected,requests:0};
  try{record.actual=await evaluate(record,topic,true);}
  catch(error){record.actual=error.message==='INVALID_INPUT'&&record.requests===0?'blocked':'fixture error';}
  evidence.controls.push(record);
  console.log(id,record.actual,record.actual===expected?'pass':'investigate');
  write();
}
const fields=['id','topic','language','captionScript','stage','frames','seconds','requests','revisions',
  'creatorApproved','creatorUsable','activeSeconds','device','voice','model','templates','renderSeconds',
  'validatedFrames','masterSHA256','downloadSHA256','phonePlayback','timingEvidence','retries','firstFailure'];
const quote=value=>'"'+String(value??'').replaceAll('"','""')+'"';
writeFileSync(join(dir,'scorecard.csv'),[fields.join(','),...evidence.cases.map(row=>{
  const values={...row,voice:'demo-'+row.language,model:evidence.model,
    templates:(row.templates??[]).map(t=>t+' '+evidence.templates[t]).join(' / '),
    retries:Math.max(0,row.requests-1),firstFailure:row.stage==='awaiting approval'?'':row.stage};
  return fields.map(field=>quote(values[field])).join(',');
})].join('\r\n')+'\r\n');
const blocked=evidence.cases.filter(r=>r.stage!=='awaiting approval');
const unexpected=evidence.controls.filter(r=>r.actual!==r.expected);
console.log('Preflight:',blocked.length,'blocked drafts,',unexpected.length,'unexpected control results');
if(blocked.length||unexpected.length)process.exitCode=1;
