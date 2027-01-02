import {z} from 'zod';
import {id as sceneKey,type Scene} from '../../../packages/contracts/src/scene.js';
import {roundFrame,validateTiming} from '../../../packages/contracts/src/timing.js';
import {spokenPhrases} from '../../../packages/contracts/src/narration.js';
import {audioKey,spokenRevision} from '../../worker/src/speech.js';
import {id,Problem,type Store} from './http.js';

const boundary=z.int().nullable();
export const clipList=z.array(z.strictObject({
  sceneId:sceneKey,assetId:id,durationMs:z.int().positive(),format:z.enum(['wav','mp3']),
  confirmed:z.boolean(),reviewedPhraseFallbacks:z.array(z.int().nonnegative()),
  phrases:z.array(z.strictObject({id:sceneKey,startMs:boundary,endMs:boundary})),
}));

// Drafts may contain incomplete marks. Only confirmed intervals reach the worker.
export async function sceneAudio(library:Store['library'],project:string,scenes:Partial<Scene>[],
  input:z.infer<typeof clipList>,voiceId:unknown){
  const links=new Map(input.map(c=>[c.sceneId,c]));
  const clips:z.infer<typeof clipList>=[];
  const manualTiming:Record<string,unknown>=Object.create(null);
  const timingIssues:{sceneId:string;field:string;code:string}[]=[];
  for(const scene of scenes){
    const clip=scene.id&&links.get(scene.id);
    if(!clip)continue;
    links.delete(clip.sceneId);
    const recording=await library.assets.get(project,clip.assetId);
    if(recording?.type!=='recording'||!recording.durationMs)throw new Problem(422,'INVALID_RECORDING');
    clip.durationMs=recording.durationMs;
    clips.push(clip);
    if(!clip.confirmed)continue;
    const reject=(field:string,code:string)=>{
      timingIssues.push({sceneId:clip.sceneId,field,code});
      clip.confirmed=false;
    };
    if(!scene.narration?.text || !scene.animations || !scene.phrases?.length ||
      scene.phrases.some(p=>!p.spokenText||!p.displayText||p.displayText.split(/\r\n?|[\n\u2028\u2029]/).length>2)){
      reject('narration','INCOMPLETE_SCRIPT');continue;
    }
    if(['gemini','mock'].includes(recording.source)){
      try{
        if(typeof voiceId!=='string'||!scene.language||recording.inputHash!==audioKey('synthesize',recording.source,
          recording.version,voiceId,scene.language,spokenPhrases(scene as Scene)))throw new Error();
      }catch{reject('narration','STALE_SPEECH');continue;}
    }
    const sampleCount=recording.sampleCount??recording.durationMs*48;
    const timing=validateTiming(scene as Scene,{
      sceneId:scene.id,sampleCount,clipChecksum:recording.checksum,durationMs:recording.durationMs,
      frameCount:Math.ceil(sampleCount/1600),globalStartFrame:0,alignment:{method:'manual',confirmed:true},
      dependencyVersions:{timeline:'1.0'},reviewedPhraseFallbacks:clip.reviewedPhraseFallbacks,
      phrases:clip.phrases.map(p=>({...p,startFrame:roundFrame(p.startMs??0),endFrame:roundFrame(p.endMs??0)})),
    });
    if(!timing.ok){
      for(const e of timing.errors)reject(e.field,e.code);
      continue;
    }
    manualTiming[clip.sceneId]={clipChecksum:recording.checksum,revision:spokenRevision(scene as Scene),
      confirmed:true,phrases:clip.phrases,reviewedPhraseFallbacks:clip.reviewedPhraseFallbacks};
  }
  if(links.size||clips.length!==input.length)throw new Problem(422,'INVALID_RECORDING');
  return {clips,manualTiming,recordingRefs:clips.map(c=>c.assetId),timingIssues};
}
