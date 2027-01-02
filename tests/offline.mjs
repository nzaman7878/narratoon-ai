import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {application} from '../dist/apps/api/src/application.js';
import {approve} from '../dist/packages/contracts/src/index.js';
import {catalog} from '../dist/packages/visuals/src/registry.js';
import {cleanWave,convert} from '../dist/apps/worker/src/synthesis.js';
import {createConnection} from 'mongoose';
import {createHash,randomUUID} from 'node:crypto';
import {execute} from '../dist/apps/worker/src/pipeline.js';
import {existsSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {fixture,prepareRouter} from '../dist/apps/worker/src/router-contract.js';
import {join} from 'node:path';
import {once} from 'node:events';
import {openStorage} from '../dist/packages/storage/src/index.js';
import {planJob} from '../dist/apps/worker/src/planning.js';
import {providerGate,mockAdapter} from '../dist/packages/providers/src/policy.js';
import {request,createServer} from 'node:http';
import {setTimeout as wait} from 'node:timers/promises';
import {simulate} from '../dist/apps/worker/src/text.js';
import {spawn} from 'node:child_process';
import {spokenRevision,audioKey} from '../dist/apps/worker/src/speech.js';
import {tmpdir} from 'node:os';
import {visualKey} from '../dist/apps/worker/src/visual-key.js';

async function manual(store,api){
  const {library,jobs}=store;
  const plan=prepareRouter(fixture('v1')).value.plan;
  plan.scenes=Array.from({length:18},(_,i)=>({...structuredClone(plan.scenes[0]),id:'scene_'+(i+1),order:i+1}));
  const project=await library.projects.create('Router',{plan,mode:'manual'});
  const projectId=project.id;
  const path='/projects/'+projectId;
  const pcm=Buffer.alloc(3500*48);
  for(let i=0;i<pcm.length/2;i++)pcm.writeInt16LE(Math.round(4000*Math.sin(i*0.1)),2*i);
  const {bytes,durationMs,sampleCount}=cleanWave(pcm,'s16le');
  assert.equal(convert(bytes,'wav',16000).length,112000);
  const checksum=createHash('sha256').update(bytes).digest('hex');
  const track=await library.assets.store(projectId,'originals/router.wav',bytes,{type:'recording',
    version:'1',rights:'project',source:'local',retention:'pinned',inputHash:checksum,durationMs,sampleCount,format:'wav'});
  const phrases=fixture('timing').phrases.map(({id,startMs,endMs})=>({id,startMs,endMs}));
  const manualTiming=Object.fromEntries(plan.scenes.map(s=>[s.id,{confirmed:true,clipChecksum:checksum,
    revision:spokenRevision(s),phrases}]));
  let base=project,previous;
  for(let run=0;run<2;run++){
    if(run)plan.scenes[0].objects[0].label='Device';
    const saved=await library.projects.save(projectId,base,{mode:'manual',plan,manualTiming,
      voice:{source:'recording'},recordingRefs:plan.scenes.map(()=>track._id)});
    assert.ok(saved.saved);
    base=saved.candidate;
    const job=await jobs.admit({projectId,...base,key:randomUUID(),hash:randomUUID(),approval:'story'},input=>{
      const result=approve(input,catalog);
      assert.ok(result.ok);
      return result.value;
    });
    const claim=await jobs.claim('manual');
    assert.equal(claim.jobId,job.jobId);
    const timer=setInterval(()=>jobs.heartbeat(claim),10000);
    try{
      await assert.rejects(execute({...store,freeBytes:()=>0},claim,new AbortController().signal,()=>{}),
        e=>e.recovery?.code==='STORAGE'&&e.recovery.requiredBytes>0);
      await execute(store,claim,new AbortController().signal,stage=>console.log('Worker',stage));
    }finally{clearInterval(timer);}
    const row=await library.jobs.get(projectId,job.jobId);
    const renderId=row.resultRef.renderId;
    const info=await api(path+'/renders/'+renderId,200);
    assert.equal(info.validation.frames,1890);
    assert.equal(info.canApprove,true);
    if(run){
      assert.equal(info.reuse.timingHits.length,18);
      assert.equal(info.reuse.entries.filter(e=>e.kind==='scene'&&e.status==='hit').length,17);
      assert.notEqual(info.checksum,previous);
    }
    const approved=await api(path+'/exports',201,'POST',{renderId,checksum:info.checksum});
    const download=await api(approved.downloadUrl.slice('/api/v1'.length),200);
    assert.equal(createHash('sha256').update(download).digest('hex'),info.checksum);
    previous=info.checksum;
    console.log('T05 T14 T15 validated and downloaded 63 seconds, run',run+1);
  }
}

async function preview(store,api,projectId,otherId){
  const path='/projects/'+projectId;
  const {plan,data}=prepareRouter(fixture('v1')).value;
  const scene=plan.scenes[0];
  const copy=structuredClone(data);
  copy.captions=data.captions=[{},{}];
  copy.scene.objects[0].label='Device';
  assert.notEqual(visualKey('test',data),visualKey('test',copy));
  copy.scene.phrases[0].displayText='Router';
  assert.equal(spokenRevision(copy.scene),spokenRevision(scene));
  const key=(voice,text)=>audioKey('synthesize','mock','demo',voice,'hinglish',[text]);
  assert.notEqual(key('a','SQL'),key('b','SQL'));
  assert.notEqual(key('a','SQL'),key('a','sequel'));
  console.log('T05 T07 label, display, pronunciation and voice keys');

  // Seed synthetic records at the API boundary. Codec validation runs in duration.mjs.
  const revisionId=randomUUID(),renderId=randomUUID(),jobId=randomUUID();
  const meta={version:'1',rights:'project',source:'local',retention:'pinned'};
  const put=(name,bytes,details)=>store.library.assets.store(projectId,name,bytes,{...meta,...details,inputHash:createHash('sha256').update(bytes).digest('hex')});
  const track=await put('originals/test.wav',Buffer.from('test track'),{type:'recording',durationMs:3500,format:'wav'});
  const bytes=Buffer.from('synthetic master bytes');
  const master=await put('revisions/'+revisionId+'/masters/test.mp4',bytes,{type:'master',revisionId});
  const checksum=createHash('sha256').update(bytes).digest('hex');
  const validation={sha256:checksum,bytes:bytes.length,width:1080,height:1920,fps:30,video:'h264',audio:'aac',
    sampleRate:48000,frames:1800,seconds:60};
  const phrases=fixture('timing').phrases.map(({id,startMs,endMs})=>({id,startMs,endMs}));
  const marks={phrases,confirmed:true,revision:spokenRevision(scene),clipChecksum:track.checksum};
  const db=await createConnection(process.env.MONGODB_URI).asPromise();
  try{
    await db.collection('revisions').insertOne({_id:revisionId,projectId,plan,number:1,kind:'story',
      voice:{source:'recording',recordingRefs:[track._id]},mix:{manualTiming:{[scene.id]:marks}}});
    await db.collection('jobs').insertOne({_id:jobId,projectId,revisionId,state:'COMPLETED',resultRef:{renderId}});
    await db.collection('renders').insertOne({_id:renderId,projectId,jobId,revisionId,checksum,validation,
      assetId:master._id,profile:'proxy',availability:'AVAILABLE'});
    await db.collection('projects').updateOne({_id:projectId},{$set:{approvedRevisionId:revisionId,lastGoodRenderId:renderId}});
    await api(path+'/exports',409,'POST',{renderId,checksum});
    await db.collection('renders').updateOne({_id:renderId},{$set:{profile:'master'}});
  }finally{await db.close();}
  const approved=await api(path+'/exports',201,'POST',{renderId,checksum});
  const link=approved.downloadUrl.slice('/api/v1'.length);
  await api(link.replace(projectId,otherId),404);
  const downloaded=await api(link,200);
  assert.deepEqual(downloaded,bytes);
  const edit={sceneId:scene.id,checksum,confirmedTiming:false,replaceSpeech:false,
    labels:copy.scene.objects.filter(o=>o.slot!=='path').map(({id,label})=>({id,label})),
    phrases:scene.phrases.map((p,i)=>({...p,...phrases[i]}))};
  const correct=async()=>api(path+'/renders/'+renderId+'/corrections',201,'POST',edit,
    {'If-Match':(await api(path,200)).etag});
  await correct();
  const changed=(await api(path,200)).draft;
  assert.equal(changed.confirmDisplay,true);
  assert.deepEqual(changed.recordingRefs,[track._id]);
  edit.replaceSpeech=true;
  edit.phrases[0].spokenText='Router aapka message';
  await correct();
  const spoken=(await api(path,200)).draft;
  assert.equal(spoken.storyApprovalId,undefined);
  assert.equal(spoken.voice.replacementRequired,true);
  assert.equal(spoken.recordingRefs.length,0);
  assert.deepEqual(await api(link,200),downloaded);
  console.log('T09 label and spoken changes preserve old download');
  const file=join(root,'media','projects',projectId,master.relativePath);
  writeFileSync(file,Buffer.alloc(bytes.length));
  await api(link,410);
  console.log('T12 proxy, repeated bytes, corruption and project isolation');
  return file;
}

const host='127.0.0.1';
const probe=createServer().listen(0,host);
await once(probe,'listening');
const port=probe.address().port;
await new Promise(resolve=>probe.close(resolve));
const root=mkdtempSync(join(tmpdir(),'narratoon-offline-'));
const mongo=spawn(process.argv.slice(2).find(arg=>arg!=='--render')??'mongod',['--bind_ip',host,'--port',String(port),'--dbpath',root],
  {windowsHide:true,stdio:'ignore'});
let store,server;
try{
  await once(mongo,'spawn');
  await wait(1500);
  assert.equal(mongo.exitCode,null);
  process.env.MONGODB_URI='mongodb://'+host+':'+port+'/qa_'+randomUUID();
  process.env.MEDIA_ROOT=join(root,'media');
  store=await openStorage();
  server=application(store).listen(0,host);
  await once(server,'listening');
  const origin='http://127.0.0.1:4317';
  let session='';
  function api(path,status,method='GET',body,headers={}){
    return new Promise((resolve,reject)=>{
      const req=request({host,port:server.address().port,path:'/api/v1'+path,method,headers:{
        ...(body?{'Content-Length':Buffer.byteLength(JSON.stringify(body))}:{}),Host:'127.0.0.1:4317',Origin:origin,'Content-Type':'application/json',
        'Idempotency-Key':randomUUID(),'X-Session-Token':session,...headers}},async res=>{
        try{
          const chunks=[];
          for await(const chunk of res)chunks.push(chunk);
          const bytes=Buffer.concat(chunks);
          if(res.headers['content-type']==='video/mp4'){
            assert.equal(res.statusCode,status);
            return resolve(bytes);
          }
          const data=bytes.toString();
          const parsed=data?JSON.parse(data):{};
          assert.equal(res.statusCode,status,method+' '+path.split('/')[1]+' '+res.statusCode+' '+(parsed.error?.code??''));
          resolve({...parsed,etag:res.headers.etag});
        }catch(e){reject(e);}
      });
      req.on('error',reject);
      req.end(JSON.stringify(body));
    });
  }
  session=(await api('/bootstrap',200)).sessionToken;
  await api('/projects',403,'GET',undefined,{Origin:'http://invalid.local'});
  await api('/projects/a%2Fb',422);
  await api('/projects/missing',404);
  assert.equal((await api('/projects',200)).items.length,0);
  console.log('T16 origin, path and missing ID');
  const idea={title:'Water',mode:'manual',language:'english',captionScript:'latin'};
  for(const topic of [' ','a'.repeat(2001)])await api('/projects',422,'POST',{...idea,topic});
  await api('/projects',422,'POST',{...idea,language:'hindi'});
  const created=await api('/projects',201,'POST',{...idea,topic:'a'.repeat(2000)});
  const projectId=created.project.id;
  const path='/projects/'+projectId;
  await api(path,200,'PATCH',{title:'Cycle'});
  assert.equal((await api('/projects?filter=CYCL',200)).items.length,1);
  assert.equal((await api('/projects?filter=water',200)).items.length,0);
  const first=await api(path,200);
  assert.equal(first.project.title,'Cycle');
  assert.equal(first.draft.plan.language,'english');
  const headers={'If-Match':first.etag};
  const edit={plan:{...first.draft.plan,objective:'Water cycle'},notes:'a'.repeat(20000),voice:{}};
  await api(path+'/draft',422,'PUT',{...edit,notes:edit.notes+'a'},headers);
  await api(path+'/draft',200,'PUT',edit,headers);
  await api(path+'/draft',412,'PUT',{...edit,notes:'other'},headers);
  const {draft}=await api(path,200);
  assert.equal(draft.notes,edit.notes);
  console.log('T02 T06 T13 limits, language and stale save');
  const m=store.maintenance;
  await m.clear(projectId,(await m.usage(projectId)).reclaimable);
  const backup=await m.backup(projectId,()=>{});
  const clone=await m.restore(backup.id,()=>{},async()=>{throw Error('unexpected audio');});
  assert.notEqual(clone.projectId,projectId);
  assert.equal((await api('/projects/'+clone.projectId,200)).draft.notes,edit.notes);
  await assert.rejects(m.upload(Readable.from([Buffer.alloc(100)])));
  assert.equal((await api('/projects',200)).items.length,2);
  console.log('T15 empty cache, restore and damaged upload');
  const jobs=store.jobs;
  const action=()=>({projectId,key:randomUUID(),hash:randomUUID()});
  const consent={projectId,draftId:draft.draftId,draftVersion:draft.draftVersion,
    operation:'brainstorm',version:'3',provider:'mock'};
  const task={consent,selected:[]};
  const a=action();
  const job=await jobs.plan(a,task);
  assert.equal((await jobs.plan(a,task)).jobId,job.jobId);
  const claim=await jobs.claim('qa');
  assert.equal(await jobs.claim('second'),null);
  await jobs.control(action(),job.jobId,'cancel');
  await assert.rejects(jobs.finishPlan(claim,{}),/CLAIM_LOST/);
  console.log('T10 T11 duplicate, exclusive claim and late completion');
  for(const code of ['DAILY_QUOTA','TRANSIENT']){
    const queued=await jobs.plan(action(),task);
    for(let i=0;i<(code==='TRANSIENT'?3:1);i++){
      if(i)await wait(i*1000+150);
      await jobs.providerFailure(await jobs.claim('qa'),code);
    }
    assert.equal(await jobs.claim('qa'),null);
    assert.equal((await jobs.status(projectId,queued.jobId)).state,code==='TRANSIENT'?'NEEDS_REVIEW':'WAITING_FOR_QUOTA');
    await jobs.control(action(),queued.jobId,'cancel');
  }
  console.log('T11 quota and retry cap');
  let calls=0;
  const gate=providerGate(async()=>({...consent,mode:'manual'}),{text:{...mockAdapter(),send:()=>calls++}});
  await assert.rejects(gate(consent,{operation:'brainstorm'}),/MANUAL_ONLY/);
  assert.equal(calls,0);
  const invalid=await jobs.plan(action(),task);
  await assert.rejects(planJob(store,await jobs.claim('qa'),{action:()=>async()=>{calls++;return '{';}},
    new AbortController().signal),/INVALID_OUTPUT/);
  assert.equal(calls,2);
  await jobs.control(action(),invalid.jobId,'cancel');
  console.log('T14 T18 manual gate and one repair');
  const success=await jobs.plan(action(),task);
  await planJob(store,await jobs.claim('qa'),{action:()=>providerGate(async()=>({...consent,mode:'assisted',consent}),{text:{...mockAdapter(),send:simulate}})},new AbortController().signal);
  assert.equal((await jobs.status(projectId,success.jobId)).state,'COMPLETED');
  const file=await preview(store,api,projectId,clone.projectId);
  await api(path,202,'DELETE',{confirmProjectId:projectId});
  for(let i=0;i<50&&(await store.deletions.pending()).length;i++)await wait(100);
  assert.equal(existsSync(file),false);
  await api(path,404);
  assert.equal((await api('/projects',200)).items.length,1);
  console.log('T01 delete and reopen');
  if(process.argv.includes('--render'))await manual(store,api);
}finally{
  server?.close();
  await store?.close();
  if(mongo.pid&&mongo.exitCode===null&&mongo.signalCode===null){
    const closed=once(mongo,'exit');
    mongo.kill();
    await closed;
  }
  rmSync(root,{recursive:true,force:true,maxRetries:5});
}
