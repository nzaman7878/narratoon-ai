import {createHash,randomUUID} from 'node:crypto';
import {closeSync,constants,fstatSync,fsyncSync,linkSync,lstatSync,mkdirSync,openSync,
  readFileSync,realpathSync,rmSync,statfsSync,unlinkSync,writeFileSync} from 'node:fs';
import {join,parse,relative,resolve,sep} from 'node:path';

const reserved=/^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\.|$)/i;
export function opaque(id:string){
  if(typeof id!=='string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(id) || reserved.test(id))
    throw new Error('INVALID_ID');
  return id;
}

function parts(path:string){
  if(typeof path!=='string') throw new Error('INVALID_PATH');
  const names=path.split('/');
  if(!names.every(n=>/^[a-zA-Z0-9_-]+(\.[a-zA-Z0-9_-]+)*$/.test(n) && n.length<=160 && !reserved.test(n)))
    throw new Error('INVALID_PATH');
  const valid=/^(originals\/[^/]+|revisions\/[^/]+\/(manifests\/[^/]+|masters\/[^/]+\.mp4)|cache\/[^/]+\/[a-f0-9]{64}\/[^/]+|work\/[^/]+\/[^/]+\/[^/]+)$/;
  if(!valid.test(path)) throw new Error('INVALID_PATH');
  return names;
}

function directory(path:string,create:boolean){
  if(create){
    try { mkdirSync(path,{mode:0o700}); }
    catch(error){ if((error as NodeJS.ErrnoException).code!=='EEXIST') throw error; }
  }
  const stat=lstatSync(path);
  if(stat.isSymbolicLink() || !stat.isDirectory() || relative(path,realpathSync.native(path))!=='')
    throw new Error('UNSAFE_DIRECTORY');
}

export function privateMedia(root:string){
  const base=resolve(root);
  const volume=parse(base).root;
  if(!root.trim() || base===volume || base===process.cwd() || base.startsWith('\\\\') ||
    /(^|[\\/])public([\\/]|$)/i.test(base)) throw new Error('PRIVATE_ROOT_REQUIRED');
  let cursor=volume;
  for(const part of base.slice(volume.length).split(sep)){
    cursor=join(cursor,part);
    directory(cursor,true);
  }
  function locate(projectId:string,path:string,create=false){
    const names=parts(path);
    const file=names.pop()!;
    let parent=base;
    directory(base,false);
    for(const name of ['projects',opaque(projectId),...names]){
      parent=join(parent,name);
      directory(parent,create);
    }
    return join(parent,file);
  }

  function read(projectId:string,path:string,checksum:string){
    try {
      const target=locate(projectId,path);
      const stat=lstatSync(target);
      if(!stat.isFile() || stat.nlink!==1 || relative(target,realpathSync.native(target))!=='')
        throw new Error();
      const fd=openSync(target,constants.O_RDONLY | (constants.O_NOFOLLOW??0));
      try {
        const current=fstatSync(fd);
        if(current.dev!==stat.dev || current.ino!==stat.ino || current.nlink!==1) throw new Error();
        const bytes=readFileSync(fd);
        if(createHash('sha256').update(bytes).digest('hex')!==checksum) throw new Error();
        return bytes;
      } finally {closeSync(fd);}
    } catch {throw new Error('MEDIA_UNAVAILABLE');}
  }

  function put(projectId:string,path:string,bytes:Buffer){
    try {
      const target=locate(projectId,path,true);
      const temporary=target+'.'+randomUUID()+'.tmp';
      const fd=openSync(temporary,'wx',0o600);
      try {
        try {writeFileSync(fd,bytes);fsyncSync(fd);} finally {closeSync(fd);}
        // Publish without overwriting a previous file, even with concurrent writers.
        linkSync(temporary,target);
      } finally {unlinkSync(temporary);}
      const checksum=createHash('sha256').update(bytes).digest('hex');
      read(projectId,path,checksum);
      return {relativePath:path,checksum,bytes:bytes.length};
    } catch(error) {
      if((error as NodeJS.ErrnoException).code==='ENOSPC') throw new Error('DISK_FULL');
      throw new Error('MEDIA_WRITE_FAILED');
    }
  }

  function readiness(){
    directory(base,false);
    const temp=join(base,'.probe-'+randomUUID());
    writeFileSync(temp,'ok',{flag:'wx',mode:0o600});
    try{
      linkSync(temp,temp+'.link');
      unlinkSync(temp+'.link');
    } finally {unlinkSync(temp);}
    const disk=statfsSync(base);
    return disk.bavail*disk.bsize;
  }
  function workspace(projectId:string,jobId:string,owner:string){
    const work='work/'+opaque(jobId)+'/'+opaque(owner);
    const dir=resolve(locate(projectId,work+'/entry',true),'..');
    const cache=join(base,'projects',projectId,'cache');
    directory(cache,true);
    const segments=join(cache,'segments');
    directory(segments,true);
    return {dir,work,cache:segments};
  }
  function removeProject(id:string){
    if(!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(id))
      throw new Error('UNSAFE_PROJECT');
    directory(base,false);
    const parent=join(base,'projects');
    const target=resolve(parent,id);
    if(relative(parent,target)!==id) throw new Error('UNSAFE_PROJECT');
    try{
      directory(parent,false);
      directory(target,false);
    }catch(error){
      if((error as NodeJS.ErrnoException).code==='ENOENT') return;
      throw error;
    }
    // Only generated project folders. Never resolve an asset path supplied by the client.
    rmSync(target,{recursive:true,maxRetries:2});
  }
  return {read,put,readiness,workspace,removeProject};
}
