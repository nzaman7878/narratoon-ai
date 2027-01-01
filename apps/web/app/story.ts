import type {Plan,Scene} from '../../../packages/contracts/src/scene';
import type {Asset} from '../../../packages/visuals/src/registry';
import {templateRules} from '../../../packages/contracts/src/templates';
import type {Clip,Opened} from './library';

export type {Plan,Scene};
export type Visual=Scene['objects'][number];
export type Motion=Scene['animations'][number];
export type Template=Scene['template'];
export type Art=Pick<Asset,'key'|'glyph'|'type'|'tags'|'slots'|'sizes'|'templates'>;
export const rules=templateRules;
export const names={hook:'Hook',labeled_diagram:'Labeled diagram',process_flow:'Process flow',takeaway:'Takeaway'};
export const templates=Object.keys(names) as Template[];
export const sequence=(index:number)=>String(index+1).padStart(2,'0');
export const uid=()=>crypto.randomUUID();
export const duration=(ms:number)=>String(Math.floor(ms/60000)).padStart(2,'0')+':'+String(Math.floor(ms/1000)%60).padStart(2,'0');

export function initial(item:Opened):Plan{
  const p=item.draft.plan;
  const scenes=(p.scenes??[]) as Partial<Scene>[];
  return {...p,schemaVersion:1,title:item.project.title,audience:p.audience??'General audience',
    objective:p.objective??'',language:p.language!,captionScript:p.captionScript!,
    scenes:scenes.map((s,i)=>({
      schemaVersion:1,id:uid(),purpose:'',language:p.language!,captionScript:p.captionScript!,
      template:'hook',estimatedDurationMs:3500,...s,order:i+1,
      narration:{text:s.narration?.text??'',pronunciations:s.narration?.pronunciations??[]},
      phrases:s.phrases?.length?s.phrases:[{id:uid(),spokenText:s.narration?.text??'',displayText:s.narration?.text??''}],
      animations:s.animations??[],objects:s.objects??[],
    }))};
}

export function layout(template:Template,phrase:string){
  const objects:Visual[]=rules[template].required.map(slot=>({
    id:uid(),asset:'primitive.label',slot,label:'',sizePreset:'regular',
  }));
  const animations:Motion[]=objects.map(o=>({type:'reveal',objectId:o.id,anchorPhraseId:phrase}));
  if(template==='process_flow'){
    const path={id:uid(),asset:'primitive.arrow',slot:'path',label:'',sizePreset:'regular'};
    objects.push(path);
    animations.push({objectId:path.id,type:'connect',from:objects[0].id,to:objects[1].id,anchorPhraseId:phrase});
  }
  return {template,objects,animations};
}
export function createScene(p:Plan,template:Template):Scene{
  const id=uid();
  return {schemaVersion:1,id:uid(),order:p.scenes.length+1,language:p.language,captionScript:p.captionScript,
    purpose:'',estimatedDurationMs:3500,narration:{text:'',pronunciations:[]},
    phrases:[{id,spokenText:'',displayText:''}],...layout(template,id)};
}
export function cloneScene(s:Scene):Scene{
  const ids=new Map([...s.objects,...s.phrases].map(row=>[row.id,uid()]));
  const key=(id:string)=>ids.get(id)??id;
  return {...s,id:uid(),objects:s.objects.map(o=>({...o,id:key(o.id)})),
    phrases:s.phrases.map(p=>({...p,id:key(p.id)})),
    narration:{...s.narration,pronunciations:s.narration.pronunciations.map(h=>({...h,phraseId:key(h.phraseId)}))},
    animations:s.animations.map(a=>({...a,objectId:key(a.objectId),anchorPhraseId:key(a.anchorPhraseId),
      from:a.from&&key(a.from),to:a.to&&key(a.to)}))};
}
export function keepCopy(plan:Plan,notes:string,clips:Clip[]){
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([JSON.stringify({plan,notes,clips},null,2)],{type:'application/json'}));
  link.download='storyboard-local-copy.json';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
