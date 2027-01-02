import {randomUUID,createHash} from 'node:crypto';
import type {mongo} from 'mongoose';
import {readDraft,readPlan} from '../../contracts/src/index.js';
import type {models} from './models.js';
import {opaque,type privateMedia} from './media.js';
import {archive,groups,invalid,type Row,type Snapshot,type Stage} from './archive.js';

const live={deletingAt:{$exists:false}};
const digest=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const fields={
  project:'title notes draftId draftVersion language captionScript approvedRevisionId lastGoodRenderId latestApprovedExportId revisionCounter',
  drafts:'version notes parentRevisionId mode plan voice recordingRefs clips manualTiming unresolved',
  revisions:'number sourceIds parentRevisionId plan language captionScript voice mix pins inputHash storyApprovalId approvedAt kind',
  renders:'revisionId manifestId assetId checksum profile validation availability',
  assets:'revisionId sceneId type source rights version inputHash checksum bytes durationMs sampleCount format retention',
  exports:'renderId checksum approvedAt availability',
};
function select(group:keyof typeof fields,row:Row){
  const out:Row={_id:opaque(row._id),schemaVersion:row.schemaVersion};
  for(const key of ('createdAt updatedAt '+fields[group]).split(' ')){
    if(row[key]!==undefined)out[key]=structuredClone(row[key]);
  }
  if(out.voice){
    out.voice=Object.fromEntries(Object.entries(out.voice).filter(([key])=>
      ['voiceId','provider','model','rate','pitch','recordingRefs','replacementRequired'].includes(key)));
  }
  return out;
}
function inventory(data:Snapshot){
  return {title:data.project.title,drafts:data.drafts.length,revisions:data.revisions.length,
    recordings:data.assets.filter(a=>a.type==='recording').length,exports:data.exports.length,
    bytes:data.assets.reduce((sum,a)=>sum+a.bytes,0)};
}

export function maintenance(db:mongo.Db,tables:ReturnType<typeof models>,media:ReturnType<typeof privateMedia>){
  const projects=db.collection<Row>('projects');
  const backups=archive(media);
  async function project(id:string){
    const p=await projects.findOne({_id:opaque(id),...live});
    if(!p)throw new Error('UNKNOWN_RESOURCE');
    return p;
  }
  async function usage(id:string){
    const p=await project(id);
    const completed=await db.collection<Row>('jobs').find({projectId:id,state:'COMPLETED'},{projection:{_id:1}}).toArray();
    const usage=media.usage(id,new Set(completed.map(j=>j._id)));
    const assets=await db.collection<Row>('assets').find({projectId:id},{projection:{type:1,bytes:1}}).toArray();
    const originals=assets.filter(a=>a.type==='recording').reduce((sum,a)=>sum+a.bytes,0);
    const masters=assets.filter(a=>a.type==='master').reduce((sum,a)=>sum+a.bytes,0);
    const pinned=assets.filter(a=>['manifest','checkpoint'].includes(a.type)).reduce((sum,a)=>sum+a.bytes,0);
    return {id,title:p.title,originals,masters,pinned,used:usage.totalBytes,reclaimable:usage.reclaimableBytes,
      busy:!!(p.activeJobId||p.command),clear:usage.clear};
  }
  async function clear(id:string,bytes:number){
    const row=await usage(id);
    if(row.busy||bytes!==row.reclaimable)throw new Error('PROJECT_BUSY');
    const owner=randomUUID();
    const p=await projects.findOneAndUpdate({_id:id,...live,activeJobId:{$exists:false},command:{$exists:false},
      $or:[{cleanupUntil:{$exists:false}},{cleanupUntil:{$lte:new Date()}}]},
      {$set:{cleanupOwner:owner,cleanupUntil:new Date(Date.now()+300000)}});
    if(!p)throw new Error('PROJECT_BUSY');
    try{return row.clear();}
    finally{await projects.updateOne({_id:id,cleanupOwner:owner},{$unset:{cleanupOwner:'',cleanupUntil:''}});}
  }
  async function backup(id:string,stage:Stage){
    const p=await project(id);
    if(p.activeJobId||p.command)throw new Error('PROJECT_BUSY');
    const rows=async(group:typeof groups[number])=>db.collection<Row>(group).find({projectId:id}).toArray();
    const [drafts,revisions,renders,exports,assets]=await Promise.all([
      rows('drafts'),rows('revisions'),rows('renders'),rows('exports'),rows('assets'),
    ]);
    const wanted=new Set<string>();
    const files=new Map(assets.map(a=>[a._id,a]));
    function load(row:Row){
      const asset=files.get(row._id);
      if(!asset)invalid();
      return media.read(id,asset.relativePath,asset.checksum);
    }
    for(const row of [...drafts,...revisions]){
      for(const ref of row.recordingRefs??row.voice?.recordingRefs??[])wanted.add(ref);
    }
    for(const render of renders){
      wanted.add(render.assetId);wanted.add(render.manifestId);
      const manifest=JSON.parse(load({_id:render.manifestId}).toString('utf8'));
      for(const ref of manifest.timelines)wanted.add(ref.id);
    }
    const snapshot:Snapshot={project:select('project',p),
      assets:[...wanted].map(key=>select('assets',files.get(key)??invalid())),
      drafts:drafts.map(row=>select('drafts',row)),revisions:revisions.map(row=>select('revisions',row)),
      renders:renders.map(row=>select('renders',row)),exports:exports.map(row=>select('exports',row))};
    const latest=await project(id);
    if(latest.command||latest.serial!==p.serial||latest.draftId!==p.draftId||latest.title!==p.title)
      throw new Error('PROJECT_BUSY');
    for(const record of snapshot.exports){
      if(!snapshot.renders.some(r=>r._id===record.renderId&&r.checksum===record.checksum))invalid();
    }
    stage('Copying project files');
    return {...await backups.create(snapshot,load,stage),...inventory(snapshot)};
  }

  async function restore(id:string,stage:Stage,decode:(file:string)=>Promise<void>){
    const data=await backups.read(id);
    const {bytes}=inventory(data);
    if(media.capacity().freeBytes<bytes+16*1024**2)throw new Error('DISK_FULL');
    const projectId=randomUUID();
    const maps=new Map<string,Map<string,string>>();
    for(const group of groups)maps.set(group,new Map(data[group].map(row=>[row._id,randomUUID()])));
    function ref(group:typeof groups[number],old:string):string{
      return maps.get(group)?.get(old)??invalid();
    }
    const assets=new Map(data.assets.map(row=>[row._id,row]));
    function asset(old:string,type:string){
      const a=assets.get(old);
      if(a?.type!==type)invalid();
      return ref('assets',old);
    }
    const mapAudio=(old:string)=>asset(old,'recording');
    const p=select('project',data.project);
    if(typeof p.title!=='string'||!p.title.trim()||p.title.length>200||
      !data.drafts.some(d=>d._id===p.draftId&&d.version===p.draftVersion))invalid();
    p._id=projectId;p.title=p.title.slice(0,189)+' (restored)';
    p.draftId=ref('drafts',p.draftId);
    if(p.approvedRevisionId)p.approvedRevisionId=ref('revisions',p.approvedRevisionId);
    if(p.latestApprovedExportId)p.latestApprovedExportId=ref('exports',p.latestApprovedExportId);
    if(p.lastGoodRenderId)p.lastGoodRenderId=ref('renders',p.lastGoodRenderId);
    const restored=(group:typeof groups[number],row:Row):Row=>({
      ...select(group,row),_id:ref(group,row._id),projectId,
    });
    try{
      stage('Restoring a separate copy');
      for(const source of data.drafts){
        const row=restored('drafts',source);
        if(!readDraft(row.plan).ok)invalid();
        if(row.parentRevisionId)row.parentRevisionId=ref('revisions',row.parentRevisionId);
        row.recordingRefs=(row.recordingRefs??[]).map(mapAudio);
        if(row.clips)for(const clip of row.clips){
          clip.assetId=mapAudio(clip.assetId);
          if(!row.recordingRefs.includes(clip.assetId))invalid();
        }
        await tables.drafts.create(row);
      }
      for(const source of data.revisions){
        const row=restored('revisions',source);
        if(!readPlan(row.plan).ok)invalid();
        if(row.parentRevisionId)row.parentRevisionId=ref('revisions',row.parentRevisionId);
        row.storyApprovalId=ref('revisions',row.storyApprovalId);
        row.voice.recordingRefs=row.voice.recordingRefs.map(mapAudio);
        const {plan,pins,voice,mix}=row;
        row.inputHash=digest({plan,pins,mix,voice});
        await tables.revisions.create(row);
      }
      stage('Checking restored media');
      const second=await backups.read(id,async(source,bytes)=>{
        const row=restored('assets',source);
        if(row.revisionId)row.revisionId=ref('revisions',row.revisionId);
        const relativePath=row.type==='recording'?'originals/'+row._id:
          row.type==='checkpoint'?'work/restored/timing/'+row._id:
          'revisions/'+opaque(row.revisionId)+(row.type==='master'?'/masters/'+row._id+'.mp4':'/manifests/'+row._id);
        if(row.type==='manifest'){
          const manifest=JSON.parse(bytes.toString('utf8'));
          for(const link of manifest.timelines){
            if(assets.get(link.id)?.checksum!==link.checksum)invalid();
            link.id=asset(link.id,'checkpoint');
          }
          bytes=Buffer.from(JSON.stringify(manifest));
        }
        const stored=media.put(projectId,relativePath,bytes);
        if(row.type!=='manifest'&&stored.checksum!==row.checksum)invalid();
        if(row.type==='master')await decode(media.locate(projectId,relativePath));
        await tables.assets.create({...row,...stored});
      });
      if(digest(data)!==digest(second))invalid();
      for(const source of data.renders){
        const row=restored('renders',source);
        const video=assets.get(row.assetId);
        if(!video||row.profile!=='master'||row.checksum!==video.checksum||row.validation?.sha256!==row.checksum||
          row.validation.bytes!==video.bytes||video.revisionId!==row.revisionId||
          assets.get(row.manifestId)?.revisionId!==row.revisionId)invalid();
        row.assetId=asset(row.assetId,'master');
        row.manifestId=asset(row.manifestId,'manifest');
        row.revisionId=ref('revisions',row.revisionId);
        row.jobId=randomUUID();
        const job={_id:row.jobId,projectId,revisionId:row.revisionId,operationKey:randomUUID(),
          requestHash:digest(row._id),kind:'generation',state:'COMPLETED',stage:'COMPLETED',attempt:1,
          resultRef:{renderId:row._id},createdAt:row.createdAt,updatedAt:row.updatedAt};
        await tables.jobs.create(job);
        await tables.renders.create(row);
      }
      for(const source of data.exports){
        const row=restored('exports',source);
        if(!data.renders.some(r=>r._id===row.renderId&&r.checksum===row.checksum))invalid();
        row.renderId=ref('renders',row.renderId);
        await tables.exports.create(row);
      }
      stage('Publishing verified copy');
      // No library entry or runnable job exists until all files and links are verified.
      await tables.projects.create({...p,serial:0,updatedAt:new Date()});
      return {projectId,title:p.title};
    }catch(error){
      if(await projects.findOne({_id:projectId}))return {projectId,title:p.title};
      for(const group of [...groups,'jobs'])await db.collection(group).deleteMany({projectId});
      media.removeProject(projectId);
      throw error;
    }
  }
  return {usage,clear,backup,restore,capacity:media.capacity,checkMedia:media.readiness,
    ping:()=>db.command({ping:1}),list:backups.list,download:backups.download,
    async inspect(id:string){return inventory(await backups.read(id));},
    async upload(input:Parameters<typeof backups.upload>[0]){
      const {id,snapshot}=await backups.upload(input);
      return {id,...inventory(snapshot)};
    }};
}
