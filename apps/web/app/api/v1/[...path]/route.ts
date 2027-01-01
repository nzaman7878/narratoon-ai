import type {NextRequest} from 'next/server';

const local='127.0.0.1:4318';
const service='http://127.0.0.1:4317';
async function proxy(req:NextRequest){
  const source=req.headers.get('origin');
  const site=req.headers.get('sec-fetch-site');
  if(req.headers.get('host')!==local || (source!==null && source!=='http://'+local) ||
    (req.method!=='GET' && !source) || (site && !['none','same-origin'].includes(site)))
    return new Response(null,{status:403});
  const headers=new Headers({origin:service});
  for(const key of ['content-type','x-session-token','if-match','idempotency-key','range']){
    const value=req.headers.get(key);
    if(value) headers.set(key,value);
  }
  try{
    const response=await fetch(service+req.nextUrl.pathname+req.nextUrl.search,{
      method:req.method,headers,body:req.body,duplex:'half',cache:'no-store',redirect:'error',signal:req.signal,
    } as RequestInit);
    const out=new Headers({'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',
      'Cross-Origin-Resource-Policy':'same-origin'});
    for(const key of ['content-type','content-disposition','content-range','content-length','accept-ranges','etag']){
      const value=response.headers.get(key);
      if(value) out.set(key,value);
    }
    return new Response(response.body,{status:response.status,headers:out});
  }catch{return Response.json({error:{code:'LOCAL_SERVICE_DOWN'}},{status:503});}
}
export {proxy as GET,proxy as POST,proxy as PUT,proxy as PATCH,proxy as DELETE};
