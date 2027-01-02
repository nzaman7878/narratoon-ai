import {storageRoutes} from './storage.js';
import {providerRoutes} from './providers.js';
import {count,disclosureVersion} from '../../../packages/providers/src/policy.js';
import {exportRoutes} from './exports.js';
import {revision as buildRevision,storyContent} from '../../../packages/contracts/src/revisions.js';
import {translation} from '../../../packages/contracts/src/translation.js';
import {jobRoutes,targetSchema} from './jobs.js';
import express,{type Request} from 'express';
import {z} from 'zod';
import {approve,readDraft,type Plan} from '../../../packages/contracts/src/index.js';
import {sources} from '../../../packages/contracts/src/notes.js';
import {templateRules} from '../../../packages/contracts/src/templates.js';
import {catalog,installed} from '../../../packages/visuals/src/registry.js';
import {commands,errors,id,missing,Problem,send,transport,type Store} from './http.js';
import {recordings} from './recordings.js';
import {clipList,sceneAudio} from './scene-audio.js';
import {manualInput} from '../../worker/src/marks.js';

const language=z.enum(['english','hindi','hinglish']);
const script=z.enum(['latin','devanagari','roman','mixed']);
const title=z.string().trim().min(1).max(200);
const mode=z.enum(['manual','assisted']);
const pair={language:language.optional(),captionScript:script.optional()};
const create=z.strictObject({title,mode,...pair,topic:z.string().trim().min(1).refine(v=>count(v)<=2000).optional()});
const edit=z.strictObject({
  clips:clipList.optional(),
  storyboard:z.strictObject({previousTitle:title}).optional(),
  idea:z.strictObject({previousTitle:title,start:z.boolean(),mode:mode.optional()}).optional(),
  plan:z.unknown(),...pair,notes:z.string().refine(v=>count(v)<=20000),
  voice:z.record(id,z.union([z.string().max(256),z.boolean(),z.number()])),
  recordingRefs:z.array(id).optional(),manualTiming:z.record(id,z.json()).optional(),
  unresolved:z.array(z.string().max(512)).optional(),
});
const page=z.strictObject({cursor:id.optional(),limit:z.coerce.number().int().min(1).max(100).default(25)});

const registryVersion='1.2';

function storyIssues(plan:unknown,notes?:string){
  const validation=approve(plan,{...catalog,sources:sources(notes)});
  return validation.ok?[]:validation.errors;
}
function checkPair(lang?:string,caption?:string){
  if(!lang && !caption) return;
  if((lang==='english' && caption==='latin') || (lang==='hindi' && caption==='devanagari') ||
    (lang==='hinglish' && (caption==='roman' || caption==='mixed'))) return;
  throw new Problem(422,'LANGUAGE_REQUIRED',{field:'captionScript'});
}

function windowOf<T extends {_id:string}>(items:T[],query:z.infer<typeof page>){
  const start=query.cursor?items.findIndex(item=>item._id===query.cursor)+1:0;
  if(query.cursor && !start) throw new Problem(400,'INVALID_CURSOR');
  const rows=items.slice(start,start+query.limit);
  return {rows,nextCursor:start+rows.length<items.length?rows.at(-1)!._id:null};
}

type Pointer={draftId:string;draftVersion:number};
const pointer=({draftId,draftVersion}:Pointer)=>({draftId,draftVersion});
const tag=(p:Pointer)=>'"'+p.draftId+':'+p.draftVersion+'"';
function expected(req:Request){
  const match=req.get('If-Match');
  if(!match) throw new Problem(428,'PRECONDITION_REQUIRED');
  const parsed=/^"([A-Za-z0-9_-]+):([1-9]\d*)"$/.exec(match);
  if(!parsed || !Number.isSafeInteger(Number(parsed[2]))) throw new Problem(400,'INVALID_ETAG');
  return {draftId:id.parse(parsed[1]),draftVersion:Number(parsed[2])};
}

export function application(storage:Store){
  const {app,issue}=transport();
  const api=express.Router({caseSensitive:true});
  const post=commands();
  const providerStatus=providerRoutes(api,storage,post);
  const {library}=storage;
  const {projects}=library;

  async function current(projectId:string){
    return (await projects.open(projectId))??missing();
  }
  // Earlier drafts and frozen stories only carried an ordered list of recording IDs.
  // Never guess a scene when that list is incomplete.
  async function recoverClips(key:string,input:unknown,refs:string[],timing:Record<string,unknown>){
    if(!refs.length)return [];
    const parsed=readDraft(input);
    const scenes=parsed.ok?parsed.value.scenes:undefined;
    if(!scenes||scenes.length!==refs.length)return [];
    const clips=[];
    for(const [i,assetId] of refs.entries()){
      const scene=scenes[i];
      if(!scene?.id)continue;
      const asset=await library.assets.get(key,assetId);
      const marks=manualInput.safeParse(timing[scene.id]);
      const valid=marks.success&&marks.data.clipChecksum===asset?.checksum?marks.data:null;
      if(!asset?.durationMs)continue;
      clips.push({sceneId:scene.id,assetId,durationMs:asset.durationMs,format:asset.format??'wav',
        confirmed:!!valid,reviewedPhraseFallbacks:valid?.reviewedPhraseFallbacks??[],
        phrases:scene.phrases?.map(p=>valid?.phrases.find(m=>m.id===p.id)??{id:p.id,startMs:null,endMs:null})??[]});
    }
    return clips;
  }
  type Project=Awaited<ReturnType<typeof current>>['project'];
  async function summary(p:Project){
    const key=p._id;
    const job=p.activeJobId?await library.jobs.get(key,p.activeJobId):null;
    const render=p.lastGoodRenderId?await library.renders.get(key,p.lastGoodRenderId):null;
    const approved=p.latestApprovedExportId?await library.exports.get(key,p.latestApprovedExportId):null;
    const exported=approved?await library.renders.get(key,approved.renderId):null;
    const revision=async(ref?:string|null)=>ref?(await library.revisions.get(key,ref))?.number:undefined;
    const latest=job?null:(await library.jobs.list(key)).sort((a,b)=>Number(b.createdAt)-Number(a.createdAt))[0];
    const task=job??latest;
    const speech=task?.kind==='sample'||task?.kind==='synthesize';
    const failed=latest?.state==='FAILED' && latest.draftRef?.draftId===p.draftId;
    return {id:key,title:p.title,failed,updatedAt:p.updatedAt,language:p.language,captionScript:p.captionScript,
      revisionJobId:task?.kind==='revise'&&(job||task.draftRef?.draftId===p.draftId)&&
        task.state!=='CANCELLED'&&!task.resultRef?.discarded?task._id:undefined,
      translationJobId:task?.kind==='translate'&&(job||task.draftRef?.draftId===p.draftId)&&task.state!=='CANCELLED'?task._id:undefined,
      speechJobId:speech&&(job||task?.draftRef?.draftId===p.draftId)&&task?.state!=='CANCELLED'?task?._id:undefined,
      planningJobId:speech||task?.kind==='translate'||task?.kind==='revise'?undefined:job?.draftRef?.planning?job._id:
        latest?.draftRef?.planning&&latest.draftRef.draftId===p.draftId&&latest.state!=='CANCELLED'?latest._id:undefined,
      latestJobId:(job??latest)?.draftRef?.planning?undefined:job?._id??latest?._id,
      latestMatchesDraft:!latest?.draftRef?.planning&&latest?.draftRef?.draftId===p.draftId,
      draft:pointer(p),activeJob:job?{id:job._id,state:job.state,stage:job.stage,version:await revision(job.revisionId)}:null,
      lastRender:render?{id:render._id,availability:render.availability,seconds:render.validation?.seconds}:null,
      approvedExport:approved?{id:approved._id,checksum:approved.checksum,availability:approved.availability,renderId:approved.renderId,version:await revision(exported?.revisionId)}:null};
  }

  api.get('/bootstrap',async(_req,res)=>{
    const prefs=await library.preferences.get();
    res.json({sessionToken:issue(),defaults:{language:prefs?.lastLanguage,captionScript:prefs?.lastCaptionScript,
      voiceId:prefs?.lastVoiceId},checks:{database:!!prefs,mediaAtStartup:true,
      lowSpaceAtStartup:storage.availableBytes<256*1024*1024},
      disclosureVersion,acceptedDisclosure:prefs?.disclosureVersion===disclosureVersion,
      adapters:await providerStatus(),registryVersion});
  });
  api.get('/catalog',async(req,res)=>{
    const q=z.strictObject({language:language.optional(),
      template:z.enum(['hook','labeled_diagram','process_flow','takeaway']).optional()}).parse(req.query);
    const templates=Object.entries(templateRules).filter(([name])=>!q.template || name===q.template)
      .map(([name,rule])=>({name,...rule}));
    const assets=[...installed.values()].filter(a=>!q.template || a.templates.includes(q.template))
      .map(({key,glyph,type,tags,slots,sizes,templates,version,viewBox,ports})=>
        ({key,glyph,type,tags,slots,sizes,templates,version,viewBox,ports}));
    const voices=(await providerStatus()).voices.filter(v=>!q.language||v.language===q.language);
    res.json({registryVersion,templates,assets,voices,samples:[]});
  });
  api.post('/preferences/disclosure',async(req,res)=>{
    const body=z.strictObject({version:z.literal(disclosureVersion)}).parse(req.body);
    await post(req,res,body,async()=>{
      await library.preferences.update({disclosureVersion:body.version});
      return {status:200,body:{accepted:true,version:body.version}};
    });
  });

  api.get('/library/status',async(_req,res)=>{
    res.json({freeBytes:storage.freeBytes(),pending:await storage.deletions.pending()});
  });
  api.delete('/projects/:project',async(req,res)=>{
    const project=id.parse(req.params.project);
    const body=z.strictObject({confirmProjectId:id}).parse(req.body);
    if(body.confirmProjectId!==project) throw new Problem(422,'CONFIRMATION_REQUIRED');
    await storage.jobs.recover();
    const jobId=await storage.deletions.request(project);
    if(jobId===null) throw new Problem(409,'PROJECT_BUSY');
    if(!jobId) return missing();
    res.status(202).json({jobId,state:'DELETING'});
    void storage.deletions.resume().catch(()=>{});
  });
  storageRoutes(api,storage,post);
  exportRoutes(api,storage,post);
  api.get('/projects',async(req,res)=>{
    const q=page.extend({filter:z.string().trim().max(200).default('')}).parse(req.query);
    const records=(await projects.list()).filter(p=>p.title.toLowerCase().includes(q.filter.toLowerCase()));
    const {rows,nextCursor}=windowOf(records,q);
    res.json({items:await Promise.all(rows.map(summary)),nextCursor});
  });
  api.post('/projects',async(req,res)=>{
    const body=create.parse(req.body);
    await post(req,res,body,async()=>{
      const {title,mode,language,captionScript}=body;
      checkPair(language,captionScript);
      const plan={schemaVersion:1,language,captionScript,objective:body.topic};
      const previous=(await library.preferences.get())?.lastVoiceId;
      const voice=previous&&language&&(await providerStatus()).voices.some(v=>v.language===language&&v.id===previous)?
        {voiceId:previous,source:'recording'}:{};
      const created=await projects.create(title,{mode,plan,voice});
      return {status:201,etag:tag(created),body:{project:{...created,title,language,captionScript},
        draft:{...pointer(created),mode,plan,notes:'',voice,recordingRefs:[],manualTiming:{},unresolved:[]}}};
    });
  });
  async function renderImpact(key:string,parentId:string|null|undefined,input:unknown,notes:string,refs:string[]){
    const parent=parentId?await library.revisions.get(key,parentId):null;
    const valid=approve(input,{...catalog,sources:sources(notes)});
    if(!parent||!valid.ok)return {};
    const story=parent.kind==='variant'?await library.revisions.get(key,parent.storyApprovalId):parent;
    const {plan}=valid.value;
    const reusable=story&&storyContent(story.plan,true)===storyContent(plan,true)&&
      JSON.stringify(story.voice.recordingRefs)===JSON.stringify(refs);
    return {storyApprovalId:reusable?story?._id:undefined,
      confirmDisplay:!!(reusable&&story&&storyContent(story.plan)!==storyContent(plan))};
  }
  api.get('/projects/:project',async(req,res)=>{
    const {project,draft}=await current(id.parse(req.params.project));
    const parentId=draft.parentRevisionId??project.approvedRevisionId;
    const impact=await renderImpact(project._id,parentId,draft.plan,project.notes,draft.recordingRefs);
    res.set('ETag',tag(project)).json({project:await summary(project),
      draft:{...pointer(project),...impact,plan:draft.plan,notes:project.notes,mode:mode.parse(draft.mode),
        voice:draft.voice,recordingRefs:draft.recordingRefs,manualTiming:draft.manualTiming,
        unresolved:draft.unresolved,parentRevisionId:draft.parentRevisionId,
        clips:draft.clips??await recoverClips(project._id,draft.plan,draft.recordingRefs,draft.manualTiming),
        issues:storyIssues(draft.plan,draft.notes??undefined)}});
  });
  api.patch('/projects/:project',async(req,res)=>{
    const key=id.parse(req.params.project);
    const body=z.strictObject({title}).parse(req.body);
    if(!await projects.rename(key,body.title)) return missing();
    res.json({project:await summary((await current(key)).project)});
  });

  type Input=Parameters<typeof projects.save>[2];
  async function save(project:string,base:Pointer,input:Input,status:number,rename?:{from:string;to:string}){
    for(const asset of input.recordingRefs??[]){
      if((await library.assets.get(project,asset))?.type!=='recording') return missing();
    }
    const result=await projects.save(project,base,input,undefined,rename);
    if(!result.saved){
      const latest=await current(project);
      throw new Problem(412,'STALE_DRAFT',{current:pointer(latest.project),candidate:result.candidate});
    }
    return {status,body:result.candidate,etag:tag(result.candidate)};
  }

  api.put('/projects/:project/draft',async(req,res)=>{
    const key=id.parse(req.params.project);
    const base=expected(req);
    const body=edit.parse(req.body);
    const parsed=readDraft(body.plan);
    if(!parsed.ok) throw new Problem(422,'INVALID_DRAFT',{field:parsed.errors[0]?.field});
    const plan=parsed.value;
    if((body.language && plan.language && body.language!==plan.language) ||
      (body.captionScript && plan.captionScript && body.captionScript!==plan.captionScript))
      throw new Problem(422,'LANGUAGE_REQUIRED');
    plan.language=body.language??plan.language;
    plan.captionScript=body.captionScript??plan.captionScript;
    checkPair(plan.language,plan.captionScript);
    if(count(plan.objective??'')>2000) throw new Problem(422,'INVALID_DRAFT',{field:'objective'});
    const {draft,project:editing}=await current(key);
    const idea=body.idea;
    if(draft.plan.scenes?.length&&(plan.language!==draft.plan.language||plan.captionScript!==draft.plan.captionScript))
      throw new Problem(409,'TRANSLATION_REQUIRED');
    if(body.storyboard && (idea || !plan.scenes || !plan.language || !plan.title || plan.title.length>200))
      throw new Problem(422,'INVALID_DRAFT');
    if(idea){
      const existing=readDraft(draft.plan);
      if(!existing.ok || existing.value.scenes?.length || plan.scenes?.length ||
        (plan.title?.length??0)>200 || (body.voice.source!=='recording'&&
          !((idea.mode??draft.mode)==='assisted'&&body.voice.source==='speech'&&typeof body.voice.voiceId==='string')))
        throw new Problem(422,'INVALID_DRAFT');
      if(idea.start && !plan.title) throw new Problem(422,'INVALID_DRAFT',{field:'title'});
      if(idea.start && !plan.language) throw new Problem(422,'LANGUAGE_REQUIRED');
      if(idea.start) plan.scenes=[];
    }
    if(body.clips && (!body.storyboard||body.manualTiming||body.recordingRefs))
      throw new Problem(422,'INVALID_RECORDING');
    const audio=body.clips?await sceneAudio(library,key,plan.scenes as Parameters<typeof sceneAudio>[2],body.clips,body.voice.voiceId):undefined;
    const reply=await save(key,base,{plan,mode:idea?.mode??mode.parse(draft.mode),notes:body.notes,voice:body.voice,
      parentRevisionId:draft.parentRevisionId??undefined,recordingRefs:audio?.recordingRefs??body.recordingRefs??draft.recordingRefs,
      clips:audio?.clips??draft.clips,manualTiming:audio?.manualTiming??body.manualTiming??draft.manualTiming,unresolved:body.unresolved??draft.unresolved},200,
      idea?{from:idea.previousTitle,to:plan.title||'Untitled video'}:
      body.storyboard?{from:body.storyboard.previousTitle,to:plan.title!}:undefined);
    if(typeof body.voice.voiceId==='string'&&(idea?.mode??draft.mode)==='assisted')
      await library.preferences.update({lastVoiceId:body.voice.voiceId}).catch(()=>{});
    if(body.storyboard){
      const impact=await renderImpact(key,draft.parentRevisionId??editing.approvedRevisionId,
        plan,body.notes,audio?.recordingRefs??body.recordingRefs??draft.recordingRefs).catch(()=>({}));
      return send(res,{...reply,body:{...reply.body,...impact,issues:storyIssues(plan,body.notes),timingIssues:audio?.timingIssues}});
    }
    if(idea?.start){
      // A preference write must never turn an accepted draft into a failed save.
      try{
        await library.preferences.update({lastLanguage:plan.language,lastCaptionScript:plan.captionScript});
      }catch{return send(res,{...reply,body:{...reply.body,preferenceSaved:false}});}
    }
    send(res,reply);
  });

  async function revisionNotes(key:string,revisionId:string,fallback:string){
    const origin=(await library.jobs.list(key)).find(j=>j.revisionId===revisionId);
    const original=origin?.draftRef?.draftId?await library.drafts.get(key,origin.draftRef.draftId):null;
    return original?.notes??fallback;
  }
  api.get('/projects/:project/revisions/:revision/plan',async(req,res)=>{
    const key=id.parse(req.params.project);
    await current(key);
    const source=await library.revisions.get(key,id.parse(req.params.revision));
    if(!source)return missing();
    res.json({plan:source.plan});
  });

  const decision=z.strictObject({proposalId:id});
  api.post('/projects/:project/jobs/:job/discard',async(req,res)=>{
    const key=id.parse(req.params.project),jobId=id.parse(req.params.job);
    const body=decision.parse(req.body);
    await post(req,res,body,async()=>{
      await storage.jobs.discard(key,jobId,body.proposalId);
      return {status:200,body:{discarded:true}};
    });
  });
  api.post('/projects/:project/jobs/:job/apply',async(req,res)=>{
    const key=id.parse(req.params.project),jobId=id.parse(req.params.job);
    const body=decision.parse(req.body);
    await post(req,res,body,async()=>{
      const base=expected(req);
      const {project,draft}=await current(key);
      const job=await library.jobs.get(key,jobId);
      const proposal=job?.resultRef,scope=job?.draftRef?.planning?.scope;
      if(!job||job.kind!=='revise'||job.state!=='COMPLETED'||!scope||proposal?.proposalId!==body.proposalId||
        proposal.discarded||!proposal.input||proposal.review?.question)throw new Problem(409,'INVALID_PROPOSAL');
      if(job.draftRef.draftId!==base.draftId||job.draftRef.draftVersion!==base.draftVersion||
        project.draftId!==base.draftId||project.draftVersion!==base.draftVersion||project.title!==scope.previousTitle)
        throw new Problem(412,'STALE_DRAFT',{current:pointer(project)});
      if(project.activeJobId)throw new Problem(409,'PROJECT_BUSY');
      const frozen=scope.revisionId?await library.revisions.get(key,scope.revisionId):null;
      if(scope.revisionId&&!frozen)return missing();
      const source=frozen?.plan??draft.plan;
      const notes=frozen?await revisionNotes(key,frozen._id,project.notes):project.notes;
      const registry={...catalog,sources:sources(notes)};
      const approved=approve(source,registry);
      if(!approved.ok)throw new Problem(422,'INVALID_STORY');
      let change;
      try{change=buildRevision(approved.value.plan,scope,proposal.input,registry);}
      catch{throw new Problem(422,'INVALID_PROPOSAL');}
      const {plan,review}=change;
      const {recordingRefs,...voice}=frozen?.voice??draft.voice;
      const clips=clipList.parse(!frozen&&draft.clips?draft.clips:await recoverClips(key,source,
        frozen?recordingRefs:draft.recordingRefs,frozen?frozen.mix.manualTiming:draft.manualTiming));
      const kept=clips.filter(c=>!review.spoken.includes(c.sceneId));
      if(kept.length!==clips.length)voice.replacementRequired=true;
      const audio=await sceneAudio(library,key,plan.scenes,kept,voice.voiceId);
      if(!frozen)plan.title=project.title;
      return save(key,base,{plan,mode:mode.parse(draft.mode),notes,voice,clips:audio.clips,
        recordingRefs:audio.recordingRefs,manualTiming:audio.manualTiming,unresolved:frozen?[]:draft.unresolved,
        parentRevisionId:frozen?._id??draft.parentRevisionId??project.approvedRevisionId??undefined},201,
        {from:scope.previousTitle,to:plan.title});
    });
  });

  const correction=z.strictObject({
    sceneId:z.string().min(1),checksum:z.string().regex(/^[a-f0-9]{64}$/),
    labels:z.array(z.strictObject({id:z.string(),label:z.string().trim()})),
    phrases:z.array(z.strictObject({id:z.string(),displayText:z.string().trim().min(1),
      spokenText:z.string().trim().min(1),startMs:z.int().nonnegative(),endMs:z.int().positive()})),
    confirmedTiming:z.boolean(),replaceSpeech:z.boolean(),
  });
  api.post('/projects/:project/renders/:render/corrections',async(req,res)=>{
    const key=id.parse(req.params.project),renderId=id.parse(req.params.render);
    const body=correction.parse(req.body);
    await post(req,res,body,async()=>{
      const base=expected(req);
      const {project,draft}=await current(key);
      if(project.draftId!==base.draftId||project.draftVersion!==base.draftVersion)
        throw new Problem(412,'STALE_DRAFT',{current:pointer(project)});
      if(project.activeJobId)throw new Problem(409,'PROJECT_BUSY');
      const render=await library.renders.get(key,renderId);
      if(!render||render.checksum!==body.checksum||render.availability!=='AVAILABLE')
        throw new Problem(409,'STALE_RENDER');
      const revision=await library.revisions.get(key,render.revisionId);
      if(!revision)return missing();
      const plan:Plan=structuredClone(revision.plan);
      const scene=plan.scenes.find(s=>s.id===body.sceneId);
      if(!scene)return missing();
      const labels=scene.objects.filter(o=>o.slot!=='path');
      if(labels.length!==body.labels.length||scene.phrases.length!==body.phrases.length)
        throw new Problem(422,'INVALID_SCOPE');
      const {recordingRefs,...voice}=revision.voice;
      const clips=clipList.parse(await recoverClips(key,plan,recordingRefs,revision.mix.manualTiming));
      const clip=clips.find(c=>c.sceneId===scene.id);
      if(!clip?.confirmed)throw new Problem(422,'INVALID_RECORDING');
      let spoken=false,timing=false,visual=false;
      labels.forEach((obj,i)=>{
        const next=body.labels[i]!;
        if(obj.id!==next.id)throw new Problem(422,'INVALID_SCOPE');
        if(next.label!==obj.label)visual=true;
        obj.label=next.label;
      });
      scene.phrases.forEach((p,i)=>{
        const next=body.phrases[i]!,mark=clip.phrases[i];
        if(!mark||mark.id!==next.id||p.id!==next.id)throw new Problem(422,'INVALID_SCOPE');
        if(mark.startMs!==next.startMs||mark.endMs!==next.endMs)timing=true;
        if(next.spokenText!==p.spokenText){
          spoken=true;
          scene.narration.pronunciations=scene.narration.pronunciations.filter(h=>h.phraseId!==p.id);
        }
        if(next.displayText!==p.displayText)visual=true;
        p.displayText=next.displayText;p.spokenText=next.spokenText;
        mark.startMs=next.startMs;mark.endMs=next.endMs;
      });
      if(!visual&&!spoken&&!timing)throw new Problem(422,'NO_CHANGES');
      if(spoken!==body.replaceSpeech||timing&&(!body.confirmedTiming||spoken))
        throw new Problem(422,'CONFIRM_CHANGES');
      if(spoken){
        scene.narration.text=scene.phrases.map(p=>p.spokenText).join(' ');
        voice.replacementRequired=true;
      }
      const notes=await revisionNotes(key,revision._id,project.notes);
      const checked=approve(plan,{...catalog,sources:sources(notes)});
      if(!checked.ok)throw new Problem(422,'INVALID_STORY');
      const audio=await sceneAudio(library,key,plan.scenes,clips.filter(c=>!spoken||c.sceneId!==scene.id),voice.voiceId);
      if(audio.timingIssues.length)throw new Problem(422,'INVALID_TIMING');
      return save(key,base,{plan:checked.value.plan,mode:mode.parse(draft.mode),notes,voice,
        parentRevisionId:revision._id,recordingRefs:audio.recordingRefs,manualTiming:audio.manualTiming,
        clips:audio.clips,unresolved:[]},201,{from:project.title,to:plan.title});
    });
  });

  api.post('/projects/:project/translations',async(req,res)=>{
    const key=id.parse(req.params.project);
    const body=z.strictObject({target:targetSchema,values:z.array(z.string()),previousTitle:title}).parse(req.body);
    await post(req,res,body,async()=>{
      const base=expected(req);
      const {project,draft}=await current(key);
      if(project.draftId!==base.draftId||project.draftVersion!==base.draftVersion)
        throw new Problem(412,'STALE_DRAFT',{current:pointer(project)});
      if(project.activeJobId)throw new Problem(409,'PROJECT_BUSY');
      const {target,values}=body;
      const revision=target.revisionId?await library.revisions.get(key,target.revisionId):null;
      if(target.revisionId&&!revision)return missing();
      const source=revision?.plan??draft.plan;
      let change;
      try{change=translation(source,target,values);}
      catch{throw new Problem(422,'INVALID_TRANSLATION');}
      const checked=readDraft(change.plan);
      if(!checked.ok)throw new Problem(422,'INVALID_TRANSLATION',{field:checked.errors[0]?.field});
      const plan=checked.value;
      const notes=revision?await revisionNotes(key,revision._id,project.notes):project.notes;
      if(change.captionsOnly&&!revision)plan.title=project.title;
      const {recordingRefs:refs,...preset}=revision?.voice??draft.voice;
      const recordingRefs=revision?z.array(id).parse(refs??[]):draft.recordingRefs;
      const manualTiming=revision?.mix?.manualTiming??draft.manualTiming??{};
      const audio=change.captionsOnly?{
        voice:revision?preset:draft.voice,recordingRefs,manualTiming,
        clips:revision?await recoverClips(key,source,recordingRefs,manualTiming):draft.clips,
      }:{voice:{source:'recording',replacementRequired:!!recordingRefs.length},recordingRefs:[],manualTiming:{},clips:[]};
      const reply=await save(key,base,{...audio,plan,notes,mode:mode.parse(draft.mode),
        parentRevisionId:target.revisionId??draft.parentRevisionId??undefined,
        unresolved:revision?[]:draft.unresolved},201,{from:body.previousTitle,to:title.parse(plan.title)});
      await library.preferences.update({lastLanguage:target.language,lastCaptionScript:target.captionScript}).catch(()=>{});
      return reply;
    });
  });

  api.get('/projects/:project/storyboards',async(req,res)=>{
    const key=id.parse(req.params.project);
    const {project}=await current(key);
    const {rows,nextCursor}=windowOf(await library.drafts.history(key),page.parse(req.query));
    res.json({items:rows.map(row=>({id:row._id,number:row.version,current:row._id===project.draftId,
      createdAt:row.createdAt,language:row.plan?.language,captionScript:row.plan?.captionScript,title:row.plan?.title,count:row.plan?.scenes?.length})),nextCursor});
  });
  api.get('/projects/:project/storyboards/:snapshot',async(req,res)=>{
    const key=id.parse(req.params.project);
    await current(key);
    const snapshot=await library.drafts.get(key,id.parse(req.params.snapshot));
    if(!snapshot)return missing();
    const parsed=readDraft(snapshot.plan);
    if(!parsed.ok || !parsed.value.scenes)return missing();
    res.json({plan:snapshot.plan,notes:snapshot.notes,clips:snapshot.clips});
  });
  api.post('/projects/:project/storyboards/:snapshot/restore',async(req,res)=>{
    const key=id.parse(req.params.project),snapshotId=id.parse(req.params.snapshot);
    const body=z.strictObject({previousTitle:title}).parse(req.body);
    await post(req,res,body,async()=>{
      const base=expected(req);
      await current(key);
      const row=await library.drafts.get(key,snapshotId);
      if(!row)return missing();
      const parsed=readDraft(row.plan);
      if(!parsed.ok || !parsed.value.scenes || !parsed.value.language || !parsed.value.captionScript)
        throw new Problem(422,'INVALID_DRAFT');
      return save(key,base,{plan:parsed.value,notes:row.notes??'',mode:mode.parse(row.mode),
        voice:row.voice,clips:row.clips,manualTiming:row.manualTiming,recordingRefs:row.recordingRefs,
        unresolved:row.unresolved,parentRevisionId:row.parentRevisionId??undefined},201,
        {from:body.previousTitle,to:title.parse(parsed.value.title||body.previousTitle)});
    });
  });
  api.get('/projects/:project/revisions',async(req,res)=>{
    const key=id.parse(req.params.project);
    await current(key);
    const list=await library.revisions.list(key);
    const previews=new Map((await library.renders.list(key)).filter(r=>r.availability==='AVAILABLE')
      .map(r=>[r.revisionId,r._id]));
    const {rows,nextCursor}=windowOf(list,page.parse(req.query));
    res.json({items:rows.map(r=>({id:r._id,renderId:previews.get(r._id),number:r.number,parentRevisionId:r.parentRevisionId,
      storyApprovalId:r.storyApprovalId,approvedAt:r.approvedAt,kind:r.kind,language:r.language,captionScript:r.captionScript})),nextCursor});
  });
  api.post('/projects/:project/revisions/:revision/restore',async(req,res)=>{
    const project=id.parse(req.params.project),revision=id.parse(req.params.revision);
    const body=z.strictObject({}).parse(req.body??{});
    await post(req,res,body,async()=>{
      const base=expected(req);
      const {draft,project:parent}=await current(project);
      const snapshot=await library.revisions.get(project,revision);
      if(!snapshot) return missing();
      const {recordingRefs:refs,...voice}=snapshot.voice;
      const recordingRefs=z.array(id).parse(refs??[]);
      const manualTiming=snapshot.mix?.manualTiming??{};
      const clips=await recoverClips(project,snapshot.plan,recordingRefs,manualTiming);
      return save(project,base,{mode:mode.parse(draft.mode),notes:await revisionNotes(project,revision,parent.notes),plan:snapshot.plan,
        voice,parentRevisionId:revision,clips,manualTiming,recordingRefs},201,
        {from:parent.title,to:title.parse(snapshot.plan.title)});
    });
  });
  recordings(api,storage,post);
  jobRoutes(api,storage,providerStatus);
  app.use('/api/v1',api);
  app.use(()=>missing());
  app.use(errors);
  return app;
}
