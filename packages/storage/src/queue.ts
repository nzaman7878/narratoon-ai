import {createHash,randomUUID} from 'node:crypto';
import type {Consent,Repair,FailureCode} from '../../providers/src/policy.js';
import type {mongo} from 'mongoose';
import {storyContent,type Scope} from '../../contracts/src/revisions.js';
import type {Target} from '../../contracts/src/translation.js';
import type {Approval} from '../../contracts/src/index.js';

type Row={_id:string;[key:string]:any};
type Receipt={key:string;hash:string;reply:Reply};
type Reply={jobId:string;revisionId:string;state:string};
export type Artifact={id:string;checksum:string};
export type Checkpoint={stage:string;inputHash:string;artifacts:Artifact[]};
type Job=Row & {
  projectId:string;revisionId:string;operationKey:string;requestHash:string;
  state:string;stage:string;attempt:number;receipts:Receipt[];checkpoints:Checkpoint[];
  inputHash:string;retries:number;
};
type Project=Row & {command?:Command;serial?:number};
type Command={id:string;job:Job;revision?:Row;render?:Row}|{id:string;approval:Row};
export type Claim={planning?:Planning;interrupted?:boolean;retries?:number;attempt?:number;projectId:string;jobId:string;owner:string;revisionId:string;
  inputHash:string;checkpoints:Checkpoint[]};
type Action={projectId:string;key:string;hash:string};
type Planning={scope?:Scope;target?:Target;consent:Consent;selected:string[];voiceId?:string;approved?:boolean;
  clips?:{sceneId:string;assetId:string;durationMs:number;format:'wav'|'mp3';confirmed:boolean;reviewedPhraseFallbacks:number[];
    phrases:{id:string;startMs:number|null;endMs:number|null}[]}[];
  request?:string;repair?:Repair;pending?:boolean;completed?:number;manualRetries?:number};
type Generation=Action & {draftId:string;draftVersion:number;approval:'story'|'variant';displayOnly?:boolean;storyApprovalId?:string};
export type Recovery={
  code:'DURATION'|'STORAGE'|'RECORDING'|'TIMING'|'ARTWORK'|'VALIDATION'|'INTEGRITY'|'REJECTED'|'VOICE';
  requiredBytes?:number;availableBytes?:number;sceneId?:string;frames?:number;longest?:{id:string;frames:number}[];
};
export class QueueError extends Error {}
function reject(code:string):never{throw new QueueError(code);}
const live={deletingAt:{$exists:false}};
const validLease={$expr:{$gt:['$leaseUntil','$$NOW']}};
const expired={$expr:{$lte:[{$ifNull:['$leaseUntil',new Date(0)]},'$$NOW']}};
const renewed={heartbeatAt:'$$NOW',leaseUntil:{$add:['$$NOW',60000]}};
const terminal=['COMPLETED','FAILED','CANCELLED'];

export function queue(db:mongo.Db){
  const projects=db.collection<Project>('projects');
  const jobs=db.collection<Job>('jobs');
  const revisions=db.collection<Row>('revisions');
  const renders=db.collection<Row>('renders');
  const approvals=db.collection<Row>('exports');

  // The project CAS commits the intent. Mirroring can be repeated after a crash.
  async function reconcile(p:Project){
    if(!p.command) return;
    if('approval' in p.command){
      const {id,approval}=p.command;
      await approvals.updateOne({_id:approval._id},{$setOnInsert:approval},{upsert:true});
      await projects.updateOne({_id:p._id,'command.id':id},
        {$set:{latestApprovedExportId:approval._id},$unset:{command:''}});
      return;
    }
    const {id,job,revision,render}=p.command;
    if(revision) await revisions.updateOne({_id:revision._id},{$setOnInsert:revision},{upsert:true});
    if(render) await renders.updateOne({_id:render._id},{$setOnInsert:render},{upsert:true});
    const serial=p.serial!;
    const snapshot={...job,serial,updatedAt:p.updatedAt,leaseUntil:p.leaseUntil,heartbeatAt:p.heartbeatAt};
    try{
      await jobs.replaceOne({_id:job._id,projectId:p._id,serial:{$lt:serial}},snapshot,{upsert:true});
    }catch(error){
      // A concurrent reconciler may already have installed this or a later snapshot.
      if((error as {code?:number}).code!==11000 ||
        !await jobs.findOne({_id:job._id,projectId:p._id,serial:{$gte:serial}})) throw error;
    }
    const set:Record<string,string>={};
    if(revision) set.approvedRevisionId=revision._id;
    if(render) set.lastGoodRenderId=render._id;
    await projects.updateOne({_id:p._id,'command.id':id},{$set:set,$unset:{command:''}});
  }

  async function recover(){
    for await(const project of projects.find({command:{$exists:true}})) await reconcile(project);
  }

  async function current(projectId:string):Promise<Project>{
    for(;;){
      const p=await projects.findOne({_id:projectId,...live});
      if(!p) return reject('UNKNOWN_RESOURCE');
      if(!p.command) return p;
      await reconcile(p);
    }
  }

  async function commit(p:Project,job:Job,guard:Record<string,unknown>,opts:{
    revision?:Row;render?:Row;claim?:boolean;release?:boolean;delay?:number;
  }={}){
    if(p.cleanupUntil>new Date())reject('PROJECT_BUSY');
    const command:Command={id:randomUUID(),job,revision:opts.revision,render:opts.render};
    const fields:Record<string,unknown>={
      serial:(p.serial??0)+1,updatedAt:'$$NOW',command:{$literal:command},
      activeJobId:terminal.includes(job.state)?'$$REMOVE':job._id,
      runnable:job.state==='QUEUED' || !!job.token,
      readyAt:{$add:['$$NOW',opts.delay??0]},
    };
    if(opts.revision) fields.revisionCounter=opts.revision.number;
    if(opts.claim) Object.assign(fields,renewed,{claimOwner:job.token});
    if(opts.release) Object.assign(fields,{claimOwner:'$$REMOVE',leaseUntil:'$$REMOVE',heartbeatAt:'$$REMOVE'});
    const next=await projects.findOneAndUpdate({_id:p._id,...live,command:{$exists:false},
      $or:[{cleanupUntil:{$exists:false}},{cleanupUntil:{$lte:new Date()}}],
      serial:p.serial??{$exists:false},...guard},[{$set:fields}],{returnDocument:'after'});
    if(!next) return false;
    await reconcile(next);
    return true;
  }

  async function replay({projectId,key,hash}:Action){
    const prior=await jobs.findOne({projectId,'receipts.key':key});
    const receipt=prior?.receipts.find(r=>r.key===key);
    if(receipt && receipt.hash!==hash) reject('KEY_REUSED');
    return receipt?.reply;
  }
  function remember(job:Job,action:Action){
    const reply={jobId:job._id,revisionId:job.revisionId,state:job.state};
    job.receipts.push({key:action.key,hash:action.hash,reply});
    return reply;
  }

  async function plan(action:Action,planning:Planning){
    const {projectId}=action;
    const {draftId,draftVersion,operation}=planning.consent;
    for(;;){
      const p=await current(projectId);
      const previous=await replay(action);
      if(previous)return previous;
      if(p.draftId!==draftId||p.draftVersion!==draftVersion)reject('STALE_DRAFT');
      if(p.activeJobId)reject('PROJECT_BUSY');
      const job:Job={_id:randomUUID(),projectId,kind:operation,schemaVersion:1,createdAt:new Date(),
        operationKey:action.key,requestHash:action.hash,inputHash:action.hash,revisionId:'',
        draftRef:{draftId,draftVersion,planning},attempt:0,retries:0,receipts:[],checkpoints:[],
        state:'QUEUED',stage:'QUEUED'};
      const reply=remember(job,action);
      if(await commit(p,job,{draftId,draftVersion,activeJobId:{$exists:false}},{release:true}))return reply;
    }
  }

  async function admit(action:Generation,freeze:(plan:unknown,draft:Row)=>Approval){
    const {projectId,draftId,draftVersion,approval}=action;
    for(;;){
      const p=await current(projectId);
      const prior=await replay(action);
      if(prior) return prior;
      if(p.draftId!==draftId || p.draftVersion!==draftVersion) reject('STALE_DRAFT');
      if(p.activeJobId) reject('PROJECT_BUSY');
      const draft=await db.collection<Row>('drafts').findOne({_id:draftId,projectId,version:draftVersion});
      if(!draft) return reject('UNKNOWN_RESOURCE');
      const {plan,pins}=freeze(draft.plan,draft);
      const id=randomUUID(),revisionId=randomUUID(),now=new Date();
      const storyApprovalId=approval==='story'?revisionId:action.storyApprovalId;
      if(approval==='variant'){
        const story=await revisions.findOne({projectId,_id:storyApprovalId,kind:'story'});
        if(!story||!storyApprovalId||storyContent(story.plan,action.displayOnly)!==storyContent(plan,action.displayOnly)||
          JSON.stringify(story.voice.recordingRefs)!==JSON.stringify(draft.recordingRefs))reject('APPROVAL_REQUIRED');
      }
      const voice={...draft.voice,recordingRefs:draft.recordingRefs??[]};
      const generated=await db.collection<Row>('assets').findOne({projectId,_id:{$in:voice.recordingRefs},
        type:'recording',source:{$in:['mock','gemini']}});
      if(generated){
        voice.model=generated.version;
        voice.provider=generated.source;
      }
      const mix={manualTiming:draft.manualTiming??{},...(approval==='variant'&&action.displayOnly?{displayOnly:true}:{})};
      const inputHash=createHash('sha256').update(JSON.stringify({plan,pins,mix,voice})).digest('hex');
      const last=await revisions.findOne({projectId},{sort:{number:-1}});
      const common={projectId,schemaVersion:1,createdAt:now,updatedAt:now,inputHash};
      const revision={...common,_id:revisionId,number:Math.max(p.revisionCounter??0,last?.number??0)+1,
        plan,pins,voice,mix,sourceIds:plan.scenes.flatMap(s=>s.sourceRefs??[]),kind:approval,storyApprovalId,approvedAt:now,parentRevisionId:draft.parentRevisionId??p.approvedRevisionId,
        language:plan.language,captionScript:plan.captionScript};
      const job:Job={...common,_id:id,revisionId,kind:'generation',operationKey:action.key,
        requestHash:action.hash,draftRef:{draftId,draftVersion},state:'QUEUED',stage:'QUEUED',
        attempt:0,retries:0,receipts:[],checkpoints:[]};
      const reply=remember(job,action);
      if(await commit(p,job,{draftId,draftVersion,activeJobId:{$exists:false}},{revision,release:true})) return reply;
    }
  }

  async function lookup(projectId:string,jobId:string){
    const job=await jobs.findOne({_id:jobId,projectId});
    if(!job) return reject('UNKNOWN_RESOURCE');
    return job;
  }

  async function control(action:Action,jobId:string,kind:'cancel'|'retry'){
    for(;;){
      const p=await current(action.projectId);
      const prior=await replay(action);
      if(prior) return prior;
      const job=await lookup(p._id,jobId);
      if(kind==='cancel' && terminal.includes(job.state))
        return {jobId,revisionId:job.revisionId,state:job.state};
      if(p.activeJobId && p.activeJobId!==jobId) reject('PROJECT_BUSY');
      if(kind==='retry' && !['WAITING_FOR_QUOTA','FAILED','NEEDS_REVIEW'].includes(job.state))
        reject('NOT_RETRYABLE');
      const task=job.draftRef?.planning as Planning|undefined;
      if(kind==='retry'&&task){
        if(p.activeJobId!==jobId||!['WAITING_FOR_QUOTA','NEEDS_REVIEW'].includes(job.state)||
          !['DAILY_QUOTA','TRANSIENT','UNKNOWN_RESULT'].includes(job.error))reject('NOT_RETRYABLE');
        if(p.draftId!==task.consent.draftId||p.draftVersion!==task.consent.draftVersion)reject('STALE_DRAFT');
        if(job.retryAfterMs&&Number(p.readyAt)>Date.now())reject('NOT_RETRYABLE');
        task.manualRetries=(task.manualRetries??0)+1;
      }
      if(kind==='retry'&&job.error==='INVALID_INPUT')reject('NOT_RETRYABLE');
      delete job.token;
      delete job.workerId;
      if(kind==='cancel'){
        if(task){delete task.repair;delete task.clips;}
        job.state='CANCELLED';
        job.cancelledAt=new Date();
      }else{
        job.state='QUEUED';
        job.retries=0;
        delete job.error;delete job.recovery;
        delete job.retryAfterMs;
      }
      const reply=remember(job,action);
      const guard=task&&kind==='retry'?{activeJobId:jobId,draftId:p.draftId,draftVersion:p.draftVersion}:{};
      if(await commit(p,job,guard,{release:true})) return reply;
    }
  }

  async function claim(workerId:string):Promise<Claim|null>{
    await recover();
    const eligible={...live,runnable:true,command:{$exists:false},$and:[expired,{$expr:{$lte:['$readyAt','$$NOW']}}]};
    const p=await projects.findOne(eligible,{sort:{readyAt:1}});
    if(!p) return null;
    const job=await lookup(p._id,p.activeJobId);
    const interrupted=!!job.draftRef?.planning?.pending;
    const owner=randomUUID();
    Object.assign(job,{workerId,token:owner,state:'PREPARING',stage:'PREPARING',verified:0,attempt:job.attempt+1});
    delete job.error;delete job.recovery;
    delete job.retryAfterMs;
    if(!await commit(p,job,{...eligible,activeJobId:job._id},{claim:true})) return null;
    return {owner,interrupted,retries:job.retries,planning:job.draftRef?.planning,attempt:job.attempt,jobId:job._id,projectId:p._id,revisionId:job.revisionId,
      inputHash:job.inputHash,checkpoints:job.checkpoints};
  }

  const fence=(c:Claim)=>({...live,_id:c.projectId,activeJobId:c.jobId,claimOwner:c.owner,...validLease});
  async function heartbeat(c:Claim){
    const p=await projects.findOneAndUpdate(fence(c),[{$set:renewed}],{returnDocument:'after'});
    if(!p) return false;
    await jobs.updateOne({_id:c.jobId,projectId:c.projectId,token:{$eq:c.owner}},
      {$max:{heartbeatAt:p.heartbeatAt,leaseUntil:p.leaseUntil}});
    return true;
  }

  async function change(c:Claim,modify:(job:Job)=>{release?:boolean;delay?:number;render?:Row}){
    const p=await current(c.projectId);
    if(p.claimOwner!==c.owner || p.activeJobId!==c.jobId) reject('CLAIM_LOST');
    const job=await lookup(c.projectId,c.jobId);
    if(job.token!==c.owner || job.inputHash!==c.inputHash) reject('CLAIM_LOST');
    const opts=modify(job);
    if(opts.release){delete job.token;delete job.workerId;}
    if(!await commit(p,job,fence(c),opts)) reject('CLAIM_LOST');
  }

  function checkpoint(c:Claim,stage:string,artifacts:Artifact[]){
    return change(c,job=>{
      job.stage=job.state=stage;
      const index=job.checkpoints.findIndex(x=>x.stage===stage);
      if(index>=0) job.checkpoints.splice(index);
      job.checkpoints.push({stage,artifacts,inputHash:c.inputHash});
      job.verified=job.checkpoints.length;
      return {};
    });
  }

  function pause(c:Claim,reason:'DAILY_QUOTA'|'TRANSIENT'|'INVALID_INPUT'|'NEEDS_REVIEW'|'FAILED',retryAfterMs=0,recovery?:Recovery){
    return change(c,job=>{
      if(job.draftRef?.planning)delete job.draftRef.planning.repair;
      job.error=reason;
      job.recovery=recovery;
      if(reason==='TRANSIENT' && job.retries<2){
        const delay=Math.max(Math.ceil(retryAfterMs),1000*2**job.retries);
        job.retries++;
        job.state='QUEUED';
        job.retryAfterMs=delay;
        return {release:true,delay};
      }
      job.state=reason==='DAILY_QUOTA'?'WAITING_FOR_QUOTA':
        reason==='NEEDS_REVIEW' || reason==='INVALID_INPUT'?'NEEDS_REVIEW':'FAILED';
      return {release:true};
    });
  }

  function publish(c:Claim,asset:Artifact,manifestId:string,validation:Record<string,unknown>){
    return change(c,job=>{
      const last=job.checkpoints.at(-1);
      if(job.state!=='VALIDATING' || last?.stage!=='VALIDATING' ||
         !last.artifacts.some(a=>a.id===asset.id && a.checksum===asset.checksum) ||
         !last.artifacts.some(a=>a.id===manifestId)) reject('UNVERIFIED_OUTPUT');
      const now=new Date(),renderId=randomUUID();
      const render={_id:renderId,projectId:c.projectId,revisionId:c.revisionId,jobId:c.jobId,
        schemaVersion:1,createdAt:now,updatedAt:now,assetId:asset.id,manifestId,
        checksum:asset.checksum,validation,profile:'master',availability:'AVAILABLE'};
      job.state=job.stage='COMPLETED';
      job.resultRef={renderId};
      return {release:true,render};
    });
  }
  return {recover,plan,admit,
    saveSpeech(c:Claim,clips:NonNullable<Planning['clips']>){
      return change(c,job=>{
        const task:Planning=job.draftRef.planning;
        task.clips=clips;
        task.completed=clips.length;
        job.state=job.stage='CREATING_NARRATION';
        job.verified=clips.length;
        return {};
      });
    },
    beginRequest(c:Claim,key:string,repair?:Repair){
      return change(c,job=>{
        const task:Planning=job.draftRef.planning;
        if(task.request!==key)job.retries=0;
        task.request=key;
        task.pending=true;
        if(repair)task.repair=repair;
        return {};
      });
    },
    providerFailure(c:Claim,code:FailureCode,wait=0){
      return change(c,job=>{
        const task:Planning=job.draftRef.planning;
        task.pending=false;
        job.error=code;
        if(code==='TRANSIENT'&&job.retries<2){
          const delay=Math.max(wait,1000*2**job.retries);
          job.retries++;
          job.state='QUEUED';
          job.retryAfterMs=delay;
          return {release:true,delay};
        }
        job.state=code==='DAILY_QUOTA'?'WAITING_FOR_QUOTA':
          code==='UNKNOWN_RESULT'||code==='TRANSIENT'?'NEEDS_REVIEW':'FAILED';
        if(job.state==='FAILED'){delete task.repair;delete task.clips;}
        job.retryAfterMs=wait;
        return {release:true,delay:wait};
      });
    },
    finishPlan(c:Claim,result:unknown){
      return change(c,job=>{
        if(!job.draftRef?.planning)reject('INVALID_INPUT');
        delete job.draftRef.planning.repair;
        delete job.draftRef.planning.clips;
        job.draftRef.planning.pending=false;
        job.state=job.stage='COMPLETED';
        job.resultRef=result;
        return {release:true};
      });
    },control,claim,heartbeat,checkpoint,pause,publish,
    async approveExport(projectId:string,renderId:string,revisionId:string,checksum:string){
      for(;;){
        const p=await current(projectId);
        const prior=await approvals.findOne({projectId,renderId});
        if(prior){
          if(prior.checksum!==checksum||prior.availability!=='AVAILABLE')reject('APPROVAL_REQUIRED');
          await current(projectId);
          return prior._id;
        }
        if(p.lastGoodRenderId!==renderId||p.approvedRevisionId!==revisionId||p.activeJobId)
          reject('STALE_RENDER');
        const now=new Date();
        const approval={_id:randomUUID(),projectId,renderId,checksum,schemaVersion:1,
          approvedAt:now,createdAt:now,updatedAt:now,availability:'AVAILABLE'};
        const next=await projects.findOneAndUpdate({_id:projectId,...live,serial:p.serial,
          command:{$exists:false},lastGoodRenderId:renderId,approvedRevisionId:revisionId,
          activeJobId:{$exists:false}},{$inc:{serial:1},$set:{updatedAt:now,command:{id:randomUUID(),approval}}},
          {returnDocument:'after'});
        if(!next)continue;
        await reconcile(next);
        return approval._id;
      }
    },
    verified(c:Claim,stage:string,count:number){
      return change(c,job=>{
        job.stage=job.state=stage;
        if(job.draftRef?.planning){
          job.draftRef.planning.completed=Math.max(job.draftRef.planning.completed??0,count);
        }
        job.verified=count;
        return {};
      });
    },
    async discard(projectId:string,jobId:string,proposalId:string){
      await current(projectId);
      const row=await jobs.updateOne({projectId,_id:jobId,kind:'revise',state:'COMPLETED','resultRef.proposalId':proposalId},
        {$set:{resultRef:{proposalId,discarded:true}}});
      if(!row.matchedCount)reject('UNKNOWN_RESOURCE');
    },
    async status(projectId:string,jobId:string){
      const project=await current(projectId);
      const job=await lookup(projectId,jobId);
      if(job.draftRef?.planning)return {jobId,state:job.state,stage:job.stage,kind:job.kind,
        draftId:job.draftRef.draftId,draftVersion:job.draftRef.draftVersion,
        retries:job.retries,attempt:job.attempt,completed:job.draftRef.planning.completed??0,
        retryInMs:job.retryAfterMs&&project.activeJobId===jobId?Math.max(0,Number(project.readyAt)-Date.now()):0,
        scope:job.draftRef.planning.scope,target:job.draftRef.planning.target,simulation:job.draftRef.planning.consent.provider==='mock',result:job.resultRef,error:job.error,recovery:undefined};
      const revision=await revisions.findOne({_id:job.revisionId,projectId},{projection:{
        number:1,'plan.title':1,'plan.language':1,'plan.captionScript':1,'plan.scenes.id':1}});
      const scenes=revision?.plan?.scenes??[];
      return {verified:job.verified??job.checkpoints.length,
        retryInMs:job.state==='QUEUED'&&job.retryAfterMs?Math.max(0,Number(project.readyAt)-Date.now()):undefined,
        version:revision?.number,title:revision?.plan?.title,language:revision?.plan?.language,
        script:revision?.plan?.captionScript,sceneIds:scenes.map((s:{id:string})=>s.id),
        recordings:job.checkpoints.find(c=>c.stage==='CREATING_NARRATION')?.artifacts.length??0,
        recovery:job.recovery,jobId,revisionId:job.revisionId,state:job.state,stage:job.stage,attempt:job.attempt,
        retries:job.retries,checkpointCount:job.checkpoints.length,error:job.error,
        retryAfterMs:job.retryAfterMs,renderId:job.resultRef?.renderId};
    }};
}
