import {z} from 'zod';
import {readDraft,type Plan} from './scene.js';
import {approve,type Catalog} from './approval.js';
import {protectedTerms} from './translation.js';

export type Scope={instruction:string;sceneId?:string;revisionId?:string;previousTitle:string};
const fields=['labelSize','label','asset','sizePreset','displayText','spokenText','purpose','estimatedDurationMs','order'] as const;
const edit=z.strictObject({scene:z.int().positive(),item:z.int().positive(),field:z.enum(fields),value:z.string().trim().min(1).max(2000)});
export const proposalSchema=z.strictObject({question:z.string().trim().max(300),edits:z.array(edit).max(200)});
type Edit=z.infer<typeof edit>;
export type Difference=Edit & {sceneId:string;before:string;category:string};
export type Review={question?:string;changes:Difference[];spoken:string[];storyChanged:boolean;summary:string};

const normalized=(text:string)=>text.normalize('NFC').replace(/[\s.,!?।]+/gu,' ').trim();
export function storyContent(plan:Plan,displayOnly=false){
  return JSON.stringify({...plan,scenes:plan.scenes.map(({objects,animations,template,phrases,...s})=>({
    ...s,phrases:phrases.map(p=>({...p,displayText:displayOnly?protectedTerms(p.displayText):normalized(p.displayText)})),
    labels:displayOnly?objects.flatMap(o=>protectedTerms(o.label)):objects.map(o=>normalized(o.label)).filter(Boolean),
  }))});
}

export function selectedScenes(plan:Plan,scope:Scope){
  const scenes=scope.sceneId?plan.scenes.filter(s=>s.id===scope.sceneId):plan.scenes;
  if(!scenes.length||scenes.some(s=>!s.id||!s.phrases||!s.objects||!s.narration))throw new Error('INVALID_SCOPE');
  return scenes;
}

function guardText(before:string,value:string,instruction:string){
  const terms=(s:string)=>[...protectedTerms(s),...(s.match(/\b[A-Z][a-z]+[A-Z]\w*\b/g)??[])];
  const old=terms(before),next=terms(value);
  const remaining=[...next];
  for(const term of old){
    const index=remaining.indexOf(term);
    if(index>=0)remaining.splice(index,1);
    else if(!instruction.includes(term))throw new Error('PROTECTED_FACT');
  }
  if(remaining.some(term=>!instruction.includes(term)))throw new Error('PROTECTED_FACT');
}

// Never interpret paths supplied by a provider. All positions refer to the immutable input.
export function revision(source:Plan,scope:Scope,input:unknown,catalog:Catalog):{review:Review;plan:Plan}{
  const {question,edits}=proposalSchema.parse(input);
  const plan=structuredClone(source);
  const allowed=new Set(selectedScenes(plan,scope).map(s=>s.id));
  if(question){
    if(edits.length||!readDraft({schemaVersion:1,objective:question}).ok||question.split(/[?？]/u).length>2)
      throw new Error('INVALID_QUESTION');
    return {plan,review:{question,changes:[],spoken:[],storyChanged:false,summary:''}};
  }
  const sizingOnly=/\blabels?\b/i.test(scope.instruction)&&
    /\b(larger|bigger|smaller|enlarge|shrink|size)\b/i.test(scope.instruction)&&
    !/\b(and|also|replace|rename|rewrite|caption|narration|speech)\b/i.test(scope.instruction);
  const changes:Difference[]=[];
  const spoken=new Set<string>(),seen=new Set<string>();
  for(const e of edits){
    const {scene,item,field,value}=e;
    if(sizingOnly&&field!=='labelSize')throw new Error('INVALID_SCOPE');
    const s=plan.scenes[scene-1];
    const key=[scene,item,field].join('/');
    if(!s||!allowed.has(s.id)||seen.has(key))throw new Error('INVALID_SCOPE');
    seen.add(key);
    let before:string,category:string;
    const object=s.objects[item-1],phrase=s.phrases[item-1];
    if(field==='label'||field==='labelSize'||field==='asset'||field==='sizePreset'){
      if(!object||object.slot==='path')throw new Error('INVALID_OBJECT');
      before=object[field]??'regular';
      if(field==='label')guardText(before,value,scope.instruction);
      if(field==='labelSize')object.labelSize=z.enum(['small','regular','large']).parse(value);
      else object[field]=value;
      category='Visual';
    }else if(field==='spokenText'||field==='displayText'){
      if(!phrase)throw new Error('INVALID_PHRASE');
      before=phrase[field];
      guardText(before,value,scope.instruction);
      phrase[field]=value;
      category=field==='displayText'?'Caption':'Narration';
      if(field==='spokenText'&&value!==before)spoken.add(s.id);
    }else{
      if(item!==1)throw new Error('INVALID_INDEX');
      before=String(s[field]);
      if(field==='purpose'){
        guardText(s.purpose,value,scope.instruction);
        s.purpose=value;category='Story';
      }else if(field==='estimatedDurationMs'){
        s.estimatedDurationMs=z.int().min(100).max(90000).parse(Number(value));category='Pacing estimate';
      }else{
        if(scope.sceneId||edits.length!==1)throw new Error('GLOBAL_ONLY');
        const to=z.int().positive().max(plan.scenes.length).parse(Number(value));
        plan.scenes.splice(scene-1,1);
        plan.scenes.splice(to-1,0,s);
        plan.scenes.forEach((row,i)=>row.order=i+1);
        category='Structure';
      }
    }
    if(before!==value)changes.push({...e,before,sceneId:s.id,category});
  }
  if(!changes.length)throw new Error('NO_CHANGES');
  for(const s of plan.scenes)if(spoken.has(s.id)){
    s.narration.text=s.phrases.map(p=>p.spokenText).join(' ');
  }
  const checked=approve(plan,catalog);
  if(!checked.ok)throw new Error(checked.errors[0]?.code??'INVALID_CHANGE');
  const ids=new Set(changes.map(c=>c.sceneId));
  const summary=changes.length+' change'+(changes.length===1?'':'s')+' in '+ids.size+' scene'+(ids.size===1?'':'s')+
    ' · '+[...new Set(changes.map(c=>c.category))].join(', ');
  return {plan:checked.value.plan,review:{changes,spoken:[...spoken],summary,
    storyChanged:storyContent(source)!==storyContent(checked.value.plan)}};
}
