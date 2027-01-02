'use client';

import {useEffect,useState} from 'react';
import {audition,style} from '../../../packages/contracts/src/narration';
import {disclosure,disclosureVersion} from '../../../packages/providers/src/policy';
import {request,type Clip,type Language,type Pointer} from './library';
import {ProviderRecovery,paused,failureMessage,type ProviderStatus} from './provider-recovery';
import {Modal} from './card';

type Voice={id:string;language:string;name:string};
type Options={mock:boolean;voices:Voice[]};
type Action='sample'|'synthesize';
type Result={voiceId:string;sample?:string;clips?:Clip[]};
type Status=Pointer & ProviderStatus & {state:string;stage:string;result?:Result};
type Props={project:string;language:Language;base:Pointer;disabled:boolean;resume?:string;
  selected:string;choose:(id:string)=>void;apply?:(clips:Clip[])=>void;ready?:boolean};

export function Narrator({project,language,base,disabled,resume,selected,choose,apply,ready}:Props){
  const path='/projects/'+project;
  const [options,setOptions]=useState<Options>();
  const [action,setAction]=useState<Action>();
  const [job,setJob]=useState(resume);
  const [progress,setProgress]=useState<Status>();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [stage,setStage]=useState('');
  const [result,setResult]=useState<Result>();
  const [finished,setFinished]=useState(false);
  const voices=options?.voices.filter(v=>v.language===language)??[];
  const voice=voices.find(v=>v.id===selected);
  useEffect(()=>{
    let live=true;
    const reload=()=>request<{adapters:Options;disclosureVersion:string}>('/provider-status')
      .then(r=>{if(live)setOptions(r.disclosureVersion===disclosureVersion?r.adapters:undefined);})
      .catch(()=>{if(live)setOptions(undefined);});
    void reload();
    const timer=setInterval(reload,15000);
    return ()=>{live=false;clearInterval(timer);};
  },[]);
  useEffect(()=>{
    if(!job)return;
    let live=true,timer:ReturnType<typeof setTimeout>;
    const poll=async()=>{
      try{
        const row=await request<Status>(path+'/jobs/'+job);
        if(!live)return;
        setProgress(row);setStage(row.stage);setError('');
        if(['COMPLETED','CANCELLED','FAILED'].includes(row.state)){
          setFinished(true);
          if(row.draftId!==base.draftId||row.draftVersion!==base.draftVersion)
            setError('The draft changed. Request narration again from the current draft.');
          else if(!row.result||row.result.voiceId!==selected)
            setError(failureMessage(row.error)||'No matching audio available. Choose another narrator or import a recording.');
          else setResult(row.result);
          return;
        }
      }catch{if(live)setError('Waiting for the local service to reconnect.');}
      if(live)timer=setTimeout(poll,1500);
    };
    void poll();
    return ()=>{live=false;clearTimeout(timer);};
  },[job,path,base.draftId,base.draftVersion,selected]);
  async function submit(){
    if(!action||!voice||busy||disabled)return;
    setBusy(true);setError('');
    try{
      const reply=await request<{jobId:string}>(path+'/plans','POST',{
        draftId:base.draftId,draftVersion:base.draftVersion,kind:action,voiceId:selected,
        provider:options?.mock?'mock':'gemini',version:disclosureVersion,approved:action==='synthesize',
      },undefined,base);
      setJob(reply.jobId);
    }catch{setError('Cannot start speech. Check the saved draft and available voices or use a recording.');}
    finally{setBusy(false);}
  }
  async function close(){
    if(busy)return;
    if(job&&!finished){
      setBusy(true);
      try{await request(path+'/jobs/'+job+'/cancel','POST',{});}
      catch{setError('Reconnect to confirm cancellation.');return;}
      finally{setBusy(false);}
    }
    if(job)try{localStorage.setItem('closed-speech-'+project,job);}catch{}
    setProgress(undefined);setAction(undefined);setJob(undefined);setResult(undefined);setStage('');setFinished(false);setError('');
  }
  useEffect(()=>{
    try{if(resume&&localStorage.getItem('closed-speech-'+project)===resume)setJob(undefined);}catch{}
  },[resume,project]);
  const kind=action??(result?.sample?'sample':'synthesize');
  return <fieldset className="narrator">
    <legend>Narrator</legend>
    <select aria-label="Narrator" value={selected} disabled={busy||!!job||disabled}
      onChange={e=>choose(e.target.value)}>
      <option value="">Use my recording</option>
      {selected&&!voice&&<option value={selected} disabled>Selected voice unavailable</option>}
      {voices.map(v=><option key={v.id} value={v.id}>{v.name} · {language}</option>)}
    </select>
    {!voice&&<p>{selected?'Voice unavailable. Choose another voice or use a recording.':
      'Import WAV or MP3 per scene and confirm phrase timing in Storyboard.'}</p>}
    {voice&&<>
      <p>{options?.mock?'Local eSpeak simulation. ':''}{style}</p>
      {apply&&<small>Recreate narration after changing spoken text or pronunciation. Caption spelling keeps the audio.</small>}
      <button className="outline" disabled={disabled} onClick={()=>setAction('sample')}>Preview voice</button>
      {apply&&<button className="primary" disabled={disabled||!ready}
        onClick={()=>setAction('synthesize')}>Create narration</button>}
    </>}
    {(action||job)&&<Modal title="Narration" locked={busy} close={()=>void close()}>
      <h2>{job?'Narration':kind==='sample'?'Preview voice':'Approve narration'}</h2>
      {error&&<p role="alert">{error}</p>}
      {job&&progress&&!finished&&<ProviderRecovery key={progress.attempt} row={progress}
        path={path+'/jobs/'+job} disabled={busy}/>}
      {!job?<><p>{voice?.name} · {language}</p>
        {kind==='sample'?<p>“{audition[language]}”</p>:<p>Approve the saved spoken text and pronunciation hints for all scenes. You will confirm timing before rendering.</p>}
        <p>{options?.mock?'This simulation stays on this device.':
          'For uncached audio, Google Gemini receives the following and may use it to improve products. '+disclosure[kind]}</p>
        <p>Temporary failures can trigger up to two automatic retries per request. Quota exhaustion waits for your decision.</p>
      </>:!finished?paused(progress)||progress?.retryInMs?null:<p role="status">{stage==='ALIGNING'?'Checking phrase timing locally…':'Waiting for audio…'}</p>:
        result?.sample?<audio controls src={'/api/v1'+path+'/assets/'+result.sample+'/audition'}/>:
        result?.clips?<p>{result.clips.filter(c=>c.confirmed).length} of {result.clips.length} confirmed recordings kept. Listen and confirm any new clips. Enter missing times manually.</p>:null}
      <footer>
        <button className="outline" data-initial disabled={busy} onClick={close}>{finished?'Close':'Cancel'}</button>
        {!job&&<button className="primary" disabled={busy||disabled||!voice} onClick={submit}>
          {kind==='sample'?'Prepare sample':'Approve and create audio'}</button>}
        {result?.clips&&apply&&<button className="primary" disabled={disabled} onClick={()=>{
          apply(result.clips!);void close();
        }}>Use clips</button>}
      </footer>
    </Modal>}
  </fieldset>;
}
