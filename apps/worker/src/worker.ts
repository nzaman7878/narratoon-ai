import {randomUUID} from 'node:crypto';
import {setTimeout as wait} from 'node:timers/promises';
import {openStorage,StartupError} from '../../../packages/storage/src/index.js';
import {QueueError,type Claim} from '../../../packages/storage/src/queue.js';
import {ProviderFailure} from '../../../packages/providers/src/policy.js';
import {geminiSpeech,narrate} from './narration.js';
import {geminiText} from './text.js';
import {reviseJob} from './revisions.js';
import {planJob} from './planning.js';
import {workerProviders} from './providers.js';
import {execute,PipelineError} from './pipeline.js';

type Store=Awaited<ReturnType<typeof openStorage>>;
const workerId=randomUUID();
let stopping=false;
let running:AbortController|undefined;
function stop(){
  stopping=true;
  running?.abort();
}
process.once('SIGINT',stop);
process.once('SIGTERM',stop);

async function processClaim(store:Store,claim:Claim,providers:Awaited<ReturnType<typeof workerProviders>>,stopAfter?:string){
  const controller=new AbortController();
  running=controller;
  const beat=setInterval(async()=>{
    try{
      if(!await store.jobs.heartbeat(claim)) controller.abort();
    }catch{controller.abort();}
  },10000);
  try{
    if(claim.planning){
      if(claim.planning.voiceId)await narrate(store,claim,providers,controller.signal);
      else if(claim.planning.consent.operation==='revise')await reviseJob(store,claim,providers,controller.signal);
      else await planJob(store,claim,providers,controller.signal);
      return;
    }
    await execute(store,claim,controller.signal,stage=>{
      console.log('Checkpoint saved',stage);
      if(stage===stopAfter) stop();
      controller.signal.throwIfAborted();
    });
    console.log('Validated render published to the local project.');
  }catch(error){
    if(controller.signal.aborted || error instanceof QueueError) return;
    if(claim.planning&&error instanceof ProviderFailure){
      await store.jobs.providerFailure(claim,error.code,error.delayMs);
      return;
    }
    const transient=!claim.planning&&['ECONNRESET','ETIMEDOUT','EAI_AGAIN'].includes((error as NodeJS.ErrnoException)?.code??'');
    const failure=error instanceof PipelineError?error:new PipelineError(transient?'TRANSIENT':'FAILED');
    const recovery=(error as NodeJS.ErrnoException)?.code==='ENOSPC'?{code:'STORAGE' as const}:failure.recovery;
    await store.jobs.pause(claim,failure.reason,failure.delay,recovery);
    console.log('Job stopped',failure.reason);
  }finally{
    clearInterval(beat);
    running=undefined;
  }
}

async function main(){
  const once=process.argv.includes('--once');
  const stage=process.argv.find(arg=>arg.startsWith('--stop-after='))?.slice(13);
  if(stage!==undefined && !['PREPARING','CREATING_NARRATION','ALIGNING','RENDERING','VALIDATING'].includes(stage))
    throw new Error('INVALID_STAGE');
  const store=await openStorage();
  let providers:Awaited<ReturnType<typeof workerProviders>>|undefined;
  try{
    providers=await workerProviders(store,workerId,{text:geminiText,speech:geminiSpeech});
    console.log('Local generation worker ready.');
    while(!stopping){
      try{
        const claim=await store.jobs.claim(workerId);
        if(claim && !stopping) await processClaim(store,claim,providers,stage);
        if(once) break;
        if(!claim) await wait(1500);
      }catch{
        if(once) throw new Error('QUEUE_UNAVAILABLE');
        console.error('Local queue unavailable. Retrying connection.');
        await wait(5000);
      }
    }
  }finally{await providers?.stop();await store.close();}
}
main().catch(error=>{
  console.error(error instanceof StartupError?error.message:'Worker stopped. Check local storage and worker options.');
  process.exitCode=1;
});
