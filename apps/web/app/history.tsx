import {useEffect,useState} from 'react';
import {request,type Clip,type Opened,type Pointer} from './library';
import {Modal} from './card';
import {keepCopy,type Plan} from './story';

type Entry={renderId?:string;language?:string;captionScript?:string;id:string;number:number;title?:string;count?:number;createdAt:string;current?:boolean};
type Snapshot={plan:Plan;notes:string;clips?:Clip[]};
type Props={path:string;plan:Plan;notes:string;clips:Clip[];pointer:Pointer;conflict:boolean;close:()=>void;reload:()=>void};

function Summary({data,label}:{data:Snapshot;label:string}){
  const {plan}=data;
  return <details className="snapshot" open>
    <summary>{label} · {plan.title}</summary>
    <p>{plan.language} · {plan.captionScript} · {plan.audience}</p><p>{plan.objective}</p>
    {plan.scenes?.map((s,i)=><div key={i}>
      <strong>{i+1}. {s.purpose}</strong> · {s.template}
      <p>{s.narration?.text}</p><p>Captions · {s.phrases?.map(p=>p.displayText).join(' ')}</p>
      <small>{s.objects?.map(o=>o.label||o.asset).join(' · ')}</small>
      {data.clips?.filter(c=>c.sceneId===s.id).map(c=><p key={c.assetId}>Recorded · {c.durationMs} ms · {c.confirmed?'Confirmed':'Review timing'}
        {c.phrases.map((mark,j)=><small key={mark.id}> · Phrase {j+1} ({mark.startMs??'—'}–{mark.endMs??'—'} ms)</small>)}</p>)}
    </div>)}
    <details><summary>All fields</summary><pre>{JSON.stringify(data,null,2)}</pre></details>
  </details>;
}
export function HistoryPanel({path,plan,notes,clips,pointer,conflict,close,reload}:Props){
  const [revisions,setRevisions]=useState(false);
  const [rows,setRows]=useState<Entry[]>([]);
  const [cursor,setCursor]=useState<string|null>(null);
  const [preview,setPreview]=useState<Snapshot>();
  const [chosen,setChosen]=useState<Entry>();
  const [error,setError]=useState('');
  const [loading,setLoading]=useState(true);
  const [retry,setRetry]=useState(0);
  const [busy,setBusy]=useState(false);
  const endpoint=path+(revisions?'/revisions':'/storyboards');
  useEffect(()=>{
    let current=true;
    setError('');setLoading(true);
    async function load(){
      if(conflict){
        const {draft}=await request<Opened>(path);
        if(current)setPreview({plan:draft.plan as Plan,notes:draft.notes,clips:draft.clips});
      }else{
        const result=await request<{items:Entry[];nextCursor:string|null}>(endpoint+'?limit=20');
        if(current){setRows(result.items);setCursor(result.nextCursor);}
      }
    }
    load().catch(()=>{if(current)setError('Couldn’t open saved versions.');})
      .finally(()=>{if(current)setLoading(false);});
    return ()=>{current=false;};
  },[conflict,endpoint,path,retry]);
  async function action(fn:()=>Promise<void>){
    setBusy(true);setError('');
    try{await fn();}
    catch(e){setError(e instanceof Error&&e.message==='412'?'The project changed. Reload before restoring.':
      'Couldn’t complete the request. Reopen history to check the latest version.');}
    finally{setBusy(false);}
  }
  const heading=conflict?'Compare drafts':'Version history';
  return <Modal title={heading} close={close} locked={busy}>
    <h2>{heading}</h2>
    {!conflict&&<div className="tools">{['Storyboards','Approved stories'].map((label,i)=>
      <button key={label} className="outline" disabled={busy} aria-pressed={revisions===!!i}
        onClick={()=>{setRevisions(!!i);setChosen(undefined);setPreview(undefined);}}>{label}</button>)}</div>}
    {loading?<p role="status">Loading…</p>:conflict?<><Summary label="Your edits" data={{plan,notes,clips}}/>
      {preview&&<Summary label="Saved version" data={preview}/>}
      <button className="link" onClick={()=>keepCopy(plan,notes,clips)}>Keep local copy</button>
      <button className="outline" onClick={()=>{if(confirm('Replace the open editor with the latest saved version?'))reload();}}>Reload saved version</button>
    </>:chosen?<><h3>{revisions?'Approved story':'Draft'} {chosen.number}</h3>
      {preview&&<Summary label="Selected" data={preview}/>}
      {chosen.renderId&&<button className="outline" disabled={busy} onClick={()=>{
        location.hash='project/'+path.split('/').at(-1)+'/render/'+chosen.renderId;
      }}>View rendered version</button>}
      <p>Restore as a new draft? Existing versions and approved files will stay available.</p>
      <footer><button disabled={busy} className="outline" onClick={()=>{setChosen(undefined);setPreview(undefined);}}>Back</button>
        <button disabled={busy} className="primary" onClick={()=>action(async()=>{
          await request(endpoint+'/'+chosen.id+'/restore','POST',revisions?{}:{previousTitle:plan.title.trim()},undefined,pointer);
          reload();
        })}>Restore as new draft</button></footer></>:
      <>{!rows.length&&!error&&<p>No versions yet.</p>}
        {rows.map(r=><button key={r.id} className="historyRow" disabled={busy||r.current} onClick={()=>action(async()=>{
          if(!revisions)setPreview(await request<Snapshot>(endpoint+'/'+r.id));
          else{
            const {plan}=await request<{plan:Plan}>(endpoint+'/'+r.id+'/plan');
            setPreview({plan,notes:''});
          }
          setChosen(r);
        })}>
          <strong>{revisions?'Approved story':'Draft'} {r.number}{r.current?' · Current':''}</strong>
          {revisions&&<small>{r.language} · {r.captionScript}</small>}
          {!revisions&&<small>{r.title} · {r.language} · {r.captionScript} · {r.count} scenes · {new Date(r.createdAt).toLocaleString()}</small>}
        </button>)}
        {cursor&&<button className="link" disabled={busy} onClick={()=>action(async()=>{
          const page=await request<{items:Entry[];nextCursor:string|null}>(endpoint+'?limit=20&cursor='+cursor);
          setRows([...rows,...page.items]);setCursor(page.nextCursor);
        })}>Older versions</button>}</>}
    {error&&<p role="alert">{error} <button className="link" onClick={()=>{setRetry(retry+1);setChosen(undefined);setPreview(undefined);}}>Retry</button></p>}
    <footer><button className="outline" data-initial disabled={busy} onClick={close}>Close</button></footer>
  </Modal>;
}
