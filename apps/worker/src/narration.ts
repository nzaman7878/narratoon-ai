import {randomUUID} from 'node:crypto';
import {approve,type Scene} from '../../../packages/contracts/src/index.js';
import {sources} from '../../../packages/contracts/src/notes.js';
import {audition,spokenPhrases,style} from '../../../packages/contracts/src/narration.js';
import {catalog} from '../../../packages/visuals/src/registry.js';
import {beginRequest} from './recovery.js';
import {align} from '../../../packages/providers/src/alignment.js';
import type {Claim} from '../../../packages/storage/src/queue.js';
import type {openStorage} from '../../../packages/storage/src/index.js';
import type {workerProviders} from './providers.js';
import {manualInput} from './marks.js';
import {audioKey,spokenRevision} from './speech.js';
import {convert,demoSpeech,type cleanWave} from './synthesis.js';
export {geminiSpeech} from './synthesis.js';

type Store=Awaited<ReturnType<typeof openStorage>>;
export async function narrate(store:Store,claim:Claim,providers:Awaited<ReturnType<typeof workerProviders>>,signal:AbortSignal){
  const {projectId,jobId}=claim;
  const {consent,voiceId,approved}=claim.planning!;
  const sample=consent.operation==='sample';
  const {assets,projects}=store.library;
  const opened=await projects.open(projectId);
  if(!opened||opened.project.draftId!==consent.draftId||opened.draft.mode!=='assisted'||
    !voiceId)throw new Error('STALE_DRAFT');
  const {draft}=opened;
  const language=draft.plan.language as Scene['language'];
  const demo=consent.provider==='mock';
  const voice=demo&&voiceId==='demo-'+language?{language,name:voiceId,model:'espeak-ng'}:
    demo?undefined:providers.voice(voiceId);
  if(!voice||voice.language!==language||!audition[language])throw new Error('VOICE_UNAVAILABLE');
  const scenes:(Scene|undefined)[]=[];
  if(sample)scenes.push(undefined);
  else{
    const checked=approve(draft.plan,{...catalog,sources:sources(draft.notes)});
    if(!approved||!checked.ok||consent.operation!=='synthesize')throw new Error('APPROVAL_REQUIRED');
    scenes.push(...checked.value.plan.scenes);
  }
  const active=async()=>{
    signal.throwIfAborted();
    if(!await store.jobs.heartbeat(claim))throw new Error('CLAIM_LOST');
    const now=await projects.open(projectId);
    if(now?.project.draftId!==consent.draftId||now.draft.mode!=='assisted')throw new Error('STALE_DRAFT');
  };
  const cached=await assets.list(projectId);
  const clips:NonNullable<NonNullable<Claim['planning']>['clips']>=[];
  for(const scene of scenes){
    await active();
    const phrases=scene?spokenPhrases(scene):[audition[language]];
    const inputHash=audioKey(consent.operation,consent.provider,voice.model,voiceId,language,phrases);
    // Preserve confirmed user recordings in mixed projects. Only missing or
    // invalidated scenes should reach the speech adapter.
    if(scene){
      const prior=manualInput.safeParse(draft.manualTiming?.[scene.id]);
      const attached=Array.isArray(draft.clips)?draft.clips.find(c=>c.sceneId===scene.id&&c.confirmed):undefined;
      const asset=cached.find(a=>a._id===attached?.assetId&&a.type==='recording');
      if(asset?.durationMs&&prior.success&&prior.data.revision===spokenRevision(scene)&&
        prior.data.clipChecksum===asset.checksum&&
        (asset.source==='local'||asset.source===consent.provider&&asset.inputHash===inputHash)){
        await assets.read(projectId,asset._id);
        clips.push({sceneId:scene.id,assetId:asset._id,durationMs:asset.durationMs,
          format:asset.format==='mp3'?'mp3':'wav',confirmed:true,
          reviewedPhraseFallbacks:prior.data.reviewedPhraseFallbacks??[],phrases:prior.data.phrases});
        await store.jobs.saveSpeech(claim,clips);
        continue;
      }
    }
    let assetId='',durationMs=0,bytes:Buffer|undefined;
    for(const asset of cached){
      if(asset.type!=='recording'||asset.inputHash!==inputHash||asset.source!==consent.provider||
        !asset.durationMs||asset.format!=='wav')continue;
      try{bytes=await assets.read(projectId,asset._id);}
      catch{continue;}
      assetId=asset._id;durationMs=asset.durationMs;break;
    }
    if(!bytes){
      await beginRequest(store,claim,scene?'scene-'+scene.order:'sample',signal);
      const dispatch=providers.action(consent,undefined,demoSpeech,jobId);
      const wave=await dispatch(consent,scene?{operation:'synthesize',content:{
        phrases,pronunciation:[],language,voice:voice.name,style,
      }}:{operation:'sample',content:{sentence:audition[language],voice:voice.name}}) as ReturnType<typeof cleanWave>;
      await active();
      bytes=wave.bytes;durationMs=wave.durationMs;assetId=randomUUID();
      const stored=await assets.store(projectId,'originals/'+assetId,bytes,{
        _id:assetId,type:'recording',source:consent.provider,rights:'generated',version:voice.model,
        inputHash,durationMs,sampleCount:wave.sampleCount,format:'wav',retention:'original',
      });
      await active();
      bytes=await assets.read(projectId,assetId);
      cached.push(stored);
    }
    if(!scene)return store.jobs.finishPlan(claim,{sample:assetId,voiceId});
    // A confirmed mark set belongs to the exact verified asset and spoken revision.
    const prior=draft.manualTiming?.[scene.id];
    if(prior?.confirmed&&prior.revision===spokenRevision(scene)&&
      cached.some(a=>a._id===assetId&&a.checksum===prior.clipChecksum)){
      clips.push({sceneId:scene.id,assetId,durationMs,format:'wav',confirmed:false,
        reviewedPhraseFallbacks:prior.reviewedPhraseFallbacks??[],phrases:prior.phrases});
      await store.jobs.saveSpeech(claim,clips);
      continue;
    }
    const saved=claim.planning?.clips?.[clips.length];
    if(saved?.sceneId===scene.id&&saved.assetId===assetId&&saved.phrases.length===scene.phrases.length&&
      saved.phrases.every((p,i)=>scene.phrases[i]?.id===p.id)){
      clips.push(saved);
      continue;
    }
    await store.jobs.verified(claim,'ALIGNING',clips.length);
    const normalized={...scene,narration:{...scene.narration,pronunciations:[]},
      phrases:scene.phrases.map((p,i)=>({...p,spokenText:phrases[i]!}))};
    const local=await align(normalized,convert(bytes,'wav',16000));
    const marks=local?.phrases;
    const valid=marks?.every((m,i)=>m.startMs>=(marks[i-1]?.endMs??0)&&m.endMs>m.startMs&&m.endMs<=durationMs);
    clips.push({sceneId:scene.id,assetId,durationMs,format:'wav',confirmed:false,reviewedPhraseFallbacks:[],
      phrases:scene.phrases.map(({id},i)=>({id,startMs:valid?marks![i]!.startMs:null,endMs:valid?marks![i]!.endMs:null}))});
    await store.jobs.saveSpeech(claim,clips);
  }
  await active();
  await store.jobs.finishPlan(claim,{clips,voiceId,provider:consent.provider});
}
