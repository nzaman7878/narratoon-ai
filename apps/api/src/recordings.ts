import {execFile} from 'node:child_process';
import {randomUUID,createHash} from 'node:crypto';
import {writeFile,unlink,rmdir} from 'node:fs/promises';
import {join} from 'node:path';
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
    if(!bytes.length)throw new Problem(415,'EMPTY_CLIP');
    const wav=bytes.toString('ascii',0,4)==='RIFF' && bytes.toString('ascii',8,12)==='WAVE';
    const mp3=bytes.toString('ascii',0,3)==='ID3' || (bytes[0]===255 && (bytes[1]!&0xe6)===0xe2);
    if(!wav && !mp3) throw invalid();
    if(wav && bytes.readUInt32LE(4)!==0xffffffff && bytes.readUInt32LE(4)+8>bytes.length)
      throw new Problem(415,'TRUNCATED_CLIP');
    return {bytes,format:wav?'wav':'mp3',checksum:createHash('sha256').update(bytes).digest('hex')};
  }catch(error){throw error instanceof Problem?error:invalid();}
}

// Use a seekable local source just as the worker does, including MP3 gapless padding.
async function decode(storage:Store,project:string,bytes:Buffer,format:string){
  const {dir}=storage.workspace(project,'audition',randomUUID());
  const file=join(dir,'speech.'+format);
  try{
    await writeFile(file,bytes,{flag:'wx',mode:0o600});
    return await new Promise<Buffer>((resolve,reject)=>{
    execFile(executable('ffmpeg'),['-v','error','-nostdin','-xerror','-protocol_whitelist','file',
      '-f',format,'-i',file,'-map','0:a:0','-ac','1','-ar','48000','-f','s16le','pipe:1'],
      {encoding:'buffer',timeout:30000,maxBuffer:90*96000+1024,windowsHide:true,
        env:{PATH:process.env.PATH,SystemRoot:process.env.SystemRoot}},(error,pcm)=>{
        if(error?.code==='ENOENT') return reject(new Problem(503,'LOCAL_SERVICE_DOWN'));
        if(error?.code==='ERR_CHILD_PROCESS_STDIO_MAXBUFFER' || pcm.length>90*96000)
          return reject(new Problem(415,'CLIP_TOO_LONG'));
        if(error)return reject(invalid());
        if(!pcm.some(Boolean))return reject(new Problem(415,'EMPTY_CLIP'));
        resolve(pcm);
      });
    });
  }finally{
    await unlink(file).catch(()=>{});
    await rmdir(dir).catch(()=>{});
  }
}

export function stream(req:Request,res:Response,bytes:Buffer,format:string){
  const range=req.get('Range');
  res.set({'Accept-Ranges':'bytes','Content-Type':format==='mp4'?'video/mp4':format==='wav'?'audio/wav':'audio/mpeg'});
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

export function recordings(api:express.Router,storage:Store,post:ReturnType<typeof commands>){
  const {library}=storage;
  api.post('/projects/:project/assets',express.raw({type:'multipart/form-data',limit:'32mb',inflate:false}),
    async(req,res)=>{
      const project=id.parse(req.params.project);
      const {bytes,format,checksum}=await upload(req);
      await post(req,res,{checksum,format,role:'recording'},async()=>{
        if(!await library.projects.open(project)) return missing();
        const pcm=await decode(storage,project,bytes,format);
        const durationMs=Math.ceil(pcm.length/96);
        const assetId=randomUUID();
        await library.assets.store(project,'originals/'+assetId,bytes,{
          _id:assetId,type:'recording',source:'local',rights:'creator-supplied',version:'1',
          inputHash:checksum,durationMs,sampleCount:pcm.length/2,format,retention:'original',
        });
        return {status:201,body:{assetId,checksum,durationMs,format}};
      });
    });
  api.get('/projects/:project/assets/:asset/audition',async(req,res)=>{
    const project=id.parse(req.params.project),asset=id.parse(req.params.asset);
    if(!await library.projects.open(project))return missing();
    if((await library.assets.get(project,asset))?.type!=='recording')return missing();
    const bytes=await library.assets.read(project,asset);
    const pcm=await decode(storage,project,bytes,bytes.toString('ascii',0,4)==='RIFF'?'wav':'mp3');
    const header=Buffer.alloc(44);
    header.write('RIFF');header.writeUInt32LE(pcm.length+36,4);header.write('WAVEfmt ',8);
    header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(1,22);
    header.writeUInt32LE(48000,24);header.writeUInt32LE(96000,28);
    header.writeUInt16LE(2,32);header.writeUInt16LE(16,34);
    header.write('data',36);header.writeUInt32LE(pcm.length,40);
    stream(req,res,Buffer.concat([header,pcm]),'wav');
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
