import type {Router,Request} from 'express';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import {approve} from '../../../packages/contracts/src/index.js';
import {validTarget} from '../../../packages/contracts/src/translation.js';
import {sources} from '../../../packages/contracts/src/notes.js';
import {count,disclosureVersion} from '../../../packages/providers/src/policy.js';
import {catalog} from '../../../packages/visuals/src/registry.js';
import {QueueError} from '../../../packages/storage/src/queue.js';
import {id,Problem,type Store} from './http.js';

const generation=z.strictObject({draftId:id,draftVersion:z.int().positive(),
  approval:z.enum(['story','variant']),displayOnly:z.boolean().optional(),storyApprovalId:id.optional()});

function action(req:Request,body:unknown){
  const hash=createHash('sha256').update(JSON.stringify([req.path,body])).digest('hex');
  return {projectId:id.parse(req.params.project),key:req.get('Idempotency-Key')!,hash};
}

const speech=z.strictObject({
  kind:z.enum(['sample','synthesize']),draftId:id,draftVersion:z.int().positive(),voiceId:id,
  version:z.literal(disclosureVersion),provider:z.enum(['mock','gemini']),approved:z.boolean(),
});
export const targetSchema=z.strictObject({
  language:z.enum(['english','hindi','hinglish']),captionScript:z.enum(['latin','devanagari','roman','mixed']),
  revisionId:id.optional(),
});
const translate=z.strictObject({
  kind:z.literal('translate'),draftId:id,draftVersion:z.int().positive(),target:targetSchema,
  version:z.literal(disclosureVersion),provider:z.enum(['mock','gemini']),
});
const revise=z.strictObject({
  kind:z.literal('revise'),draftId:id,draftVersion:z.int().positive(),version:z.literal(disclosureVersion),
  instruction:z.string().trim().min(1).refine(s=>count(s)<=2000),sceneId:z.string().min(1).optional(),
  revisionId:id.optional(),provider:z.enum(['local','gemini']),
});
const planning=z.strictObject({
  kind:z.enum(['brainstorm','storyboard']),draftId:id,draftVersion:z.int().positive(),
  version:z.literal(disclosureVersion),provider:z.enum(['mock','gemini']),selected:z.array(id),
});

export function jobRoutes(api:Router,store:Store,status:()=>Promise<{mock:boolean;remotePlanning:boolean;voices:{language:string;id:string}[]}>){
  const {jobs}=store;
  api.post('/projects/:project/plans',async(req,res)=>{
    const body=z.union([planning,speech,translate,revise]).parse(req.body);
    const command=action(req,body);
    const {projectId}=command;
    const {draftId,draftVersion,kind,provider,version}=body;
    if(!req.get('If-Match'))throw new Problem(428,'PRECONDITION_REQUIRED');
    if(req.get('If-Match')!=='"'+draftId+':'+draftVersion+'"')throw new Problem(400,'INVALID_ETAG');
    const opened=await store.library.projects.open(projectId);
    if(!opened)throw new Problem(404,'UNKNOWN_RESOURCE');
    const {project,draft}=opened;
    if(project.draftId!==draftId||project.draftVersion!==draftVersion)throw new Problem(412,'STALE_DRAFT',{current:{draftId:project.draftId,draftVersion:project.draftVersion}});
    if(body.kind==='revise'){
      if(provider==='gemini'&&(draft.mode!=='assisted'||!(await status()).remotePlanning))
        throw new Problem(409,'PROVIDER_DISABLED');
      const frozen=body.revisionId?await store.library.revisions.get(projectId,body.revisionId):null;
      if(body.revisionId&&!frozen)throw new Problem(404,'UNKNOWN_RESOURCE');
      const source=approve(frozen?.plan??draft.plan,{...catalog,
        sources:frozen?new Set<string>(frozen.sourceIds):sources(draft.notes)});
      if(!source.ok)throw new Problem(422,'INVALID_STORY');
      const {scenes}=source.value.plan;
      let sceneId=body.sceneId;
      const mentioned=/\bscene\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/i.exec(body.instruction);
      if(mentioned&&!/\b(move|reorder|swap)\b/i.test(body.instruction)){
        const words='one two three four five six seven eight nine ten eleven twelve'.split(' ');
        const value=mentioned[1]!.toLowerCase();
        const row=scenes[(Number(value)||words.indexOf(value)+1)-1];
        if(!row||sceneId&&row.id!==sceneId)throw new Problem(422,'SCOPE_CONFLICT');
        sceneId=row.id;
      }
      if(sceneId&&!scenes.some(s=>s.id===sceneId))throw new Problem(422,'INVALID_SCOPE');
      const scope={instruction:body.instruction,sceneId,revisionId:body.revisionId,previousTitle:project.title};
      const consent={projectId,draftId,draftVersion,operation:body.kind,provider:body.provider,version};
      return res.status(202).json(await jobs.plan(command,{consent,scope,selected:[]}));
    }
    if(draft.mode!=='assisted')throw new Problem(409,'MANUAL_ONLY');
    const {objective,audience,language,captionScript,scenes,title}=draft.plan;
    const available=await status();
    if(body.kind==='translate'){
      const {target}=body;
      const source=target.revisionId?(await store.library.revisions.get(projectId,target.revisionId))?.plan:draft.plan;
      if(!source||!validTarget(source,target))throw new Problem(422,'INVALID_TARGET');
      if(provider==='mock'?!available.mock:!available.remotePlanning)throw new Problem(409,'PROVIDER_DISABLED');
      const consent={projectId,draftId,draftVersion,operation:body.kind,provider,version};
      return res.status(202).json(await jobs.plan(command,{consent,selected:[],target}));
    }
    if('voiceId' in body){
      if((provider==='mock')!==available.mock||!available.voices.some(v=>v.id===body.voiceId&&v.language===language))
        throw new Problem(409,'VOICE_UNAVAILABLE');
      if(kind==='synthesize'){
        const checked=approve(draft.plan,{...catalog,sources:sources(draft.notes)});
        if(draft.voice?.voiceId!==body.voiceId||!body.approved||!checked.ok||draft.unresolved?.length)throw new Problem(422,'APPROVAL_REQUIRED');
      }else if(body.approved)throw new Problem(422,'INVALID_INPUT');
      const consent={projectId,draftId,draftVersion,operation:body.kind,provider,version};
      const reply=await jobs.plan(command,{consent,selected:[],voiceId:body.voiceId,approved:body.approved});
      return res.status(202).json(reply);
    }
    const {selected}=body;
    const ids=sources(draft.notes??undefined);
    if(!language||!captionScript||!objective?.trim()||scenes?.length||count(objective)>2000||
       count(audience??'')>2000||count(draft.notes??'')>20000||new Set(selected).size!==selected.length||
       selected.some(key=>!ids.has(key))||(kind==='brainstorm'?selected.length:!title?.trim()))
      throw new Problem(422,'INVALID_INPUT');
    if(provider==='mock'?!available.mock:!available.remotePlanning)throw new Problem(409,'PROVIDER_DISABLED');
    const consent={projectId,draftId,draftVersion,operation:kind,provider,version};
    res.status(202).json(await jobs.plan(command,{consent,selected}));
  });
  api.post('/projects/:project/generations',async(req,res)=>{
    const body=generation.parse(req.body);
    const request=action(req,body);
    const tag=req.get('If-Match');
    if(!tag) throw new Problem(428,'PRECONDITION_REQUIRED');
    if(tag!=='"'+body.draftId+':'+body.draftVersion+'"') throw new Problem(400,'INVALID_ETAG');
    try{
      const reply=await jobs.admit({...request,...body},(plan,draft)=>{
        const result=approve(plan,{...catalog,sources:sources(draft.notes)});
        if(!result.ok) throw new Problem(422,result.errors[0]!.code,{field:result.errors[0]!.field});
        const scenes=result.value.plan.scenes;
        if(draft.unresolved?.length || draft.recordingRefs?.length!==scenes.length ||
          scenes.some(scene=>draft.manualTiming?.[scene.id]?.confirmed!==true))
          throw new Problem(422,'INCOMPLETE_STORY');
        return result.value;
      });
      res.status(202).json(reply);
    }catch(error){
      if(error instanceof QueueError && error.message==='STALE_DRAFT'){
        const current=await store.library.projects.open(request.projectId);
        if(!current) throw new Problem(404,'UNKNOWN_RESOURCE');
        const {draftId,draftVersion}=current.project;
        throw new Problem(412,'STALE_DRAFT',{current:{draftId,draftVersion}});
      }
      throw error;
    }
  });
  api.get('/projects/:project/jobs/:job',async(req,res)=>{
    const status=await jobs.status(id.parse(req.params.project),id.parse(req.params.job));
    res.json({...status,freeBytes:status.recovery?.code==='STORAGE'?store.freeBytes():undefined});
  });
  for(const kind of ['cancel','retry'] as const){
    api.post('/projects/:project/jobs/:job/'+kind,async(req,res)=>{
      const body=z.strictObject({}).parse(req.body??{});
      const command=action(req,body),jobId=id.parse(req.params.job);
      if(kind==='retry'){
        const status=await jobs.status(command.projectId,jobId);
        if(status.recovery?.code==='STORAGE'){
          const requiredBytes=status.recovery.requiredBytes??256*1024**2;
          const availableBytes=store.freeBytes();
          if(availableBytes<requiredBytes)throw new Problem(507,'DISK_FULL',{requiredBytes,availableBytes});
        }
      }
      const reply=await jobs.control(command,jobId,kind);
      res.status(kind==='retry'?202:200).json(reply);
    });
  }
}
