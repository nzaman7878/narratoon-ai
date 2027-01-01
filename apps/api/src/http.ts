import {createHash,randomBytes} from 'node:crypto';
import {QueueError} from '../../../packages/storage/src/queue.js';
import express,{type Request,type Response,type ErrorRequestHandler} from 'express';
import {z} from 'zod';
import type {openStorage} from '../../../packages/storage/src/index.js';

export type Store=Awaited<ReturnType<typeof openStorage>>;
export const address='127.0.0.1';
export const port=4317;
const host=address+':'+port;
const origin='http://'+host;
export const id=z.string().regex(/^[A-Za-z0-9_-]{1,128}$/)
  .refine(value=>!/^(con|prn|aux|nul|com[0-9]|lpt[0-9])$/i.test(value));

export class Problem extends Error {
  constructor(public status:number,public code:string,public details:Record<string,unknown>={}){
    super(code);
  }
}
export function missing():never {throw new Problem(404,'UNKNOWN_RESOURCE');}

export function transport(){
  const app=express();
  app.disable('x-powered-by');
  app.disable('etag');
  app.enable('case sensitive routing');
  const sessions=new Map<string,number>();
  function issue(){
    const now=Date.now();
    for(const [key,until] of sessions) if(until<=now) sessions.delete(key);
    if(sessions.size>=256) sessions.delete(sessions.keys().next().value!);
    const value=randomBytes(32).toString('base64url');
    sessions.set(value,now+8*3600000);
    return value;
  }
  app.use((req,res,next)=>{
    res.set({'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',
      'Cross-Origin-Resource-Policy':'same-origin','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'"});
    const write=!['GET','HEAD'].includes(req.method);
    const from=req.get('Origin');
    const site=req.get('Sec-Fetch-Site');
    if(req.get('Host')!==host || (from!==undefined && from!==origin) ||
       (site && !['none','same-origin'].includes(site)) ||
       (write && (from!==origin || (sessions.get(req.get('X-Session-Token')??'')??0)<=Date.now())))
      return next(new Problem(403,'FORBIDDEN'));
    if(req.method==='POST' && !/^[A-Za-z0-9._:-]{1,128}$/.test(req.get('Idempotency-Key')??''))
      return next(new Problem(400,'IDEMPOTENCY_KEY_REQUIRED'));
    next();
  });
  app.use(express.json({limit:'2mb',inflate:false}));
  return {app,issue};
}

type Reply={status:number;body:unknown;etag?:string};
export function send(res:Response,reply:Reply){
  if(reply.etag) res.set('ETag',reply.etag);
  res.status(reply.status).json(reply.body);
}

// Share pending requests as well as completed responses. Never keep raw request bodies.
export function commands(){
  const operations=new Map<string,{hash:string;result:Promise<Reply>;done:boolean}>();
  return async(req:Request,res:Response,body:unknown,perform:()=>Promise<Reply>)=>{
    const key=req.get('Idempotency-Key')!;
    const input=JSON.stringify([req.path,req.get('If-Match'),body],(_,v)=>
      v && typeof v==='object' && !Array.isArray(v)
        ? Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
    const hash=createHash('sha256').update(input).digest('hex');
    let record=operations.get(key);
    if(record && record.hash!==hash) throw new Problem(409,'KEY_REUSED');
    if(!record){
      if(operations.size>=1024){
        const oldest=[...operations].find(([,entry])=>entry.done);
        if(!oldest) throw new Problem(503,'LOCAL_SERVICE_DOWN');
        operations.delete(oldest[0]);
      }
      record={hash,result:perform(),done:false};
      operations.set(key,record);
    }
    try{
      const reply=await record.result;
      record.done=true;
      send(res,reply);
    }catch(error){
      if(operations.get(key)===record) operations.delete(key);
      throw error;
    }
  };
}

export const errors:ErrorRequestHandler=(error,_req,res,next)=>{
  if(res.headersSent){res.destroy();return;}
  let fault=new Problem(503,'LOCAL_SERVICE_DOWN');
  if(error instanceof QueueError) fault=new Problem(error.message==='UNKNOWN_RESOURCE'?404:409,error.message);
  else if(error instanceof Problem) fault=error;
  else if(error instanceof z.ZodError) fault=new Problem(422,'INVALID_INPUT');
  else if(error instanceof URIError || error?.type==='entity.parse.failed') fault=new Problem(400,'INVALID_INPUT');
  else if(error?.status===413) fault=new Problem(413,'INPUT_TOO_LARGE');
  else if(error?.status===415) fault=new Problem(415,'INVALID_MEDIA');
  else if(error?.message==='MEDIA_UNAVAILABLE') fault=new Problem(410,'MEDIA_UNAVAILABLE');
  else if(error?.message==='DISK_FULL') fault=new Problem(507,'DISK_FULL');
  const {status,code,details}=fault;
  if(status===412){
    const current=details.current as {draftId:string;draftVersion:number};
    res.set('ETag','"'+current.draftId+':'+current.draftVersion+'"');
  }
  const retryable=status===503;
  res.status(status).json({error:{code,retryable,...details,
    message:code.replaceAll('_',' ').toLowerCase(),action:retryable?'reconnect':status===412?'reload_draft':'check_request'}});
};
