import {randomUUID} from 'node:crypto';
import type {Document,Model} from 'mongoose';
import {readDraft,readPlan} from '../../contracts/src/index.js';
import {opaque,type privateMedia} from './media.js';
import type {models} from './models.js';

type Tables=ReturnType<typeof models>;
type DraftInput={
  plan:unknown;
  notes?:string;
  mode:'manual'|'assisted';
  voice?:Record<string,unknown>;
  recordingRefs?:string[];
  clips?:unknown;
  manualTiming?:Record<string,unknown>;
  unresolved?:string[];
  parentRevisionId?:string;
};
type Pointer={draftId:string;draftVersion:number};

function validated(input:DraftInput){
  const plan=readDraft(input.plan);
  if(!plan.ok) throw new Error('INVALID_DRAFT');
  return {...input,plan:plan.value};
}

// Expose inserts and scoped reads only. Pointer changes belong to explicit commands.
function scoped<T extends {projectId:string},Hydrated extends Document<string>,Schema,Lean>(
  model:Model<T,{},{},{},Hydrated,Schema,Lean>,
){
  return {
    get(projectId:string,id:string){
      return model.findOne().where('projectId').equals(opaque(projectId))
        .where('_id').equals(opaque(id)).lean().exec();
    },
    list(projectId:string){
      return model.find().where('projectId').equals(opaque(projectId)).sort({createdAt:-1}).lean().exec();
    },
    async insert(projectId:string,record:Record<string,unknown>){
      const id=record._id===undefined?randomUUID():opaque(record._id as string);
      const row=new model({...record,_id:id,projectId:opaque(projectId),schemaVersion:1});
      await row.save();
      return row.toObject();
    },
  };
}

export function repositories(t:Tables,media:ReturnType<typeof privateMedia>){
  const live={deletingAt:{$exists:false}};
  const revisions=scoped(t.revisions);
  const assets=scoped(t.assets);
  const drafts=scoped(t.drafts);
  async function candidate(projectId:string,version:number,input:DraftInput){
    const _id=randomUUID();
    await t.drafts.create({...validated(input),_id,projectId,version});
    return {draftId:_id,draftVersion:version};
  }
  async function open(id:string){
    const project=await t.projects.findOne({_id:opaque(id),...live}).lean().exec();
    if(!project) return null;
    const draft=await t.drafts.findOne({projectId:id,_id:project.draftId,version:project.draftVersion}).lean().exec();
    if(!draft || !readDraft(draft.plan).ok) throw new Error('DRAFT_UNAVAILABLE');
    return {project,draft};
  }
  return {
    preferences:{
      get:()=>t.preferences.findById('local').lean().exec(),
      async update(fields:{lastLanguage?:string;lastCaptionScript?:string;lastVoiceId?:string;disclosureVersion?:string}){
        const {lastLanguage,lastCaptionScript,lastVoiceId,disclosureVersion}=fields;
        await t.preferences.updateOne({_id:'local'},{$set:{lastLanguage,lastCaptionScript,lastVoiceId,disclosureVersion}},
          {runValidators:true});
      },
    },
    projects:{
      open,
      list:()=>t.projects.find(live).sort({updatedAt:-1,_id:-1}).lean().exec(),
      async create(title:string,input:DraftInput){
        const id=randomUUID();
        const initial=validated(input);
        const pointer=await candidate(id,1,initial);
        await t.projects.create({_id:id,title:title.trim(),...pointer,notes:initial.notes,
          language:initial.plan.language,captionScript:initial.plan.captionScript});
        return {id,...pointer};
      },
      async rename(id:string,title:string){
        const result=await t.projects.updateOne({_id:opaque(id),...live},{$set:{title:title.trim()}},{runValidators:true});
        return result.matchedCount===1;
      },
      async save(id:string,expected:Pointer,input:DraftInput,notes?:string,rename?:{from:string;to:string}){
        opaque(id);
        opaque(expected.draftId);
        if(!Number.isSafeInteger(expected.draftVersion) || expected.draftVersion<1) throw new Error('INVALID_VERSION');
        const draft=validated(input);
        const pointer=await candidate(id,expected.draftVersion+1,{...draft,notes:notes??draft.notes});
        const result=await t.projects.updateOne({_id:id,...live,draftId:expected.draftId,draftVersion:expected.draftVersion,
          ...(rename?{title:rename.from}:{})},
          {$set:{...pointer,...(rename?{title:rename.to}:{}),notes:notes??draft.notes,language:draft.plan.language,captionScript:draft.plan.captionScript}},
          {runValidators:true});
        return {saved:result.matchedCount===1,candidate:pointer};
      },
    },
    drafts:{
      get:drafts.get,
      history(projectId:string){
        return t.drafts.find({projectId:opaque(projectId),'plan.scenes':{$exists:true}},
          {_id:1,version:1,createdAt:1,'plan.title':1,'plan.language':1,'plan.captionScript':1,'plan.scenes.id':1})
          .sort({createdAt:-1,_id:-1})
          .lean<Array<{_id:string;version:number;createdAt:Date;plan:{title?:string;language?:string;captionScript?:string;scenes?:unknown[]}}>>().exec();
      },
    },
    revisions:{
      ...revisions,
      insert(projectId:string,record:Record<string,unknown>){
        const plan=readPlan(record.plan);
        if(!plan.ok || plan.value.language!==record.language || plan.value.captionScript!==record.captionScript)
          throw new Error('INVALID_REVISION');
        const {language,captionScript}=plan.value;
        if(!({english:['latin'],hindi:['devanagari'],hinglish:['roman','mixed']}[language] as string[]).includes(captionScript))
          throw new Error('INVALID_LANGUAGE_PAIR');
        return revisions.insert(projectId,{...record,plan:plan.value});
      },
    },
    jobs:scoped(t.jobs),
    renders:scoped(t.renders),
    exports:scoped(t.exports),
    assets:{
      get:assets.get,list:assets.list,
      async timeline(projectId:string,inputHash:string){
        return t.assets.findOne({projectId:opaque(projectId),inputHash,type:'checkpoint',version:'timing-1'})
          .sort({createdAt:-1}).lean().exec();
      },
      async store(projectId:string,path:string,bytes:Buffer,metadata:Record<string,unknown>){
        if(!await t.projects.exists({_id:opaque(projectId),...live})) throw new Error('PROJECT_UNAVAILABLE');
        const info=media.put(projectId,path,bytes);
        return assets.insert(projectId,{...metadata,...info});
      },
      async read(projectId:string,id:string){
        const row=await t.assets.findOne({projectId:opaque(projectId),_id:opaque(id)}).lean().exec();
        if(!row) throw new Error('MEDIA_UNAVAILABLE');
        const bytes=media.read(projectId,row.relativePath,row.checksum);
        if(bytes.length!==row.bytes) throw new Error('MEDIA_UNAVAILABLE');
        return bytes;
      },
    },
  };
}
