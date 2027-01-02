'use client';

import {useEffect,useState} from 'react';
import {count,disclosureVersion} from '../../../packages/providers/src/policy';
import type {Review,Scope} from '../../../packages/contracts/src/revisions';
import {Modal} from './card';
import {request,type Opened,type Pointer} from './library';
import {ProviderRecovery,failureMessage,paused,type ProviderStatus} from './provider-recovery';

type Props={item:Opened;base:Pointer;revisionId?:string;scene?:string;disabled:boolean;pause?:()=>void;
  scenes:{id:string;title:string}[]};
type Row=ProviderStatus & Pointer & {scope:Scope;result?:{proposalId:string;review:Review;discarded?:boolean}};
const terminal=(row?:Row)=>!!row&&['COMPLETED','CANCELLED','FAILED'].includes(row.state);

export function Revise(props:Props){
  const {project}=props.item;
  const [open,setOpen]=useState(false);
  const [previous,setPrevious]=useState('');
  const restoreKey='previous-story-'+props.base.draftId;
  useEffect(()=>{
    try{setPrevious(sessionStorage.getItem(restoreKey)??'');}catch{}
    if(project.revisionJobId){
      try{if(localStorage.getItem('closed-revision-'+project.id)===project.revisionJobId)return;}catch{}
      props.pause?.();setOpen(true);
    }
  },[project.revisionJobId,restoreKey]);
  async function restore(){
    if(!confirm('Restore the preceding draft and recordings as a new version?'))return;
    try{
      await request('/projects/'+project.id+'/storyboards/'+previous+'/restore','POST',
        {previousTitle:project.title},undefined,props.base);
      location.hash='project/'+project.id+'/draft';location.reload();
    }catch{alert('Could not restore. Reopen version history to check the latest draft.');}
  }
  return <>
    <button className="outline" disabled={props.disabled} onClick={()=>{props.pause?.();setOpen(true);}}>Revise</button>
    {previous&&!props.revisionId&&<button className="link" disabled={props.disabled||!!project.activeJob}
      onClick={restore}>Restore preceding draft</button>}
    {open&&<RevisionDialog {...props} close={()=>setOpen(false)}/>}
  </>;
}

function RevisionDialog({item,base,revisionId,scene,scenes,close}:Props&{close:()=>void}){
  const {project,draft}=item;
  const path='/projects/'+project.id;
  const storageKey='revision-request-'+project.id+'-'+base.draftId+'-'+(revisionId??'draft');
  const [instruction,setInstruction]=useState(()=>{
    try{return sessionStorage.getItem(storageKey)??'';}catch{return '';}
  });
  const [question,setQuestion]=useState('');
  const [selected,setSelected]=useState(scene??'');
  const [provider,setProvider]=useState<'local'|'gemini'>('local');
  const [remote,setRemote]=useState(false);
  const [job,setJob]=useState(project.revisionJobId);
  const [row,setRow]=useState<Row>();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const blocked=!!project.activeJob&&project.activeJob.id!==project.revisionJobId;
  const pending=!!job&&!terminal(row);
  const result=row?.result;
  const review=result?.review;
  const jobPath=path+'/jobs/'+job;
  const stale=row&&(base.draftId!==row.draftId||base.draftVersion!==row.draftVersion);
  useEffect(()=>{
    if(draft.mode!=='assisted')return;
    let live=true;
    request<{disclosureVersion:string;adapters:{remotePlanning:boolean}}>('/provider-status')
      .then(r=>{if(live&&r.disclosureVersion===disclosureVersion)setRemote(r.adapters.remotePlanning);})
      .catch(()=>{});
    return ()=>{live=false;};
  },[draft.mode]);
  useEffect(()=>{
    if(!job)return;
    let live=true,timer:ReturnType<typeof setTimeout>;
    async function poll(){
      try{
        const current=await request<Row>(jobPath);
        if(!live)return;
        setRow(current);setError('');
        if(terminal(current)){
          if(current.state==='FAILED')setError(failureMessage(current.error)||'No valid changes returned. Try a more specific request.');
          return;
        }
      }catch{if(live)setError('Waiting to reconnect to the local service…');}
      if(live)timer=setTimeout(poll,1300);
    }
    void poll();
    return ()=>{live=false;clearTimeout(timer);};
  },[job,jobPath]);
  function write(value:string){
    setInstruction(value);
    try{sessionStorage.setItem(storageKey,value);}catch{}
  }
  async function submit(){
    if(busy||blocked)return;
    setBusy(true);setError('');
    try{
      const reply=await request<{jobId:string}>(path+'/plans','POST',{
        kind:'revise',provider,version:disclosureVersion,draftId:base.draftId,draftVersion:base.draftVersion,
        instruction,sceneId:selected||undefined,revisionId,
      },undefined,base);
      setJob(reply.jobId);
    }catch(e){
      const code=(e as Error).message;
      setError(code==='412'?'This draft changed. Reopen the latest version.':code==='422'?
        'Check that the scene matches your request and finish any incomplete storyboard fields.':
        'Could not start. Check for active work or unavailable provider access.');
    }finally{setBusy(false);}
  }
  async function decide(action:'keep'|'close'|'clarify'){
    if(busy)return;
    setBusy(true);setError('');
    try{
      if(action==='keep'&&result){
        const next=await request<Pointer>(jobPath+'/apply','POST',{proposalId:result.proposalId},undefined,base);
        try{sessionStorage.setItem('previous-story-'+next.draftId,base.draftId);sessionStorage.removeItem(storageKey);}catch{}
        location.hash='project/'+project.id+'/draft';location.reload();return;
      }
      if(pending)await request(jobPath+'/cancel','POST',{});
      else if(result&&!result.discarded)await request(jobPath+'/discard','POST',{proposalId:result.proposalId});
      if(job)try{localStorage.setItem('closed-revision-'+project.id,job);}catch{}
      if(action==='clarify'&&row){
        setQuestion(row.result?.review.question??'');
        write(row.scope.instruction);setSelected(row.scope.sceneId??'');
        setRow(undefined);setJob(undefined);return;
      }
      if(result)write('');
      if(project.activeJob&&project.revisionJobId)location.reload();
      else close();
    }catch(e){
      setError((e as Error).message==='412'?'A newer draft exists. Discard this proposal and reopen the story.':
        'Could not confirm this action. Reopen the project to check the latest version.');
    }finally{setBusy(false);}
  }

  return <Modal title="Revise storyboard" locked={busy} close={()=>void decide('close')}>
    <h2>Revise storyboard</h2>
    <div className="revisionForm">
      {!job?<><p>{revisionId?'Starts from the video shown here. Keeping changes creates a new draft from that version.':
        'Starts from saved draft '+base.draftVersion+'.'}</p>
        <label>Apply to<select value={selected} disabled={busy} onChange={e=>setSelected(e.target.value)}>
          <option value="">Whole story</option>
          {scenes.map((s,i)=><option key={s.id} value={s.id}>Scene {i+1} · {s.title}</option>)}
        </select></label>
        {question&&<p role="status">{question} Replace the request below with your clarified instruction.</p>}
        <label>What should change?
          <textarea data-initial rows={4} disabled={busy} value={instruction} placeholder="Make the labels larger"
            onChange={e=>write(e.target.value)}/>
        </label>
        <small>{count(instruction)} / 2,000 · Request saved in this tab</small>
        {remote&&<label><input type="checkbox" checked={provider==='gemini'} disabled={busy}
          onChange={e=>setProvider(e.target.checked?'gemini':'local')}/> Use Gemini for this request</label>}
        {provider==='local'?<small>Local commands include “smaller labels”, label "Water" to "Rain", caption "old" to "new",
          narration "old" to "new" and “move scene 3 to 1” for the whole story.</small>:
          <small>Gemini receives the instruction and {selected?'selected scene':'whole story’s scenes'} including text, labels and visual settings.
            Google may use free-tier content for product improvement. One repair and up to two retries per request are allowed.</small>}
        {blocked&&<p>Work is running. Keep editing your request here and reopen the saved draft when it finishes.</p>}
      </>:<>
        {row&&<p>{row.scope.revisionId?'Preview story':'Draft '+row.draftVersion} · {row.scope.sceneId?'Selected scene':'Whole story'} · {row.scope.instruction}</p>}
        {pending&&row&&<ProviderRecovery key={row.attempt} row={row} path={jobPath} disabled={busy}/>}
        {pending&&!paused(row)&&<p role="status">Preparing changes…</p>}
        {stale&&<p role="alert">This proposal belongs to another draft. Start again from the latest version.</p>}
        {review?.question?<p role="status">{review.question}</p>:review&&<>
          <h3>{review.summary}</h3>
          {review.changes.map((diff,i)=><section key={i}>
            <strong>Scene {diff.scene} · {diff.category} · {diff.field} {diff.item}</strong>
            <p><small>Before</small> {diff.before}</p><p><small>After</small> {diff.value}</p>
          </section>)}
          <p>{review.storyChanged?'Check meaning and approve the updated story before generation.':'Spoken content is unchanged.'}
            {review.spoken.length>0?' Changed narration needs replacement audio.':''} The approved export stays available.</p>
        </>}
      </>}
      {error&&<p role="alert">{error}</p>}
    </div>
    <footer>
      <button className="outline" disabled={busy} onClick={()=>decide('close')}>{result?'Discard':pending?'Cancel request':'Close'}</button>
      {!job?<button className="primary" disabled={busy||blocked||!instruction.trim()||count(instruction)>2000} onClick={submit}>
        {provider==='gemini'?'Send to Gemini':'Propose changes'}</button>:
        review?.question?<button className="primary" disabled={busy||!!stale} onClick={()=>decide('clarify')}>Clarify request</button>:
        review&&<button className="primary" disabled={busy||!!stale} onClick={()=>decide('keep')}>Keep changes</button>}
    </footer>
  </Modal>;
}
