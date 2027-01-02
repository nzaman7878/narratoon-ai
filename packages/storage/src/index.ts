import {existsSync,readFileSync} from 'node:fs';
import {isAbsolute,relative,resolve,sep} from 'node:path';
import {parseEnv} from 'node:util';
import {createConnection} from 'mongoose';
import {providerStatus} from './provider-status.js';
import {maintenance} from './maintenance.js';
import {deletions} from './deletion.js';
import {queue} from './queue.js';
import {models} from './models.js';
import {privateMedia} from './media.js';
import {repositories} from './repositories.js';

const repairs={
  CONFIG:'Check local storage settings. Use a loopback MongoDB database and a private media folder.',
  DATABASE:'Start the local MongoDB service and check database access.',
  INDEXES:'Check collection and index permissions or conflicting indexes. Existing indexes are preserved.',
  ROOT:'Restore the configured media folder for this library or use a separate database.',
  MEDIA:'Choose a writable private directory with hard link support and no symbolic links.',
};
export class StartupError extends Error {
  constructor(public readonly code:keyof typeof repairs){super(repairs[code]);}
}

function settings(){
  const example=parseEnv(readFileSync('.env.example','utf8'));
  const local:ReturnType<typeof parseEnv>=existsSync('.env')?parseEnv(readFileSync('.env','utf8')):{};
  const setting=(name:string)=>process.env[name]??local[name]??example[name]??'';
  const uri=setting('MONGODB_URI');
  const root=setting('MEDIA_ROOT');
  // Single local endpoint only. Do not accept seed lists, SRV discovery or proxy options.
  const allowed=/^mongodb:\/\/(?:[^\s@/?#\\,]+@)?(127\.0\.0\.1|localhost|\[::1\])(?::\d{1,5})?\/[A-Za-z0-9_-]+(?:\?authSource=[A-Za-z0-9_-]+)?$/i;
  if(!allowed.test(uri) || !root.trim()) throw new StartupError('CONFIG');
  const path=resolve(root);
  const rel=relative(process.cwd(),path);
  if(!isAbsolute(rel) && rel!=='..' && !rel.startsWith('..'+sep) &&
    !['media','data','private'].includes(rel.split(sep)[0]!.toLowerCase())) throw new StartupError('CONFIG');
  return {uri:uri.replace(/localhost(?=(:[0-9]+)?\/)/i,'127.0.0.1'),path};
}

export async function openStorage(){
  const db=createConnection();
  db.on('error',()=>{ /* Driver errors may contain credentials. Report only the failed stage. */ });
  let stage:keyof typeof repairs='CONFIG';
  try{
    const {uri,path}=settings();
    stage='DATABASE';
    await db.openUri(uri,{directConnection:true,serverSelectionTimeoutMS:4000,connectTimeoutMS:4000,
      autoIndex:false,autoCreate:false,bufferCommands:false,maxPoolSize:5});
    await db.db!.command({ping:1});
    stage='INDEXES';
    const tables=models(db);
    for(const table of Object.values(tables)){
      await table.createCollection();
      await table.createIndexes();
    }
    stage='ROOT';
    const existing=await tables.preferences.findById('local').lean().exec();
    if(existing && (existing.mediaRoot!==path || !existsSync(path))) throw new StartupError(stage);
    stage='MEDIA';
    const media=privateMedia(path);
    const availableBytes=media.readiness();
    stage='ROOT';
    if(!existing){
      await tables.preferences.updateOne({_id:'local'},{$setOnInsert:{mediaRoot:path,schemaVersion:1}},
        {upsert:true,runValidators:true});
      const saved=await tables.preferences.findById('local').lean().exec();
      if(saved?.mediaRoot!==path) throw new StartupError(stage);
    }
    stage='DATABASE';
    const jobs=queue(db.db!);
    await jobs.recover();
    return {providerStatus:providerStatus(db.db!),maintenance:maintenance(db.db!,tables,media),deletions:deletions(db.db!,media),freeBytes:()=>media.capacity().freeBytes,jobs,workspace:media.workspace,library:repositories(tables,media),availableBytes,close:()=>db.close()};
  } catch {
    await db.close().catch(()=>{});
    throw new StartupError(stage);
  }
}
