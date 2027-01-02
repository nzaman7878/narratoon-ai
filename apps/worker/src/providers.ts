import {createHash} from 'node:crypto';
import type {Preset} from '../../../packages/storage/src/provider-status.js';
import {existsSync,readFileSync} from 'node:fs';
import {parseEnv} from 'node:util';
import {eligible,providerGate,type Channel,type Decision,type Consent} from '../../../packages/providers/src/policy.js';
import type {openStorage} from '../../../packages/storage/src/index.js';

type Store=Awaited<ReturnType<typeof openStorage>>;
type Adapters=Parameters<typeof providerGate>[1];
export type Send=NonNullable<Adapters[Channel]>['send'];
type Factory=(model:string,credential:string)=>Send;

// Only the worker can bind a configured model. Decisions from a previous run are history,
// never authority to start spending quota with a possibly changed project or credential.
export async function workerProviders(store:Store,owner:string,factories:Partial<Record<Channel,Factory>>={}){
  const flags=new Set(process.argv.slice(2));
  const channels={text:false,speech:false};
  const adapters:Adapters={};
  const voices:Preset[]=[];
  let speechModel='';
  if(flags.has('--verified-unbilled')){
    const local:ReturnType<typeof parseEnv>=existsSync('.env')?parseEnv(readFileSync('.env','utf8')):{};
    const setting=(name:string)=>(process.env[name]??local[name]??'').trim();
    const credential=setting('GEMINI_API_KEY');
    for(const channel of ['text','speech'] as const){
      if(!flags.has('--verified-free-'+channel)||!credential)continue;
      const name=channel==='text'?'GEMINI_TEXT_MODEL':'GEMINI_TTS_MODEL';
      const model=setting(name);
      if(!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(model)||model===credential)continue;
      const decision:Decision={model,checkedAt:new Date().toISOString(),access:true,
        unbilled:true,freeInput:true,freeOutput:true};
      await store.providerStatus.record(channel,decision);
      channels[channel]=eligible(model,decision);
      const factory=factories[channel];
      if(!channels[channel]||!factory)continue;
      if(channel==='speech'){
        speechModel=model;
        for(const flag of flags){
          const match=/^--listened=(english|hindi|hinglish):([A-Za-z]{2,32})$/.exec(flag);
          if(!match||match[2]===credential||match[2]===model)continue;
          const id=createHash('sha256').update(model+'|'+flag).digest('hex');
          voices.push({id,language:match[1]!,name:match[2]!});
        }
      }
      const send=factory(model,credential);
      adapters[channel]={kind:'gemini',enabled:()=>channels[channel]&&eligible(model,decision),
        async send(input){
          try{return await send(input);}
          catch(error){
            if(['ACCESS_DENIED','ELIGIBILITY_UNKNOWN'].includes((error as Error)?.message)){
              channels[channel]=false;
              decision.access=false;
              await store.providerStatus.record(channel,decision);
              await store.providerStatus.announce(owner,channels,voices);
            }
            throw error;
          }
        }};
    }
  }
  const publish=()=>store.providerStatus.announce(owner,channels,voices);
  await publish().catch(()=>{});
  const heartbeat=setInterval(()=>void publish().catch(()=>{}),10000);
  return {
    voice(id:string){
      const preset=voices.find(v=>v.id===id);
      return channels.speech&&preset?{...preset,model:speechModel}:undefined;
    },
    // Construct one dispatcher per accepted action. Reload the persisted mode at the send boundary.
    action(consent:Consent,approvedRevisionId?:string,simulation?:Send,speechJob?:string){
      let used=false;
      return providerGate(async projectId=>{
        if(used)return;
        used=true;
        const opened=await store.library.projects.open(projectId);
        if(!opened)return;
        const {project,draft}=opened;
        if(speechJob&&project.activeJobId!==speechJob)return;
        const approval=speechJob?(await store.library.jobs.get(projectId,speechJob))?.draftRef?.planning:undefined;
        return {projectId,draftId:project.draftId,draftVersion:project.draftVersion,
          mode:draft.mode==='assisted'?'assisted':'manual',consent,
          approvedSpeech:approval?.approved===true&&approval.consent.draftId===project.draftId&&
            approval.consent.operation==='synthesize'||!!approvedRevisionId&&project.approvedRevisionId===approvedRevisionId};
      },simulation&&consent.provider==='mock'?
        {[speechJob?'speech':'text']:{kind:'mock',enabled:()=>true,send:simulation}}:adapters);
    },
    async stop(){
      clearInterval(heartbeat);
      channels.text=channels.speech=false;
      await store.providerStatus.clear(owner).catch(()=>{});
    },
  };
}
