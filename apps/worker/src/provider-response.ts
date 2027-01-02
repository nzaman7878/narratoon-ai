import {ProviderFailure} from '../../../packages/providers/src/policy.js';

function delay(header:string|null){
  if(!header)return 0;
  const ms=/^\d+(?:\.\d+)?$/.test(header)?Number(header)*1000:Date.parse(header)-Date.now();
  return Number.isFinite(ms)?Math.max(0,Math.ceil(ms)):0;
}

// Reduce upstream errors to a category and a duration before leaving the adapter.
export async function providerResponse(url:string,options:RequestInit){
  let response:Response;
  try{response=await fetch(url,options);}
  catch(error){
    const code=(error as {cause?:{code?:string}})?.cause?.code;
    if(code&&['EAI_AGAIN','ECONNREFUSED','ENETUNREACH','UND_ERR_CONNECT_TIMEOUT'].includes(code))
      throw new ProviderFailure('TRANSIENT');
    // The request may already have reached the provider.
    throw new ProviderFailure('UNKNOWN_RESULT');
  }
  const status=response.status;
  if([401,403,404].includes(status))throw new ProviderFailure('ACCESS_DENIED');
  const body=await response.json().catch(()=>undefined);
  if(!response.ok){
    if(status===400&&Array.isArray(body?.error?.details)&&body.error.details.some((d:{reason?:string})=>
      d?.reason==='API_KEY_INVALID'||d?.reason==='API_KEY_EXPIRED'))throw new ProviderFailure('ACCESS_DENIED');
    let wait=delay(response.headers.get('retry-after'));
    const details=body?.error?.details;
    const limits:string[]=[];
    if(Array.isArray(details))for(const detail of details){
      const value=detail?.retryDelay;
      if(typeof value==='string'&&/^\d+(?:\.\d+)?s$/.test(value))wait=Math.max(wait,delay(value.slice(0,-1)));
      if(Array.isArray(detail?.violations))for(const item of detail.violations){
        limits.push(String(item?.quotaId),String(item?.quotaMetric),String(item?.description));
      }
    }
    const reason=[...limits,String(body?.error?.message)].join(' ');
    if(/(?:safety|prohibited content|blocked by policy)/i.test(reason))throw new ProviderFailure('REJECTED');
    if(status===429){
      const daily=/per[\s_-]*day|daily|\b[rt]pd\b/i.test(reason);
      // Unspecified exhaustion without a short-window signal requires an explicit retry.
      if(daily||(!wait&&!/per[\s_-]*(?:minute|second)|\b[rt]pm\b/i.test(reason)))
        throw new ProviderFailure('DAILY_QUOTA',wait);
    }
    if([408,429,500,502,503,504].includes(status))throw new ProviderFailure('TRANSIENT',wait);
    throw new ProviderFailure('INVALID_INPUT');
  }
  if(!body)throw new ProviderFailure('UNKNOWN_RESULT');
  const finish=body?.candidates?.[0]?.finishReason;
  if(body?.promptFeedback?.blockReason||['SAFETY','RECITATION','BLOCKLIST','PROHIBITED_CONTENT','SPII','IMAGE_SAFETY'].includes(finish))
    throw new ProviderFailure('REJECTED');
  return body;
}
