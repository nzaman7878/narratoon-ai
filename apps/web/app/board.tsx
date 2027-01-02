'use client';

import {useEffect,useRef,useState,type RefObject} from 'react';
import {ArrowLeft,ArrowDown,ArrowUp,Check,Copy,GripVertical,History,Plus,Trash2} from 'lucide-react';
import {request,download,version,type Opened,type Pointer,type Clip,type TimingIssue} from './library';
import {noteBlocks} from '../../../packages/contracts/src/notes';
import {count} from '../../../packages/providers/src/policy';
import {AudioEditor} from './audio-editor';
import {Modal} from './card';
import {HistoryPanel} from './history';
import {Diagram,IconArt,VisualEditor} from './visual-editor';
import {Narrator} from './narrator';
import {Revise} from './revise';
import {ChangeLanguage} from './language-change';
import {Speech} from './speech';
import {initial,createScene,cloneScene,layout,duration,sequence,keepCopy,names,templates,
  type Scene,type Template,type Art,type Plan} from './story';
import './board.css';

type Props={showJob:(id:string)=>void;focusScene?:string;item:Opened;home:()=>void;unsaved:RefObject<boolean>;editIdea:(item:Opened)=>void;
  flushBoard:RefObject<null|((destination:string)=>void)>};
type Issues=NonNullable<Opened['draft']['issues']>;
type Intent='export'|'generate'|'progress'|'save'|'library'|'history'|'idea';
const messages:Record<string,string>={
  REQUIRED:'Enter the missing text',DUPLICATE_ID:'Duplicate identifier',BROKEN_ANCHOR:'Choose a valid phrase or endpoint',
  CAPTION_LIMIT:'Use up to two lines and 240 characters',LABEL_LIMIT:'Shorten this label to 48 characters',
  PHRASE_COVERAGE:'Match the narration to its phrases',HIDDEN_ENDPOINT:'Reveal both endpoints first',
  ASSET_UNAVAILABLE:'Replace the missing asset',AMBIGUOUS_PRONUNCIATION:'Choose a unique word in the phrase',
};
function issueText(issue:Issues[number]){
  return issue.field.replace(/^scenes\[([0-9]+)\]\./,(_,i)=>'Scene '+(Number(i)+1)+' · ')+
    ' — '+(messages[issue.code]??issue.code.toLowerCase().replaceAll('_',' '));
}
export function Board({showJob,focusScene,item,home,unsaved,editIdea,flushBoard}:Props){
  const {draft,project}=item;
  const path='/projects/'+encodeURIComponent(project.id);
  const [plan,setPlan]=useState(()=>initial(item));
  const [voiceId,setVoiceId]=useState(String(draft.voice.voiceId??''));
  const [saved,setSaved]=useState(plan);
  const [issues,setIssues]=useState<Issues>(draft.issues??[]);
  const [timingIssues,setTimingIssues]=useState<TimingIssue[]>([]);
  const audio=useRef(new Map((draft.clips??[]).map(c=>[c.sceneId,c])));
  const [pending,setPending]=useState('');
  const [active,setActive]=useState(plan.scenes.find(row=>row.id===focusScene)?.id??plan.scenes[0]?.id??'');
  useEffect(()=>{
    if(focusScene==='history')setModal('history');
    else if(focusScene)document.getElementById('scene-audio')?.focus();
  },[focusScene]);
  const [visual,setVisual]=useState('');
  const [phrase,setPhrase]=useState('');
  const [clock]=useState(()=>new EventTarget());
  const [assets,setAssets]=useState<Art[]>([]);
  const [assetError,setAssetError]=useState(false);
  const [attempt,setAttempt]=useState(0);
  const [undo,setUndo]=useState<{scene:Scene;index:number}>();
  const [modal,setModal]=useState<'templates'|'history'|'compare'|''>('');
  const [failure,setFailure]=useState('');
  const [working,setWorking]=useState<Intent>();
  const [notice,setNotice]=useState((draft as {preferenceSaved?:boolean}).preferenceSaved===false?
    'Saved. Couldn’t remember your language preference.':'');
  const base=useRef<Pointer>(draft);
  const current=useRef(plan);
  const inFlight=useRef(false);
  const destination=useRef('');
  const dragged=useRef('');
  const dirty=saved!==plan;
  const conflict=failure==='412';
  const locked=!!working&&working!=='save';
  const {scenes}=plan;
  const index=scenes.findIndex(s=>s.id===active);
  const s=scenes[index];
  const clip=audio.current.get(active);
  const audioIssues=scenes.filter(row=>!audio.current.get(row.id)?.confirmed);
  const linkedClips=scenes.flatMap(row=>audio.current.get(row.id)??[]);
  const invalid=!plan.title.trim()||plan.title.trim().length>200||count(plan.objective)>2000;
  const [submission,setSubmission]=useState('');
  const operation=useRef({draft:'',key:''});
  const [importing,setImporting]=useState(false);
  const blocked=importing||invalid||!!failure||dirty||!!working||!scenes.length||!!issues.length||
    !!draft.unresolved?.length||!!pending||!!audioIssues.length;
  const [impact,setImpact]=useState<Pick<Opened['draft'],'storyApprovalId'|'confirmDisplay'>>(draft);
  const [displayOnly,setDisplayOnly]=useState(false);
  const reuse=impact.storyApprovalId;
  async function generate(){
    if((impact.confirmDisplay&&!displayOnly)||blocked||inFlight.current||current.current!==saved||(project.activeJob&&!project.speechJobId))return;
    const {draftId,draftVersion}=base.current;
    const stamp=draftId+':'+draftVersion;
    if(operation.current.draft!==stamp)operation.current={draft:stamp,key:crypto.randomUUID()};
    inFlight.current=true;setWorking('generate');setSubmission('');
    try{
      const reply=await request<{jobId:string}>(path+'/generations','POST',
        {draftId,draftVersion,approval:reuse?'variant':'story',storyApprovalId:reuse,displayOnly:!!impact.confirmDisplay&&displayOnly},operation.current.key,base.current);
      if(current.current===saved)showJob(reply.jobId);
      else setSubmission('Generation started. Save your later edits before returning to the library.');
    }catch(error){
      const code=error instanceof Error?error.message:'';
      if(code==='409'){
        const latest=await request<Opened>(path).catch(()=>null);
        if(latest?.project.activeJob && current.current===saved){showJob(latest.project.activeJob.id);return;}
      }
      setSubmission(code==='412'?'Another tab saved a newer draft. Reopen the project before approving.':
        code==='422'?'Check the story and confirm recording timing in every scene.':
        'Could not confirm generation. Retry this approval or reopen the project to reconnect.');
    }finally{inFlight.current=false;setWorking(undefined);}
  }
  const status=working==='generate'?'Submitting…':working?'Saving…':failure?'Save failed':dirty?'Unsaved changes':'Saved';
  function select(id:string){
    setActive(id);setVisual('');setPhrase('');
  }
  function change(patch:Partial<Plan>){
    destination.current='';setSubmission('');setDisplayOnly(false);
    const next={...current.current,...patch};
    current.current=next;setPlan(next);unsaved.current=true;
    if(!conflict)setFailure('');
    setNotice('');
  }
  function setClip(id:string,next?:Clip){
    const scene=current.current.scenes.find(row=>row.id===id);
    if(!scene)return;
    if(next){
      const phrases=scene.phrases.map(p=>next.phrases.find(mark=>mark.id===p.id)??{id:p.id,startMs:null,endMs:null});
      audio.current.set(id,{...next,phrases});
    }else audio.current.delete(id);
    setTimingIssues(old=>old.filter(e=>e.sceneId!==id));
    setPending(next?.confirmed?id:'');
    change({});
  }
  function update(patch:Partial<Scene>){
    if(clip){
      const next={...s,...patch};
      const spoken=(row:Scene)=>JSON.stringify([row.narration,row.phrases.map(p=>[p.id,p.spokenText])]);
      if(spoken(next)!==spoken(s)||JSON.stringify(next.animations)!==JSON.stringify(s.animations)){
        const phrases=next.phrases.map(p=>clip.phrases.find(m=>m.id===p.id)??{id:p.id,startMs:null,endMs:null});
        audio.current.set(active,{...clip,confirmed:false,phrases,reviewedPhraseFallbacks:[]});
        setTimingIssues(old=>old.filter(e=>e.sceneId!==active));
        setPending('');
      }
    }
    change({scenes:scenes.map(row=>row===s?{...row,...patch}:row)});
  }
  function order(list:Scene[],id:string){
    change({scenes:list.map((row,i)=>({...row,order:i+1}))});select(id);
  }
  function add(scene:Scene,at=scenes.length){
    const next=scenes.slice();next.splice(at,0,scene);order(next,scene.id);setModal('');
    requestAnimationFrame(()=>document.getElementById('purpose')?.focus());
  }
  function move(from:number,to:number){
    if(from<0||to<0||to>=scenes.length||from===to)return;
    const next=scenes.slice();const [moved]=next.splice(from,1);
    next.splice(to,0,moved);order(next,moved.id);
  }
  function remove(){
    const list=scenes.filter(row=>row!==s);
    setUndo({scene:s,index});order(list,list[Math.min(index,list.length-1)]?.id??'');
  }
  function reload(){unsaved.current=false;location.reload();}
  async function persist(intent:Intent){
    if(inFlight.current||conflict||invalid)return;
    const snapshot=current.current;
    inFlight.current=true;setWorking(intent);setFailure('');
    try{
      if(snapshot!==saved){
        const clips=snapshot.scenes.flatMap(row=>audio.current.get(row.id)??[]);
        const result=await request<Pointer & {storyApprovalId?:string;confirmDisplay?:boolean;issues:Issues;timingIssues?:TimingIssue[]}>(path+'/draft','PUT',{
          clips,
          plan:snapshot,storyboard:{previousTitle:saved.title.trim()},notes:draft.notes,
          voice:{...(voiceId?{source:'speech',voiceId}:{source:'recording'}),
            replacementRequired:draft.voice.replacementRequired===true&&clips.length<snapshot.scenes.length},
        },undefined,base.current);
        const rejected=(result.timingIssues??[]).filter(e=>clips.some(c=>c.sceneId===e.sceneId&&audio.current.get(e.sceneId)===c));
        for(const e of rejected){
          const original=audio.current.get(e.sceneId);
          if(original)audio.current.set(e.sceneId,{...original,confirmed:false});
        }
        setTimingIssues(old=>[...old.filter(e=>!rejected.some(x=>x.sceneId===e.sceneId)),...rejected]);
        if(current.current===snapshot)setPending('');
        setImpact(result);base.current=result;setSaved(snapshot);setIssues(result.issues);
      }
      unsaved.current=current.current!==snapshot;
      if(unsaved.current)return;
      if(destination.current){
        const next=destination.current;destination.current='';
        location.replace(next);return;
      }
      if(intent==='export'&&project.approvedExport)
        location.hash='project/'+project.id+'/render/'+project.approvedExport.renderId;
      if(intent==='progress'){
        if(project.latestJobId)showJob(project.latestJobId);
        else if(project.lastRender)location.hash='project/'+project.id+'/render/'+project.lastRender.id;
      }
      if(intent==='library')home();
      if(intent==='history')setModal('history');
      if(intent==='idea')editIdea({project:{...project,title:snapshot.title.trim()},
        draft:{...draft,...base.current,plan:snapshot}});
    }catch(e){destination.current='';setFailure(e instanceof Error?e.message:'failed');}
    finally{inFlight.current=false;setWorking(undefined);}
  }
  useEffect(()=>{
    flushBoard.current=(next)=>{
      if(failure||invalid){
        if(confirm('Leave without saving your latest changes?')){
          unsaved.current=false;location.replace(next);
        }
        return;
      }
      destination.current=next;
      if(!inFlight.current)void persist('save');
    };
    return ()=>{flushBoard.current=null;};
  });
  useEffect(()=>{
    if(!dirty||working||invalid||failure)return;
    const timer=setTimeout(()=>void persist('save'),pending?0:1000);
    return ()=>clearTimeout(timer);
  },[plan,dirty,working,invalid,failure,pending]);
  useEffect(()=>{
    const warn=(e:BeforeUnloadEvent)=>{if(unsaved.current){e.preventDefault();e.returnValue=true;}};
    window.addEventListener('beforeunload',warn);
    return ()=>window.removeEventListener('beforeunload',warn);
  },[unsaved]);
  useEffect(()=>{
    let live=true;setAssetError(false);
    request<{assets:Art[]}>('/catalog').then(data=>{if(live)setAssets(data.assets);})
      .catch(()=>{if(live)setAssetError(true);});
    return ()=>{live=false;};
  },[attempt]);
  function jump(field:string){
    const match=/^scenes\[(\d+)\]/.exec(field);
    const row=match?scenes[Number(match[1])]:undefined;
    if(row){
      select(row.id);
      const object=/objects\[(\d+)\]/.exec(field);
      if(object)setVisual(row.objects[Number(object[1])]?.id??'');
      const motion=/animations\[(\d+)\]/.exec(field);
      if(motion)setVisual(row.animations[Number(motion[1])]?.objectId??'');
    }
    requestAnimationFrame(()=>{
      const phraseIndex=Number(/phrases\[(\d+)\]/.exec(field)?.[1]??0);
      const target=!row?document.getElementById('story-'+field):
        field.includes('objects')?document.querySelector<HTMLElement>('.inspector input'):
        field.includes('animations')?document.querySelector<HTMLElement>('.motion select'):
        /phrases|narration/.test(field)?document.querySelectorAll<HTMLElement>('.phrase')[phraseIndex]
          ?.querySelector<HTMLElement>(field.endsWith('displayText')?'label:last-child textarea':'textarea'):
        document.getElementById('purpose');
      target?.focus();target?.scrollIntoView({block:'center'});
    });
  }
  const addButton=<button className="primary" onClick={()=>setModal('templates')}><Plus/>{s?'Add scene':'Add first scene'}</button>;
  return <div className="board">
    <header><div className="workWidth">
      <button className="link" disabled={!!working} onClick={()=>{
        if(conflict||invalid||failure)home();else void persist('library');
      }}><ArrowLeft/>Back to library</button>
      <input aria-label="Video title" id="story-title" value={plan.title} disabled={locked} onChange={e=>change({title:e.target.value})}/>
      <span className="language">{plan.language} · {plan.captionScript}</span>
      <ChangeLanguage project={project.id} base={base.current} resume={project.translationJobId}
        disabled={dirty||!!working||!!failure||invalid||importing||!!project.activeJob}/>
      <span className="state" role="status">{status==='Saved'&&<Check/>}{status}</span>
      <button className="outline" disabled={!!working||invalid} onClick={()=>conflict?setModal('compare'):persist('history')}><History/>Version history</button>
    </div></header>
    <main className="workWidth">
      <nav aria-label="Video steps">
        <button disabled={!!working||invalid||conflict} onClick={()=>{
          if(!scenes.length&&draft.mode==='manual')void persist('idea');
          else document.getElementById('story-objective')?.focus();
        }}>Idea</button>
        <button aria-current="step" onClick={()=>document.getElementById('purpose')?.focus()}>Storyboard</button>
        <button disabled={(!project.latestJobId&&!project.lastRender)||!!working||invalid||conflict} onClick={()=>persist('progress')}>Preview</button>
        <button disabled={!project.approvedExport||!!working||invalid||conflict} onClick={()=>persist('export')}>
          Export{version(project.approvedExport?.version)}</button>
      </nav>
      {draft.voice.replacementRequired===true&&linkedClips.length<scenes.length&&<p className="banner">
        This draft needs new audio. {draft.mode==='assisted'?'Choose a compatible narrator or import':'Import'} recordings
        for the remaining {scenes.length-linkedClips.length} scenes. The original audio is in version history.
      </p>}
      {notice&&<p role="status"  className="banner">{notice}</p>}
      {assetError&&<div className="banner" role="alert">Local artwork unavailable.<button className="link" onClick={()=>setAttempt(attempt+1)}>Retry assets</button></div>}
      {invalid&&<p role="alert">Enter a title of 1–200 characters and an objective of up to 2,000 characters.</p>}
      {(failure||invalid)&&<div className="banner" role="alert">
        {conflict?'Another tab saved changes. Both drafts are preserved.':failure==='422'?'Check for markup or invalid fields.':
          'Your edits are still in this tab. Save a local copy before leaving.'}
        {conflict?<button className="outline" onClick={()=>setModal('compare')}>Compare</button>:
          <button className="outline" disabled={invalid} onClick={()=>persist('save')}>Retry save</button>}
        <button className="link" onClick={()=>keepCopy(plan,draft.notes,linkedClips)}>Keep local copy</button>
        {conflict&&<button className="link" onClick={()=>{if(confirm('Reload the latest saved version and discard unsaved edits?'))reload();}}>Reload saved version</button>}
      </div>}
      <div inert={locked}>
        <div className="row overview">
          <h1>Storyboard</h1>
          <strong>{scenes.length} {scenes.length===1?'scene':'scenes'} · Estimated {duration(scenes.reduce((sum,row)=>sum+(audio.current.get(row.id)?.durationMs??row.estimatedDurationMs),0))}</strong>
          {!!scenes.length&&<Revise item={item} base={base.current} scene={active}
            scenes={scenes.map(row=>({id:row.id,title:row.purpose}))}
            disabled={dirty||!!working||invalid||!!failure||importing}/>}
          {!!scenes.length&&addButton}
        </div>
        <div className="pair metadata">
          <label>Learning objective<input id="story-objective" value={plan.objective} onChange={e=>change({objective:e.target.value})}/></label>
          <label>Audience<input id="story-audience" value={plan.audience} onChange={e=>change({audience:e.target.value})}/></label>
        </div>
        <div className="tools references">
          <details><summary>Full narration</summary>{scenes.map(row=><p key={row.id}>{row.order}. {row.narration.text||'No narration yet'}</p>)}</details>
          {!!draft.notes&&<details><summary>Reference notes</summary>{noteBlocks(draft.notes).map(b=>
            <p key={b.id}><strong>{b.id}</strong> {b.text}</p>)}</details>}
          <details><summary>Review issues {dirty?'· pending':'· '+(issues.length+(draft.unresolved?.length??0)+audioIssues.length)}</summary>
            {audioIssues.map(row=><button key={row.id} className="link" onClick={()=>{
              select(row.id);requestAnimationFrame(()=>document.getElementById('scene-audio')?.focus());
            }}>Scene {row.order} · {audio.current.has(row.id)?'Review timing':'Import recording'}</button>)}
            {dirty?<p>Save to refresh the issue list.</p>:<>
              {issues.map((issue,i)=><button className="link" key={i} onClick={()=>jump(issue.field)}>{issueText(issue)}</button>)}
              {draft.unresolved?.map((message,i)=><p key={i}>{message}</p>)}
              {!issues.length&&!draft.unresolved?.length&&<p>No story structure issues.</p>}
            </>}
          </details>
        </div>
        {undo&&<div className="banner" role="status">Scene removed.
          <button className="link" onClick={()=>{add(undo.scene,undo.index);setUndo(undefined);}}>Undo removal</button></div>}
        {!s?<section className="firstScene">
          <div className="emptyArt"><IconArt asset={assets.find(a=>a.glyph==='router')}/><ArrowUp/><IconArt asset={assets.find(a=>a.glyph==='server')}/></div>
          <h2>Start with one scene</h2><p>Choose a template, write the first line and build your diagram. You can add a recording later.</p>
          {draft.mode==='manual'&&<button className="link" disabled={!!working||invalid||conflict} onClick={()=>persist('idea')}>Edit idea</button>}
          {addButton}
        </section>:<div className="workspace">
          <aside className="rail" aria-label="Scene list">
            <label>Scenes<select value={active} onChange={e=>select(e.target.value)}>
              {scenes.map((row,i)=><option key={row.id} value={row.id}>{sequence(i)} · {row.purpose||names[row.template]}</option>)}
            </select></label>
            {scenes.map((row,i)=><button key={row.id} draggable aria-pressed={row===s} onClick={()=>select(row.id)}
              onDragStart={e=>{dragged.current=row.id;e.dataTransfer.setData('text/plain',row.id);}}
              onDragEnd={()=>{dragged.current='';}} onDragOver={e=>e.preventDefault()}
              onDrop={e=>{e.preventDefault();move(scenes.findIndex(x=>x.id===dragged.current),i);}}>
              <GripVertical/><IconArt asset={assets.find(a=>a.key===row.objects[0]?.asset)}/>
              <span>{sequence(i)} · {row.purpose||names[row.template]}<small>{(audio.current.get(row.id)?.durationMs??row.estimatedDurationMs)/1000} s
                {audio.current.has(row.id)?' · Recorded':' · Estimated'}</small></span>
            </button>)}
          </aside>
          <div className="editColumn">
            <article key={s.id}>
              <div className="row">
                <h2>Scene {sequence(index)}</h2>
                <div className="tools">
                  <button aria-label="Move up" title="Move up" disabled={!index} onClick={()=>move(index,index-1)}><ArrowUp/></button>
                  <button aria-label="Move down" title="Move down" disabled={index===scenes.length-1} onClick={()=>move(index,index+1)}><ArrowDown/></button>
                  <button aria-label="Duplicate scene" title="Duplicate scene" onClick={()=>add(cloneScene(s),index+1)}><Copy/></button>
                  <button aria-label="Remove scene" title="Remove scene" onClick={remove}><Trash2/></button>
                </div>
              </div>
              {!!s.sourceRefs?.length&&<p>Sources · {s.sourceRefs.join(', ')}</p>}
              <label>Scene purpose<input id="purpose" value={s.purpose} onChange={e=>update({purpose:e.target.value})} placeholder="What should viewers learn?"/></label>
              <div className="pair">
                <label>Template<select value={s.template} onChange={e=>{
                  if(confirm('Replace this scene’s visuals and motion with the new template? Narration stays unchanged.')){
                    update(layout(e.target.value as Template,s.phrases[0].id));setVisual('');
                  }
                }}>{templates.map(t=><option key={t} value={t}>{names[t]}</option>)}</select></label>
                {clip?<label>Recorded seconds<input readOnly value={clip.durationMs/1000}/></label>:
                <label>Estimated seconds<input key={s.id} type="number" min="0.001" step="0.001" defaultValue={s.estimatedDurationMs/1000}
                  onChange={e=>{const ms=Math.round(e.target.valueAsNumber*1000);if(Number.isSafeInteger(ms)&&ms>0)update({estimatedDurationMs:ms});}}
                  onBlur={e=>{e.currentTarget.value=String(s.estimatedDurationMs/1000);}}/></label>}
              </div>
              <Speech s={s} update={update} focus={setPhrase}/>
              {draft.mode==='assisted'&&<Narrator project={project.id} language={plan.language} base={base.current}
                selected={voiceId} resume={project.speechJobId} ready={!issues.length&&!draft.unresolved?.length}
                disabled={!!working||dirty||!!failure||importing||invalid}
                choose={id=>{
                  if(linkedClips.length&&!confirm('Changing narrator detaches all scene audio and timing. Earlier drafts keep their clips. Continue?'))return;
                  audio.current.clear();setVoiceId(id);setTimingIssues([]);setPending('');change({});
                }}
                apply={clips=>{
                  for(const c of clips){
                    const old=audio.current.get(c.sceneId);
                    if(!old?.confirmed||old.assetId!==c.assetId)audio.current.set(c.sceneId,c);
                  }
                  setTimingIssues([]);setPending('');change({});
                }}/>}
              <AudioEditor importing={setImporting} scene={s} clip={clip} path={path} busy={locked||conflict} clock={clock}
                showMotion={i=>{
                  setVisual(s.animations[i]?.objectId??'');
                  requestAnimationFrame(()=>{
                    const target=document.getElementById('motion-'+i)??document.querySelector<HTMLElement>('.inspector button');
                    target?.focus();target?.scrollIntoView({block:'center'});
                  });
                }}
                pending={pending===active} assign={next=>setClip(s.id,next)} focus={setPhrase}
                issues={timingIssues.filter(e=>e.sceneId===active)}/>
              <VisualEditor s={s} assets={assets} selected={visual} select={setVisual} update={update}/>
            </article>
            {scenes[index+1]&&<button className="nextScene" onClick={()=>select(scenes[index+1].id)}>Next · {sequence(index+1)} · {scenes[index+1].purpose||names[scenes[index+1].template]}</button>}
          </div>
          <Diagram key={s.id} s={s} assets={assets} phrase={phrase} selected={visual} clock={clock} clip={clip} select={id=>{
            setVisual(id);document.querySelector('.inspector')?.scrollIntoView({block:'center'});
          }}/>
        </div>}
      </div>
      <div className="approval">
        {project.approvedExport?.availability==='AVAILABLE'&&<button className="link" onClick={()=>download(project).catch(()=>setNotice('Download unavailable.'))}>Download approved{version(project.approvedExport.version)}</button>}
        {submission&&<span role="alert">{submission}</span>}
        {project.activeJob?<><small>Changes stay in a separate draft. The approved story is frozen.</small>
          <button className="primary" disabled={!!working||invalid||conflict} onClick={()=>persist('progress')}>View generation</button></>:<>
          <small>{importing||dirty||pending?'Wait for changes to save.':blocked?'Resolve story issues and confirm timing for every scene.':
            (reuse?'Approved story · Draft ':'Approve saved draft ')+base.current.draftVersion+' · '+scenes.length+' scenes · '+
            duration(linkedClips.reduce((sum,c)=>sum+c.durationMs,0))+' recorded · Later edits stay separate.'}</small>
          {impact.confirmDisplay&&!dirty&&<label className="displayApproval">
            <input type="checkbox" checked={displayOnly} onChange={e=>setDisplayOnly(e.target.checked)}/>
            Only spelling or presentation changed. The meaning matches the approved narration.
            <small>For a meaning change, update spoken narration and replace the affected audio.</small>
          </label>}
          <button className="primary" disabled={blocked||!!impact.confirmDisplay&&!displayOnly} onClick={generate}>{reuse?'Generate updated preview':'Approve & generate video'}</button>
        </>}
      </div>
    </main>
    {modal==='templates'&&<Modal title="Choose a template" close={()=>setModal('')}>
      <h2>Choose a template</h2>
      <div className="assetGrid">{templates.map((t,i)=><button key={t} className="outline" data-initial={i===0?'':undefined}
        onClick={()=>add(createScene(plan,t))}><IconArt asset={assets.find(a=>a.glyph===(['sun','router','arrow','shape'][i]))}/>{names[t]}</button>)}</div>
      <footer><button className="outline" onClick={()=>setModal('')}>Cancel</button></footer>
    </Modal>}
    {(modal==='history'||modal==='compare')&&<HistoryPanel path={path} plan={plan} notes={draft.notes} clips={linkedClips}
      pointer={base.current} conflict={modal==='compare'} close={()=>setModal('')} reload={reload}/>}
  </div>;
}
