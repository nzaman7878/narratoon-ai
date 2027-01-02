'use client';

import {useEffect,useState} from 'react';
import {request,type Pointer} from './library';
import {names,type Plan} from './story';
import {ProviderRecovery,paused,failureMessage,type ProviderStatus} from './provider-recovery';
import {Modal} from './card';

type Suggestion={topic:string;angle:string;takeaway:string};
type Result={question?:string;suggestions?:Suggestion[];plan?:Plan};
type Status=Pointer & ProviderStatus & {state:string;result?:Result;simulation:boolean};
type Props={project:string;job:string;base:Pointer;close:()=>void;useIdea:(value:string)=>void;
  keep:(plan:Plan)=>Promise<void>};

export function Proposal({project,job,base,close,useIdea,keep}:Props){
  const path='/projects/'+project+'/jobs/'+job;
  const [result,setResult]=useState<Result>();
  const [progress,setProgress]=useState<Status>();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [mock,setMock]=useState(false);
  const [ended,setEnded]=useState(false);
  useEffect(()=>{
    let active=true,timer:ReturnType<typeof setTimeout>;
    async function poll(){
      try{
        const status=await request<Status>(path);
        if(!active)return;
        setProgress(status);
        if(['COMPLETED','FAILED','CANCELLED'].includes(status.state)){
          setEnded(true);
          setMock(status.simulation);
          if(status.draftId!==base.draftId||status.draftVersion!==base.draftVersion)
            setError('This proposal belongs to an earlier draft. Request a new one.');
          else if(status.result)setResult(status.result);
          else setError(status.state==='FAILED'?(failureMessage(status.error)||'Planning failed. Your idea is unchanged. Edit it or continue manually.'):'Planning cancelled.');
          return;
        }
        setError('');
      }catch{if(active)setError('Waiting for the local service to reconnect…');}
      if(active)timer=setTimeout(poll,1500);
    }
    void poll();
    return ()=>{active=false;clearTimeout(timer);};
  },[path,base.draftId,base.draftVersion]);
  async function dismiss(){
    if(busy)return;
    setBusy(true);
    try{
      if(!ended)await request(path+'/cancel','POST',{});
      try{localStorage.setItem('discarded-plan-'+project,job);}catch{}
      close();
    }catch{setError('Could not confirm cancellation. Reconnect and try again.');setBusy(false);}
  }
  async function accept(plan:Plan){
    setBusy(true);
    try{await keep(plan);}
    catch{setError('Could not save this proposal. Reopen the latest draft before trying again.');setBusy(false);}
  }
  const plan=result?.plan;
  const heading=plan?'Proposed storyboard':result?.suggestions?'Choose an idea':result?.question?'One clarification':'Planning';
  return <Modal title={heading} locked={busy} close={()=>void dismiss()}>
    <h2>{heading}</h2>
    {mock&&<p>Local simulation · Illustrative English copy only</p>}
    {error&&<p role="alert">{error}</p>}
    {progress&&!ended&&<ProviderRecovery key={progress.attempt} row={progress} path={path} disabled={busy}/>}
    {!ended&&!paused(progress)&&!progress?.retryInMs&&<p role="status">Waiting for the worker. Cancelling cannot recall content already sent.</p>}
    {result?.question&&<p>{result.question} Update your topic or notes before requesting a new plan.</p>}
    {result?.suggestions?.map(({topic,angle,takeaway},i)=><section key={i}>
      <h3>{topic}</h3><p>{angle} · {takeaway}</p>
      <button className="outline" onClick={()=>useIdea([topic,angle,takeaway].join(' — '))}>Use this topic</button>
    </section>)}
    {plan&&<>
      <p>Add {plan.scenes.length} scenes to “{plan.title}”. Check names, numbers and sources before recording. You can edit every scene.</p>
      <p>{plan.objective} · {plan.audience} · {plan.language} · {plan.captionScript}</p>
      {plan.scenes.map(s=><section key={s.id} className="proposedScene">
        <h3>{s.order}. {s.purpose}</h3>
        <p>{s.narration.text}</p>
        <small>{names[s.template]} · {(s.estimatedDurationMs/1000).toFixed(1)} s estimated</small>
        <p>{s.objects.map(o=>o.label).filter(Boolean).join(' → ')}</p>
        <details><summary>Captions and sources</summary>
          <p>{s.phrases.map(p=>p.displayText).join(' ')}</p>
          <p>{s.sourceRefs?.join(', ')||'No reference notes cited'}</p>
        </details>
      </section>)}
    </>}
    <footer>
      <button data-initial className="outline" disabled={busy} onClick={dismiss}>{!ended?'Cancel':result?.question?'Edit idea':'Discard'}</button>
      {plan&&<button className="primary" disabled={busy} onClick={()=>accept(plan)}>Keep changes</button>}
    </footer>
  </Modal>;
}
