import {execFile} from 'node:child_process';
import {randomUUID,createHash} from 'node:crypto';
import express,{type Request,type Response} from 'express';
import {executable} from '../../worker/src/media-tools.js';
import {Problem,id,missing,type Store, type commands} from './http.js';

const invalid=()=>new Problem(415,'INVALID_MEDIA');
async function upload(req:Request){
  if(!Buffer.isBuffer(req.body)) throw invalid();
  try{
    const form=await new globalThis.Response(Uint8Array.from(req.body),{headers:{'content-type':req.get('Content-Type')!}}).formData();
    const file=form.get('file'), role=form.get('role');
    if(!(file instanceof File) || role!=='recording' || [...form.keys()].length!==2) throw invalid();
    const bytes=Buffer.from(await file.arrayBuffer());
    const wav=bytes.toString('ascii',0,4)==='RIFF' && bytes.toString('ascii',8,12)==='WAVE';
    const mp3=bytes.toString('ascii',0,3)==='ID3' || (bytes[0]===255 && (bytes[1]!&0xe6)===0xe2);
    if(!wav && !mp3) throw invalid();
    return {bytes,format:wav?'wav':'mp3',checksum:createHash('sha256').update(bytes).digest('hex')};
  }catch{throw invalid();}
}

function measure(bytes:Buffer,format:string){
  return new Promise<number>((resolve,reject)=>{
    const child=execFile(executable('ffmpeg'),['-v','error','-xerror','-protocol_whitelist','pipe',
      '-f',format,'-i','pipe:0','-map','0:a:0','-ac','1','-ar','48000','-f','s16le','pipe:1'],
      {encoding:'buffer',timeout:30000,maxBuffer:90*96000+1024,windowsHide:true,
        env:{PATH:process.env.PATH,SystemRoot:process.env.SystemRoot}},(error,pcm)=>{
        if(error?.code==='ENOENT') return reject(new Problem(503,'LOCAL_SERVICE_DOWN'));
        if(error || !pcm.some(Boolean) || pcm.length>90*96000) return reject(invalid());
        resolve(Math.ceil(pcm.length/96));
      });
    child.stdin?.on('error',()=>reject(invalid()));
    child.stdin?.end(bytes);
  });
}

function stream(req:Request,res:Response,bytes:Buffer,format:string){
  const range=req.get('Range');
  res.set({'Accept-Ranges':'bytes','Content-Type':format==='wav'?'audio/wav':'audio/mpeg'});
  if(!range){res.send(bytes);return;}
  const m=/^bytes=(\d*)-(\d*)$/.exec(range);
  if(!m || (!m[1] && !m[2])){
    res.status(416).set('Content-Range','bytes */'+bytes.length).end();
    return;
  }
  const start=m[1]?Number(m[1]):Math.max(0,bytes.length-Number(m[2]));
  const end=m[1] && m[2]?Math.min(Number(m[2]),bytes.length-1):bytes.length-1;
  if(start>end || start>=bytes.length){
    res.status(416).set('Content-Range','bytes */'+bytes.length).end();
    return;
  }
  res.status(206).set('Content-Range','bytes '+start+'-'+end+'/'+bytes.length).send(bytes.subarray(start,end+1));
}

export function recordings(api:express.Router,{library}:Store,post:ReturnType<typeof commands>){
  api.post('/projects/:project/assets',express.raw({type:'multipart/form-data',limit:'32mb',inflate:false}),
    async(req,res)=>{
      const project=id.parse(req.params.project);
      const {bytes,format,checksum}=await upload(req);
      await post(req,res,{checksum,format,role:'recording'},async()=>{
        if(!await library.projects.open(project)) return missing();
        const durationMs=await measure(bytes,format);
        const assetId=randomUUID();
        await library.assets.store(project,'originals/'+assetId,bytes,{
          _id:assetId,type:'recording',source:'local',rights:'creator-supplied',version:'1',
          inputHash:checksum,durationMs,retention:'original',
        });
        return {status:201,body:{assetId,checksum,durationMs}};
      });
    });
  api.get('/projects/:project/assets/:asset',async(req,res)=>{
    const project=id.parse(req.params.project),asset=id.parse(req.params.asset);
    if(!await library.projects.open(project)) return missing();
    const record=await library.assets.get(project,asset);
    if(record?.type!=='recording') return missing();
    const bytes=await library.assets.read(project,asset);
    stream(req,res,bytes,bytes.toString('ascii',0,4)==='RIFF'?'wav':'mp3');
  });
}
