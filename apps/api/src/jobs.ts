import type {Router,Request} from 'express';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import {approve} from '../../../packages/contracts/src/index.js';
import {catalog} from '../../../packages/visuals/src/registry.js';
import {QueueError} from '../../../packages/storage/src/queue.js';
import {id,Problem,type Store} from './http.js';

const generation=z.strictObject({draftId:id,draftVersion:z.int().positive(),
  approval:z.enum(['story','variant']),storyApprovalId:id.optional()});

function action(req:Request,body:unknown){
  const hash=createHash('sha256').update(JSON.stringify([req.path,body])).digest('hex');
  return {projectId:id.parse(req.params.project),key:req.get('Idempotency-Key')!,hash};
}

export function jobRoutes(api:Router,store:Store){
  const {jobs}=store;
  api.post('/projects/:project/generations',async(req,res)=>{
    const body=generation.parse(req.body);
    const request=action(req,body);
    const tag=req.get('If-Match');
    if(!tag) throw new Problem(428,'PRECONDITION_REQUIRED');
    if(tag!=='"'+body.draftId+':'+body.draftVersion+'"') throw new Problem(400,'INVALID_ETAG');
    try{
      const reply=await jobs.admit({...request,...body},(plan,draft)=>{
        const result=approve(plan,catalog);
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
