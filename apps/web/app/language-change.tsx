'use client';

import {useEffect,useState} from 'react';
import {protectedTerms,translation,validTarget,type Target} from '../../../packages/contracts/src/translation';
import {disclosureVersion} from '../../../packages/providers/src/policy';
import {request,type Language,type Opened,type Pointer} from './library';
import type {Plan} from './story';
import {Modal} from './card';
import {ProviderRecovery,failureMessage,paused,type ProviderStatus} from './provider-recovery';
import './language-change.css';

const labels={english:'English',hindi:'Hindi (हिन्दी)',hinglish:'Hinglish'};
const defaults={english:'latin',hindi:'devanagari',hinglish:'roman'} as const;
type Props={project:string;base:Pointer;disabled:boolean;revisionId?:string;resume?:string;pause?:()=>void};
type Status=Pointer & ProviderStatus & {target:Target;result?:{values:string[]}};
type Access={disclosureVersion:string;adapters:{mock:boolean;remotePlanning:boolean}};

export function ChangeLanguage(props:Props){
  const [open,setOpen]=useState(false);
  useEffect(()=>{
    if(!props.resume)return;
    try{if(localStorage.getItem('dismiss-translation-'+props.project)===props.resume)return;}catch{}
    props.pause?.();setOpen(true);
  },[props.resume]);
  return <>
    <button className="outline" disabled={props.disabled} onClick={()=>{props.pause?.();setOpen(true);}}>Change language</button>
    {open&&<LanguageDialog {...props} close={()=>setOpen(false)}/>}
  </>;
}

function LanguageDialog({project,base,revisionId,resume,close}:Props&{close:()=>void}){
  const path='/projects/'+project;
  const [source,setSource]=useState<Plan>();
  const [title,setTitle]=useState('');
  const [target,setTarget]=useState<Target>();
  const [provider,setProvider]=useState<'mock'|'gemini'>();
  const [values,setValues]=useState<string[]>();
  const [checked,setChecked]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [job,setJob]=useState(()=>{
    try{if(localStorage.getItem('dismiss-translation-'+project)===resume)return undefined;}catch{}
    return resume;
  });
  const [status,setStatus]=useState<Status>();
  const [simulated,setSimulated]=useState(false);
  const ended=!!status&&['COMPLETED','FAILED','CANCELLED'].includes(status.state);
  const running=!!job&&!ended;
  const matches=(row:Pointer)=>row.draftId===base.draftId&&row.draftVersion===base.draftVersion;

  useEffect(()=>{
    let live=true;
    async function load(){
      const item=await request<Opened>(path);
      if(!live)return;
      if(!matches(item.draft)){setError('This draft changed. Reopen the latest version.');return;}
      const pending=job?await request<Status>(path+'/jobs/'+job):undefined;
      const revision=pending?pending.target.revisionId:revisionId;
      const plan=revision?(await request<{plan:Plan}>(path+'/revisions/'+revision+'/plan')).plan:item.draft.plan as Plan;
      if(!live)return;
      setTitle(item.project.title);
      setSource(plan);
      setTarget(pending?.target??{language:plan.language,captionScript:plan.captionScript,revisionId:revision});
      if(item.draft.mode==='assisted'){
        const access=await request<Access>('/provider-status').catch(()=>undefined);
        if(live&&access?.disclosureVersion===disclosureVersion){
          const {mock,remotePlanning}=access.adapters;
          setProvider(mock?'mock':remotePlanning?'gemini':undefined);
        }
      }
    }
    load().catch(()=>{if(live)setError('Could not load the saved story. Reopen it to continue.');});
    return ()=>{live=false;};
  },[path,revisionId,base.draftId,base.draftVersion]);

  useEffect(()=>{
    if(!job||!source)return;
    let live=true,timer:ReturnType<typeof setTimeout>;
    async function poll(){
      try{
        const next=await request<Status>(path+'/jobs/'+job);
        if(!live)return;
        setError('');setStatus(next);
        if(['COMPLETED','FAILED','CANCELLED'].includes(next.state)){
          if(!matches(next))setError('This draft changed. Reopen the latest version.');
          else if(next.result){
            setSimulated(next.simulation);setValues(next.result.values);
          }else setError(failureMessage(next.error)||'No translation was applied. You can translate manually.');
          return;
        }
      }catch{if(live)setError('Waiting for the local service to reconnect…');}
      if(live)timer=setTimeout(poll,1500);
    }
    void poll();
    return ()=>{live=false;clearTimeout(timer);};
  },[job,source,path]);

  const change=source&&target&&validTarget(source,target)?translation(source,target):undefined;
  const captions=change?.captionsOnly;
  const fields=change?.fields??[];
  function invalid(i:number){
    const value=values?.[i]?.trim();
    return !value||JSON.stringify(protectedTerms(fields[i].value))!==JSON.stringify(protectedTerms(value));
  }
  async function propose(){
    if(!target||!provider||busy)return;
    setBusy(true);setError('');
    try{
      const row=await request<{jobId:string}>(path+'/plans','POST',{
        draftId:base.draftId,draftVersion:base.draftVersion,kind:'translate',version:disclosureVersion,provider,target,
      },undefined,base);
      setStatus(undefined);setJob(row.jobId);
    }catch{setError('Could not start translation. Check the saved draft or use manual editing.');}
    finally{setBusy(false);}
  }
  async function dismiss(){
    if(busy)return;
    if(values&&!confirm('Discard these language edits? The saved story will stay unchanged.'))return;
    if(running){
      setBusy(true);
      try{await request(path+'/jobs/'+job+'/cancel','POST',{});}
      catch{setError('Reconnect and try cancellation again.');setBusy(false);return;}
    }
    if(job)try{localStorage.setItem('dismiss-translation-'+project,job);}catch{}
    if(resume)location.reload();
    else close();
  }
  async function save(){
    if(!target||!values||busy||!checked)return;
    setBusy(true);setError('');
    try{
      await request(path+'/translations','POST',{target,values,previousTitle:title},undefined,base);
      location.hash='project/'+project+'/draft';
      location.reload();
    }catch(e){
      setError(e instanceof Error&&e.message==='412'?'Another edit was saved. Copy your changes before reopening.':
        'Could not save. Check the title, label lengths, caption lines and protected terms.');
      setBusy(false);
    }
  }

  return <Modal title="Change language" locked={busy} close={()=>void dismiss()}>
    <h2>Change language</h2>
    <div className="translation">
      {source&&target&&<>
        <p>{target.revisionId?'Preview story':'Saved draft'} · {source.title} · {labels[source.language]} · {source.captionScript}</p>
        {!running&&!values&&<>
          <label>Video language
            <select data-initial value={target.language} disabled={busy} onChange={e=>{
              const language=e.target.value as Language;
              setTarget({...target,language,captionScript:defaults[language]});setError('');
            }}>{(Object.keys(labels) as Language[]).map(k=><option key={k} value={k}>{labels[k]}</option>)}</select>
          </label>
          {target.language==='hinglish'&&<fieldset><legend>Caption script</legend>
            {(['roman','mixed'] as const).map(script=><label key={script}>
              <input type="radio" name="translation-script" checked={target.captionScript===script} disabled={busy}
                onChange={()=>setTarget({...target,captionScript:script})}/>
              {script==='roman'?'Roman · Router aapki request bhejta hai.':'Mixed · Router आपकी request भेजता है।'}
            </label>)}
          </fieldset>}
        </>}
        {change&&<p>{captions?'Only displayed captions change. The spoken words, voice, clips and timings stay linked.':
          'The new draft needs a compatible narrator or new recordings. Review pronunciation hints again before approving speech.'}
          {' '}The original stays in history. Approved videos stay available.</p>}
        {change&&!running&&!values&&<>
          <button className="outline" disabled={busy} onClick={()=>{setError('');setValues(fields.map(f=>f.value));}}>
            {captions?'Edit captions manually':'Translate manually'}</button>
          {provider&&!!fields.length&&<>
            <small>{provider==='mock'?'Local demo converts a few example words and sentences. Other fields stay unchanged.':
              'Google Gemini receives '+(captions?'displayed captions only':'story text, labels and captions')+
              ', protected terms and the target language and script. Google may use content to improve products. One repair and up to two retries per request are allowed.'}</small>
            <button className="primary" disabled={busy} onClick={propose}>
              {provider==='mock'?'Simulate conversion':captions?'Convert captions with Gemini':'Translate with Gemini'}</button>
          </>}
        </>}
        {values&&<>
          <h3>Review · {labels[target.language]} · {target.captionScript}</h3>
          {simulated&&<p>Local simulation. Translate any remaining source text manually.</p>}
          <small>Check names, quantities and meaning. Keep numbers and acronyms unchanged.</small>
          {fields.map((field,i)=><label key={field.key}>{field.label}
            <small>{field.value}</small>
            <textarea rows={2} value={values[i]} disabled={busy} aria-invalid={invalid(i)}
              onChange={e=>{const next=values.slice();next[i]=e.target.value;setValues(next);setChecked(false);}}/>
            {invalid(i)&&<small>Enter text and preserve the original numbers and acronyms.</small>}
          </label>)}
          <label><input type="checkbox" checked={checked} disabled={busy} onChange={e=>setChecked(e.target.checked)}/>
            I reviewed the {captions?'displayed captions':'translated story'}. No speech will be generated.</label>
        </>}
      </>}
      {running&&status&&<ProviderRecovery key={status.attempt} row={status} path={path+'/jobs/'+job} disabled={busy}/>}
      {running&&!paused(status)&&<p role="status">Preparing a proposal…</p>}
      {!source&&!error&&<p role="status">Opening story…</p>}
      {error&&<p role="alert">{error}</p>}
    </div>
    <footer>
      <button className="outline" disabled={busy} onClick={dismiss}>Cancel</button>
      {values&&<button className="primary" disabled={busy||!checked||fields.some((_,i)=>invalid(i))} onClick={save}>
        {captions?'Save caption draft':'Create translated draft'}</button>}
    </footer>
  </Modal>;
}
