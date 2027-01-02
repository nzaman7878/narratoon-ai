'use client';

import {useRef,useState} from 'react';
import {Modal} from './card';
import {request,type Pointer} from './library';

type Phrase={id:string;spokenText:string;displayText:string;startMs:number;endMs:number};
export type PreviewScene={id:string;title:string;start:number;seconds:number;adjustment:number;
  labels:{id:string;label:string}[];phrases:Phrase[]};
export type Reuse={previousVersion?:number;timingHits?:number[];sharedAudio?:number[];
  entries:{position:number;kind:'scene'|'hold'|'transition';status:'hit'|'miss'|'rebuilt'}[]};

export function RenderReport({report}:{report:Reuse}){
  const footage=report.entries.filter(e=>e.kind==='scene');
  const boundaries=report.entries.filter(e=>e.kind!=='scene');
  const hits=footage.filter(e=>e.status==='hit').length;
  return <details className="renderReport">
    <summary>Render report · {hits} of {footage.length} scenes reused</summary>
    {report.previousVersion&&<p>Audio compared with version {report.previousVersion}.</p>}
    {footage.map(e=><p key={e.position}><strong>Scene {e.position}</strong>
      {' · Video '+(e.status==='hit'?'reused':e.status==='rebuilt'?'repaired':'rendered')}
      {report.timingHits&&(' · Timing '+(report.timingHits.includes(e.position)?'reused':'built'))}
      {report.sharedAudio&&report.previousVersion&&(' · Audio '+(report.sharedAudio.includes(e.position)?'unchanged':'changed'))}
    </p>)}
    {!!boundaries.length&&<p>Holds and transitions reused · {boundaries.filter(e=>e.status==='hit').length} of {boundaries.length}</p>}
    <small>Each version has its own validated master and export decision.</small>
  </details>;
}

type Props={scene:PreviewScene;path:string;renderId:string;checksum:string;url:string;version:number;
  base:Pointer;close:()=>void};
export function Corrections({scene,path,renderId,checksum,url,version,base,close}:Props){
  const [labels,setLabels]=useState(scene.labels);
  const [phrases,setPhrases]=useState(scene.phrases);
  const [confirmed,setConfirmed]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const audio=useRef<HTMLAudioElement>(null);
  const end=useRef(0);
  const spoken=phrases.some((p,i)=>p.spokenText!==scene.phrases[i].spokenText);
  const timing=phrases.some((p,i)=>p.startMs!==scene.phrases[i].startMs||p.endMs!==scene.phrases[i].endMs);
  const changed=spoken||timing||labels.some((o,i)=>o.label!==scene.labels[i].label)||
    phrases.some((p,i)=>p.displayText!==scene.phrases[i].displayText);
  const invalid=phrases.some((p,i)=>!p.displayText.trim()||!p.spokenText.trim()||
    !Number.isInteger(p.startMs)||!Number.isInteger(p.endMs)||p.startMs<(phrases[i-1]?.endMs??0)||
    p.endMs<=p.startMs||Math.round(p.endMs*.03)<=Math.round(p.startMs*.03)||p.endMs>Math.ceil(scene.seconds*1000));
  function update(i:number,patch:Partial<Phrase>){
    setConfirmed(false);setError('');
    setPhrases(old=>old.map((p,j)=>j===i?{...p,...patch}:p));
  }
  async function listen(p:Phrase){
    const player=audio.current;
    if(!player)return;
    try{
      end.current=scene.start+p.endMs/1000;
      player.currentTime=scene.start+p.startMs/1000;
      await player.play();
    }catch{setError('Could not play the selected phrase.');}
  }
  async function save(){
    if(busy)return;
    setBusy(true);setError('');
    try{
      const reply=await request<Pointer>(path+'/renders/'+renderId+'/corrections','POST',{
        sceneId:scene.id,checksum,labels,phrases,confirmedTiming:timing&&confirmed,replaceSpeech:spoken,
      },undefined,base);
      try{sessionStorage.setItem('previous-story-'+reply.draftId,base.draftId);}catch{}
      location.hash='project/'+path.split('/').at(-1)+'/draft';
    }catch(e){
      const code=(e as Error).message;
      setError(code==='412'||code==='409'?'The project changed or has active work. Reopen the latest version.':
        'Check caption length, labels and timing. Each phrase must fit the recording and occupy at least one frame.');
      setBusy(false);
    }
  }
  return <Modal title="Correct scene" locked={busy} close={close}>
    <h2>Correct scene · {scene.title}</h2>
    <p>Start from video v{version}. Saving creates a new storyboard draft. Earlier versions stay available.</p>
    <audio ref={audio} src={url} preload="metadata" onTimeUpdate={e=>{
      if(e.currentTarget.currentTime>=end.current)e.currentTarget.pause();
    }}/>
    <fieldset className="corrections" disabled={busy}>
      <legend>Labels and captions</legend>
      {labels.map((obj,i)=><label key={obj.id}>Label {i+1}
        <input value={obj.label} onChange={e=>setLabels(labels.map((o,j)=>i===j?{...o,label:e.target.value}:o))}/>
      </label>)}
      <small>Times are milliseconds from the start of this scene. Listen to the original audio before confirming.</small>
      {phrases.map((p,i)=><section key={p.id}>
        <div className="row"><strong>Phrase {i+1}</strong>
          <button className="link" disabled={invalid} onClick={()=>listen(p)}>Listen to original</button></div>
        <label>Displayed caption<textarea rows={2} value={p.displayText} onChange={e=>update(i,{displayText:e.target.value})}/></label>
        <p>Spoken · {p.spokenText}</p>
        {p.displayText!==p.spokenText&&<button className="link" disabled={timing}
          onClick={()=>update(i,{spokenText:p.displayText})}>Use these words for narration</button>}
        {p.spokenText!==scene.phrases[i].spokenText&&<button className="link"
          onClick={()=>update(i,{spokenText:scene.phrases[i].spokenText})}>Keep original narration</button>}
        <div className="pair">{(['startMs','endMs'] as const).map(k=><label key={k}>
          {k==='startMs'?'Start':'End'} (ms)
          <input type="number" step="1" min="0" value={Number.isNaN(p[k])?'':p[k]} disabled={spoken}
            onChange={e=>update(i,{[k]:e.target.valueAsNumber})}/>
        </label>)}</div>
      </section>)}
      {spoken&&<p>This scene will need new audio, pronunciation review and timing. Other recordings stay linked.</p>}
      {timing&&<label><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>
        I checked the new timing against the original audio.</label>}
      {!spoken&&<small>Display edits keep audio. If the meaning changes, update narration and time the replacement clip.</small>}
      {invalid&&<p role="alert">Check for blank text, overlapping phrases or times outside the scene.</p>}
      {error&&<p role="alert">{error}</p>}
    </fieldset>
    <footer>
      <button className="outline" disabled={busy} data-initial onClick={close}>Cancel</button>
      <button className="primary" disabled={busy||invalid||!changed||timing&&!confirmed} onClick={save}>
        {busy?'Saving…':'Save corrected draft'}</button>
    </footer>
  </Modal>;
}
