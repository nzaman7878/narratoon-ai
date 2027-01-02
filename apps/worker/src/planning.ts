import {randomUUID} from 'node:crypto';
import type {z} from 'zod';
import {approve,readDraft} from '../../../packages/contracts/src/index.js';
import {noteBlocks} from '../../../packages/contracts/src/notes.js';
import {templateRules} from '../../../packages/contracts/src/templates.js';
import type {Scene} from '../../../packages/contracts/src/scene.js';
import {catalog} from '../../../packages/visuals/src/registry.js';
import {beginRequest} from './recovery.js';
import type {Repair} from '../../../packages/providers/src/policy.js';
import type {Claim} from '../../../packages/storage/src/queue.js';
import type {openStorage} from '../../../packages/storage/src/index.js';
import type {workerProviders} from './providers.js';
import {translation,protectedTerms} from '../../../packages/contracts/src/translation.js';
import {board,ideas,scene,simulate,translated} from './text.js';

function build(input:z.infer<typeof scene>,index:number,refs:string[],language:Scene['language'],
  captionScript:Scene['captionScript']):Scene{
  const {template,purpose,labels}=input;
  const slots=templateRules[template].required;
  if(labels.length!==slots.length)throw new Error('LABEL_COUNT');
  const phrases=input.phrases.map(p=>({...p,id:randomUUID()}));
  const objects:Scene['objects']=slots.map((slot,i)=>({
    id:randomUUID(),slot,label:labels[i]!,asset:'primitive.label',sizePreset:'regular',
  }));
  const animations:Scene['animations']=objects.map((object,i)=>({
    objectId:object.id,type:'reveal',anchorPhraseId:phrases[Math.min(i,phrases.length-1)]!.id,
  }));
  if(template==='process_flow'){
    const id=randomUUID();
    objects.push({id,slot:'path',asset:'primitive.arrow',sizePreset:'regular',label:''});
    animations.push({type:'connect',objectId:id,anchorPhraseId:phrases.at(-1)!.id,from:objects[0]!.id,to:objects[1]!.id});
  }
  const text=phrases.map(p=>p.spokenText).join(' ');
  return {schemaVersion:1,id:randomUUID(),order:index+1,language,captionScript,purpose,template,phrases,
    objects,animations,narration:{text,pronunciations:[]},estimatedDurationMs:Math.max(2000,text.split(/\s+/).length*400),
    sourceRefs:input.sourceRefs.map(n=>refs[n-1]??'unknown')};
}

export async function planJob(store:Awaited<ReturnType<typeof openStorage>>,claim:Claim,
  providers:Awaited<ReturnType<typeof workerProviders>>,signal:AbortSignal){
  const {consent,selected}=claim.planning!;
  const {operation}=consent;
  const opened=await store.library.projects.open(claim.projectId);
  if(!opened||opened.project.draftId!==consent.draftId)throw new Error('STALE_DRAFT');
  const {draft}=opened;
  const {objective,title,language,captionScript,audience}=draft.plan;
  const common={topic:objective,audience:audience||'',language};
  const chosen=new Set(selected);
  const blocks=noteBlocks(draft.notes??undefined).filter(b=>chosen.has(b.id));
  const refs=blocks.map(b=>b.id);
  const content={...common,script:captionScript,templates:[...catalog.templates.keys()],
    notes:blocks.map(b=>b.text).join('\n\n')};
  const target=claim.planning!.target;
  const source=target?.revisionId?(await store.library.revisions.get(claim.projectId,target.revisionId))?.plan:draft.plan;
  if(operation==='translate'&&(!target||!source))throw new Error('INVALID_TARGET');
  const fields=target?translation(source,target).fields:[];
  const encode=({key,value}:typeof fields[number])=>JSON.stringify({key,value});
  const copy={text:fields.filter(f=>f.kind!=='label').map(encode),labels:fields.filter(f=>f.kind==='label').map(encode),
    facts:fields.flatMap(f=>protectedTerms(f.value)),language:target?.language??'',script:target?.captionScript??''};
  let repair:Repair|undefined=claim.planning!.repair;
  for(let pass=repair?1:0;pass<2;pass++){
    signal.throwIfAborted();
    await beginRequest(store,claim,repair?'repair':'plan',signal,repair);
    const send=providers.action(consent,undefined,simulate);
    const raw=await (operation==='translate'?send(consent,{operation,content:copy},repair):
      operation==='brainstorm'?send(consent,{operation,content:common},repair):
      send(consent,{operation:'storyboard',content},repair));
    if(typeof raw!=='string'||raw.length>48000)throw new Error('INVALID_OUTPUT');
    let result:unknown;
    try{
      const input:unknown=JSON.parse(raw);
      if(operation==='translate'&&target){
        const {entries}=translated.parse(input);
        const mapped=new Map(entries.map(row=>[row.key,row.value]));
        if(entries.length!==fields.length||mapped.size!==fields.length)throw new Error('FIELD_MISMATCH');
        const values=fields.map(f=>mapped.get(f.key)??'');
        const candidate=translation(source,target,values);
        if(!readDraft(candidate.plan).ok)throw new Error('INVALID_TRANSLATION');
        result={values};
      }else if(operation==='brainstorm'){
        const data=ideas.parse(input);
        if(data.suggestions.some(s=>!readDraft({schemaVersion:1,title:s.topic,objective:s.angle+' '+s.takeaway}).ok))
          throw new Error('UNSAFE_CONTENT');
        result=data;
      }else{
        const data=board.parse(input);
        if(data.question){
          if(data.scenes.length||!readDraft({schemaVersion:1,objective:data.question}).ok)throw new Error('INVALID_QUESTION');
          result={question:data.question};
        }else{
          const scenes=data.scenes.map((s,i)=>build(s,i,refs,language,captionScript));
          const checked=approve({schemaVersion:1,title,language,captionScript,audience:audience||'General audience',
            objective,scenes},{...catalog,sources:new Set(refs)});
          if(!checked.ok)throw new Error(checked.errors[0]?.code);
          result={plan:checked.value.plan};
        }
      }
    }catch(error){
      if(pass)throw new Error('INVALID_OUTPUT');
      const message=(error as Error).message;
      repair={invalid:raw,issue:/^[A-Z_]{1,64}$/.test(message)?message:'INVALID_JSON_SCHEMA'};
      continue;
    }
    signal.throwIfAborted();
    return store.jobs.finishPlan(claim,result);
  }
}
