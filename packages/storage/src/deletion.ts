import type {mongo} from 'mongoose';
import {randomUUID} from 'node:crypto';
import type {privateMedia} from './media.js';

type Project={_id:string;title:string;deletingAt?:Date;deletionId?:string;deleteBlocked?:boolean;
  cleanupUntil?:Date;leaseUntil?:Date;command?:unknown;claimOwner?:string;runnable?:boolean;activeJobId?:string};
const owned=['assets','renders','exports','jobs','revisions','drafts'];

export function deletions(db:mongo.Db,media:ReturnType<typeof privateMedia>){
  const projects=db.collection<Project>('projects');
  // Revocation and the durable cleanup request share one atomic write. Keep
  // the previous lease deadline so the renderer can release its file handles.
  async function request(id:string){
    const row=await projects.findOneAndUpdate({_id:id,
      $or:[{cleanupUntil:{$exists:false}},{cleanupUntil:{$lte:new Date()}}],command:{$exists:false},deletingAt:{$exists:false}},
      {$currentDate:{deletingAt:true},$set:{runnable:false,deletionId:randomUUID()},
        $unset:{claimOwner:'',activeJobId:''}},{returnDocument:'after'});
    if(row) return row.deletionId;
    const existing=await projects.findOne({_id:id});
    if(existing?.deletionId){
      await projects.updateOne({_id:id,deletionId:existing.deletionId},{$unset:{deleteBlocked:''}});
      return existing.deletionId;
    }
    return existing?null:undefined;
  }

  let running=false;
  async function resume(){
    if(running) return;
    running=true;
    try{
      for await(const row of projects.find({deletingAt:{$exists:true},deletionId:{$exists:true},
        command:{$exists:false},deleteBlocked:{$ne:true},
        $expr:{$lte:[{$ifNull:['$leaseUntil',new Date(0)]},'$$NOW']}})){
        const filter={_id:row._id,deletionId:row.deletionId};
        try{
          media.removeProject(row._id);
          for(const collection of owned) await db.collection(collection).deleteMany({projectId:row._id});
          await projects.deleteOne(filter);
        }catch{
          await projects.updateOne(filter,{$set:{deleteBlocked:true}});
        }
      }
    }finally{running=false;}
  }
  async function pending(){
    const rows=await projects.find({deletingAt:{$exists:true},deletionId:{$exists:true}},
      {projection:{title:1,deleteBlocked:1}}).toArray();
    return rows.map(row=>({id:row._id,title:row.title,blocked:!!row.deleteBlocked}));
  }
  return {request,resume,pending};
}
