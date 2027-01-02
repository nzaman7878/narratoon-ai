import {useEffect,useMemo,useRef,useState} from 'react';
import {AudioLines,Pause,Play,Volume2,VolumeX} from 'lucide-react';
import {request,type Clip,type TimingIssue} from './library';
import {sequence,type Scene} from './story';
import './audio-editor.css';

type Props={
  importing:(value:boolean)=>void;scene:Scene;clip?:Clip;path:string;busy:boolean;pending:boolean;clock:EventTarget;
  showMotion:(index:number)=>void;
  assign:(clip?:Clip)=>void;focus:(id:string)=>void;issues:TimingIssue[];
};
const errors:Record<string,string>={
  EMPTY_CLIP:'This clip is empty or silent. Choose a recording with speech.',
  TRUNCATED_CLIP:'The recording ends before its declared length. Re-export it and try again.',
  CLIP_TOO_LONG:'Choose a clip no longer than 90 seconds.',
  INVALID_MEDIA:'This file is damaged, incomplete or unsupported. Re-export as WAV or MP3.',
  INPUT_TOO_LARGE:'Choose a smaller WAV or MP3 under 32 MB.',
  LOCAL_SERVICE_DOWN:'Check the local API and FFmpeg installation, then retry.',
  DISK_FULL:'Free local disk space before importing.',
};
const timingMessages:Record<string,string>={
  EMPTY_MOTION:'The motion starts after its phrase. Check the anchor and offset.',
  HIDDEN_ENDPOINT:'Reveal the connected objects before starting this motion.',
  BROKEN_ANCHOR:'Reconnect the action to a phrase or object.',
  REVIEW_REQUIRED:'Confirm phrase-start timing for the linked action.',
  STALE_SPEECH:'Narration or voice changed. Create narration again or import a matching recording.',
  INCOMPLETE_SCRIPT:'Complete narration and captions before confirming timing.',
};
const ms=(value:number)=>(value/1000).toFixed(3)+' s';
const frame=(value:number)=>Math.floor((value*30+500)/1000);
const peaks=(pcm:Int16Array)=>{
  const values=Array.from({length:220},(_,i)=>{
    let max=0;
    const end=Math.floor((i+1)*pcm.length/220);
    for(let j=Math.floor(i*pcm.length/220);j<end;j++)max=Math.max(max,Math.abs(pcm[j]));
    return max;
  });
  const peak=Math.max(1,...values);
  return values.map(v=>Math.max(1,Math.round(34*v/peak)));
};
export function intervals(scene:Scene,clip:Clip){
  const messages:{target:string;text:string}[]=[];
  clip.phrases.forEach(({startMs:start,endMs:end},i)=>{
    const issue=(text:string,key='startMs')=>messages.push({target:'mark-'+i+'-'+key,text:'Phrase '+(i+1)+' · '+text});
    const prev=clip.phrases[i-1]?.endMs;
    if(start===null||start<0||start>=clip.durationMs)issue('Set a start within the recording.');
    if(end===null||end>clip.durationMs||end<=0)issue('Set an end within the recording.','endMs');
    if(start!==null&&end!==null&&frame(end)<=frame(start))issue('End at least one frame after the start.','endMs');
    if(start!==null&&prev!=null&&start<prev)issue('Overlap of '+(prev-start)+' ms. Start at '+prev+' ms or later.');
    const p=scene.phrases[i];
    if(!p?.spokenText?.trim()||!p.displayText?.trim())issue('Enter speech and a caption.','speech');
    else if(p.displayText.trim().split(/\r\n?|[\n\u2028\u2029]/).length>2||
      Array.from(new Intl.Segmenter().segment(p.displayText.trim())).length>240)
      issue('Use at most two lines and 240 characters.','caption');
  });
  scene.animations.forEach((a,i)=>{
    const mark=clip.phrases.find(p=>p.id===a.anchorPhraseId);
    if(!mark)messages.push({target:'motion-'+i,text:'Action '+(i+1)+' needs a phrase link.'});
    if(a.wordSpan&&!clip.reviewedPhraseFallbacks.includes(i))
      messages.push({target:'fallback-'+i,text:'Review phrase timing for action '+(i+1)+'.'});
  });
  return messages;
}
export function AudioEditor({importing,scene,clip,path,assign,focus,issues,busy,pending,showMotion,clock}:Props){
  const picker=useRef<HTMLInputElement>(null);
  const [uploading,setUploading]=useState(false);
  const [error,setError]=useState('');
  const [retry,setRetry]=useState(0);
  const [source,setSource]=useState('');
  const [missing,setMissing]=useState('');
  const [wave,setWave]=useState<number[]>([]);
  const [loading,setLoading]=useState(false);
  const [playing,setPlaying]=useState(false);
  const [volume,setVolume]=useState(1);
  const [muted,setMuted]=useState(false);
  const [position,setPosition]=useState(0);
  const [chosen,setChosen]=useState(0);
  const player=useRef<HTMLAudioElement>(null);
  const live=useRef(true);
  const song=clip?.assetId;
  useEffect(()=>{live.current=true;return ()=>{live.current=false;importing(false);};},[importing]);
  useEffect(()=>{
    const el=player.current;
    setSource('');setWave([]);setMissing('');setPlaying(false);setPosition(0);setChosen(0);
    setLoading(!!song);
    if(!song)return;
    const controller=new AbortController();
    let url='';
    async function load(){
      const response=await fetch('/api/v1'+path+'/assets/'+song+'/audition',{
        cache:'no-store',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(45000)])});
      if(!response.ok)throw new Error(String(response.status));
      const bytes=await response.arrayBuffer();
      if(controller.signal.aborted)return;
      if(bytes.byteLength<=44)throw new Error('410');
      setWave(peaks(new Int16Array(bytes,44)));
      url=URL.createObjectURL(new Blob([bytes],{type:'audio/wav'}));
      setSource(url);
    }
    load().catch(e=>{
      if(!controller.signal.aborted)setMissing(['404','410','415'].includes(e.message)?
        'Recording missing or damaged. Replace it with a new WAV or MP3.':'Couldn’t load the recording. Check the local service and retry.');
    }).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
    return ()=>{controller.abort();el?.pause();if(url)URL.revokeObjectURL(url);};
  },[song,path,retry]);
  useEffect(()=>{
    if(!playing)return;
    let handle=0;
    function tick(){
      if(player.current)setPosition(Math.round(player.current.currentTime*1000));
      handle=requestAnimationFrame(tick);
    }
    tick();return ()=>cancelAnimationFrame(handle);
  },[playing]);
  const active=clip?.phrases.findIndex(p=>p.startMs!==null&&p.endMs!==null&&position>=p.startMs&&position<p.endMs)??-1;
  const activeId=scene.phrases[active]?.id;
  useEffect(()=>{
    clock.dispatchEvent(new CustomEvent('playhead',{detail:source?position:null}));
  },[clock,position,source]);
  useEffect(()=>{
    if(source)focus(activeId??'gap');
  },[source,activeId,focus,playing]);
  useEffect(()=>{
    if(player.current){player.current.muted=muted;player.current.volume=volume;}
  },[muted,volume,source]);
  async function upload(file:File){
    if(uploading||busy)return;
    setError('');
    if(!file.size){setError(errors.EMPTY_CLIP);return;}
    if(file.size>=32*1024*1024){setError(errors.INPUT_TOO_LARGE);return;}
    if(!/\.(wav|mp3)$/i.test(file.name)){setError('Select a WAV or MP3 file.');return;}
    setUploading(true);importing(true);
    const form=new FormData();
    form.set('role','recording');form.set('file',file,'speech');
    try{
      const result=await request<Pick<Clip,'assetId'|'format'|'durationMs'>>(path+'/assets','POST',form);
      if(!live.current)return;
      assign({assetId:result.assetId,durationMs:result.durationMs,format:result.format,sceneId:scene.id,
        confirmed:false,reviewedPhraseFallbacks:[],phrases:[]});
    }catch(e){
      if(live.current)setError((e instanceof Error&&errors[e.message])||'Import failed. Check your local service and try again.');
    }finally{if(live.current){setUploading(false);importing(false);}}
  }
  function seek(value:number){
    if(!player.current||!clip||!source)return;
    const target=Math.min(clip.durationMs,Math.max(0,value));
    player.current.currentTime=target/1000;setPosition(target);
  }
  function play(){
    const el=player.current;
    if(!el||!source)return;
    if(el.paused)void el.play().catch(()=>setError('Couldn’t play this clip. Retry or replace it.'));
    else el.pause();
  }
  const selected=Math.min(chosen,(clip?.phrases.length??1)-1);
  function edit(index:number,key:'startMs'|'endMs',value:number|null){
    if(!clip||index<0)return;
    setChosen(index);
    assign({...clip,confirmed:false,phrases:clip.phrases.map((p,i)=>i!==index?p:{...p,[key]:value})});
  }
  function tap(i:number,key:'startMs'|'endMs'){
    if(!clip||!source)return;
    const time=player.current?.ended?clip.durationMs:Math.round((player.current?.currentTime??0)*1000);
    edit(i,key,Math.min(clip.durationMs,time));
    if(key==='endMs'&&i+1<clip.phrases.length)setChosen(i+1);
  }
  const problems=useMemo(()=>clip?intervals(scene,clip):[],[clip,scene]);
  const cues=scene.animations.map((a,i)=>{
    const start=clip?.phrases.find(p=>p.id===a.anchorPhraseId)?.startMs;
    return {time:start==null?null:start+(a.offsetMs??0),name:(i+1)+' · '+a.type.replaceAll('_',' ')};
  });
  function jump(target:string){
    if(target.startsWith('motion-'))return showMotion(Number(target.slice(7)));
    const match=/^mark-(\d+)-(speech|caption)$/.exec(target);
    const node=match?document.querySelectorAll<HTMLElement>('.phrase')[Number(match[1])]?.querySelectorAll('textarea')[match[2]==='speech'?0:1]:
      document.getElementById(target);
    node?.focus();node?.scrollIntoView({block:'center'});
  }
  return <section className="audioPanel" id="scene-audio" tabIndex={-1} onKeyDown={event=>{
    if(event.target instanceof HTMLInputElement||event.ctrlKey||event.altKey||event.metaKey||event.repeat)return;
    if(event.key.toLowerCase()==='s'||event.key.toLowerCase()==='e'){
      event.preventDefault();tap(selected,event.key.toLowerCase()==='s'?'startMs':'endMs');
    }
  }}>
    <div className="row"><h3>Scene recording</h3>{clip&&<strong>Recorded · {ms(clip.durationMs)}</strong>}</div>
    <div className="dropAudio" onDragOver={e=>e.preventDefault()} onDrop={e=>{
      e.preventDefault();if(e.dataTransfer.files.length===1)void upload(e.dataTransfer.files[0]);
      else setError('Choose one recording for this scene.');
    }}>
      <AudioLines aria-hidden="true"/>
      <span>{clip?'scene-'+sequence(scene.order-1)+'.'+clip.format:'Drop a WAV or MP3 here'}
        <small>Up to 90 seconds · under 32 MB · local only</small></span>
      <input hidden type="file" ref={picker} accept=".wav,.mp3,audio/wav,audio/mpeg" onChange={e=>{
        const file=e.target.files?.[0];e.target.value='';if(file)void upload(file);
      }}/>
      <button className="outline" disabled={uploading||busy} onClick={()=>picker.current?.click()}>{clip?'Replace':'Browse files'}</button>
      {clip&&<button className="link" disabled={uploading||busy} onClick={()=>{
        if(confirm('Remove this recording and its timing from the scene? Earlier drafts keep their copy.')){
          assign();setError('');focus('');
        }
      }}>Remove</button>}
    </div>
    {uploading&&<p role="status">Importing and measuring speech…</p>}
    {error&&<p role="alert">{error}</p>}
    {clip&&<>
      <audio ref={player} src={source||undefined} preload="auto" onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)}
        onEnded={()=>{setPlaying(false);setPosition(clip.durationMs);}}
        onError={()=>{if(source)setMissing('Couldn’t decode this clip. Retry or replace it.');}}/>
      {loading&&<p role="status">Preparing waveform…</p>}
      {missing&&<div className="banner" role="alert">{missing}<button className="link" onClick={()=>setRetry(retry+1)}>Retry</button></div>}
      {source&&<div className="audition">
        <div className="row">
          <button className="primary" onClick={play}>{playing?<Pause/>:<Play/>}{playing?'Pause':'Play'}</button>
          <output>{ms(position)} / {ms(clip.durationMs)}</output>
          <div className="tools">
            <button className="icon" aria-label={muted?'Unmute':'Mute'} onClick={()=>setMuted(!muted)}>{muted?<VolumeX/>:<Volume2/>}</button>
            <input type="range" aria-label="Playback volume" min={0} max={1} step={0.01} value={volume}
              onChange={e=>{setVolume(e.target.valueAsNumber);setMuted(false);}}/>
          </div>
        </div>
        <div className="wave">
          <svg viewBox="0 0 660 80" preserveAspectRatio="none" aria-hidden="true">
            {wave.map((v,i)=><line key={i} x1={i*3+1} x2={i*3+1} y1={40-v} y2={40+v} strokeWidth={2} stroke={i/220<position/clip.durationMs?'var(--wine)':'var(--edge)'}/>)}
          </svg>
          {clip.phrases.map((p,i)=>p.startMs!==null&&p.endMs!==null&&p.endMs>p.startMs&&<i key={i}
            style={{left:100*p.startMs/clip.durationMs+'%',width:100*(p.endMs-p.startMs)/clip.durationMs+'%'}}/>)}
          {cues.map(({time},i)=>time!==null&&<b key={i} style={{left:100*time/clip.durationMs+'%'}}/>)}
          <span style={{left:100*position/clip.durationMs+'%'}}/>
          <input type="range" aria-label="Seek recording in milliseconds" min={0} max={clip.durationMs} step={1} value={position} onChange={e=>seek(e.target.valueAsNumber)}/>
        </div>
        <div className="row ruler">{[0,0.5,1].map(f=><small key={f}>{ms(clip.durationMs*f)}</small>)}</div>
        <p className="liveCaption">{scene.phrases[active]?.displayText||'No active caption'}</p>
        <div className="tools">{cues.map(({name,time},i)=><button className="link" key={i} disabled={time===null}
          onClick={()=>seek(time??0)}>{name} · {time===null?'Unlinked':ms(time)}</button>)}</div>
      </div>}
      <div className="row"><h3>Adjust timing</h3><strong role="status">{missing?'Reimport needed':pending?'Confirmation pending':clip.confirmed?'Timing confirmed':'Review timing'}</strong></div>
      <small>Listen to the full recording. Choose a phrase and tap its boundaries or type milliseconds. With a button focused here, S marks start and E marks end and advances.</small>
      {clip.phrases.map((p,i)=><div key={p.id} className={'markRow'+(active===i?' sounding':'')}>
        <button className="phraseSelect" aria-pressed={selected===i} onClick={()=>{setChosen(i);if(p.startMs!=null)seek(p.startMs);}}>
          {i+1} · {scene.phrases[i]?.spokenText||'Enter narration above'}</button>
        <div className="pair">{(['startMs','endMs'] as const).map(key=>{
          const name=key==='startMs'?'start':'end';
          return <div key={key}>
            <label>{name==='start'?'Start':'End'} (ms)
              <input id={'mark-'+i+'-'+key} type="number" min={0} max={clip.durationMs} step={1}
                value={p[key]??''} onFocus={()=>setChosen(i)} onChange={e=>{
                  const value=e.target.valueAsNumber;
                  edit(i,key,Number.isSafeInteger(value)?value:null);
                }}/>
            </label>
            <button className="outline" disabled={!source} onClick={()=>tap(i,key)}>Tap {name}</button>
          </div>;
        })}</div>
      </div>)}
      {scene.animations.map((a,i)=>a.wordSpan&&<label key={i} className="fallback">
        <input type="checkbox" id={'fallback-'+i} checked={clip.reviewedPhraseFallbacks.includes(i)}
          onChange={e=>assign({...clip,confirmed:false,reviewedPhraseFallbacks:e.target.checked?
            [...clip.reviewedPhraseFallbacks,i]:clip.reviewedPhraseFallbacks.filter(v=>v!==i)})}/>
        Use phrase start instead of word timing for action {i+1}
      </label>)}
      {(problems.length>0||issues.length>0)&&<div className="timingErrors">
        {problems.map((p,i)=><button key={i} className="link" onClick={()=>jump(p.target)}>{p.text}</button>)}
        {issues.map((issue,i)=>{
          const n=/\[(\d+)\]/.exec(issue.field)?.[1]??0;
          return <button className="link" key={i} onClick={()=>jump(issue.field.startsWith('animations')?'motion-'+n:'mark-'+n+'-startMs')}>
            {timingMessages[issue.code]??'Correct timing for '+issue.field}
          </button>;
        })}
      </div>}
      <button className="primary" disabled={!source||!!missing||busy||uploading||!!problems.length||clip.confirmed}
        onClick={()=>assign({...clip,confirmed:true})}>Confirm timing</button>
    </>}
  </section>;
}
