import {createHash,randomUUID} from 'node:crypto';
import {constants,createReadStream,createWriteStream,lstatSync,readdirSync,unlinkSync} from 'node:fs';
import {open,link,type FileHandle} from 'node:fs/promises';
import {join} from 'node:path';
import {pipeline} from 'node:stream/promises';
import {Transform,type Readable} from 'node:stream';
import {opaque,type privateMedia} from './media.js';

export type Row={_id:string;[key:string]:any};
export const groups=['assets','drafts','revisions','renders','exports'] as const;
export type Snapshot={project:Row}&Record<typeof groups[number],Row[]>;
export type Stage=(name:string)=>void;
const digest=(data:Buffer)=>createHash('sha256').update(data).digest('hex');
const magic='NARRA01\n';
const maxHeader=32*1024**2,maxBlob=512*1024**2;
export function invalid():never{throw new Error('INVALID_BACKUP');}
async function take(handle:FileHandle,size:number){
  if(!Number.isSafeInteger(size)||size<=0||size>maxBlob)invalid();
  const bytes=Buffer.alloc(size);
  let offset=0;
  while(offset<size){
    const {bytesRead}=await handle.read(bytes,offset,size-offset,null);
    if(!bytesRead)invalid();
    offset+=bytesRead;
  }
  return bytes;
}

// A length-prefixed inventory followed by ordered blobs. No archive path is extracted.
export function archive(media:ReturnType<typeof privateMedia>){
  function file(id:string,partial=false){
    return join(media.backupDirectory(),opaque(id)+(partial?'.partial':'.narratoon'));
  }
  function info(id:string,partial=false){
    const stat=lstatSync(file(id,partial));
    if(!stat.isFile()||stat.nlink!==1)invalid();
    return {id,bytes:stat.size,createdAt:stat.mtime};
  }
  async function read(id:string,consume?:(asset:Row,bytes:Buffer)=>Promise<void>,partial=false){
    const {bytes:size}=info(id,partial);
    const handle=await open(file(id,partial),constants.O_RDONLY|(constants.O_NOFOLLOW??0));
    try{
      const header=await take(handle,76);
      if(header.toString('utf8',0,8)!==magic)invalid();
      const length=header.readUInt32BE(8);
      if(length>maxHeader||length+76>size)invalid();
      const data=await take(handle,length);
      if(digest(data)!==header.toString('ascii',12))invalid();
      const snapshot:Snapshot=JSON.parse(data.toString('utf8'),(key,value)=>{
        if(['__proto__','constructor','prototype'].includes(key)||key.startsWith('$')||key.includes('\0'))invalid();
        return value;
      });
      if(!snapshot.project||snapshot.project.schemaVersion!==1||typeof snapshot.project.title!=='string'||
        !snapshot.project.title.trim()||snapshot.project.title.length>200)invalid();
      for(const group of groups){
        if(!Array.isArray(snapshot[group]))invalid();
        const ids=new Set<string>();
        for(const row of snapshot[group]){
          if(row.schemaVersion!==1||ids.has(opaque(row._id)))invalid();
          ids.add(row._id);
        }
      }
      let end=76+length;
      for(const asset of snapshot.assets){
        if(!['recording','manifest','master','checkpoint'].includes(asset.type)||
          !Number.isSafeInteger(asset.bytes)||asset.bytes<1||asset.bytes>maxBlob)invalid();
        end+=asset.bytes;
      }
      if(end!==size)invalid();
      for(const asset of snapshot.assets){
        const bytes=await take(handle,asset.bytes);
        if(digest(bytes)!==asset.checksum)invalid();
        if(consume)await consume(asset,bytes);
      }
      return snapshot;
    }finally{await handle.close();}
  }
  async function create(snapshot:Snapshot,load:(row:Row)=>Buffer,stage:Stage){
    const data=Buffer.from(JSON.stringify(snapshot));
    if(data.length>maxHeader||snapshot.assets.some(a=>a.bytes>maxBlob))throw new Error('BACKUP_LIMIT');
    const header=Buffer.alloc(76);
    header.write(magic);header.writeUInt32BE(data.length,8);header.write(digest(data),12);
    const required=76+data.length+snapshot.assets.reduce((sum,a)=>sum+a.bytes,0);
    if(required>media.capacity().freeBytes)throw new Error('DISK_FULL');
    const temp=randomUUID(),id=randomUUID();
    const handle=await open(file(temp,true),'wx',0o600);
    try{
      try{
        await handle.writeFile(header);await handle.writeFile(data);
        for(const asset of snapshot.assets)await handle.writeFile(load(asset));
        await handle.sync();
      }finally{await handle.close();}
      stage('Verifying backup');
      await read(temp,undefined,true);
      await link(file(temp,true),file(id));
    }finally{unlinkSync(file(temp,true));}
    return info(id);
  }
  async function upload(input:Readable){
    const id=randomUUID();
    let size=0;
    const allowance=Math.max(0,media.capacity().freeBytes-16*1024**2);
    try{
      const limit=new Transform({transform(chunk:Buffer,_encoding,done){
        size+=chunk.length;
        if(size>allowance)done(new Error('DISK_FULL'));
        else done(null,chunk);
      }});
      await pipeline(input,limit,createWriteStream(file(id,true),{flags:'wx',mode:0o600}));
      const snapshot=await read(id,undefined,true);
      await link(file(id,true),file(id));
      unlinkSync(file(id,true));
      return {id,snapshot};
    }catch(error){
      try{unlinkSync(file(id,true));}catch{/* No completed archive. */}
      throw error;
    }
  }
  function list(){
    return readdirSync(media.backupDirectory()).filter(name=>/^[a-f0-9-]{36}\.narratoon$/.test(name))
      .flatMap(name=>{try{return [info(name.split('.')[0]!)];}catch{return [];}})
      .sort((a,b)=>b.createdAt.getTime()-a.createdAt.getTime());
  }
  return {create,read,upload,list,download(id:string){
    const meta=info(id);
    return {...meta,stream:createReadStream(file(id))};
  }};
}
