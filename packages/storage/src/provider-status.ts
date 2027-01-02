import type {mongo} from 'mongoose';
import type {Channel,Decision} from '../../providers/src/policy.js';

type Report={_id:string;owner:string;channels:Record<Channel,boolean>;updatedAt:Date};
type LocalDecision=Decision & {_id:Channel};
export function providerStatus(db:mongo.Db){
  // Neither collection participates in a project backup.
  const decisions=db.collection<LocalDecision>('providerDecisions');
  const reports=db.collection<Report>('providerStatus');
  return {
    async record(channel:Channel,decision:Decision){
      await decisions.replaceOne({_id:channel},{_id:channel,...decision},{upsert:true});
    },
    async announce(owner:string,channels:Report['channels']){
      await reports.updateOne({_id:'local'},{$set:{owner,channels},$currentDate:{updatedAt:true}},{upsert:true});
    },
    async clear(owner:string){await reports.deleteOne({_id:'local',owner});},
    async summary(){
      const row=await reports.findOne({_id:'local',updatedAt:{$gt:new Date(Date.now()-30000)}});
      return {text:row?.channels.text===true,speech:row?.channels.speech===true};
    },
  };
}
