// These names describe the data boundary. A client never supplies a provider URL or model.
export const disclosureVersion='3';
export const operations=['brainstorm','storyboard','revise','translate','sample','synthesize'] as const;
export type Operation=typeof operations[number];
export type Channel='text'|'speech';
export type Mode='manual'|'assisted';
export type Pointer={projectId:string;draftId:string;draftVersion:number};
export type Intent=Pointer & {operation:Operation};
export type Decision={model:string;checkedAt:string;unbilled:boolean;freeInput:boolean;freeOutput:boolean;access:boolean};
export type ProviderKind='mock'|'gemini'|'local';
export type Consent=Intent & {version:string;provider:ProviderKind};
export const channel=(op:Operation):Channel=>op==='sample'||op==='synthesize'?'speech':'text';
export const count=(text:string)=>Array.from(text).length;
export const disclosure:Record<Operation,string>={
  brainstorm:'Your topic, audience and chosen language.',
  storyboard:'Your topic, selected reference notes, audience, language, caption script and available template names.',
  revise:'Your revision request and the affected scenes.',
  translate:'The selected text, labels, protected terms, target language and caption script.',
  sample:'Only the sample sentence and selected voice.',
  synthesize:'Approved narration, pronunciation instructions, language, voice and style.',
};

export function eligible(model:string,decision:Decision|undefined,now=Date.now()){
  if(!decision||!model.trim()||model!==decision.model||!decision.checkedAt)return false;
  const checked=Date.parse(decision.checkedAt);
  return Number.isFinite(checked)&&checked<=now&&decision.access===true&&decision.unbilled===true&&
    decision.freeInput===true&&decision.freeOutput===true;
}

export type Content={
  brainstorm:{topic:string;audience:string;language:string};
  storyboard:{topic:string;audience:string;language:string;script:string;notes:string;templates:string[]};
  sample:{sentence:string;voice:string};
  synthesize:{phrases:string[];pronunciation:string[];language:string;voice:string;style:string};
  translate:{text:string[];labels:string[];facts:string[];language:string;script:string};
  revise:{instruction:string;scenes:string[]};
};
type Payload={[K in Operation]:{operation:K;content:Content[K]}}[Operation];
const fields:{[K in Operation]:readonly (keyof Content[K])[]}={
  brainstorm:['topic','audience','language'],storyboard:['topic','audience','language','script','notes','templates'],
  sample:['sentence','voice'],synthesize:['phrases','pronunciation','language','voice','style'],
  translate:['text','labels','facts','language','script'],revise:['instruction','scenes'],
};
const arrays=new Set(['templates','phrases','pronunciation','text','labels','facts','scenes']);
function minimize(input:Payload){
  const keys=fields[input.operation];
  const content:Record<string,string|string[]>={};
  for(const field of keys){
    const value=(input.content as Record<string,unknown>)[field];
    if(arrays.has(field)){
      if(!Array.isArray(value)||!value.every(v=>typeof v==='string'))throw new Error('INVALID_INPUT');
      content[field]=[...value];
    }else{
      if(typeof value!=='string'||(!['notes','audience','style'].includes(field)&&!value.trim()))
        throw new Error('INVALID_INPUT');
      if(count(value)>(field==='notes'?20000:2000))throw new Error('INVALID_INPUT');
      content[field]=value;
    }
  }
  return {operation:input.operation,content};
}
export type FailureCode='DAILY_QUOTA'|'TRANSIENT'|'UNKNOWN_RESULT'|'REJECTED'|'ACCESS_DENIED'|'INVALID_INPUT';
export class ProviderFailure extends Error{
  constructor(readonly code:FailureCode,readonly delayMs=0){super(code);}
}
export type Repair={invalid:string;issue:string};
type Adapter={
  kind:ProviderKind;
  enabled:()=>boolean;
  send:(input:ReturnType<typeof minimize>&{repair?:Repair})=>Promise<unknown>;
};
type State=Pointer & {mode:Mode;consent?:Consent;approvedSpeech?:boolean};
export function providerGate(read:(id:string)=>Promise<State|undefined>,adapters:Partial<Record<Channel,Adapter>>){
  return async(intent:Intent,payload:Payload,repair?:Repair)=>{
    if(!operations.includes(intent.operation)||intent.operation!==payload.operation)throw new Error('INVALID_INPUT');
    const state=await read(intent.projectId);
    if(state?.mode!=='assisted')throw new Error('MANUAL_ONLY');
    if(state.projectId!==intent.projectId||state.draftId!==intent.draftId||state.draftVersion!==intent.draftVersion)
      throw new Error('STALE_DRAFT');
    if(intent.operation==='synthesize'&&!state.approvedSpeech)throw new Error('APPROVAL_REQUIRED');
    const adapter=adapters[channel(intent.operation)];
    if(!adapter||!adapter.enabled())throw new Error('PROVIDER_DISABLED');
    const grant=state.consent;
    if(!grant||grant.provider!==adapter.kind||grant.version!==disclosureVersion||grant.operation!==intent.operation||
      grant.projectId!==state.projectId||grant.draftId!==state.draftId||grant.draftVersion!==state.draftVersion)
      throw new Error('DISCLOSURE_REQUIRED');
    const request=minimize(payload);
    if(repair&&(!['storyboard','brainstorm','translate','revise'].includes(intent.operation)||repair.invalid.length>48000||
      !/^[A-Z_]{1,64}$/.test(repair.issue)))throw new Error('INVALID_INPUT');
    try{return await adapter.send(repair?{...request,repair:{invalid:repair.invalid,issue:repair.issue}}:request);}
    catch(error){
      if(error instanceof ProviderFailure)throw error;
      throw new Error('PROVIDER_UNAVAILABLE');
    }
  };
}

// No transport, credentials, logging or generated project data in the local simulation.
export function mockAdapter():Adapter{
  return {kind:'mock',enabled:()=>true,send:async({operation})=>({operation,simulated:true})};
}
