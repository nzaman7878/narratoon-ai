import {recordings} from './recordings.js';
import {digest,encoding,rendererKey,visualKey} from './visual-key.js';
import {materialize,type CacheEntry,type Piece} from './segment-cache.js';
import {existsSync,mkdirSync,mkdtempSync,readFileSync,renameSync,statfsSync,writeFileSync} from 'node:fs';
import {basename,join,resolve} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {bundle} from '@remotion/bundler';
import {renderMedia,selectComposition} from '@remotion/renderer';
import {z} from 'zod';
import {approve,validateTiming} from '../../../packages/contracts/src/index.js';
import {roundFrame} from '../../../packages/contracts/src/timing.js';
import {catalog} from '../../../packages/visuals/src/registry.js';
import type {VisualScene} from '../../../packages/visuals/src/templates.js';
import {browserPath,bytesPerFrame,ff} from './pcm.js';
import {openSpeech,spokenRevision} from './speech.js';
import {schedule,maxFrames} from './pacing.js';
import {fingerprint,requireSpeech,validateMaster} from './master.js';

const read=(path:string):unknown=>JSON.parse(readFileSync(path,'utf8'));
const ms=z.int().nonnegative().max(90000).default(0);
const pacing=z.array(z.strictObject({afterMs:ms,transitionMs:ms}));
const timeline=z.object({revision:z.string(),manifest:z.unknown(),pins:z.object({templates:z.record(z.string(),z.string()),assets:z.record(z.string(),z.string())})});
let stage='Read recordings/plan.json and optional pacing.json.';

function inputs(root:string,sourceIds:string[]){
  const source=join(root,'recordings');
  const result=approve(read(join(source,'plan.json')),{...catalog,sources:new Set(sourceIds)});
  if(!result.ok){
    for(const {field,code} of result.errors) console.error(field,code);
    throw new Error();
  }
  const {plan,pins}=result.value;
  const pauses=pacing.length(plan.scenes.length).parse(existsSync(join(source,'pacing.json'))
    ?read(join(source,'pacing.json')):plan.scenes.map(()=>({})));
  stage='Check for missing or duplicate scene timelines in numbered recording folders.';
  const {folders}=recordings(source);
  let speech=0;
  return plan.scenes.map((scene,i)=>{
    stage='Check speech, timeline, version pins and phrase coverage for scene '+scene.order+'.';
    const folder=folders.get(scene.id);
    if(!folder) throw new Error();
    const saved=timeline.parse(read(join(folder,'timeline.json')));
    if(saved.revision!==spokenRevision(scene) || saved.pins.templates[scene.template]!==pins.templates[scene.template] ||
      scene.objects.some(o=>saved.pins.assets[o.asset]!==pins.assets[o.asset])) throw new Error();
    const timing=validateTiming(scene,saved.manifest);
    if(!timing.ok) throw new Error();
    const {manifest,eventFrames}=timing.value;
    if(manifest.alignment.method==='local' && manifest.alignment.confidence<0.85) throw new Error();
    const {pcm,clipChecksum}=openSpeech(folder);
    if(manifest.clipChecksum!==clipChecksum || manifest.sampleCount!==pcm.length/2) throw new Error();
    speech+=manifest.frameCount;
    if(speech>maxFrames){
      stage='Speech alone exceeds 2700 frames. Shorten the script or replace a recording.';
      throw new Error();
    }
    const pause=pauses[i]!;
    if(i===plan.scenes.length-1 && pause.transitionMs) throw new Error();
    const segment={speechFrames:manifest.frameCount,silenceFrames:roundFrame(pause.afterMs),
      transitionFrames:roundFrame(pause.transitionMs)};
    return {scene,pins,manifest,eventFrames,pcm,segment};
  });
}

function space(dir:string,required:number){
  const disk=statfsSync(dir);
  const available=disk.bavail*disk.bsize;
  if(available<required){
    process.send?.({recovery:{code:'STORAGE',requiredBytes:required,availableBytes:available}});
    console.error('Required bytes',required,'available bytes',available);
    throw new Error();
  }
}

async function assemble(root='.',cache?:string,sourceIds:string[]=[]){
  const clips=inputs(root,sourceIds);
  const plan=schedule(clips.map(c=>c.segment),!process.argv.includes('--no-adjust'));
  if(!plan.ok){
    console.error('NEEDS_REVIEW. Measured frames',plan.original,'required change',plan.delta,
      'frames. Edit pauses, replace a recording or revise narration.');
    process.exitCode=1;
    return;
  }
  const track=Buffer.alloc(plan.total*bytesPerFrame);
  const intervals=clips.flatMap(({pcm,manifest},i)=>{
    const start=plan.segments[i]!.globalStartFrame*1600;
    pcm.copy(track,start*2);
    return manifest.phrases.map(p=>({start:start+p.startMs*48,
      end:start+Math.min(p.endMs*48,pcm.length/2)}));
  });
  stage='Check for silent or incomplete narration inside the marked phrases.';
  requireSpeech(track,intervals);
  console.log('Final frames',plan.total,'changes in frames',plan.segments.map(s=>s.changeFrames));
  stage='Check free disk space and rendering tools.';
  mkdirSync(join(root,'renders'),{recursive:true});
  const dir=mkdtempSync(resolve(root,'renders/assembly-'));
  const margin=256*1024*1024;
  space(dir,margin+plan.total*1024*1024+track.length);
  writeFileSync(join(dir,'schedule.json'),JSON.stringify(plan,null,2));
  const speech=join(dir,'speech.pcm');
  writeFileSync(speech,track);
  const browserExecutable=browserPath();
  const serveUrl=await bundle({entryPoint:resolve('dist/packages/visuals/src/scene.js'),
    outDir:join(dir,'bundle'),publicDir:null});
  const renderer=rendererKey();
  const prepared=[];
  for(const [i,clip] of clips.entries()){
    stage='Check caption layout and fonts for scene '+(i+1)+'.';
    const {scene,pins,eventFrames,manifest}=clip;
    const data:VisualScene={scene,pins,eventFrames,phrases:manifest.phrases,frames:manifest.frameCount};
    const options={serveUrl,browserExecutable,inputProps:{data},logLevel:'error' as const};
    const composition=await selectComposition({...options,id:'Router'});
    const measured=composition.props.data as VisualScene;
    const {captions}=measured;
    if(composition.durationInFrames!==data.frames || captions?.length!==scene.phrases.length ||
      captions.some(c=>c.lines.length<1 || c.lines.length>2)) throw new Error();
    prepared.push({data:measured,key:visualKey(renderer,measured),options,composition});
  }

  const list:string[]=[];
  const entries:CacheEntry[]=[];
  let videoBytes=0;
  async function append(piece:Piece,position:number,render:(output:string)=>Promise<void>){
    stage='Check cached or newly rendered '+piece.kind+' at scene '+position+'.';
    const name='part-'+entries.length+'.mp4';
    const output=join(dir,name);
    const entry=await materialize(piece,position,output,()=>render(output),cache);
    entries.push(entry);
    videoBytes+=entry.bytes;
    list.push('file '+name,'duration '+(piece.frames/30).toFixed(6));
  }

  for(const [i,current] of prepared.entries()){
    const {key,data,options,composition}=current;
    const segment=plan.segments[i]!;
    await append({kind:'scene',frames:data.frames,key},i+1,async outputLocation=>{
      await renderMedia({...options,composition,outputLocation,...encoding,concurrency:2});
    });
    const hold=segment.silenceFrames+segment.changeFrames;
    for(const kind of ['hold','transition'] as const){
      const frames=kind==='hold'?hold:segment.transitionFrames;
      if(!frames) continue;
      const next=kind==='transition'?prepared[i+1]:undefined;
      if(kind==='transition' && !next) throw new Error('MISSING_NEIGHBOR');
      const boundaryKey=digest({kind,frames,left:key,right:next?.key??null});
      await append({kind,frames,key:boundaryKey},i+1,async outputLocation=>{
        const inputProps={data,boundary:{frames,next:next?.data??null}};
        const settings={...options,inputProps};
        const boundary=await selectComposition({...settings,id:'Router'});
        await renderMedia({...settings,composition:boundary,outputLocation,...encoding,concurrency:2});
      });
    }
  }
  if(entries.reduce((sum,e)=>sum+e.frames,0)!==plan.total) throw new Error('FRAME_TOTAL');
  const hits=entries.filter(e=>e.status==='hit').length;
  const audio=clips.map(({manifest},i)=>({
    position:i+1,clipChecksum:manifest.clipChecksum,globalStartFrame:plan.segments[i]!.globalStartFrame,
  }));
  writeFileSync(join(dir,'cache-report.json'),JSON.stringify({renderer,hits,entries,audio},null,2));
  console.log('Silent segments reused',hits,'of',entries.length);
  stage='Check free space and FFmpeg concat, MP4 and AAC support.';
  space(dir,margin+videoBytes+track.length);
  const index=join(dir,'segments.ffconcat');
  writeFileSync(index,['ffconcat version 1.0',...list,''].join('\n'));
  const candidate=join(dir,'candidate.mp4');
  ff(['-xerror','-protocol_whitelist','file','-f','concat','-safe','1','-i',index,
    '-f','s16le','-ar','48000','-ac','1','-i',speech,'-map','0:v:0','-map','1:a:0',
    '-c:v','copy','-c:a','aac','-b:a','128k','-movflags','+faststart',candidate]);
  stage='Check full decode, frame cadence, MP4 duration and speech coverage.';
  const report=(()=>{
    try{return validateMaster(candidate,plan.total,intervals);}
    catch(error){process.send?.({recovery:{code:'VALIDATION'}});throw error;}
  })();
  writeFileSync(join(dir,'master.json'),JSON.stringify(report,null,2));
  renameSync(candidate,join(dir,'master.mp4'));
  if(process.send) process.send({run:basename(dir)});
  console.log('Local master saved in renders/'+basename(dir));
}

function verify(run:string){
  stage='Master unavailable. Check the run folder or rebuild a changed or missing file.';
  if(!/^assembly-[a-zA-Z0-9_-]+$/.test(run)) throw new Error();
  const dir=join('renders',run);
  const saved=z.object({bytes:z.int().positive(),sha256:z.string().length(64)}).parse(read(join(dir,'master.json')));
  if(!isDeepStrictEqual(saved,fingerprint(join(dir,'master.mp4')))) throw new Error();
  console.log('Local master matches its assembly record.');
}

async function main(){
  const args=process.argv.slice(2).filter(a=>a!=='--system-media');
  if(args[0]==='--verify' && args.length===2) return verify(args[1]!);
  stage='Use --no-adjust, --verify with a run name, or no options.';
  if(args.length && (args.length!==1 || args[0]!=='--no-adjust')) throw new Error();
  stage='Read recordings/plan.json and optional pacing.json.';
  await assemble();
}
if(process.send){
  process.once('message',({root,cache,sourceIds}:{root:string;cache:string;sourceIds:string[]})=>{
    assemble(root,cache,sourceIds).catch(error=>{
      if(error?.code==='ENOSPC')process.send?.({recovery:{code:'STORAGE'}});
      process.exitCode=1;
    }).finally(()=>process.disconnect());
  });
}else main().catch(()=>{
  console.error('NEEDS_REVIEW. '+stage);
  process.exitCode=1;
});
