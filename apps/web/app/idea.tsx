'use client';

import {useEffect,useRef,useState,type RefObject} from 'react';
import {ArrowLeft,ArrowRight,Check,ChevronRight,HardDrive,History,Mic,Router,Server} from 'lucide-react';
import {request,type CaptionScript,type Language,type Opened,type Pointer} from './library';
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

type Props={item:Opened;home:()=>void;unsaved:RefObject<boolean>};
export function Idea({item:{project,draft},home,unsaved}:Props){
  const {plan}=draft;
  const [fields,setFields]=useState({
    title:project.title==='Untitled video' && !plan.title?'':project.title,
    objective:plan.objective??'',audience:plan.audience??'',notes:draft.notes,
    language:plan.language,captionScript:plan.captionScript,
  });
  const [board,setBoard]=useState(!!plan.scenes);
  const [saved,setSaved]=useState(fields);
  const [saving,setSaving]=useState(false);
  const [failure,setFailure]=useState('');
  const [warning,setWarning]=useState('');
  const [remembered,setRemembered]=useState(draft.draftVersion===1 && !!plan.language);
  const base=useRef<Pointer>(draft);
  const previousTitle=useRef(project.title);
  const writing=useRef(false);
  const {title,objective,audience,notes,language,captionScript}=fields;
  const dirty=fields!==saved;
  const errors=[
    !title.trim()?'Enter a video title.':title.trim().length>200?'Shorten the title to 200 characters.':'',
    objective.length>2000?'Shorten the topic to 2,000 characters.':'',
    notes.length>20000?'Shorten the notes to 20,000 characters.':'',
  ];
  const invalid=title.trim().length>200||!!errors[1]||!!errors[2];
  const blocked=invalid||!title.trim()||!language||!captionScript;
  const path='/projects/'+encodeURIComponent(project.id)+'/draft';
  const [leaving,setLeaving]=useState(false);
  const conflict=failure==='412';
  function change(values:Partial<typeof fields>){
    unsaved.current=true;
    if(!conflict)setFailure('');
    setFields(old=>({...old,...values}));
  }
  function choose(value:Language){
    setRemembered(false);
    change({language:value,captionScript:value==='english'?'latin':value==='hindi'?'devanagari':'roman'});
  }
  async function persist(action:'save'|'start'|'leave'){
    if(writing.current || invalid || conflict || (action==='start' && blocked))return;
    writing.current=true;
    setSaving(true);setFailure('');setLeaving(action!=='save');
    const start=action==='start';
    const videoTitle=title.trim();
    try{
      const result=await request<Pointer & {preferenceSaved?:boolean}>(path,'PUT',{
        plan:{...plan,title:videoTitle,objective,audience,language,captionScript,
          scenes:start?[]:undefined},
        notes,voice:{...draft.voice,source:'recording'},
        idea:{previousTitle:previousTitle.current,start},
      },undefined,base.current);
      base.current=result;
      previousTitle.current=videoTitle||'Untitled video';
      setSaved(fields);
      unsaved.current=latest.current!==fields;
      if(result.preferenceSaved===false)setWarning('Project saved. Couldn’t remember this language for new videos.');
      if(start)setBoard(true);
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
  useEffect(()=>{document.getElementById('idea-heading')?.focus();},[board]);
  const message=saving?'Saving…':failure?'Save failed':dirty?'Unsaved changes':'Saved';
  return <div className="idea">
    <header><div className="container row">
      <button className="link" disabled={saving} onClick={()=>dirty&&!invalid&&!failure?void persist('leave'):home()}>
        <ArrowLeft/><svg aria-hidden="true" viewBox="0 0 28 30" fill="none">
          <path fill="currentColor" d="M3 4a3 3 0 0 1 3-3h10v8a2 2 0 0 0 2 2h7v15a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3Z"/>
          <path fill="var(--copper)" d="M18 1.5V9h7.5Z"/><path fill="var(--paper)" d="M10 11v11l9-5.5Z"/>
        </svg>Back to library
      </button>
      <button className="currentTitle" onClick={()=>{setBoard(false);requestAnimationFrame(()=>document.getElementById('video-title')?.focus());}}>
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
          <button aria-current={i===Number(board)?'step':undefined} disabled={i>0} onClick={()=>setBoard(false)}>{step}</button>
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
      {board?<section className="blankBoard">
        <h1 id="idea-heading" tabIndex={-1}>Storyboard</h1>
        <p>{title} · {language&&languages[language][0]}</p>
        <p>Your idea is saved. Scene editing and recording import are coming next.</p>
        <button className="outline" onClick={()=>setBoard(false)}><ArrowLeft/>Edit idea</button>
      </section>:<div className="ideaGrid">
        <section>
          <div className="local"><HardDrive/>Manual · Local only</div>
          <h1 id="idea-heading" tabIndex={-1}>What would you like to explain?</h1>
          <div className="ideaFields" inert={leaving}>
            <label>Video title<input id="video-title" value={title} required placeholder="Give your video a title"
              onChange={e=>change({title:e.target.value})} aria-invalid={dirty&&!!errors[0]}/></label>
            <label>Topic or context <small>Optional</small>
              <textarea rows={3} placeholder="What should viewers understand?" value={objective}
                aria-invalid={!!errors[1]} onChange={e=>change({objective:e.target.value})}/>
              <small className="counter">{objective.length.toLocaleString('en')} / 2,000</small>
            </label>
            <details open={!!draft.notes||!!errors[2]}>
              <summary>Reference notes <small>Optional · up to 20,000 characters</small></summary>
              <textarea rows={6} aria-label="Reference notes" aria-invalid={!!errors[2]} value={notes}
                placeholder="Paste notes in any language" onChange={e=>change({notes:e.target.value})}/>
              <small className="counter">{notes.length.toLocaleString('en')} / 20,000</small>
            </details>
            <label>Audience <small>Optional</small>
              <input value={audience} placeholder="For example, beginners aged 12+" onChange={e=>change({audience:e.target.value})}/>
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
            <div className="start">
              <div aria-live="polite" tabIndex={0}>
                {errors.map((error,i)=>error&&<p key={i} className={dirty?'invalid':''}>{error}</p>)}
                {!language&&<p>Choose a video language to continue.</p>}
              </div>
              <button className="primary" disabled={blocked||saving||conflict} onClick={()=>persist('start')}>Start manually<ArrowRight/></button>
            </div>
          </div>
        </section>
        <Portrait script={captionScript}/>
      </div>}
    </main>
  </div>;
}
