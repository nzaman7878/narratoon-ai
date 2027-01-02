import {fork} from 'node:child_process';
import {createHash,randomUUID} from 'node:crypto';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {approve,validateTiming} from '../../../packages/contracts/src/index.js';
import {roundFrame} from '../../../packages/contracts/src/timing.js';
import type {openStorage} from '../../../packages/storage/src/index.js';
import type {Artifact,Claim,Recovery} from '../../../packages/storage/src/queue.js';
import {catalog} from '../../../packages/visuals/src/registry.js';
import {schedule} from './pacing.js';
import {manualInput} from './marks.js';
import {spokenPhrases} from '../../../packages/contracts/src/narration.js';
import {audioKey,openSpeech,spokenRevision} from './speech.js';

type Store=Awaited<ReturnType<typeof openStorage>>;
const sha=(b:Buffer)=>createHash('sha256').update(b).digest('hex');
export class PipelineError extends Error{
  constructor(public reason:'TRANSIENT'|'DAILY_QUOTA'|'INVALID_INPUT'|'NEEDS_REVIEW'|'FAILED',public delay=0,public recovery?:Recovery){
    super(reason);
  }
}
function render(root:string,cache:string,signal:AbortSignal,sourceIds:string[]){
  return new Promise<string>((resolve,reject)=>{
    const child=fork(new URL('./assemble.js',import.meta.url),[],{
      signal,stdio:['ignore','ignore','ignore','ipc'],execArgv:[],
      env:{PATH:process.env.PATH,SystemRoot:process.env.SystemRoot,TEMP:process.env.TEMP,
        TMP:process.env.TMP,USERPROFILE:process.env.USERPROFILE,HOME:process.env.HOME},
    });
    let run='';
    let recovery:Recovery|undefined;
    child.on('message',(msg:{run?:string;recovery?:Recovery})=>{
      if(msg.recovery)recovery=msg.recovery;
      if(msg.run && /^assembly-[a-zA-Z0-9_-]+$/.test(msg.run)) run=msg.run;
    });
    child.once('error',()=>reject(new PipelineError('FAILED')));
    child.once('exit',code=>{
      if(code===0 && run) resolve(join(root,'renders',run));
      else reject(new PipelineError(recovery?.code==='DURATION'?'INVALID_INPUT':'FAILED',0,recovery));
    });
    child.send({root,cache,sourceIds});
  });
}

export async function execute(store:Store,c:Claim,signal:AbortSignal,onSaved:(stage:string)=>void){
  const {jobs,library}=store;
  const {projectId,revisionId,inputHash}=c;
  async function checkpoint(stage:string,artifacts:Artifact[]){
    await jobs.checkpoint(c,stage,artifacts);
    onSaved(stage);
  }
  const revision=await library.revisions.get(projectId,revisionId);
  if(!revision || revision.inputHash!==inputHash) throw new PipelineError('INVALID_INPUT');
  const result=approve(revision.plan,{...catalog,sources:new Set<string>(revision.sourceIds??[])});
  if(!result.ok || !isDeepStrictEqual(result.value.pins,revision.pins)) throw new PipelineError('INVALID_INPUT',0,{code:'ARTWORK'});
  const {plan,pins}=result.value;
  const refs=revision.voice.recordingRefs as string[];
  if(!Array.isArray(refs) || refs.length!==plan.scenes.length) throw new PipelineError('INVALID_INPUT');
  let frames=0,originals=0;
  for(const id of refs){
    const clip=await library.assets.get(projectId,id);
    frames+=Math.ceil((clip?.sampleCount??0)/1600);
    originals+=clip?.bytes??0;
  }
  const requiredBytes=(256+Math.max(1800,Math.min(2700,frames)))*1024**2+frames*3200+originals;
  const availableBytes=store.freeBytes();
  if(availableBytes<requiredBytes)throw new PipelineError('FAILED',0,{code:'STORAGE',requiredBytes,availableBytes});
  const {dir,cache,work}=store.workspace(projectId,c.jobId,randomUUID());
  const source=join(dir,'recordings');
  mkdirSync(source);
  const active=async()=>{
    signal.throwIfAborted();
    if(!await jobs.heartbeat(c)) throw new Error('CLAIM_LOST');
  };
  async function load(a:Artifact){
    const bytes=await library.assets.read(projectId,a.id);
    if(sha(bytes)!==a.checksum) throw new PipelineError('NEEDS_REVIEW');
    return bytes;
  }
  async function save(type:string,bytes:Buffer,timingKey?:string):Promise<Artifact>{
    await active();
    const id=randomUUID();
    const path=type==='master'?'revisions/'+revisionId+'/masters/'+id+'.mp4':
      type==='manifest'?'revisions/'+revisionId+'/manifests/'+id+'.json':work+'/'+id;
    await library.assets.store(projectId,path,bytes,{_id:id,type,revisionId,inputHash:timingKey??inputHash,version:timingKey?'timing-1':'1',
      source:'local',rights:'project',retention:type==='checkpoint'?'temporary':'pinned'});
    return {id,checksum:sha(bytes)};
  }

  // Only a contiguous, verified prefix can be reused after interruption.
  let index=0;
  async function resume(stage:string){
    const previous=c.checkpoints[index];
    if(previous?.stage===stage && previous.inputHash===inputHash){
      try{
        for(const a of previous.artifacts) await load(a);
        index++;
        await jobs.verified(c,stage,index);
        return previous.artifacts;
      }catch{ /* Regenerate this stage and its dependents. */ }
    }
    index=c.checkpoints.length;
    return null;
  }
  const bytes=Buffer.from(JSON.stringify(plan));
  if(!await resume('PREPARING')) await checkpoint('PREPARING',[await save('checkpoint',bytes)]);
  writeFileSync(join(source,'plan.json'),bytes);
  const recordings:Artifact[]=[];
  for(const [i,id] of refs.entries()){
    await active();
    const asset=await library.assets.get(projectId,id);
    const invalid=new PipelineError('INVALID_INPUT',0,{code:'RECORDING',sceneId:plan.scenes[i]!.id});
    if(!asset || asset.type!=='recording') throw invalid;
    if(['gemini','mock'].includes(asset.source)){
      const scene=plan.scenes[i]!;
      if(asset.version!==revision.voice.model||asset.source!==revision.voice.provider||
        asset.inputHash!==audioKey('synthesize',asset.source,asset.version,revision.voice.voiceId,
          scene.language,spokenPhrases(scene)))throw invalid;
    }
    const ref={id,checksum:asset.checksum};
    const clip=await load(ref).catch(()=>{throw invalid;});
    const folder=join(source,String(i+1));
    mkdirSync(folder);
    writeFileSync(join(folder,clip.toString('ascii',0,4)==='RIFF'?'speech.wav':'speech.mp3'),clip);
    recordings.push(ref);
  }
  if(!await resume('CREATING_NARRATION')) await checkpoint('CREATING_NARRATION',recordings);
  const aligned=await resume('ALIGNING');
  const timings:Artifact[]=[];
  const timingHits:number[]=[];
  const priorRender=(await library.renders.list(projectId)).find(r=>r.availability==='AVAILABLE');
  const prior=priorRender?await library.revisions.get(projectId,priorRender.revisionId):null;
  const sharedAudio:number[]=[];
  if(prior){
    const previous=new Map<string,string>();
    for(const [i,s] of prior.plan.scenes.entries())previous.set(s.id,prior.voice.recordingRefs[i]);
    plan.scenes.forEach((s,i)=>{if(previous.get(s.id)===refs[i])sharedAudio.push(i+1);});
  }
  const lengths:{id:string;frames:number}[]=[];
  for(const [i,scene] of plan.scenes.entries()){
    await active();
    const folder=join(source,String(i+1));
    const file=join(folder,'timeline.json');
    if(aligned){
      timingHits.push(i+1);
      const saved=await load(aligned[i]!);
      lengths.push({id:scene.id,frames:JSON.parse(saved.toString('utf8')).manifest.frameCount});
      writeFileSync(file,JSON.stringify({...JSON.parse(saved.toString('utf8')),pins}));
      continue;
    }
    const marks=manualInput.safeParse(revision.mix.manualTiming?.[scene.id]);
    if(!marks.success||marks.data.clipChecksum!==recordings[i]!.checksum||marks.data.revision!==spokenRevision(scene))
      throw new PipelineError('INVALID_INPUT',0,{code:'TIMING',sceneId:scene.id});
    // Positions, labels, displayed spelling and unrelated registry pins do not affect local marks.
    const timingKey=sha(Buffer.from(JSON.stringify(['timing-1',marks.data])));
    const cached=await library.assets.timeline(projectId,timingKey);
    if(cached){
      const ref={id:cached._id,checksum:cached.checksum};
      const saved=await load(ref).then(b=>JSON.parse(b.toString('utf8'))).catch(()=>null);
      const verified=validateTiming(scene,saved?.manifest);
      if(verified.ok&&saved.revision===marks.data.revision&&verified.value.manifest.clipChecksum===marks.data.clipChecksum&&
        verified.value.manifest.globalStartFrame===0&&isDeepStrictEqual(marks.data.phrases,
          verified.value.manifest.phrases.map(({id,startMs,endMs})=>({id,startMs,endMs})))){
        const timeline=Buffer.from(JSON.stringify({pins,revision:marks.data.revision,manifest:verified.value.manifest}));
        writeFileSync(file,timeline);
        lengths.push({id:scene.id,frames:verified.value.manifest.frameCount});
        timingHits.push(i+1);
        timings.push(ref);
        continue;
      }
    }
    const {pcm,clipChecksum}=(()=>{
      try{return openSpeech(folder);}
      catch{throw new PipelineError('INVALID_INPUT',0,{code:'RECORDING',sceneId:scene.id});}
    })();
    if(marks.data.clipChecksum!==clipChecksum)
      throw new PipelineError('INVALID_INPUT',0,{code:'TIMING',sceneId:scene.id});
    const sampleCount=pcm.length/2;
    const timing=validateTiming(scene,{
      sceneId:scene.id,sampleCount,clipChecksum,durationMs:Math.ceil(sampleCount/48),
      frameCount:Math.ceil(sampleCount/1600),globalStartFrame:0,alignment:{method:'manual',confirmed:true},
      dependencyVersions:{timeline:'1.0'},reviewedPhraseFallbacks:marks.data.reviewedPhraseFallbacks,
      phrases:marks.data.phrases.map(p=>({...p,startFrame:roundFrame(p.startMs),endFrame:roundFrame(p.endMs)})),
    });
    if(!timing.ok) throw new PipelineError('INVALID_INPUT',0,{code:'TIMING',sceneId:scene.id});
    lengths.push({id:scene.id,frames:timing.value.manifest.frameCount});
    const timeline=Buffer.from(JSON.stringify({pins,revision:marks.data.revision,manifest:timing.value.manifest}));
    writeFileSync(file,timeline);
    timings.push(await save('checkpoint',timeline,timingKey));
  }
  if(!aligned) await checkpoint('ALIGNING',timings);

  // Local generation uses cuts, with only the final hold available for adjustment.
  const pacing=schedule(lengths.map(row=>({speechFrames:row.frames,silenceFrames:0,transitionFrames:0})),true);
  if(!pacing.ok)throw new PipelineError('INVALID_INPUT',0,{code:'DURATION',frames:pacing.original,
    longest:lengths.sort((a,b)=>b.frames-a.frames).slice(0,3)});
  if(!await resume('RENDERING')) await checkpoint('RENDERING',aligned??timings);
  let artifacts=await resume('VALIDATING');
  if(!artifacts){
    await active();
    const run=await render(dir,cache,signal,revision.sourceIds??[]);
    await active();
    const master=readFileSync(join(run,'master.mp4'));
    const report=JSON.parse(readFileSync(join(run,'master.json'),'utf8'));
    if(report.sha256!==sha(master) || report.bytes!==master.length) throw new PipelineError('FAILED',0,{code:'INTEGRITY'});
    const manifest=Buffer.from(JSON.stringify({report,timingHits,sharedAudio,previousVersion:prior?.number,
      schedule:JSON.parse(readFileSync(join(run,'schedule.json'),'utf8')),
      cache:JSON.parse(readFileSync(join(run,'cache-report.json'),'utf8')),timelines:aligned??timings}));
    artifacts=[await save('master',master),await save('manifest',manifest)];
    await checkpoint('VALIDATING',artifacts);
  }
  const [master,manifest]=artifacts;
  if(!master || !manifest) throw new PipelineError('FAILED',0,{code:'INTEGRITY'});
  const {report}=JSON.parse((await load(manifest)).toString('utf8'));
  if(report.sha256!==master.checksum || (await load(master)).length!==report.bytes) throw new PipelineError('FAILED',0,{code:'INTEGRITY'});
  await active();
  await jobs.publish(c,master,manifest.id,report);
}
