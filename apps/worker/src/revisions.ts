import {randomUUID} from 'node:crypto';
import {approve,type Plan} from '../../../packages/contracts/src/index.js';
import {sources} from '../../../packages/contracts/src/notes.js';
import {revision,selectedScenes,type Scope} from '../../../packages/contracts/src/revisions.js';
import {catalog,installed} from '../../../packages/visuals/src/registry.js';
import type {Repair} from '../../../packages/providers/src/policy.js';
import type {Claim} from '../../../packages/storage/src/queue.js';
import type {openStorage} from '../../../packages/storage/src/index.js';
import type {workerProviders} from './providers.js';
import {beginRequest} from './recovery.js';

function localChanges(plan:Plan,scope:Scope){
  const text=scope.instruction;
  const scenes=selectedScenes(plan,scope);
  const ask=(question:string)=>({question,edits:[]});
  const larger=/\b(larger|bigger|increase|enlarge)\b/i.test(text);
  const smaller=/\b(smaller|shrink|decrease|reduce)\b/i.test(text);
  if(larger&&smaller)return ask('Should the labels be larger or smaller?');
  const namedLabel=/\blabel\s+["“]([^"”]+)["”]/i.exec(text)?.[1];
  const edits=[];
  const replace=/\b(label|caption|narration|speech)\s+(?:from\s+)?["“]([^"”]+)["”]\s+(?:to|with)\s+["“]([^"”]+)["”]/i.exec(text);
  const move=/move scene (\d+) to (?:position )?(\d+)/i.exec(text);
  if(move&&!scope.sceneId)return {question:'',edits:[{scene:Number(move[1]),item:1,field:'order',value:move[2]}]};
  for(const scene of scenes){
    const number=plan.scenes.indexOf(scene)+1;
    if(replace){
      const field=replace[1]!.toLowerCase();
      const key=field==='label'?'label':field==='caption'?'displayText':'spokenText';
      const items=key==='label'?scene.objects.map(o=>o.label):scene.phrases.map(p=>p[key]);
      for(const [i,before] of items.entries())if(before.includes(replace[2]!)){
        const value=before.replaceAll(replace[2]!,()=>replace[3]!);
        edits.push({scene:number,item:i+1,field:key,value});
        if(key==='spokenText'&&scene.phrases[i]?.displayText===before)
          edits.push({scene:number,item:i+1,field:'displayText',value});
      }
    }else if((larger||smaller)&&/\blabels?\b/i.test(text)){
      const value=larger?'large':'small';
      for(const [i,o] of scene.objects.entries())if(o.label&&(!namedLabel||o.label===namedLabel)&&o.slot!=='path'&&o.labelSize!==value)
        edits.push({scene:number,item:i+1,field:'labelSize',value});
    }
  }
  return edits.length?{question:'',edits}:ask('Which change should I make? Try “larger labels” or caption "old" to "new".');
}

export async function reviseJob(store:Awaited<ReturnType<typeof openStorage>>,claim:Claim,
  providers:Awaited<ReturnType<typeof workerProviders>>,signal:AbortSignal){
  const {projectId}=claim;
  const {consent,scope}=claim.planning!;
  const current=await store.library.projects.open(projectId);
  if(!scope||!current||current.project.draftId!==consent.draftId)throw new Error('STALE_DRAFT');
  const frozen=scope.revisionId?await store.library.revisions.get(projectId,scope.revisionId):null;
  if(scope.revisionId&&!frozen)throw new Error('INVALID_SOURCE');
  const registry={...catalog,sources:frozen?new Set<string>(frozen.sourceIds):sources(current.draft.notes)};
  const checked=approve(frozen?.plan??current.draft.plan,registry);
  if(!checked.ok)throw new Error('INVALID_SOURCE');
  const source=checked.value.plan;
  const scenes=selectedScenes(source,scope).map(s=>JSON.stringify({
    scene:s.order,language:s.language,script:s.captionScript,purpose:s.purpose,template:s.template,
    estimatedDurationMs:s.estimatedDurationMs,phrases:s.phrases.map(({spokenText,displayText})=>({spokenText,displayText})),
    objects:s.objects.map(({label,asset,slot,sizePreset,labelSize})=>({label,asset,slot,sizePreset,labelSize})),
    assets:[...installed.keys()],
  }));
  let repair:Repair|undefined=claim.planning!.repair;
  for(;;){
    signal.throwIfAborted();
    const local=consent.provider==='local';
    let raw:string;
    if(local)raw=JSON.stringify(localChanges(source,scope));
    else{
      await beginRequest(store,claim,repair?'repair':'revise',signal,repair);
      const reply=await providers.action(consent)(consent,{operation:'revise',content:{instruction:scope.instruction,scenes}},repair);
      if(typeof reply!=='string'||reply.length>48000)throw new Error('INVALID_OUTPUT');
      raw=reply;
    }
    let result;
    try{
      const input:unknown=JSON.parse(raw);
      const {review}=revision(source,scope,input,registry);
      result={proposalId:randomUUID(),review,input};
    }catch(error){
      if(local||repair)throw new Error('INVALID_OUTPUT');
      const code=(error as Error).message;
      repair={invalid:raw,issue:/^[A-Z_]{1,64}$/.test(code)?code:'INVALID_JSON_SCHEMA'};
      continue;
    }
    signal.throwIfAborted();
    return store.jobs.finishPlan(claim,result);
  }
}
