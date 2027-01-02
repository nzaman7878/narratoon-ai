import type {Plan} from './scene.js';

export type Target=Pick<Plan,'language'|'captionScript'> & {revisionId?:string};
export type Field={key:string;label:string;value:string;kind:'text'|'caption'|'label'};

export function validTarget(source:Plan,target:Target){
  const {language,captionScript}=target;
  return !!source?.language&&!!source.captionScript&&Array.isArray(source.scenes)&&
    (language!==source.language||captionScript!==source.captionScript)&&
    (language==='english'?captionScript==='latin':language==='hindi'?captionScript==='devanagari':
      language==='hinglish'&&(captionScript==='roman'||captionScript==='mixed'));
}

export function protectedTerms(value:string){
  return value.match(/[+-]?\p{N}+(?:[.,:/]\p{N}+)*(?:%|°[CF]|mg|kg|km|cm|mm|ml|MHz|GHz)?|\b[A-Z]{2,}\b/gu)??[];
}

// Enumerate and apply through the same path. Structural fields never come from a translator.
export function translation(source:Plan,target:Target,values?:string[]){
  if(!validTarget(source,target))throw new Error('INVALID_TARGET');
  const captionsOnly=source.language===target.language;
  const fields:Field[]=[];
  function field(key:string,label:string,value:string,kind:Field['kind']='text'){
    if(!value?.trim()||(captionsOnly&&kind!=='caption'))return value;
    const index=fields.push({key,label,value,kind})-1;
    if(!values)return value;
    const next=values[index]?.trim();
    if(!next||JSON.stringify(protectedTerms(next))!==JSON.stringify(protectedTerms(value)))
      throw new Error('CHECK_PROTECTED_TERMS');
    return next;
  }
  const plan=structuredClone(source);
  plan.language=target.language;
  plan.captionScript=target.captionScript;
  plan.title=field('title','Title',plan.title);
  plan.audience=field('audience','Audience',plan.audience);
  plan.objective=field('objective','Objective',plan.objective);
  plan.scenes.forEach((s,i)=>{
    const key='scene'+(i+1);
    const label='Scene '+(i+1)+' · ';
    s.language=target.language;
    s.captionScript=target.captionScript;
    s.purpose=field(key+'.purpose',label+'Purpose',s.purpose);
    s.phrases?.forEach((p,j)=>{
      const prefix=key+'.phrase'+(j+1);
      p.spokenText=field(prefix+'.spoken',label+'Speech '+(j+1),p.spokenText);
      p.displayText=field(prefix+'.caption',label+'Caption '+(j+1),p.displayText,'caption');
    });
    if(!captionsOnly&&s.narration){
      s.narration.text=s.phrases?.length?s.phrases.map(p=>p.spokenText).join(' '):
        field(key+'.text',label+'Narration',s.narration.text);
      s.narration.pronunciations=[];
    }
    s.objects?.forEach((o,j)=>{
      o.label=field(key+'.label'+(j+1),label+'Label '+(j+1),o.label,'label');
    });
  });
  if(values&&(values.length!==fields.length||!plan.title?.trim()||plan.title.length>200||
    Array.from(plan.objective??'').length>2000))throw new Error('INVALID_TRANSLATION');
  return {fields,plan,captionsOnly};
}
