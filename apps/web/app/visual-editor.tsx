import {useEffect,useState} from 'react';
import type {Clip} from './library';
import {GlyphArt} from '../../../packages/visuals/src/art';
import {Modal} from './card';
import {rules,uid,type Scene,type Visual,type Art,type Motion} from './story';

const positions:Record<string,number[]>={
  hero:[50,43],badge:[50,70],summary:[50,69],left:[21,45],right:[79,45],
  center:[50,45],path:[50,55],top:[50,18],bottom:[50,72],
};
const point=(o:Visual)=>positions[o.slot]??[50,45];
const pretty=(key:string)=>key.split('.').pop()?.replaceAll('_',' ');
export function IconArt({asset}:{asset?:Art}){
  return <svg viewBox="0 0 200 200" className="glyph" aria-hidden="true"><GlyphArt name={asset?.glyph??'shape'}/></svg>;
}
type Props={s:Scene;assets:Art[];selected:string;select:(id:string)=>void};
export function Diagram({s,assets,selected,select,phrase,clock,clip}:{phrase:string;clock:EventTarget;clip?:Clip}&Props){
  const [time,setTime]=useState<number|null>(null);
  useEffect(()=>{
    const tick=(event:Event)=>setTime((event as CustomEvent<number|null>).detail);
    clock.addEventListener('playhead',tick);
    return ()=>clock.removeEventListener('playhead',tick);
  },[clock]);
  function cue(a:Motion){
    const mark=clip?.phrases.find(m=>m.id===a.anchorPhraseId);
    if(time===null||mark?.startMs==null||mark.endMs==null)return null;
    const start=mark.startMs+(a.offsetMs??0);
    return {active:time>=start&&time<mark.endMs,progress:(time-start)/Math.max(1,mark.endMs-start)};
  }
  const edges=s.animations.filter(a=>a.type==='connect'||a.type==='move_along_path');
  return <aside className="schematic">
    <div className="row"><strong>Schematic</strong><small>9:16</small></div>
    <div className="stage">
      <svg className="edges" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {edges.map((a,i)=>{
          const from=s.objects.find(o=>o.id===a.from),to=s.objects.find(o=>o.id===a.to);
          if(!from||!to)return null;
          return <line key={i} x1={point(from)[0]} y1={point(from)[1]} x2={point(to)[0]} y2={point(to)[1]}
            stroke={(cue(a)?.active??(a.anchorPhraseId===phrase))?'var(--wine)':'var(--ink)'} strokeWidth=".7"/>;
        })}
      </svg>
      {s.objects.map(o=>{
        const asset=assets.find(a=>a.key===o.asset);
        const linked=s.animations.some(a=>a.objectId===o.id&&(cue(a)?.active??(a.anchorPhraseId===phrase)));
        const move=s.animations.find(a=>a.objectId===o.id&&a.type==='move_along_path');
        const timing=move&&cue(move);
        const from=s.objects.find(row=>row.id===move?.from),to=s.objects.find(row=>row.id===move?.to);
        let [x,y]=point(o);
        if(timing?.active&&from&&to&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
          const [x1,y1]=point(from),[x2,y2]=point(to);
          x=x1+(x2-x1)*timing.progress;y=y1+(y2-y1)*timing.progress;
        }
        return <button key={o.id} style={{left:x+'%',top:y+'%'}}
          className={(linked?'linked ':'')+(o.sizePreset??'regular')} aria-pressed={selected===o.id}
          onClick={()=>select(o.id)} aria-label={'Edit '+o.slot+' '+o.label}>
          <IconArt asset={asset}/><span data-label-size={o.labelSize}>{asset?o.label||pretty(o.asset):'Missing asset'}</span>
        </button>;
      })}
      {phrase!=='gap'&&<p>{s.phrases.find(p=>p.id===phrase)?.displayText||s.phrases[0]?.displayText||'Caption preview'}</p>}
    </div>
  </aside>;
}

export function VisualEditor({s,assets,selected,select,update}:Props&{update:(patch:Partial<Scene>)=>void}){
  const [slot,setSlot]=useState('');
  const [query,setQuery]=useState('');
  const [shape,setShape]=useState(false);
  const obj=s.objects.find(o=>o.id===selected)??s.objects[0];
  const rule=rules[s.template];
  const free=rule.slots.filter(key=>!s.objects.some(o=>o.slot===key));
  const nodes=s.objects.filter(o=>o.slot!=='path');
  const replacement=s.objects.find(o=>o.slot===slot);
  const available=assets.filter(a=>a.templates.includes(s.template)&&a.slots.includes(slot)&&
    [a.key,a.type,...a.tags].some(t=>t.includes(query.trim().toLowerCase())));
  const open=(key:string)=>{setQuery('');setShape(false);setSlot(key);};
  function modify(patch:Partial<Visual>){
    update({objects:s.objects.map(o=>o===obj?{...o,...patch}:o)});
  }
  function install(asset:Art){
    const next:Visual={id:uid(),label:'',sizePreset:'regular',...replacement,asset:asset.key,slot};
    const objects=replacement?s.objects.map(o=>o===replacement?next:o):[...s.objects,next];
    let animations=s.animations;
    if(!replacement||slot==='path'){
      const type=slot==='path'?(asset.type==='connector'?'connect':'move_along_path'):'reveal';
      const prior=animations.find(a=>a.objectId===next.id);
      animations=[...animations.filter(a=>a.objectId!==next.id),{
        objectId:next.id,anchorPhraseId:prior?.anchorPhraseId??s.phrases[0].id,type,
        ...(slot==='path'?{from:prior?.from??nodes[0]?.id,to:prior?.to??nodes[1]?.id}:{})}];
    }
    update({objects,animations});select(next.id);setSlot('');
  }
  const motion=(index:number,patch:Partial<Motion>)=>update({animations:s.animations.map((a,i)=>i===index?{...a,...patch}:a)});
  return <section className="inspector">
    <h3>Visual plan</h3>
    <div className="tools">
      {s.objects.map(o=><button key={o.id} className="outline" aria-pressed={o===obj} onClick={()=>select(o.id)}>
        <IconArt asset={assets.find(a=>a.key===o.asset)}/>{o.slot}</button>)}
      {free.length>0&&<select aria-label="Add visual" value="" onChange={e=>open(e.target.value)}>
        <option value="">Add visual…</option>{free.map(key=><option key={key} value={key}>{key}</option>)}
      </select>}
    </div>
    {obj&&<>
      <div className="tools">
        <button className="link" onClick={()=>open(obj.slot)}>Replace asset</button>
        {!rule.required.includes(obj.slot)&&<button className="link" onClick={()=>{
          update({objects:s.objects.filter(o=>o!==obj),animations:s.animations.filter(a=>a.objectId!==obj.id)});
          select('');
        }}>Remove visual</button>}
      </div>
      <div className="pair">
        <label>Label<input value={obj.label??''} onChange={e=>modify({label:e.target.value})}/></label>
        <label>Label size<select value={obj.labelSize??'regular'} onChange={e=>modify({labelSize:e.target.value as Visual['labelSize']})}>
          <option value="small">Small</option><option value="regular">Regular</option><option value="large">Large</option>
        </select></label>
        <label>Size<select value={obj.sizePreset??'regular'} onChange={e=>modify({sizePreset:e.target.value})}>
          <option value="regular">Regular</option><option value="small">Small</option></select></label>
        <label>Position<select value={obj.slot} onChange={e=>{
          const dest=e.target.value;
          update({objects:s.objects.map(o=>o===obj?{...o,slot:dest}:o.slot===dest?{...o,slot:obj.slot}:o)});
        }}>
          {rule.slots.map(key=>{
            const other=s.objects.find(o=>o.slot===key);
            const fits=(o:Visual,k:string)=>assets.some(a=>a.key===o.asset&&a.slots.includes(k));
            return <option key={key} value={key} disabled={key!==obj.slot&&(key==='path'||obj.slot==='path'||!fits(obj,key)||
              (other?!fits(other,obj.slot):rule.required.includes(obj.slot)))}>{key}{other&&other!==obj?' (swap)':''}</option>;
          })}
        </select></label>
      </div>
      <h3>Motion</h3>
      {s.animations.map((a,i)=>a.objectId===obj.id&&<div className="motion" key={i} id={'motion-'+i} tabIndex={-1}>
        <div className="pair">
          <label>Action<select value={a.type} onChange={e=>motion(i,{type:e.target.value as Motion['type'],from:undefined,to:undefined})}>
            {rule.animations.filter(k=>obj.slot==='path'?k===a.type:k!=='move_along_path').map(k=>
              <option key={k} value={k}>{pretty(k)}</option>)}
          </select></label>
          <label>Starts with<select value={a.anchorPhraseId} onChange={e=>motion(i,{anchorPhraseId:e.target.value,wordSpan:undefined})}>
            {!s.phrases.some(p=>p.id===a.anchorPhraseId)&&<option value={a.anchorPhraseId}>Missing phrase</option>}
            {s.phrases.map((p,j)=><option key={p.id} value={p.id}>{j+1} · {p.spokenText}</option>)}
          </select></label>
          {(a.type==='connect'||a.type==='move_along_path')&&(['from','to'] as const).map(key=>
            <label key={key}>{key==='from'?'From':'To'}<select value={a[key]??''} onChange={e=>motion(i,{[key]:e.target.value})}>
              <option value="" disabled>Choose endpoint</option>
              {nodes.map(n=><option key={n.id} value={n.id}>{n.slot} · {n.label}</option>)}
            </select></label>)}
        </div>
        {obj.slot!=='path'&&<button className="link" onClick={()=>update({animations:s.animations.filter(x=>x!==a)})}>Remove action</button>}
      </div>)}
      {obj.slot!=='path'&&<button className="outline" onClick={()=>update({animations:[...s.animations,
        {type:'reveal',objectId:obj.id,anchorPhraseId:s.phrases[0].id}]})}>Add action</button>}
    </>}
    {slot&&<Modal title="Local assets" close={()=>setSlot('')}>
      <h2>Local assets · {slot}</h2>
      {shape?<><p>Use a labeled shape in the {slot} position? Edit its label in the visual plan.</p>
        <IconArt asset={assets.find(a=>a.key==='primitive.label')}/>
        <button className="primary" onClick={()=>install(assets.find(a=>a.key==='primitive.label')!)}>Apply shape</button></>:
        <><input data-initial aria-label="Search local assets" placeholder="Search local assets" value={query} onChange={e=>setQuery(e.target.value)}/>
        <div className="assetGrid">{available.map(a=><button key={a.key} className="outline"
          onClick={()=>a.key==='primitive.label'?setShape(true):install(a)}><IconArt asset={a}/>{pretty(a.key)}</button>)}</div>
        {!available.length&&<><p>No compatible matches.</p>
          {assets.some(a=>a.key==='primitive.label')&&<button className="link" onClick={()=>setShape(true)}>Use a labeled shape</button>}</>}</>}
      <footer><button className="outline" onClick={()=>setSlot('')}>Cancel</button></footer>
    </Modal>}
  </section>;
}
