'use client';

import {useCallback,useEffect,useRef,useState} from 'react';
import {ArrowLeft,ArrowRight,Check,CloudOff,HardDrive,LoaderCircle,Plus,RotateCw} from 'lucide-react';
import {bootstrap,filters,list,request,stateOf,statusText,type Filter,type Opened,type Project,type Status} from './library';
import {LocalTools} from './local-tools';
import {Card} from './card';
import {Storyboard} from './storyboard';
import {Idea} from './idea';
import {Preview} from './preview';
import {Progress} from './progress';
import {Board} from './board';

const topic='How does the internet work?';
const projectPath=(id:string)=>'/projects/'+encodeURIComponent(id);

export default function Library(){
  const [projects,setProjects]=useState<Project[]|null>(null);
  const [status,setStatus]=useState<Status>({pending:[],freeBytes:0});
  const [filter,setFilter]=useState<Filter>('All');
  const [offline,setOffline]=useState(false);
  const [down,setDown]=useState(false);
  const [tools,setTools]=useState('');
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  const [problem,setProblem]=useState('');
  const [selected,setSelected]=useState<Opened|null>(null);
  const [editingIdea,setEditingIdea]=useState(false);
  const [address,setAddress]=useState('');
  const [route,view,target]=address.split('/');
  const [openFailed,setOpenFailed]=useState(false);
  const heading=useRef<HTMLHeadingElement>(null);
  const sequence=useRef(0);
  const createKeys=useRef(new Map<string,{key:string;defaults:Awaited<ReturnType<typeof bootstrap>>}>());
  const eventUrl=useRef('');
  const previous=useRef<string[]>([]);
  const unsaved=useRef(false);
  const flushBoard=useRef<null|((destination:string)=>void)>(null);
  const refresh=useCallback(async(initial=false)=>{
    const n=++sequence.current;
    if(initial)setLoading(true);
    try{
      if(initial)await bootstrap();
      const [rows,info]=await Promise.all([list(),request<Status>('/library/status')]);
      if(n!==sequence.current)return;
      if(previous.current.some(id=>!info.pending.some(d=>d.id===id) && !rows.some(p=>p.id===id)))
        setNotice('Project deleted.');
      previous.current=info.pending.map(d=>d.id);
      setProjects(rows);setStatus(info);setDown(false);
    }catch{if(n===sequence.current)setDown(true);}
    finally{if(n===sequence.current)setLoading(false);}
  },[]);
  useEffect(()=>{
    const network=()=>setOffline(!navigator.onLine);
    const routeChanged=()=>{
      if(unsaved.current && flushBoard.current){
        const destination=location.href;
        history.replaceState(null,'',eventUrl.current);
        flushBoard.current(destination);
        return;
      }
      if(unsaved.current && !window.confirm('Leave without saving your latest changes?')){
        history.replaceState(null,'',eventUrl.current);
        return;
      }
      unsaved.current=false;
      eventUrl.current=location.href;
      setSelected(null);setEditingIdea(false);setOpenFailed(false);setProblem('');
      setTools(/^#tools\/(setup|storage|backups|diagnostics)(?:\/[\w-]+){0,2}$/.test(location.hash)?location.hash.slice(7):'');
      setAddress(/^#project\/([\w-]+(?:\/(?:job|draft|render)(?:\/[\w.-]+)?)?)$/.exec(location.hash)?.[1]??'');
      heading.current?.focus();
    };
    const focus=()=>{if(!document.hidden)void refresh();};
    network();routeChanged();void refresh(true);
    window.addEventListener('online',network);
    window.addEventListener('offline',network);
    window.addEventListener('hashchange',routeChanged);
    document.addEventListener('visibilitychange',focus);
    return ()=>{
      window.removeEventListener('online',network);
      window.removeEventListener('offline',network);
      window.removeEventListener('hashchange',routeChanged);
      document.removeEventListener('visibilitychange',focus);
    };
  },[refresh]);
  useEffect(()=>{
    if(!route)return;
    let current=true;
    request<Opened>(projectPath(route)).then(item=>{if(current)setSelected(item);})
      .catch(()=>{if(current)setOpenFailed(true);});
    return ()=>{current=false;};
  },[address,route]);
  useEffect(()=>{
    if(loading)return;
    const frequent=status.pending.some(d=>!d.blocked)||projects?.some(p=>p.activeJob);
    const timer=setTimeout(()=>{if(!document.hidden)void refresh();},frequent?2500:30000);
    return ()=>clearTimeout(timer);
  },[loading,projects,status,refresh]);
  useEffect(()=>{
    if(!notice)return;
    const timer=setTimeout(()=>setNotice(''),4000);
    return ()=>clearTimeout(timer);
  },[notice]);
  async function create(example=false){
    if(busy)return;
    setBusy(true);setProblem('');
    const title=example?topic:'Untitled video';
    try{
      const pending=createKeys.current.get(title)??{key:crypto.randomUUID(),defaults:await bootstrap()};
      createKeys.current.set(title,pending);
      const {key,defaults:{language,captionScript}}=pending;
      const result=await request<{project:{id:string}}>('/projects','POST',
        {title,mode:'manual',topic:example?topic:undefined,language,captionScript},key);
      createKeys.current.delete(title);
      setFilter('All');
      location.hash='project/'+result.project.id;
      await refresh();
    }catch{setProblem('Couldn’t create your video. Check the local service and try again.');}
    finally{setBusy(false);}
  }
  async function remove(id:string){
    await request(projectPath(id),'DELETE',{confirmProjectId:id});
    if(!previous.current.includes(id))previous.current.push(id);
    setProjects(rows=>rows?.filter(p=>p.id!==id)??null);
    setStatus(old=>({...old,pending:[...old.pending.filter(d=>d.id!==id),
      {id,title:projects?.find(p=>p.id===id)?.title??'Project',blocked:false}]}));
    heading.current?.focus();
    await refresh();
  }
  const empty=projects?.length===0 && !status.pending.length;
  const visible=projects?.filter(p=>filter==='All'||stateOf(p)===filter)??[];
  const home=()=>{location.hash='library';void refresh();};
  if(route && selected){
    const {draft,project}=selected;
    const showJob=(id:string)=>{location.hash='project/'+route+'/job/'+id;void refresh();};
    const job=view==='job'?target:view==='draft'?undefined:
      project.activeJob?.id??(project.latestMatchesDraft?project.latestJobId:undefined);
    if(view==='render'&&target)return <Preview key={target} item={selected} renderId={target} home={home}/>;
    if(project.planningJobId&&project.activeJob?.id===project.planningJobId)
      return <Idea key={route} item={selected} home={home} unsaved={unsaved}
        start={item=>{setSelected(item);setEditingIdea(false);}}/>;
    if(job&&job!==project.planningJobId&&job!==project.speechJobId&&job!==project.translationJobId&&job!==project.revisionJobId)return <Progress key={job} item={selected} id={job} home={home}
      edit={scene=>{location.hash='project/'+route+'/draft'+(scene?'/'+scene:'');void refresh();}}/>;
    if(!editingIdea && draft.plan.scenes && draft.plan.language && draft.plan.captionScript)
      return <Board key={address} showJob={showJob} focusScene={target} item={selected} home={home} unsaved={unsaved} flushBoard={flushBoard}
        editIdea={item=>{setSelected(item);setEditingIdea(true);}}/>;
    if((!project.activeJob||project.speechJobId) && !draft.plan.scenes?.length)
      return <Idea key={route} item={selected} home={home} unsaved={unsaved}
        start={item=>{setSelected(item);setEditingIdea(false);}}/>;
  }
  const retry=<button className="outline" disabled={loading} onClick={()=>refresh(true)}><RotateCw/>{loading?'Reconnecting…':'Retry'}</button>;
  return <>
    <header><div className="container row">
      <button className="brand" onClick={home} aria-label="Narratoon library">
        <svg aria-hidden="true" viewBox="0 0 28 30" fill="none">
          <path fill="currentColor" d="M3 4a3 3 0 0 1 3-3h10v8a2 2 0 0 0 2 2h7v15a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3Z"/>
          <path fill="var(--copper)" d="M18 1.5V9h7.5Z"/><path fill="var(--paper)" d="M10 11v11l9-5.5Z"/>
        </svg>Narratoon
      </button>
      <nav><button className="storage" onClick={()=>{location.hash='tools/storage';}} title="Storage and settings" aria-label="Storage and settings"><HardDrive/><span>Storage</span></button>
        {!route && <button className={empty?'outline duplicate':'primary compact'} disabled={busy||!projects||down}
          aria-label="Create video" onClick={()=>create()}><Plus/><span>Create video</span></button>}
      </nav>
    </div></header>
    {tools?<LocalTools address={tools} projects={projects??[]} home={home} down={down} offline={offline}
      refresh={()=>refresh(true)}/>:<main className="container">
      {route && <button className="link back" onClick={home}><ArrowLeft/>Your videos</button>}
      <h1 tabIndex={-1} ref={heading}>{route?selected?.project.title??'Project':'Your videos'}</h1>
      {problem && <p className="banner" role="alert">{problem}</p>}
      {offline && !down && <p className="banner"><CloudOff/>Offline. Local work and saved downloads are available.</p>}
      {!!projects && status.freeBytes<256*1024*1024 && <div className="banner">Local storage is low.<button className="link" onClick={()=>{location.hash='tools/storage';}}>Check storage</button></div>}
      {route?openFailed?<div role="alert" className="banner">Couldn’t open this project.<button className="link" onClick={home}>Return to library</button></div>
        :selected?<section className="project">
          <p className="state"><Check/>Saved · {statusText(selected.project)}</p>
          <h2>{selected.project.activeJob?'Generation':selected.project.lastRender?'Preview':selected.draft.plan.scenes?.length?'Storyboard':'Idea'}</h2>
          <p>{selected.draft.plan.objective||selected.draft.notes||'Your project is saved in the local library.'}</p>
        </section>:<p role="status">Opening project…</p>
      :<>
      {down && (projects?<div className="banner" role="alert">Couldn’t refresh the library. Showing the last saved list. {retry}</div>:
        <section className="center"><HardDrive size={44}/><h2>We couldn’t open your local library</h2>
          <p>Make sure the local service and MongoDB are running, then try again.</p>
          {retry}<button className="link" onClick={()=>{location.hash='tools/setup';}}>Check local setup</button></section>)}
      {projects?.length?<div role="group" aria-label="Filter projects" className="filters">
        {filters.map(f=><button key={f} aria-pressed={filter===f} onClick={()=>setFilter(f)}>{f}</button>)}
      </div>:null}
      {status.pending.map(d=><div className="banner" key={d.id} role="status">
        {d.blocked?'Couldn’t finish deleting':'Deleting'} “{d.title}”
        {d.blocked?<button className="link" onClick={()=>remove(d.id).catch(()=>setProblem('Couldn’t retry deletion.'))}>Retry deletion</button>:<LoaderCircle className="spin"/>}
      </div>)}
      {!projects && !down && <section className="grid" aria-label="Opening library" aria-busy="true">
        {[1,2,3,4].map(i=><div className="skeleton" key={i}/>)}</section>}
      {empty && !down && <section className="center">
        <Storyboard/><h2>Create your first video</h2>
        <p>Turn an idea or your teaching notes into a narrated, animated educational short.</p>
        <button className="primary large" disabled={busy} onClick={()=>create()}><Plus/>Create video</button>
        <button className="example" disabled={busy} onClick={()=>create(true)}>Try an example: <strong>{topic} <ArrowRight/></strong></button>
      </section>}
      {!!projects?.length && !visible.length && <section className="center">
        <h2>No videos in this filter</h2><button className="link" onClick={()=>setFilter('All')}>Clear filter</button></section>}
      {!!visible.length && <section className="grid" aria-label="Projects">
        {visible.map(p=><Card key={p.id} p={p} open={()=>{location.hash='project/'+p.id;}}
          remove={()=>remove(p.id)} rename={async title=>{
            await request(projectPath(p.id),'PATCH',{title});
            setProjects(rows=>rows?.map(row=>row.id===p.id?{...row,title}:row)??null);
            setNotice('Project renamed.');void refresh();
          }}/>)}
      </section>}
      </>}
    </main>}
    <div role="status" className={notice?'toast':''}>{notice}</div>
  </>;
}
