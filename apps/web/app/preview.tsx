'use client';

import {useEffect,useRef,useState} from 'react';
import {ArrowLeft,Check,Download,History,Maximize,Minimize,Pause,Play,Volume2,VolumeX} from 'lucide-react';
import {download,request,version,type Approved,type Opened} from './library';
import {Corrections,RenderReport,type PreviewScene,type Reuse} from './corrections';
import {Revise} from './revise';
import {ChangeLanguage} from './language-change';
import {Modal} from './card';
import {duration,sequence} from './story';
import './preview.css';

type Master={
  renderId:string;revisionId:string;profile:string;checksum:string;version:number;filename:string;
  title:string;language:string;script:string;available:boolean;canApprove:boolean;
  previewUrl:string;exportId?:string;history:Approved[];
  validation:{seconds:number;bytes:number;width:number;height:number;fps:number};
  scenes:PreviewScene[];reuse?:Reuse;
  previews:{renderId:string;version:number;available:boolean}[];
};
type Props={item:Opened;renderId:string;home:()=>void};
const time=(s:number)=>duration(Math.round(1000*s));
const unavailable='The file is missing or no longer matches the verified video.';
const network='Could not reach the local service. Reconnect and try again.';

export function Preview({item,renderId,home}:Props){
  const [opened,setOpened]=useState(item);
  const {project,draft}=opened;
  const [correcting,setCorrecting]=useState<PreviewScene>();
  const path='/projects/'+project.id;
  const [file,setFile]=useState<Master>();
  const [retry,setRetry]=useState(0);
  const [problem,setProblem]=useState('');
  const [notice,setNotice]=useState('');
  const [playbackError,setPlaybackError]=useState(false);
  const [ready,setReady]=useState(false);
  const [playing,setPlaying]=useState(false);
  const [position,setPosition]=useState(0);
  const [volume,setVolume]=useState(1);
  const [muted,setMuted]=useState(false);
  const [full,setFull]=useState(false);
  const [exporting,setExporting]=useState(false);
  const [history,setHistory]=useState(false);
  const [busy,setBusy]=useState(false);
  const lock=useRef(false);
  const operation=useRef('');
  const player=useRef<HTMLVideoElement>(null);
  const stage=useRef<HTMLDivElement>(null);
  const edit=()=>{location.hash='project/'+project.id+'/draft';};
  useEffect(()=>{
    let live=true;
    setProblem('');setNotice('');setReady(false);setPlaybackError(false);setPosition(0);setPlaying(false);setFile(undefined);
    Promise.all([request<Master>(path+'/renders/'+renderId),request<Opened>(path)]).then(([data,current])=>{
      if(!live)return;
      setOpened(current);setFile(data);setExporting(!!data.exportId);
    }).catch(error=>{
      if(live)setProblem(error.message==='409'?'Only a validated full-resolution master can be approved.':
        ['410','404'].includes(error.message)?unavailable:network);
    });
    return ()=>{live=false;};
  },[path,renderId,retry]);
  useEffect(()=>{
    const update=()=>setFull(document.fullscreenElement===stage.current);
    document.addEventListener('fullscreenchange',update);
    return ()=>document.removeEventListener('fullscreenchange',update);
  },[]);
  async function run(fn:()=>Promise<void>){
    if(lock.current)return;
    lock.current=true;setBusy(true);setProblem('');setNotice('');
    try{await fn();}
    catch(error){
      const code=error instanceof Error?error.message:'';
      setNotice('');
      setProblem(code==='409'||code==='412'?'The project changed. Reopen it before continuing.':
        code==='410'||code==='404'?unavailable:network);
      if(code==='410')setRetry(n=>n+1);
    }finally{lock.current=false;setBusy(false);}
  }
  if(!file)return <main className="container">
    <button className="link" onClick={home}><ArrowLeft/>Back to library</button>
    <h1>{project.title}</h1>
    {problem?<div className="banner" role="alert">{problem}
      <button className="outline" onClick={()=>setRetry(n=>n+1)}>Try again</button>
      <button className="link" onClick={edit}>Storyboard</button></div>:<p role="status">Checking the video file…</p>}
  </main>;
  const {validation:v,scenes,exportId}=file;
  const label=version(file.version);
  const approved=!!exportId;
  const available=file.available&&file.profile==='master';
  const current=scenes.reduce((n,s,i)=>position>=s.start?i:n,0);
  const selected=scenes[current];
  const others=file.history.filter(row=>row.renderId!==renderId);
  function seek(seconds:number){
    if(player.current){player.current.currentTime=seconds;setPosition(seconds);}
  }
  const toggle=()=>{
    const video=player.current;
    if(video?.paused)void video.play().catch(()=>setProblem('Playback could not start. Try again.'));
    else video?.pause();
  };
  const approve=()=>run(async()=>{
    if(!available||!ready||!file.canApprove||approved)return;
    player.current?.pause();
    operation.current ||= crypto.randomUUID();
    setNotice('Checking the reviewed file…');
    const result=await request<{exportId:string}>(path+'/exports','POST',
      {renderId,checksum:file.checksum},operation.current);
    setFile({...file,exportId:result.exportId,canApprove:false});
    setExporting(true);setNotice('Approved for export.');
  });
  const getFile=(entry:Approved)=>run(async()=>{
    setNotice('Checking file…');
    try{await download(project,entry);}
    catch(error){
      if(entry.renderId!==renderId&&error instanceof Error&&['404','410'].includes(error.message)){
        setNotice('');setProblem('Approved'+version(entry.version)+' is unavailable. No other file was downloaded.');
        return;
      }
      throw error;
    }
    setNotice('Download started for'+version(entry.version)+'.');
  });
  const restore=()=>run(async()=>{
    if(!confirm('Create a new draft from this story? Your existing versions and approved files will stay available.'))return;
    await request(path+'/revisions/'+file.revisionId+'/restore','POST',{},undefined,draft);
    edit();
  });
  const past=(row:Approved)=><button className="link" key={row.id} disabled={busy||row.availability!=='AVAILABLE'}
    onClick={()=>getFile(row)}><Download/>{row.availability==='AVAILABLE'?'Download approved':'Unavailable'}{version(row.version)}</button>;
  return <div className="board playback">
    <header><div className="workWidth">
      <button className="link" onClick={home}><ArrowLeft/>Back to library</button>
      <strong>{file.title}</strong><span className="language">{file.language} · {file.script}</span>
      <ChangeLanguage project={project.id} base={draft} revisionId={file.revisionId} pause={()=>player.current?.pause()}
        resume={project.translationJobId} disabled={busy||!!project.activeJob}/>
      <span className="state"><Check/>Saved</span>
      <button className="outline" onClick={()=>{player.current?.pause();setHistory(true);}}><History/>Version history</button>
    </div></header>
    <main className="workWidth">
      <nav aria-label="Video steps">
        <button disabled>Idea</button><button onClick={edit}>Storyboard</button>
        <button aria-current={!exporting?'step':undefined} onClick={()=>setExporting(false)}>Preview</button>
        <button aria-current={exporting?'step':undefined} disabled={!approved} onClick={()=>setExporting(true)}>Export</button>
      </nav>
      <div className="screening">
        <div className="cinema" ref={stage}>
          {available?<><video ref={player} playsInline preload="auto" src={file.previewUrl}
            aria-label={file.title+label+' with embedded captions'} controlsList="nodownload" disablePictureInPicture
            onClick={toggle} onLoadedData={e=>{
              const video=e.currentTarget;
              if(video.videoWidth===v.width&&video.videoHeight===v.height&&Math.abs(video.duration-v.seconds)<0.1)setReady(true);
              else {setPlaybackError(true);setProblem('Video dimensions or duration changed. Reload the master.');}
            }}
            onError={()=>{setPlaybackError(true);setReady(false);setProblem('Unable to play this master. Check the file and browser playback support.');}}
            onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)}
            onTimeUpdate={e=>setPosition(e.currentTarget.currentTime)}
            onVolumeChange={e=>{setMuted(e.currentTarget.muted);setVolume(e.currentTarget.volume);}}/>
            <div className="timeline">
              {scenes.map(s=><i aria-hidden="true" key={s.id} style={{left:(100*s.start/v.seconds)+'%'}}/>)}
              <input aria-label="Seek video" type="range" min="0" max={v.seconds} step="any" value={position}
                aria-valuetext={time(position)} onChange={e=>seek(e.target.valueAsNumber)}/>
            </div>
            <div className="transport">
              <button aria-label={playing?'Pause':'Play'} onClick={toggle}>{playing?<Pause/>:<Play/>}</button>
              <span>{time(position)} / {time(v.seconds)}</span>
              <button aria-label={muted?'Unmute':'Mute'} onClick={()=>{if(player.current)player.current.muted=!muted;}}>
                {muted||!volume?<VolumeX/>:<Volume2/>}</button>
              <input type="range" min="0" max="1" step="0.05" aria-label="Volume" value={muted?0:volume}
                onChange={e=>{if(player.current){player.current.volume=e.target.valueAsNumber;player.current.muted=false;}}}/>
              <button aria-label={full?'Exit full screen':'Full screen'} onClick={async()=>{
                try{if(full)await document.exitFullscreen();else await stage.current?.requestFullscreen();}
                catch{setProblem('Full screen is unavailable in this browser.');}
              }}>{full?<Minimize/>:<Maximize/>}</button>
            </div></>:<p>Video unavailable</p>}
        </div>
        <div className="reviewSide">
          <h1>{approved?'Approved'+label:label.trim()+(available?' · Ready for review':' · Unavailable')}</h1>
          {problem&&<p role="alert" className="banner">{problem} <button className="link" onClick={()=>setRetry(n=>n+1)}>Reload</button></p>}
          <p role="status">{notice||(!ready&&!playbackError&&available?'Loading master…':'')}</p>
          {!available&&<div className="repair"><h2>Video unavailable</h2><p>{unavailable} Download is blocked.</p>
            <p>Restore a verified backup as a separate project, or rebuild from the saved story and review it.</p>
            <div className="tools"><button className="outline" onClick={()=>setRetry(n=>n+1)}>Check again</button>
              <button className="outline" onClick={()=>{location.hash='tools/backups/'+project.id;}}>Restore backup</button>
              <button className="link" disabled={busy} onClick={restore}>Rebuild and review</button></div></div>}
          {exporting?<section>
            <h2>{file.filename}</h2>
            <dl>{[['Duration',time(v.seconds)],['Dimensions',v.width+' × '+v.height],['Frame rate',v.fps+' fps'],
              ['Format','MP4 · H.264 + AAC'],['Captions','Included'],['File size',(v.bytes/1000000).toFixed(1)+' MB']].map(([key,value])=>
              <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
            <details><summary>SHA-256 checksum</summary><code>{file.checksum}</code></details>
            <div className="tools"><button className="primary" disabled={!available||busy||!exportId}
              onClick={()=>getFile({id:exportId!,checksum:file.checksum,version:file.version,availability:'AVAILABLE',renderId})}><Download/>Download MP4</button>
              <button disabled={busy} className="outline" onClick={restore}>Back to edit</button></div>
          </section>:<>
            <div className="tools">
              <Revise item={opened} base={draft} scene={selected?.id} scenes={scenes}
                revisionId={file.revisionId} disabled={busy} pause={()=>player.current?.pause()}/>
              {approved?<button className="primary" onClick={()=>setExporting(true)}>View export</button>:
                <button className="primary" disabled={!ready||busy||!file.canApprove} onClick={approve}>Approve for export</button>}
            </div>
            {!approved&&available&&!file.canApprove&&<p>Open the latest completed generation to approve its video.</p>}
            {selected?<section>
              <h2>Scene {sequence(current)} · {selected.title}</h2>
              <p>{selected.seconds.toFixed(2)} s · {selected.adjustment?'Hold adjusted by '+selected.adjustment+' ms':'No timing adjustment'}</p>
              {!!selected.phrases.length&&<button className="outline" disabled={busy||!!project.activeJob} onClick={()=>{
                player.current?.pause();setCorrecting(selected);
              }}>Correct captions, timing or labels</button>}
              <div className="jumpList"  aria-label="Scene navigation">{scenes.map((s,i)=>
                <button key={s.id} disabled={!ready} aria-pressed={i===current} onClick={()=>seek(s.start)}>
                  <span>{sequence(i)}</span><span>{s.title}</span><span>{time(s.start)}</span></button>)}</div>
            </section>:available&&<p>Scene markers unavailable. Use the seek bar.</p>}
          </>}
          {file.reuse&&<RenderReport report={file.reuse}/>}
          {others[0]&&past(others[0])}
        </div>
      </div>
    </main>
    {correcting&&<Corrections scene={correcting} path={path} renderId={renderId} version={file.version}
      base={draft} checksum={file.checksum} url={file.previewUrl} close={()=>setCorrecting(undefined)}/>}
    {history&&<Modal title="Version history" close={()=>setHistory(false)}>
      <h2>Version history</h2><p>Viewing{label} · {approved?'Approved':'Preview'}</p>
      {file.previews.filter(p=>p.renderId!==renderId&&!others.some(a=>a.renderId===p.renderId)).map(row=>
        <div className="row" key={row.renderId}><button className="outline" disabled={busy||!row.available}
          onClick={()=>{setHistory(false);location.hash='project/'+project.id+'/render/'+row.renderId;}}>
          View{version(row.version)}</button><small>{row.available?'Preview · Not approved':'Unavailable'}</small></div>)}
      {others.map(row=><div className="row" key={row.id}>
        <button className="outline" onClick={()=>{setHistory(false);location.hash='project/'+project.id+'/render/'+row.renderId;}}>View{version(row.version)}</button>
        {past(row)}</div>)}
      {problem&&<p role="alert">{problem}</p>}<p role="status">{notice}</p>
      <button className="link" onClick={()=>{location.hash='project/'+project.id+'/draft/history';}}>All drafts and stories</button>
      <footer><button className="outline" data-initial onClick={()=>setHistory(false)}>Close</button></footer>
    </Modal>}
  </div>;
}
