import {randomUUID} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createRequire} from 'node:module';
import {Readable} from 'node:stream';
import express from 'express';
import {z} from 'zod';
import {browserPath} from '../../worker/src/pcm.js';
import {executable} from '../../worker/src/media-tools.js';
import {id,missing,Problem,type Store,type commands} from './http.js';

const run=promisify(execFile);
const empty=z.strictObject({});
const options={windowsHide:true,timeout:120000,maxBuffer:1024*1024};
async function decode(file:string){
  await run(executable('ffmpeg'),['-nostdin','-v','error','-xerror','-protocol_whitelist','file',
    '-f','mov','-enable_drefs','0','-i',file,'-map','0:v:0','-map','0:a:0','-f','null','-'],options);
}
function reason(error:unknown){
  const e=error as NodeJS.ErrnoException;
  if(e?.code==='ENOSPC'||e?.message==='DISK_FULL')return 'DISK_FULL';
  if(['PROJECT_BUSY','MEDIA_UNAVAILABLE','BACKUP_LIMIT'].includes(e?.message))return e.message;
  return 'VERIFICATION_FAILED';
}

export function storageRoutes(api:express.Router,store:Store,post:ReturnType<typeof commands>){
  const m=store.maintenance;
  const jobs=new Map<string,{stage:string;state:string;result?:unknown;error?:string}>();
  function start(stage:string,work:(update:(label:string)=>void)=>Promise<unknown>){
    if([...jobs.values()].some(job=>job.state==='RUNNING'))throw new Problem(409,'PROJECT_BUSY');
    const jobId=randomUUID();
    const job={stage,state:'RUNNING'};
    if(jobs.size>=128)jobs.delete(jobs.keys().next().value!);
    jobs.set(jobId,job);
    void work(label=>{job.stage=label;}).then(result=>Object.assign(job,{state:'COMPLETED',result}))
      .catch(error=>Object.assign(job,{state:'FAILED',error:reason(error)}));
    return {status:202,body:{jobId}};
  }
  api.get('/maintenance/:job',async(req,res)=>{
    res.json(jobs.get(id.parse(req.params.job))??missing());
  });
  api.get('/library/setup/:check',async(req,res)=>{
    const check=z.enum(['database','media','renderer','fonts']).parse(req.params.check);
    try{
      if(check==='database')await m.ping();
      if(check==='media')m.checkMedia();
      if(check==='renderer'){
        browserPath();
        for(const tool of ['ffmpeg','ffprobe'])await run(executable(tool),['-version'],{...options,timeout:4000});
      }
      if(check==='fonts'){
        const resolve=createRequire(import.meta.url).resolve;
        for(const font of ['manrope','noto-sans-devanagari'])resolve('@fontsource/'+font+'/package.json');
      }
      res.json({ready:true});
    }catch{res.json({ready:false});}
  });
  api.get('/library/storage',async(_req,res)=>{
    const projects=[];
    for(const p of await store.library.projects.list()){
      const {clear,...usage}=await m.usage(p._id);
      projects.push(usage);
    }
    res.json({...m.capacity(),projects});
  });
  api.get('/projects/:project/storage',async(req,res)=>{
    const project=id.parse(req.params.project);
    if(!await store.library.projects.open(project))return missing();
    const {clear,...usage}=await m.usage(project);
    res.json({...m.capacity(),...usage});
  });
  api.post('/projects/:project/cache/clear',async(req,res)=>{
    const project=id.parse(req.params.project);
    const body=z.strictObject({confirmProjectId:id,bytes:z.int().positive()}).parse(req.body);
    if(body.confirmProjectId!==project)throw new Problem(422,'CONFIRMATION_REQUIRED');
    await post(req,res,body,async()=>{
      if(!await store.library.projects.open(project))return missing();
      try{return {status:200,body:await m.clear(project,body.bytes)};}
      catch(error){if(reason(error)==='PROJECT_BUSY')throw new Problem(409,'PROJECT_BUSY');throw error;}
    });
  });
  api.get('/projects/:project/diagnostics',async(req,res)=>{
    const project=id.parse(req.params.project);
    if(!await store.library.projects.open(project))return missing();
    const [job]=await store.library.jobs.list(project);
    if(!job){res.json({job:null});return;}
    const revision=job.revisionId&&await store.library.revisions.get(project,job.revisionId);
    let reused:number|undefined;
    if(job.resultRef?.renderId){
      const render=await store.library.renders.get(project,job.resultRef.renderId);
      if(render)try{
        const data=await store.library.assets.read(project,render.manifestId);
        const entries=JSON.parse(data.toString('utf8')).cache.entries;
        reused=entries.filter((e:{kind:string;status:string})=>e.kind==='scene'&&e.status==='hit').length;
      }catch{/* Reuse statistics unavailable. */}
    }
    const category=job.recovery?.code??job.error;
    const running=!['FAILED','NEEDS_REVIEW','WAITING_FOR_QUOTA','CANCELLED','COMPLETED'].includes(job.state);
    res.json({job:{stage:job.stage,version:revision?revision.number:undefined,
      elapsed:Math.max(0,Math.floor(((running?Date.now():Number(job.updatedAt))-Number(job.createdAt))/1000)),
      reused,retries:job.retries??0,category,action:category==='TIMING'?'timing':category==='STORAGE'?'storage':'project'}});
  });
  api.post('/projects/:project/backups',async(req,res)=>{
    const project=id.parse(req.params.project),body=empty.parse(req.body);
    await post(req,res,body,async()=>{
      if(!await store.library.projects.open(project))return missing();
      return start('Reading project inventory',stage=>m.backup(project,stage));
    });
  });
  api.get('/backups',(_req,res)=>{res.json({items:m.list()});});
  api.get('/backups/:backup/download',async(req,res)=>{
    const key=id.parse(req.params.backup);
    await m.inspect(key);
    const {stream,bytes}=m.download(key);
    res.attachment('Narratoon-'+key+'.narratoon').set('Content-Length',String(bytes));
    stream.on('error',()=>res.destroy()).pipe(res);
  });
  api.post('/backups/:backup/inspect',async(req,res)=>{
    const key=id.parse(req.params.backup);
    await post(req,res,empty.parse(req.body),async()=>start('Checking backup',async()=>({id:key,...await m.inspect(key)})));
  });
  api.post('/backups/import',async(req,res)=>{
    if(!req.is('application/octet-stream'))throw new Problem(415,'INVALID_MEDIA');
    try{res.json(await m.upload(req));}
    catch(error){throw new Problem(reason(error)==='DISK_FULL'?507:422,reason(error));}
  });
  api.post('/restores',express.raw({type:'multipart/form-data',inflate:false,limit:'128mb'}),async(req,res)=>{
    let input=req.body;
    if(Buffer.isBuffer(input)){
      const form=await new Response(Uint8Array.from(input),{headers:{'Content-Type':req.get('Content-Type')!}}).formData();
      const file=form.get('file');
      if(!(file instanceof File))throw new Problem(415,'INVALID_MEDIA');
      const saved=await m.upload(Readable.from([Buffer.from(await file.arrayBuffer())]));
      input={backupId:saved.id};
    }
    const body=z.strictObject({backupId:id}).parse(input);
    await post(req,res,body,async()=>start('Verifying archive',stage=>m.restore(body.backupId,stage,decode)));
  });
}
