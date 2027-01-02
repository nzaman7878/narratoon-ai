import type {Router} from 'express';
import {z} from 'zod';
import {disclosureVersion,mockAdapter,providerGate,type Consent,type Intent} from '../../../packages/providers/src/policy.js';
import {id,missing,Problem,type commands,type Store} from './http.js';

const action=z.strictObject({
  projectId:id,draftId:id,draftVersion:z.int().positive(),operation:z.enum(['storyboard','sample']),
  version:z.literal(disclosureVersion),provider:z.literal('mock'),
});
export function providerRoutes(api:Router,store:Store,post:ReturnType<typeof commands>){
  const mock=process.argv.includes('--mock-providers');
  async function status(){
    const eligible=await store.providerStatus.summary().catch(()=>({text:false,speech:false}));
    const voices=mock?['english','hindi','hinglish'].map(language=>({language,name:'Local demo',id:'demo-'+language})):
      await store.providerStatus.voices().catch(()=>[]);
    return {manual:true,mock,remotePlanning:!mock&&eligible.text,remoteSpeech:!mock&&eligible.speech&&!!voices.length,eligible,voices};
  }
  api.get('/provider-status',async(_req,res)=>res.json({disclosureVersion,adapters:await status()}));

  // A single action owns the consent. There is no browser-supplied prompt or remote transport.
  api.post('/projects/:project/provider-actions',async(req,res)=>{
    const input=action.parse(req.body);
    if(input.projectId!==id.parse(req.params.project))return missing();
    if(!mock)throw new Problem(409,'PROVIDER_DISABLED');
    await post(req,res,input,async()=>{
      const opened=await store.library.projects.open(input.projectId);
      if(!opened)return missing();
      const {draft,project}=opened;
      const pointer={projectId:project._id,draftId:project.draftId,draftVersion:project.draftVersion};
      if(input.draftId!==pointer.draftId||input.draftVersion!==pointer.draftVersion)
        throw new Problem(409,'STALE_DRAFT');
      if(draft.mode!=='assisted')throw new Problem(409,'MANUAL_ONLY');
      const consent:Consent=input;
      const intent:Intent={...pointer,operation:input.operation};
      const gate=providerGate(async key=>{
        const current=await store.library.projects.open(key);
        if(!current)return;
        return {projectId:key,draftId:current.project.draftId,draftVersion:current.project.draftVersion,
          mode:current.draft.mode==='assisted'?'assisted':'manual',consent};
      },{text:mockAdapter(),speech:mockAdapter()});
      const {objective,audience,language,captionScript}=draft.plan;
      try{
        const result=input.operation==='sample'?
          await gate(intent,{operation:'sample',content:{sentence:'Your router sends the request to a server.',voice:'Mock A'}}):
          await gate(intent,{operation:'storyboard',content:{topic:objective??'',notes:draft.notes??'',
            audience:audience??'',language:language??'',script:captionScript??'',templates:[]}});
        return {status:200,body:result};
      }catch(error){
        if(error instanceof Error&&error.message==='INVALID_INPUT')throw new Problem(422,'INVALID_INPUT');
        throw new Problem(409,'PROVIDER_DISABLED');
      }
    });
  });
  return status;
}
