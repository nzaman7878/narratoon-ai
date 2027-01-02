import {setTimeout as wait} from 'node:timers/promises';
import {ProviderFailure,type Repair} from '../../../packages/providers/src/policy.js';
import type {Claim} from '../../../packages/storage/src/queue.js';
import type {openStorage} from '../../../packages/storage/src/index.js';

type Store=Awaited<ReturnType<typeof openStorage>>;
export async function beginRequest(store:Store,claim:Claim,key:string,signal:AbortSignal,repair?:Repair){
  signal.throwIfAborted();
  const task=claim.planning!;
  const same=task.request===key;
  if(same&&claim.interrupted)throw new ProviderFailure('UNKNOWN_RESULT');
  await store.jobs.beginRequest(claim,key,repair);

  // Only local simulations can inject failures. Do this at the first uncached
  // request following the two completed scenes, or at the single text/sample request.
  if(task.consent.provider==='mock'&&(task.consent.operation!=='synthesize'||key==='scene-3')){
    const flags=new Set(process.argv.slice(2).map(flag=>task.consent.operation==='synthesize'?
      flag.replace(/^--simulate-speech=/,'--simulate-provider='):flag));
    if(flags.has('--simulate-provider=late'))await wait(10000,undefined,{signal});
    if(flags.has('--simulate-provider=rejected'))throw new ProviderFailure('REJECTED');
    if(!task.manualRetries){
      if(flags.has('--simulate-provider=daily'))throw new ProviderFailure('DAILY_QUOTA');
      if(flags.has('--simulate-provider=unknown'))throw new ProviderFailure('UNKNOWN_RESULT');
      if(flags.has('--simulate-provider=outage'))throw new ProviderFailure('TRANSIENT');
      if(flags.has('--simulate-provider=rate')&&(!same||!claim.retries))throw new ProviderFailure('TRANSIENT',5000);
    }
  }
  signal.throwIfAborted();
  if(!await store.jobs.heartbeat(claim))throw new Error('CLAIM_LOST');
}
