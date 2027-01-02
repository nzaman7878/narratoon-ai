'use client';

import {useEffect,useRef,useState,type RefObject} from 'react';
import {ArrowLeft,ArrowRight,Check,ChevronRight,HardDrive,History,Mic,Router,Server} from 'lucide-react';
import {request,type CaptionScript,type Language,type Opened,type Pointer} from './library';
import {count,disclosure,disclosureVersion} from '../../../packages/providers/src/policy';
import {noteBlocks} from '../../../packages/contracts/src/notes';
import {Proposal} from './proposal';
import {Modal} from './card';
import './idea.css';

const languages={
  english:['English','Indian English'],
  hindi:['Hindi (हिन्दी)','Devanagari captions'],
  hinglish:['Hinglish','Hindi and English'],
} as const;
const sample={
  latin:'Your router sends the request to a server.',
  devanagari:'राउटर आपका अनुरोध सर्वर तक भेजता है।',
  roman:'Router aapki request server tak bhejta hai.',
  mixed:'Router आपकी request server तक भेजता है।',
};

function Portrait({script}:{script?:CaptionScript}){
  return <aside className="sample">
    <div className="row"><strong>Caption sample</strong><span>9:16</span></div>
    <div className="portrait">
      <div className="diagram" aria-hidden="true">
        <div><Router/>Router</div><i/><div><Server/>Server</div>
      </div>
      <p aria-live="polite" lang={script==='devanagari'||script==='mixed'?'hi':script==='roman'?'hi-Latn':'en'}>
        {script?sample[script]:'Choose a language to see a sample.'}
      </p>
    </div>
  </aside>;
}

type Props={item:Opened;start:(item:Opened)=>void;home:()=>void;unsaved:RefObject<boolean>};
export function Idea({item:{project,draft},home,unsaved,start:openBoard}:Props){
  const {plan}=draft;
  const [provider,setProvider]=useState<{mock:boolean;remotePlanning:boolean;eligible:{text:boolean;speech:boolean}}>();
  const [action,setAction]=useState<'brainstorm'|'storyboard'|'sample'>();
  const [job,setJob]=useState(project.planningJobId);
  const [selected,setSelected]=useState<string[]>([]);
  const [target,setTarget]=useState<'mock'|'gemini'>();
  useEffect(()=>{
    try{if(!project.activeJob&&localStorage.getItem('discarded-plan-'+project.id)===project.planningJobId)setJob(undefined);}catch{}
  },[project]);
  const available=provider?.mock||provider?.remotePlanning;
  function disclose(button:HTMLButtonElement,kind:NonNullable<typeof action>){
    trigger.current=button;
    setTarget(provider?.mock?'mock':'gemini');
    setSelected([]);
    setAction(kind);
  }
  const allowed=target==='mock'?provider?.mock:provider?.remotePlanning&&action!=='sample';
  const [sending,setSending]=useState(false);
  const [feedback,setFeedback]=useState('');
  const submitting=useRef(false);
  const trigger=useRef<HTMLButtonElement|null>(null);
  const [fields,setFields]=useState({
    mode:draft.mode,
    title:project.title==='Untitled video' && !plan.title?'':project.title,
    objective:plan.objective??'',audience:plan.audience??'',notes:draft.notes,
    language:plan.language,captionScript:plan.captionScript,
  });

  const [saved,setSaved]=useState(fields);
  const [saving,setSaving]=useState(false);
  const [failure,setFailure]=useState('');
  const [warning,setWarning]=useState('');
  const [remembered,setRemembered]=useState(draft.draftVersion===1 && !!plan.language);
  const base=useRef<Pointer>(draft);
  const previousTitle=useRef(project.title);
  const writing=useRef(false);
  const {title,objective,audience,notes,language,captionScript}=fields;
  const assisted=fields.mode==='assisted';
  useEffect(()=>{
    if(!assisted)return;
    let live=true;
    const load=()=>request<{disclosureVersion:string;adapters:NonNullable<typeof provider>}>('/provider-status')
      .then(result=>{if(live&&result.disclosureVersion===disclosureVersion)setProvider(result.adapters);})
      .catch(()=>{if(live)setProvider(undefined);});
    void load();
    const timer=setInterval(()=>{if(!document.hidden)void load();},15000);
    return ()=>{live=false;clearInterval(timer);};
  },[assisted]);
  const dirty=fields!==saved;
  const errors=[
    !title.trim()?'Enter a video title.':title.trim().length>200?'Shorten the title to 200 characters.':'',
    count(objective)>2000?'Shorten the topic to 2,000 characters.':'',
    count(notes)>20000?'Shorten the notes to 20,000 characters.':'',
    count(audience)>2000?'Shorten the audience to 2,000 characters.':'',
  ];
  const invalid=title.trim().length>200||!!errors[1]||!!errors[2]||!!errors[3];
  const blocked=invalid||!title.trim()||!language||!captionScript;
  const path='/projects/'+encodeURIComponent(project.id)+'/draft';
  const [leaving,setLeaving]=useState(false);
  const conflict=failure==='412';
  function closeDisclosure(){
    setAction(undefined);
    requestAnimationFrame(()=>trigger.current?.focus());
  }
  async function proceed(){
    if(!allowed||!action||dirty||saving||failure||!assisted||submitting.current)return;
    submitting.current=true;setSending(true);
    try{
      const {draftId,draftVersion}=base.current;
      const pointer={draftId,draftVersion,version:disclosureVersion,provider:target};
      if(action==='sample'){
        await request('/projects/'+project.id+'/provider-actions','POST',{...pointer,projectId:project.id,operation:action});
        setFeedback('Local simulation complete. No audio was generated.');
      }else{
        const reply=await request<{jobId:string}>('/projects/'+project.id+'/plans','POST',
          {...pointer,kind:action,selected},undefined,base.current);
        setJob(reply.jobId);
      }
    }catch{
      setFeedback('The action could not continue. Reopen the latest saved draft or continue manually.');
    }finally{submitting.current=false;setSending(false);closeDisclosure();}
  }
  function change(values:Partial<typeof fields>){
    setFeedback('');
    unsaved.current=true;
    if(!conflict)setFailure('');
    setFields(old=>({...old,...values}));
  }
  function choose(value:Language){
    setRemembered(false);
    change({language:value,captionScript:value==='english'?'latin':value==='hindi'?'devanagari':'roman'});
  }
  async function persist(action:'save'|'start'|'leave'){
    if(writing.current || (action==='start'&&assisted) || invalid || conflict || (action==='start' && blocked))return;
    writing.current=true;
    setSaving(true);setFailure('');setLeaving(action!=='save');
    const start=action==='start';
    const videoTitle=title.trim();
    try{
      const result=await request<Pointer & {preferenceSaved?:boolean}>(path,'PUT',{
        plan:{...plan,title:videoTitle,objective,audience,language,captionScript,
          scenes:start?[]:undefined},
        notes,voice:{...draft.voice,source:'recording'},
        idea:{previousTitle:previousTitle.current,start,mode:fields.mode},
      },undefined,base.current);
      base.current=result;
      previousTitle.current=videoTitle||'Untitled video';
      setSaved(fields);
      unsaved.current=latest.current!==fields;
      if(result.preferenceSaved===false)setWarning('Project saved. Couldn’t remember this language for new videos.');
      if(start)openBoard({project:{...project,title:videoTitle,language},draft:{
        ...draft,...result,mode:fields.mode,notes,voice:{...draft.voice,source:'recording'},issues:[],
        plan:{...plan,title:videoTitle,objective,audience,language,captionScript,scenes:[]}
      }});
      if(action==='leave' && !unsaved.current)home();
    }catch(error){
      setFailure(error instanceof Error?error.message:'failed');
    }finally{
      writing.current=false;setSaving(false);setLeaving(false);
    }
  }
  const latest=useRef(fields);
  useEffect(()=>{
    latest.current=fields;
    unsaved.current=dirty;
    if(!dirty || invalid || saving || failure)return;
    const timer=setTimeout(()=>void persist('save'),1000);
    return ()=>clearTimeout(timer);
  },[fields,dirty,invalid,saving,failure]);
  useEffect(()=>{
    const warn=(e:BeforeUnloadEvent)=>{if(unsaved.current){e.preventDefault();e.returnValue=true;}};
    window.addEventListener('beforeunload',warn);
    return ()=>window.removeEventListener('beforeunload',warn);
  },[unsaved]);
  useEffect(()=>{document.getElementById('idea-heading')?.focus();},[]);
  const message=saving?'Saving…':failure?'Save failed':dirty?'Unsaved changes':'Saved';
  return <div className="idea">
    <header><div className="container row">
      <button className="link" disabled={saving} onClick={()=>dirty&&!invalid&&!failure?void persist('leave'):home()}>
        <ArrowLeft/><svg aria-hidden="true" viewBox="0 0 28 30" fill="none">
          <path fill="currentColor" d="M3 4a3 3 0 0 1 3-3h10v8a2 2 0 0 0 2 2h7v15a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3Z"/>
          <path fill="var(--copper)" d="M18 1.5V9h7.5Z"/><path fill="var(--paper)" d="M10 11v11l9-5.5Z"/>
        </svg>Back to library
      </button>
      <button className="currentTitle" onClick={()=>{requestAnimationFrame(()=>document.getElementById('video-title')?.focus());}}>
        <span>{title.trim()||'Untitled video'}</span>
      </button>
      <span className="languageTag">{language?languages[language][0]:'Language unset'}</span>
      <span role="status" className="state">{message==='Saved'&&<Check/>}{message}</span>
      <button disabled title="Available with saved revisions" aria-label="Version history"><History/><span>Version history</span></button>
    </div></header>
    <main className="container">
      <nav aria-label="Video steps">
        {['Idea','Storyboard','Preview','Export'].map((step,i)=><span key={step}>
          {i>0&&<ChevronRight aria-hidden="true"/>}
          <button aria-current={i===0?'step':undefined} disabled={i>0}>{step}</button>
        </span>)}
      </nav>
      {warning&&<p className="banner" role="status">{warning}</p>}
      {failure&&<div className="banner" role="alert">
        {conflict?'This project changed elsewhere. Copy your edits before reloading.':
          failure==='422'?'Use plain text in the title, topic and audience. Your edits are still here.':
          'Couldn’t save to the local library. Your edits are still here.'}
        {conflict?<button className="outline" onClick={()=>{if(confirm('Discard your local edits and reload the saved project?')){
          unsaved.current=false;location.reload();
        }}}>Reload saved project</button>:<button className="outline" disabled={invalid} onClick={()=>persist('save')}>Retry save</button>}
      </div>}
      <div className="ideaGrid">
        <section>
          <div className="local"><HardDrive/>{assisted?'AI-assisted · '+(provider?.mock?'Local simulation':available?'Gemini available':'Unavailable'):'Manual · Local only'}</div>
          <h1 id="idea-heading" tabIndex={-1}>What would you like to explain?</h1>
          <div className="ideaFields" inert={leaving||!!job||sending}>
            <fieldset>
              <legend>How would you like to start?</legend>
              <div className="choices">
                <label><input type="radio" name="mode" checked={!assisted} onChange={()=>change({mode:'manual'})}/>
                  <span>Manual<small>Keep everything on this device.</small></span></label>
                <label><input type="radio" name="mode" checked={assisted} onChange={()=>change({mode:'assisted'})}/>
                  <span>AI-assisted<small>{provider?.mock?'Local simulation only':available?'Plan with Gemini':'Remote actions unavailable'}</small></span></label>
              </div>
            </fieldset>
            <label>Video title<input id="video-title" value={title} required placeholder="Give your video a title"
              onChange={e=>change({title:e.target.value})} aria-invalid={dirty&&!!errors[0]}/></label>
            <label>Topic or context <small>{assisted?'Required for planning':'Optional'}</small>
              <textarea rows={3} placeholder="For example, explain photosynthesis to beginners" value={objective}
                aria-invalid={!!errors[1]} onChange={e=>change({objective:e.target.value})}/>
              <small className="counter">{count(objective).toLocaleString('en')} / 2,000</small>
            </label>
            <details open={!!draft.notes||!!errors[2]}>
              <summary>Reference notes <small>Optional · up to 20,000 characters</small></summary>
              <textarea rows={6} aria-label="Reference notes" aria-invalid={!!errors[2]} value={notes}
                placeholder="Paste notes in any language" onChange={e=>change({notes:e.target.value})}/>
              <small className="counter">{count(notes).toLocaleString('en')} / 20,000</small>
            </details>
            <label>Audience <small>Optional</small>
              <input value={audience} aria-invalid={!!errors[3]} placeholder="For example, beginners aged 12+" onChange={e=>change({audience:e.target.value})}/>
            </label>
            <fieldset>
              <legend>Which language should your video use?</legend>
              {remembered&&<small>Remembered from your last video</small>}
              <div className="choices">
                {(Object.keys(languages) as Language[]).map(key=><label key={key}>
                  <input type="radio" name="language" checked={language===key} onChange={()=>choose(key)}/>
                  <span>{languages[key][0]}<small>{languages[key][1]}</small></span>
                </label>)}
              </div>
            </fieldset>
            {language==='hinglish'&&<fieldset>
              <legend>Caption script</legend>
              <div className="choices">
                {(['roman','mixed'] as const).map(script=><label key={script}>
                  <input type="radio" name="script" checked={captionScript===script} onChange={()=>change({captionScript:script})}/>
                  <span>{script==='roman'?'Roman':'Mixed'}<small>{sample[script]}</small></span>
                </label>)}
              </div>
            </fieldset>}
            <div className="narrowCaption" aria-live="polite">
              <small>Caption sample</small>
              <p>{captionScript?sample[captionScript]:'Choose a language to see a sample.'}</p>
            </div>
            <fieldset>
              <legend>Narrator</legend>
              <div className="choices"><label>
                <input type="radio" name="narrator" checked readOnly/><Mic aria-hidden="true"/>
                <span>Use my recording<small>Write your script, import a recording for each scene and set caption timing in Storyboard.</small></span>
              </label></div>
            </fieldset>
            {assisted&&<div className="providerInfo">
              <p>{provider?.mock?'Local simulation uses illustrative English copy and no Gemini quota.':available?'Gemini can suggest ideas and scenes. Narration uses your recordings.':'Planning is unavailable. Continue manually with the same text.'}</p>
              {provider&&<small>Worker eligibility · Text {provider.eligible.text?'confirmed':'unconfirmed'} · Speech {provider.eligible.speech?'confirmed':'unconfirmed'}</small>}
              <button className="link" disabled={dirty||saving||!!failure} onClick={e=>{disclose(e.currentTarget,'sample');}}>
                {provider?.mock?'Simulate voice sample':'What would a voice sample share?'}</button>
              {!available&&<button className="link" onClick={e=>{disclose(e.currentTarget,'storyboard');}}>What would planning share?</button>}
              {feedback&&<p role="status">{feedback}</p>}
            </div>}
            <div className="start">
              <div aria-live="polite" tabIndex={0}>
                {errors.map((error,i)=>error&&<p key={i} className={dirty?'invalid':''}>{error}</p>)}
                {!language&&<p>Choose a video language to continue.</p>}
                {assisted&&!objective.trim()&&<p>Enter a topic to plan a storyboard.</p>}
                {assisted&&dirty&&<p>Wait for your changes to save.</p>}
              </div>
              {assisted?<div className="providerActions">
                {available&&<button className="outline" disabled={invalid||dirty||saving||!!failure||!objective.trim()||!language}
                  onClick={e=>disclose(e.currentTarget,'brainstorm')}>Suggest ideas</button>}
                {available&&<button className="primary" disabled={blocked||dirty||saving||!!failure||!objective.trim()}
                  onClick={e=>{disclose(e.currentTarget,'storyboard');}}>{provider?.mock?'Simulate storyboard':'Propose storyboard'}</button>}
                <button className="outline" onClick={()=>change({mode:'manual'})}>Continue manually</button>
              </div>:<button className="primary" disabled={blocked||saving||conflict} onClick={()=>persist('start')}>Start manually<ArrowRight/></button>}
            </div>
          </div>
        </section>
        <Portrait script={captionScript}/>
      </div>
    </main>
    {job&&<Proposal job={job} project={project.id} base={base.current} close={()=>setJob(undefined)}
      useIdea={value=>{setJob(undefined);change({objective:value});}}
      keep={async proposal=>{
        const result=await request<Pointer & {issues:Opened['draft']['issues']}>(path,'PUT',{
          plan:proposal,notes,voice:{...draft.voice,source:'recording'},clips:[],
          storyboard:{previousTitle:previousTitle.current},
        },undefined,base.current);
        openBoard({project:{...project,title:proposal.title,activeJob:null,planningJobId:undefined,failed:false},
          draft:{...draft,...result,mode:'assisted',notes,plan:proposal,clips:[],voice:{...draft.voice,source:'recording'}}});
      }}/>}
    {action&&<Modal title="Before using Gemini" locked={sending} close={closeDisclosure}>
      <h2>Before using Gemini</h2>
      <p>A live {action==='sample'?'voice sample':action==='brainstorm'?'brainstorming request':'storyboard request'} would send the following to Google Gemini.</p>
      <p><strong>{disclosure[action]}</strong></p>
      {action==='sample'&&<p>“Your router sends the request to a server.” · Mock A</p>}
      {action==='storyboard'&&notes.trim()&&<fieldset className="noteSelection">
        <legend>Select paragraphs to include</legend>
        {noteBlocks(notes).map(block=><label key={block.id}>
          <input type="checkbox" checked={selected.includes(block.id)} onChange={e=>setSelected(e.target.checked?
            [...selected,block.id]:selected.filter(id=>id!==block.id))}/>
          <strong>{block.id}</strong> {block.text}
        </label>)}
      </fieldset>}
      {action!=='sample'&&<p>One repair request may send the invalid response and validation error back to the same provider.</p>}
      <p>Google may use free-tier requests and responses to improve its products. Leave out sensitive information.</p>
      <p>{target==='mock'?'This simulation runs locally and grants no permission for future live requests.':allowed?'Continue to authorize this request and its optional repair.':'Live requests are disabled. Nothing will be sent.'}</p>
      <footer>
        <button className="outline" data-initial disabled={sending} onClick={closeDisclosure}>Cancel</button>
        <button className="link" disabled={sending} onClick={()=>{
          setAction(undefined);change({mode:'manual'});
          requestAnimationFrame(()=>document.getElementById('video-title')?.focus());
        }}>Continue manually</button>
        <button className="primary" disabled={!allowed||sending} onClick={proceed}>
          {sending?'Continuing…':target==='mock'?'Continue simulation':'Continue with Gemini'}</button>
      </footer>
    </Modal>}
  </div>;
}
