import type {Router} from 'express';
import {z} from 'zod';
import {manualInput} from '../../worker/src/marks.js';
import {readPlan} from '../../../packages/contracts/src/index.js';
import {commands,id,missing,Problem,type Store} from './http.js';
import {stream} from './recordings.js';

const approval=z.strictObject({renderId:id,checksum:z.string().regex(/^[a-f0-9]{64}$/)});
const pieces=z.array(z.object({kind:z.enum(['scene','hold','transition']),position:z.int().positive(),
  status:z.enum(['hit','miss','rebuilt'])}));
const schedule=z.object({total:z.int(),segments:z.array(z.object({
  globalStartFrame:z.int().nonnegative(),frames:z.int().positive(),changeFrames:z.int(),
}))});
function unavailable():never{throw new Problem(410,'MEDIA_UNAVAILABLE');}

export function exportRoutes(api:Router,store:Store,post:ReturnType<typeof commands>){
  const {library,jobs}=store;
  async function master(projectId:string,renderId:string){
    const opened=await library.projects.open(projectId);
    if(!opened)return missing();
    const render=await library.renders.get(projectId,renderId);
    if(!render)return missing();
    const {validation:v,checksum,assetId,revisionId}=render;
    const job=await library.jobs.get(projectId,render.jobId);
    if(render.profile!=='master'||job?.state!=='COMPLETED'||job.resultRef?.renderId!==renderId||
      job.revisionId!==revisionId||v?.sha256!==checksum||v.width!==1080||v.height!==1920||
      v.fps!==30||v.video!=='h264'||v.audio!=='aac'||v.sampleRate!==48000||
      !Number.isInteger(v.frames)||v.frames<1800||v.frames>2700||v.seconds!==v.frames/30)
      throw new Problem(409,'UNVERIFIED_OUTPUT');
    const revision=await library.revisions.get(projectId,revisionId);
    if(!revision)return unavailable();
    const parsed=readPlan(revision.plan);
    if(!parsed.ok)return unavailable();
    const plan=parsed.value;
    const slug=plan.title.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu,'-').slice(0,80).replace(/^-+|-+$/g,'');
    const filename=(slug||'video')+'-v'+String(revision.number).padStart(2,'0')+'.mp4';
    async function read(){
      const asset=await library.assets.get(projectId,assetId);
      if(render.availability!=='AVAILABLE'||asset?.type!=='master'||asset.checksum!==checksum||
        asset.bytes!==v.bytes)return unavailable();
      return library.assets.read(projectId,assetId);
    }
    return {project:opened.project,render,plan,marks:revision.mix.manualTiming,version:revision.number,filename,read};
  }
  const base='/projects/:project';
  api.get(base+'/renders/:render',async(req,res)=>{
    const projectId=id.parse(req.params.project),renderId=id.parse(req.params.render);
    const {project,render,plan,marks,version,filename,read}=await master(projectId,renderId);
    const {validation,profile,checksum,revisionId}=render;
    const exports=await library.exports.list(projectId);
    const approved=exports.find(row=>row.renderId===renderId);
    let available=!approved||(approved.checksum===checksum&&approved.availability==='AVAILABLE');
    try{await read();}
    catch(error){
      if(!(error instanceof Error)||error.message!=='MEDIA_UNAVAILABLE')throw error;
      available=false;
    }
    // A missing scene index must never cause a different file to be substituted.
    const scenes:{id:string;title:string;start:number;seconds:number;adjustment:number;
      labels:{id:string;label:string}[];phrases:{id:string;displayText:string;spokenText:string;startMs:number;endMs:number}[]}[]=[];
    let reuse;

    if(available){
      try{
        const bytes=await library.assets.read(projectId,render.manifestId);
        const data=JSON.parse(bytes.toString('utf8'));
        const {total,segments}=schedule.parse(data.schedule);
        if(data.report.sha256===checksum&&total===validation.frames&&segments.length===plan.scenes.length){
          segments.forEach((s,i)=>{
            const scene=plan.scenes[i]!;
            const timing=manualInput.safeParse(marks?.[scene.id]);
            const phrases=timing.success?scene.phrases.flatMap((p,j)=>{
              const mark=timing.data.phrases[j];
              return mark?.id===p.id?[{...p,startMs:mark.startMs,endMs:mark.endMs}]:[];
            }):[];
            const labels=scene.objects.filter(o=>o.slot!=='path').map(({id,label})=>({id,label}));
            scenes.push({id:scene.id,labels,phrases:phrases.length===scene.phrases.length?phrases:[],title:scene.purpose,start:s.globalStartFrame/30,
              seconds:s.frames/30,adjustment:Math.round(s.changeFrames*1000/30)});
          });
          const entries=pieces.safeParse(data.cache?.entries);
          if(entries.success){
            const positions=z.array(z.int().positive());
            reuse={entries:entries.data,timingHits:positions.safeParse(data.timingHits).data,
              sharedAudio:positions.safeParse(data.sharedAudio).data,previousVersion:z.int().positive().safeParse(data.previousVersion).data};
          }
        }
      }catch{/* The validated master can still play without scene jumps. */}
    }
    const history=await Promise.all(exports.map(async row=>{
      const prior=await library.renders.get(projectId,row.renderId);
      const revision=prior&&await library.revisions.get(projectId,prior.revisionId);
      return {id:row._id,renderId:row.renderId,checksum:row.checksum,version:revision?.number,availability:row.availability};
    }));
    const versions=new Map((await library.revisions.list(projectId)).map(r=>[r._id,r.number]));
    const previews=(await library.renders.list(projectId)).map(row=>({renderId:row._id,
      version:versions.get(row.revisionId),available:row.availability==='AVAILABLE'}));
    res.json({renderId,revisionId,profile,validation,checksum,filename,version,available,reuse,previews,
      title:plan.title,language:plan.language,script:plan.captionScript,scenes,history,
      exportId:approved?._id,canApprove:available&&!approved&&!project.activeJobId&&
        project.lastGoodRenderId===renderId&&project.approvedRevisionId===revisionId,
      previewUrl:'/api/v1/projects/'+projectId+'/renders/'+renderId+'/media'});
  });
  api.get(base+'/renders/:render/media',async(req,res)=>{
    const file=await master(id.parse(req.params.project),id.parse(req.params.render));
    res.set('Content-Disposition','inline');
    stream(req,res,await file.read(),'mp4');
  });
  api.post(base+'/exports',async(req,res)=>{
    const projectId=id.parse(req.params.project);
    const body=approval.parse(req.body);
    await post(req,res,body,async()=>{
      const {render,read}=await master(projectId,body.renderId);
      if(render.checksum!==body.checksum)throw new Problem(409,'STALE_RENDER');
      await read();
      const exportId=await jobs.approveExport(projectId,body.renderId,render.revisionId,body.checksum);
      return {status:201,body:{exportId,downloadUrl:'/api/v1/projects/'+projectId+'/exports/'+exportId+'/download'}};
    });
  });
  api.get(base+'/exports/:export/download',async(req,res)=>{
    const projectId=id.parse(req.params.project);
    const entry=await library.exports.get(projectId,id.parse(req.params.export));
    if(!entry)return missing();
    const file=await master(projectId,entry.renderId);
    if(entry.availability!=='AVAILABLE'||entry.checksum!==file.render.checksum)return unavailable();
    const bytes=await file.read();
    res.attachment(file.filename).type('video/mp4').send(bytes);
  });
}
