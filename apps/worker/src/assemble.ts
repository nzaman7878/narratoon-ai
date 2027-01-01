import {existsSync,mkdirSync,mkdtempSync,readFileSync,renameSync,statfsSync,statSync,writeFileSync} from 'node:fs';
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
const timeline=z.object({revision:z.string(),manifest:z.unknown(),pins:z.unknown()});
let stage='Read recordings/plan.json and optional pacing.json.';

function inputs(){
  const result=approve(read('recordings/plan.json'),catalog);
  if(!result.ok){
    for(const {field,code} of result.errors) console.error(field,code);
    throw new Error();
  }
  const {plan,pins}=result.value;
  const pauses=pacing.length(plan.scenes.length).parse(existsSync('recordings/pacing.json')
    ?read('recordings/pacing.json'):plan.scenes.map(()=>({})));
  let speech=0;
  return plan.scenes.map((scene,i)=>{
    stage='Check speech, timeline, version pins and phrase coverage for scene '+scene.order+'.';
    const folder=join('recordings',String(scene.order));
    const saved=timeline.parse(read(join(folder,'timeline.json')));
    if(saved.revision!==spokenRevision(scene) || !isDeepStrictEqual(saved.pins,pins)) throw new Error();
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
    console.error('Required bytes',required,'available bytes',available);
    throw new Error();
  }
}

async function assemble(){
  const clips=inputs();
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
  mkdirSync('renders',{recursive:true});
  const dir=mkdtempSync(resolve('renders/assembly-'));
  const margin=256*1024*1024;
  space(dir,margin+plan.total*512*1024+track.length);
  writeFileSync(join(dir,'schedule.json'),JSON.stringify(plan,null,2));
  const speech=join(dir,'speech.pcm');
  writeFileSync(speech,track);
  const browserExecutable=browserPath();
  const serveUrl=await bundle({entryPoint:resolve('dist/packages/visuals/src/scene.js'),
    outDir:join(dir,'bundle'),publicDir:null});
  const list:string[]=[];
  let videoBytes=0;
  for(const [i,clip] of clips.entries()){
    stage='Check scene '+(i+1)+' caption layout, local fonts and silent render.';
    const segment=plan.segments[i]!;
    const {scene,pins,eventFrames,manifest}=clip;
    const data:VisualScene={scene,pins,eventFrames,phrases:manifest.phrases,
      frames:segment.frames,speechFrames:segment.speechFrames};
    const options={serveUrl,browserExecutable,inputProps:{data},logLevel:'error' as const};
    const composition=await selectComposition({...options,id:'Router'});
    const captions=(composition.props.data as VisualScene).captions;
    if(composition.durationInFrames!==segment.frames || captions?.length!==scene.phrases.length ||
      captions.some(c=>c.lines.length<1 || c.lines.length>2)) throw new Error();
    const name='scene-'+i+'.mp4';
    const outputLocation=join(dir,name);
    await renderMedia({...options,composition,outputLocation,codec:'h264',colorSpace:'bt709',
      pixelFormat:'yuv420p',crf:17,concurrency:2,muted:true,hardwareAcceleration:'disable'});
    videoBytes+=statSync(outputLocation).size;
    list.push('file '+name,'duration '+(segment.frames/30).toFixed(6));
  }
  stage='Check free space and FFmpeg concat, MP4 and AAC support.';
  space(dir,margin+videoBytes+track.length);
  const index=join(dir,'segments.ffconcat');
  writeFileSync(index,['ffconcat version 1.0',...list,''].join('\n'));
  const candidate=join(dir,'candidate.mp4');
  ff(['-xerror','-protocol_whitelist','file','-f','concat','-safe','1','-i',index,
    '-f','s16le','-ar','48000','-ac','1','-i',speech,'-map','0:v:0','-map','1:a:0',
    '-c:v','copy','-c:a','aac','-b:a','128k','-movflags','+faststart',candidate]);
  stage='Check full decode, frame cadence, MP4 duration and speech coverage.';
  const report=validateMaster(candidate,plan.total,intervals);
  writeFileSync(join(dir,'master.json'),JSON.stringify(report,null,2));
  renameSync(candidate,join(dir,'master.mp4'));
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
main().catch(()=>{
  console.error('NEEDS_REVIEW. '+stage);
  process.exitCode=1;
});
