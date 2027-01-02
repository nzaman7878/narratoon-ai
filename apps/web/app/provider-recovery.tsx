'use client';

import {useState} from 'react';
import {request} from './library';

export type ProviderStatus={
  state:string;error?:string;retries:number;retryInMs:number;completed:number;attempt:number;simulation:boolean;
};
export function paused(row?:ProviderStatus){
  return row?.state==='NEEDS_REVIEW'||row?.state==='WAITING_FOR_QUOTA';
}
export function failureMessage(code?:string){
  switch(code){
    case 'ACCESS_DENIED':return 'Provider access was denied. Check worker eligibility or continue manually.';
    case 'REJECTED':return 'The provider declined this request. Review your content or continue manually.';
    case 'INVALID_INPUT':return 'The provider could not accept this request. Check the input and model settings.';
    default:return '';
  }
}
export function ProviderRecovery({row,path,disabled}:{row:ProviderStatus;path:string;disabled:boolean}){
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const waiting=paused(row);
  const seconds=Math.ceil(row.retryInMs/1000);
  const scheduled=row.state==='QUEUED'&&row.error==='TRANSIENT';
  async function retry(){
    if(busy||disabled||seconds>0)return;
    setBusy(true);setError('');
    try{
      await request(path+'/retry','POST',{},'resume-'+path.split('/').at(-1)+'-'+row.attempt);
    }catch{
      setError('Could not confirm the retry. Check the current draft and worker before trying again.');
      setBusy(false);
    }
  }
  return <section aria-label="Provider progress">
    {row.completed>0&&<p>{row.completed} scene clips completed. Verified audio can be reused.</p>}
    {scheduled&&<p role="status">Temporary interruption. Automatic retry {row.retries} of 2
      {seconds>0?' in '+seconds+' seconds.':' queued.'}</p>}
    {waiting&&<>
      <p role="alert">{row.error==='UNKNOWN_RESULT'?
        'The last request may have used quota. Retrying could use quota again.':
        row.error==='DAILY_QUOTA'?'Quota exhausted. Retry when quota is available.':
        'The service is still unavailable after two automatic retries.'}</p>
      <p>Automatic requests have stopped. Retry uses the same saved input and provider.
        Cancel to edit or continue manually.</p>
      {error&&<p role="alert">{error}</p>}
      <button className="primary" disabled={disabled||busy||seconds>0} onClick={retry}>
        {seconds>0?'Retry in '+seconds+' seconds':busy?'Resuming…':'Retry now'}</button>
      <button className="link" disabled={busy||disabled} onClick={()=>{location.hash='library';}}>Leave paused</button>
    </>}
  </section>;
}
