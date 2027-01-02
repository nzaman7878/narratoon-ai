import {Schema,type Connection} from 'mongoose';
import {randomUUID} from 'node:crypto';

const options={strict:'throw',timestamps:true,versionKey:false,autoIndex:false,
  autoCreate:false,bufferCommands:false,minimize:false} as const;
const text={type:String,required:true} as const;
const integer={type:Number,min:0,validate:Number.isSafeInteger} as const;
const count={...integer,required:true} as const;
const checksum={...text,match:/^[a-f0-9]{64}$/} as const;
const data={type:Schema.Types.Mixed,required:true} as const;
const object={...data,default:()=>({})} as const;
const base={_id:{...text,default:()=>randomUUID()},schemaVersion:{...count,enum:[1],default:1}};
const scoped={...base,projectId:text};
const language={type:String,enum:['english','hindi','hinglish']};
const captionScript={type:String,enum:['latin','devanagari','roman','mixed']};

export function models(db:Connection){
  const preferences=new Schema({...base,_id:{...text,enum:['local']},mediaRoot:text,
    lastLanguage:language,lastCaptionScript:captionScript,lastVoiceId:String,disclosureVersion:String},options);
  const projects=new Schema({...base,title:text,notes:{type:String,default:''},draftId:text,draftVersion:count,
    language,captionScript,approvedRevisionId:String,lastGoodRenderId:String,latestApprovedExportId:String,
    cleanupOwner:String,cleanupUntil:Date,activeJobId:String,serial:integer,revisionCounter:integer,runnable:Boolean,
    readyAt:Date,claimOwner:String,heartbeatAt:Date,leaseUntil:Date,deletingAt:Date,command:Schema.Types.Mixed},options);
  projects.index({runnable:1,readyAt:1,leaseUntil:1});
  projects.index({updatedAt:-1,_id:-1});
  const drafts=new Schema({...scoped,version:count,notes:String,parentRevisionId:String,mode:{...text,enum:['manual','assisted']},
    plan:data,voice:object,recordingRefs:[String],manualTiming:object,clips:{type:Schema.Types.Mixed},unresolved:[String]},options);
  drafts.index({projectId:1,_id:1,version:1},{unique:true});
  const revisions=new Schema({...scoped,number:count,parentRevisionId:String,plan:data,
    language:{...language,required:true},captionScript:{...captionScript,required:true},
    voice:data,mix:data,pins:data,inputHash:checksum,storyApprovalId:text,
    sourceIds:[String],approvedAt:{type:Date,required:true},kind:text},options);
  revisions.index({projectId:1,number:1},{unique:true});
  const jobs=new Schema({...scoped,operationKey:text,requestHash:checksum,kind:text,revisionId:String,
    draftRef:Schema.Types.Mixed,serial:integer,receipts:[Schema.Types.Mixed],retries:integer,retryAfterMs:integer,
    inputHash:String,state:text,stage:text,attempt:count,workerId:String,token:{type:String},
    leaseUntil:Date,heartbeatAt:Date,checkpoints:[Schema.Types.Mixed],verified:integer,recovery:Schema.Types.Mixed,error:Schema.Types.Mixed,
    cancelledAt:Date,resultRef:Schema.Types.Mixed},options);
  jobs.index({projectId:1,operationKey:1},{unique:true});
  jobs.index({projectId:1,'receipts.key':1},{unique:true,partialFilterExpression:{'receipts.key':{$exists:true}}});
  jobs.index({state:1,leaseUntil:1,createdAt:1});
  const assets=new Schema({...scoped,revisionId:String,sceneId:String,type:text,relativePath:text,
    source:text,rights:text,version:text,inputHash:checksum,checksum,bytes:count,durationMs:integer,sampleCount:integer,format:String,retention:text},options);
  assets.index({projectId:1,type:1,inputHash:1});
  const renders=new Schema({...scoped,revisionId:text,jobId:text,manifestId:text,assetId:text,
    checksum,profile:data,validation:data,availability:text},options);
  renders.index({jobId:1},{unique:true});
  renders.index({projectId:1,createdAt:-1});
  const exports=new Schema({...scoped,renderId:text,checksum,approvedAt:{type:Date,required:true},availability:text},options);
  exports.index({projectId:1,renderId:1},{unique:true});
  return {
    preferences:db.model('Preference',preferences,'preferences'),
    projects:db.model('Project',projects,'projects'),
    drafts:db.model('Draft',drafts,'drafts'),
    revisions:db.model('Revision',revisions,'revisions'),
    jobs:db.model('Job',jobs,'jobs'),
    assets:db.model('Asset',assets,'assets'),
    renders:db.model('Render',renders,'renders'),
    exports:db.model('Export',exports,'exports'),
  };
}
