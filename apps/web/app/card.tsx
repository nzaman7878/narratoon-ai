import {useRef,useState,useEffect,type RefObject,type ReactNode} from 'react';
import {ArrowUpRight,Check,CircleAlert,Download,Ellipsis,FilePenLine,LoaderCircle,Pencil,Trash2,X,CirclePlay} from 'lucide-react';
import {elapsed,version,stateOf,statusText,download,type Project} from './library';

export function Cover({p}:{p:Project}){
  const internet=/internet|router|network/i.test(p.title);
  const seconds=Math.round(p.lastRender?.seconds??0);
  return <div className={'cover tone'+(p.id.charCodeAt(0)%3)} aria-hidden="true">
    <svg viewBox="0 0 240 350" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="120" cy="175" r="99" strokeDasharray="1 7"/>
      <circle cx="120" cy="175" r="70" fill="var(--paper)" stroke="none"/>
      {internet?<g>
        <g transform="translate(125 62)">
          <circle r="40" fill="var(--paper)"/><ellipse rx="20" ry="40"/>
          <path d="M-40 0H40M0-40V40M-34-20Q0-10 34-20M-34 20Q0 10 34 20"/>
        </g>
        <path d="M125 102C125 150 46 117 46 164S174 191 174 234" stroke="var(--wine)" strokeDasharray="4 5"/>
        <circle cx="106" cy="195" r="7" fill="var(--copper)"/>
        <g transform="translate(115 236)">
          {[0,29,58].map(y=><g key={y} transform={'translate(0 '+y+')'}>
            <rect width="92" height="25" rx="6" fill="var(--paper)"/><circle cx="13" cy="12" r="4" fill="var(--wine)"/>
            <path d="M56 12h22"/>
          </g>)}
        </g>
        <rect x="12" y="145" width="72" height="31" rx="6" fill="var(--paper)"/>
        <path d="M22 145v-27m52 27v-27m-50 44h2m8 0h2m8 0h2m12 0h13"/>
      </g>:<g>
        <g transform="rotate(-12 120 180)">
          <rect x="59" y="100" width="116" height="168" rx="6" fill="var(--rose)"/>
          <path d="M69 131h36m-36 12h40m-40 12h56"/>
        </g>
        <path d="M75 76h83l33 33v135H75Z" fill="var(--paper)"/>
        <path d="M158 76v33h33" fill="var(--copper)"/>
        <rect x="89" y="128" width="87" height="67" rx="3"/>
        <path d="m89 183 32-31 17 17 12-13 26 27v12H89Z" fill="var(--rose)"/>
        <circle cx="151" cy="142" r="7" fill="var(--copper)" stroke="none"/>
        <path d="M90 212h84m-84 11h49"/>
        <path d="M39 255Q61 306 119 277T204 242" strokeDasharray="3 5"/>
        <circle cx="139" cy="268" r="6" fill="var(--copper)"/>
      </g>}
      <path d="M42 55v14m-7-7h14m154 101v12m-6-6h12"/>
    </svg>
    {seconds>0 && <span>{String(Math.floor(seconds/60)).padStart(2,'0')}:{String(seconds%60).padStart(2,'0')}</span>}
  </div>;
}

export function Modal({title,children,close,locked=false,anchor}:{title:string;children:ReactNode;
  close:()=>void;locked?:boolean;anchor?:RefObject<HTMLButtonElement|null>}){
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const d=ref.current!;
    d.showModal();
    function position(){
      if(!anchor?.current || window.innerWidth<760){d.removeAttribute('style');return;}
      const r=anchor.current.getBoundingClientRect();
      d.style.margin='0';
      d.style.left=Math.max(12,Math.min(r.right-d.offsetWidth,window.innerWidth-d.offsetWidth-12))+'px';
      d.style.top=Math.max(12,r.bottom+d.offsetHeight+12>window.innerHeight?r.top-d.offsetHeight:r.bottom)+'px';
    }
    position();
    window.addEventListener('resize',position);
    d.querySelector<HTMLElement>('[data-initial]')?.focus();
    return ()=>{window.removeEventListener('resize',position);d.close();};
  },[anchor]);
  return <dialog ref={ref} className={anchor?'menu':''} aria-label={title}
    onCancel={e=>{e.preventDefault();if(!locked)close();}}
    onClick={e=>{if(e.target===e.currentTarget && !locked) close();}}>
    <div>{children}</div>
  </dialog>;
}

type Props={p:Project;open:()=>void;rename:(title:string)=>Promise<void>;remove:()=>Promise<void>};
export function Card({p,open,rename,remove}:Props){
  const [panel,setPanel]=useState<'menu'|'rename'|'delete'|null>(null);
  const [value,setValue]=useState(p.title);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const trigger=useRef<HTMLButtonElement>(null);
  const state=stateOf(p);
  const badge=state==='Generating'?<LoaderCircle className="spin"/>:state==='Needs attention'?<CircleAlert/>:
    state==='Drafts'?<FilePenLine/>:p.approvedExport?.renderId===p.lastRender?.id?<Check/>:<CirclePlay/>;
  const canDownload=p.approvedExport?.availability==='AVAILABLE';
  const fileLabel='Download approved'+version(p.approvedExport?.version);
  function close(){
    setPanel(null);setError('');
    requestAnimationFrame(()=>trigger.current?.focus());
  }
  async function run(fn:()=>Promise<void>,message:string){
    if(busy) return;
    setBusy(true);setError('');
    try{await fn();close();}catch{setError(message);}finally{setBusy(false);}
  }
  const getFile=()=>run(()=>download(p),'The approved file is unavailable. Restore it and try again.');
  return <article>
    <button className="poster" onClick={open} aria-label={'Open '+p.title}><Cover p={p}/></button>
    {panel==='rename'?<form onSubmit={e=>{
      e.preventDefault();
      if(!value.trim()){setError('Enter a project name.');return;}
      void run(()=>rename(value.trim()),'Couldn’t save this name. Try again.');
    }}>
      <input autoFocus aria-label="Project name" maxLength={200} disabled={busy} value={value}
        onFocus={e=>e.target.select()} onChange={e=>setValue(e.target.value)}
        onKeyDown={e=>{if(e.key==='Escape')close();}}/>
      <div><button disabled={busy}>Save</button><button disabled={busy} type="button" onClick={close}>Cancel</button></div>
    </form>:<div className="titleRow">
      <button className="title" onClick={open}>{p.title}</button>
      <button className="icon" ref={trigger} aria-label={'Actions for '+p.title} aria-haspopup="dialog"
        aria-expanded={panel==='menu'} onClick={()=>{setError('');setPanel('menu');}}><Ellipsis/></button>
    </div>}
    <p className="meta">{p.language && <span>{p.language} · </span>}<time dateTime={p.updatedAt}>{elapsed(p.updatedAt)}</time></p>
    <p className={'state '+(state==='Needs attention'?'warn':'')}>{badge}{statusText(p)}</p>
    {canDownload && <button className="link" onClick={getFile} disabled={busy}><Download/>{fileLabel}</button>}
    {error && !['menu','delete'].includes(panel??'') && <p role="alert">{error}</p>}
    {panel==='menu' && <Modal title={'Actions for '+p.title} close={close} anchor={trigger} locked={busy}>
      <button data-initial onClick={open}><ArrowUpRight/>Open</button>
      {p.lastRender&&<button onClick={()=>{close();location.hash='project/'+p.id+'/render/'+p.lastRender!.id;}}>
        <CirclePlay/>Open last preview</button>}
      {p.approvedExport&&<button onClick={()=>{close();location.hash='project/'+p.id+'/render/'+p.approvedExport!.renderId;}}>
        <Check/>Open approved{version(p.approvedExport.version)}</button>}
      <button onClick={()=>{setValue(p.title);setPanel('rename');}}><Pencil/>Rename</button>
      <button disabled={!canDownload || busy} onClick={getFile}><Download/>{canDownload?fileLabel:'Download'}</button>
      {!canDownload && <small>{p.approvedExport?'Approved file unavailable':'No approved export yet'}</small>}
      {error && <p role="alert">{error}</p>}
      <button className="danger" disabled={busy} onClick={()=>{setError('');setPanel('delete');}}><Trash2/>Delete project</button>
      <button className="mobile" onClick={close}>Cancel</button>
    </Modal>}
    {panel==='delete' && <Modal title="Delete project?" close={close} locked={busy}>
      <div className="row"><h2>Delete project?</h2><button className="icon" disabled={busy} onClick={close} aria-label="Close"><X/></button></div>
      <p>{p.activeJob?'Active work on “'+p.title+'” will stop. Project files and all versions will be deleted.':
        '“'+p.title+'” and all its project files and versions will be deleted.'} Downloaded copies stay on disk.</p>
      {error && <p role="alert">{error}</p>}
      <footer><button className="outline" data-initial disabled={busy} onClick={close}>Cancel</button>
        <button className="destructive" disabled={busy} onClick={()=>run(remove,'Couldn’t start deletion. Try again.')}>
          {busy?'Deleting…':'Delete project'}</button></footer>
    </Modal>}
  </article>;
}
