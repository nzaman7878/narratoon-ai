'use client';

import {useEffect,useRef,useState} from 'react';
import {ArrowLeft,Check,Circle,CircleAlert,CircleDot,Download,RotateCw} from 'lucide-react';
import {Preview} from './preview';
import {Cover,Modal} from './card';
import {download,request,version,type Opened} from './library';
import {duration} from './story';
import './progress.css';

const steps=['Preparing scenes','Creating narration','Timing visuals and captions','Rendering video','Checking output'];
type Status={
  renderId?:string;version?:number;title?:string;language?:string;script?:string;sceneIds:string[];
  state:string;error?:string;attempt:number;verified:number;recordings:number;retryInMs?:number;
  freeBytes?:number;recovery?:{code:string;requiredBytes?:number;sceneId?:string;frames?:number;longest?:{id:string;frames:number}[]};
};
const reasons:Record<string,[string,string]>={
  RECORDING:['Recording unavailable','Import a readable WAV or MP3 and confirm its timing.'],
  TIMING:['Timing needs attention','Check the phrase boundaries against the recording and confirm them again.'],
  ARTWORK:['Story assets changed','Check the scene artwork and replace missing assets before approving again.'],
  STORAGE:['More space needed','Free space on the local media drive, then retry.'],
  REJECTED:['Request declined','Edit this scene or continue with your own recording.'],
  VOICE:['Voice unavailable','Import your own recording for this scene.'],
  VALIDATION:['Output validation failed','The video failed the playback, timing or speech coverage checks.'],
  INTEGRITY:['Output file incomplete','The master or its validation record failed the file integrity check.'],
  DURATION:['Adjust the running time','Shorten or extend narration, or replace a recording. Only silent gaps and the final hold can adjust automatically, up to 250 ms each and 2 seconds total. Speech stays intact. Approve the revised story again.'],
};
function describe(job:Status):[string,string]{
  switch(job.state){
    case 'CANCELLED':return ['Generation cancelled','Your storyboard, draft and any earlier approved export are saved.'];
    case 'COMPLETED':return ['Ready for review','Output checks passed.'];
    case 'WAITING_FOR_QUOTA':return ['Daily limit reached','Retry when quota is available or continue with your own recordings.'];
    case 'QUEUED':return job.error==='TRANSIENT'?['Temporary interruption',job.retryInMs?
      'Automatic retry in '+Math.ceil(job.retryInMs/1000)+' seconds.':'Waiting for the worker to retry.']:
      ['Waiting for the worker','Keep the local generation worker running. Your approved story is in the queue.'];
    case 'FAILED':case 'NEEDS_REVIEW':return reasons[job.recovery?.code??'']??
      (job.error==='INVALID_INPUT'?['Check the storyboard','Review recordings and phrase timing before approving again.']:
        ['Generation stopped','Check the local worker and storage, then try again.']);
    default:return [job.attempt>1?'Resuming generation':'Generating your video',
      'You can close this tab. Keep this computer awake and the local worker running.'];
  }
}
type Props={item:Opened;id:string;home:()=>void;edit:(scene?:string)=>void};
export function Progress({item,id,home,edit}:Props){
  const {project}=item;
  const path='/projects/'+project.id+'/jobs/'+id;
  const [job,setJob]=useState<Status>();
  const [offline,setOffline]=useState(false);
  const [refresh,setRefresh]=useState(0);
  const [problem,setProblem]=useState('');
  const [cancel,setCancel]=useState(false);
  const [busy,setBusy]=useState(false);
  const pending=useRef(false);
  function closeDialog(){
    setCancel(false);
    requestAnimationFrame(()=>trigger.current?.focus());
  }
  const keys=useRef(new Map<string,string>());
  const trigger=useRef<HTMLButtonElement>(null);
  useEffect(()=>{
    if(busy)return;
    let live=true,timer:ReturnType<typeof setTimeout>;
    async function poll(){
      try{
        const next=await request<Status>(path);
        if(!live)return;
        setOffline(false);setJob(next);
        if(['COMPLETED','CANCELLED'].includes(next.state)){setCancel(false);return;}
        timer=setTimeout(poll,next.retryInMs?1000:2000);
      }catch{
        if(live){setOffline(true);timer=setTimeout(poll,4000);}
      }
    }
    void poll();
    return ()=>{live=false;clearTimeout(timer);};
  },[path,busy,refresh]);
  async function control(action:'cancel'|'retry',after?:()=>void){
    if(pending.current)return;
    pending.current=true;setBusy(true);setProblem('');
    const key=keys.current.get(action)??crypto.randomUUID();
    keys.current.set(action,key);
    try{
      await request(path+'/'+action,'POST',{},key);
      keys.current.delete(action);setCancel(false);setJob(undefined);after?.();
    }catch{
      setCancel(false);setProblem('Could not confirm the action. Reconnecting to the saved job.');
    }finally{pending.current=false;setBusy(false);}
  }
  const state=job?.state;
  const paused=state==='NEEDS_REVIEW'||state==='WAITING_FOR_QUOTA';
  const failed=paused||state==='FAILED';
  const running=!failed&&state!=='CANCELLED'&&state!=='COMPLETED';
  const detail=job?.recovery;
  const required=detail?.code==='STORAGE'?(detail.requiredBytes??256*1024**2):0;
  const canRetry=failed&&job?.error!=='INVALID_INPUT'&&!['REJECTED','VOICE','DURATION','ARTWORK','TIMING','RECORDING'].includes(detail?.code??'');
  const [title,hint]=job?describe(job):['Connecting to generation…',''];
  const current=state==='COMPLETED'?5:detail?.code==='VALIDATION'||detail?.code==='INTEGRITY'?4:Math.min(job?.verified??0,4);
  function openDraft(scene?:string){
    if(paused)void control('cancel',()=>edit(scene));
    else edit(scene);
  }
  const sceneNumber=(scene:string)=>(job?.sceneIds.indexOf(scene)??-1)+1;
  if(state==='COMPLETED'&&job?.renderId)return <Preview key={job.renderId} item={item} renderId={job.renderId} home={home}/>;
  return <div className="board generation">
    <header><div className="workWidth">
      <button className="link" onClick={home}><ArrowLeft/>Back to library</button>
      <strong>{job?.title??project.title}</strong>
      <span className="language">{job?.language??project.language} {job?.script}</span>
      {job&&<span className="state"><Check/>Story{version(job.version)} saved</span>}
    </div></header>
    <main className="workWidth">
      <nav aria-label="Video steps"><button disabled>Idea</button>
        <button disabled={busy} onClick={()=>edit()}>Storyboard</button>
        <button aria-current="step">Preview</button>
        <button disabled={!project.approvedExport} onClick={()=>{
          location.hash='project/'+project.id+'/render/'+project.approvedExport!.renderId;
        }}>Export{version(project.approvedExport?.version)}</button></nav>
      {offline&&<div role="alert" className="banner">Reconnecting to the local service. Progress may be out of date.
        <button className="link" onClick={()=>setRefresh(n=>n+1)}>Reconnect</button></div>}
      {problem&&<p className="banner" role="alert">{problem}</p>}
      <div className="generationGrid">
        <figure><Cover p={{...project,title:job?.title??project.title,lastRender:null}}/>
          <figcaption>Story schematic{version(job?.version)}</figcaption></figure>
        <section>
          <div role="status"><h1>{title}</h1><p>{hint}</p>
            {job&&<span className="stageSummary">{job.sceneIds.length} scenes · {job.recordings} recordings saved
              {running&&state!=='QUEUED'?' · '+steps[current]:''}</span>}</div>
          {job&&<>
            <ol>{steps.map((step,i)=>{
              const active=i===current&&state!=='CANCELLED'&&state!=='QUEUED';
              const Icon=i<current?Check:active?failed?CircleAlert:CircleDot:Circle;
              return <li key={step} aria-current={active?'step':undefined}>
                <Icon aria-hidden="true"/>{step}{i<current?' · Done':active&&failed?' · Stopped':''}</li>;
            })}</ol>
            {failed&&<div className="repair">
              <strong>This version is unavailable for export.</strong>
              <p>Your draft and earlier approved export are preserved.</p>
              {required>0&&<>
                <p>{(required/1e9).toFixed(2)} GB required · {((job.freeBytes??0)/1e9).toFixed(2)} GB available</p>
                <button className="link" onClick={()=>{location.hash='tools/storage/'+project.id+'/'+id;}}>Review storage</button>
              </>}
              {detail?.frames!=null&&<p>Measured {duration(detail.frames*1000/30)} ({(detail.frames/30).toFixed(2)} s) · Target 01:00–01:30</p>}
              {detail?.longest?.map(row=><button key={row.id} className="link" disabled={busy}
                onClick={()=>openDraft(row.id)}>Scene {sceneNumber(row.id)} · {(row.frames/30).toFixed(1)} s · Edit recording</button>)}
              {paused&&<small>Continuing manually cancels this paused job.</small>}
            </div>}
            <div className="tools">
              {canRetry&&<button disabled={busy||offline||required>(job.freeBytes??0)} className="primary" onClick={()=>control('retry')}><RotateCw/>
                {state==='WAITING_FOR_QUOTA'?'Retry when available':required?'Recheck space and retry':current===4?'Retry validation':'Retry generation'}</button>}
              <button className={running||canRetry?'outline':'primary'} disabled={busy} onClick={()=>openDraft(detail?.sceneId)}>
                {running?'Edit a new draft':detail?.sceneId?'Edit scene '+sceneNumber(detail.sceneId):paused?'Continue manually':'Return to storyboard'}</button>
              {running&&<button ref={trigger} className="link" disabled={offline||busy} onClick={()=>setCancel(true)}>Cancel generation</button>}
              {paused&&detail?.sceneId&&<button className="link" disabled={busy} onClick={()=>openDraft()}>Continue manually</button>}
              <button className="link" onClick={home}>Return to library</button>
            </div>
          </>}
          {project.approvedExport?.availability==='AVAILABLE'&&<button className="link"
            onClick={()=>download(project).catch(()=>setProblem('Earlier approved download unavailable.'))}>
            <Download/>Download approved{version(project.approvedExport.version)}</button>}
        </section>
      </div>
    </main>
    {cancel&&<Modal title="Cancel generation?" close={closeDialog} locked={busy}>
      <h2>Cancel generation?</h2>
      <p>Your draft, saved story and any approved export will stay available. Work already in progress may finish, but a cancelled job cannot publish its result.</p>
      <footer><button className="primary" data-initial="" disabled={busy} onClick={closeDialog}>Keep generating</button>
        <button className="outline" disabled={busy} onClick={()=>control('cancel')}>Cancel generation</button></footer>
    </Modal>}
  </div>;
}
