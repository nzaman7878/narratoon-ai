import {uid,type Scene} from './story';

type Phrase=Scene['phrases'][number];
type Hint=Scene['narration']['pronunciations'][number];
export function Speech({s,update,focus}:{s:Scene;update:(patch:Partial<Scene>)=>void;focus:(id:string)=>void}){
  const hints=s.narration.pronunciations;
  function write(phrases:Phrase[],pronunciations=hints){
    update({phrases,narration:{text:phrases.map(p=>p.spokenText).join(' ').trim(),pronunciations}});
  }
  function patch(p:Phrase,changes:Partial<Phrase>){
    write(s.phrases.map(row=>row===p?{...row,...changes}:row));
  }
  function hint(row:Hint,changes:Partial<Hint>){
    write(s.phrases,hints.map(h=>h===row?{...row,...changes}:h));
  }
  return <section className="speech">
    <h3>Narration and captions</h3>
    <small>Write one phrase at a time. Captions follow speech until you edit them separately.</small>
    {s.phrases.map((p,i)=><div className="phrase" key={p.id} onFocus={()=>focus(p.id)}>
      <div className="row"><strong>Phrase {i+1}</strong>
        {s.phrases.length>1&&<button className="link" onClick={()=>{
          const links=s.animations.some(a=>a.anchorPhraseId===p.id);
          if(links&&!confirm('Remove this phrase? Reassign its motion links before approval.'))return;
          const remaining=s.phrases.filter(x=>x!==p);
          write(remaining,hints.filter(h=>h.phraseId!==p.id));focus(remaining[0].id);
        }}>Remove phrase</button>}
      </div>
      <div className="pair">
        <label>Spoken narration<textarea rows={3} value={p.spokenText??''}
          placeholder="Enter narration for this scene." onChange={e=>patch(p,{spokenText:e.target.value,
            displayText:p.displayText===p.spokenText?e.target.value:p.displayText})}/></label>
        <label>Displayed caption<textarea rows={3} value={p.displayText??''}
          onChange={e=>patch(p,{displayText:e.target.value})}/></label>
      </div>
      {p.displayText!==p.spokenText&&<div className="tools">
        <small>Display only. If the meaning changed, update the narration.</small>
        <button className="link" onClick={()=>patch(p,{spokenText:p.displayText})}>Update narration</button>
        <button className="link" onClick={()=>patch(p,{displayText:p.spokenText})}>Revert caption</button>
      </div>}
      {hints.map((h,j)=>h.phraseId===p.id&&<div key={j}>
        <div className="pair">
          <label>Written word<input placeholder="SQL" value={h.written??''} onChange={e=>hint(h,{written:e.target.value})}/></label>
          <label>Pronounce as<input placeholder="sequel" value={h.spoken??''} onChange={e=>hint(h,{spoken:e.target.value})}/></label>
        </div>
        <button className="link" onClick={()=>write(s.phrases,hints.filter(x=>x!==h))}>Remove hint</button>
      </div>)}
      <button className="link" onClick={()=>write(s.phrases,[...hints,{phraseId:p.id,written:'',spoken:''}])}>Add pronunciation hint</button>
    </div>)}
    <button className="outline" onClick={()=>{
      const id=uid();write([...s.phrases,{id,spokenText:'',displayText:''}]);focus(id);
    }}>Add phrase</button>
  </section>;
}
