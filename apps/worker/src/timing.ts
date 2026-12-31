import {createHash} from 'node:crypto';
import {existsSync,mkdirSync,mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {bundle} from '@remotion/bundler';
import {selectComposition} from '@remotion/renderer';
import {approve,validateTiming} from '../../../packages/contracts/src/index.js';
import {roundFrame} from '../../../packages/contracts/src/timing.js';
import {align} from '../../../packages/providers/src/alignment.js';
import {catalog} from '../../../packages/visuals/src/registry.js';
import type {VisualScene} from '../../../packages/visuals/src/templates.js';
import {manualInput,writeMarks} from './marks.js';
import {browserPath,ff} from './pcm.js';

const hash=(input:Buffer|string)=>createHash('sha256').update(input).digest('hex');
const read=(file:string)=>JSON.parse(readFileSync(file,'utf8')) as unknown;
let stage='Load an approved v1 plan and one clean speech.wav or speech.mp3 in recordings.';
async function main(){
  const {argv}=process;
  const source=existsSync('recordings/plan.json')?'recordings/plan.json':'packages/contracts/fixtures/router.v1.json';
  const approved=approve(read(source),catalog);
  if(!approved.ok){
    for(const {field,code} of approved.errors) console.error(field,code);
    process.exitCode=1;
    return;
  }
  const {plan,pins}=approved.value;
  const order=Number(argv.find(a=>a.startsWith('--scene='))?.slice(8)??1);
  const scene=plan.scenes[order-1];
  if(!scene) throw new Error();
  const files=['speech.wav','speech.mp3'].filter(f=>existsSync(join('recordings',f)));
  if(files.length!==1) throw new Error();
  const file=resolve('recordings',files[0]!);
  const clip=readFileSync(file);
  const clipChecksum=hash(clip);
  const revision=hash(JSON.stringify([scene.id,scene.language,scene.narration,
    scene.phrases.map(p=>[p.id,p.spokenText]),scene.animations]));
  stage='Decode clean WAV or MP3 speech up to 90 seconds. Check for damaged or silent audio.';
  const format=file.endsWith('.wav')?'wav':'mp3';
  const decode=(rate:string)=>ff(['-xerror','-protocol_whitelist','file','-f',format,'-i',file,
    '-map','0:a:0','-ac','1','-ar',rate,'-f','s16le','pipe:1']);
  const pcm=decode('48000');
  const sampleCount=pcm.length/2;
  if(!pcm.some(Boolean) || sampleCount>90*48000 || hash(readFileSync(file))!==clipChecksum) throw new Error();
  const durationMs=Math.ceil(sampleCount/48);
  const frameCount=Math.ceil(sampleCount/1600);
  mkdirSync('renders',{recursive:true});
  const dir=mkdtempSync(join('renders','timing-'));
  const manual=argv.includes('--manual');
  const mark=()=>{
    writeMarks(dir,scene,pcm,clipChecksum,revision);
    console.log('Open '+join(dir,'mark.html')+' locally. Save confirmed marks in recordings/marks.json.');
  };
  if(argv.includes('--mark')) return mark();
  stage='Check recordings/marks.json and confirm it belongs to this narration and recording.';
  function measurements(){
    if(manual){
      const input=manualInput.parse(read('recordings/marks.json'));
      if(input.clipChecksum!==clipChecksum || input.revision!==revision) throw new Error();
      return {phrases:input.phrases,reviewedPhraseFallbacks:input.reviewedPhraseFallbacks,
        alignment:{method:'manual',confirmed:true},dependencyVersions:{timeline:'1.0'}};
    }
    const local=align(scene,decode('16000'));
    if(!local) return;
    return {phrases:local.phrases,alignment:{method:'local',confidence:local.confidence},
      dependencyVersions:{timeline:'1.0',fasterWhisper:local.version}};
  }
  const measured=measurements();
  if(hash(readFileSync(file))!==clipChecksum) throw new Error();
  if(!measured){
    console.error('NEEDS_REVIEW. Local word timing unavailable or uncertain.');
    process.exitCode=1;
    return mark();
  }
  const result=validateTiming(scene,{
    ...measured,sceneId:scene.id,clipChecksum,sampleCount,durationMs,frameCount,globalStartFrame:0,
    phrases:measured.phrases.map(p=>({...p,startFrame:roundFrame(p.startMs),endFrame:roundFrame(p.endMs)})),
  });
  if(!result.ok){
    for(const {field,code} of result.errors) console.error(field,code);
    process.exitCode=1;
    return mark();
  }
  const {manifest,eventFrames}=result.value;
  const data:VisualScene={scene,pins,eventFrames,phrases:manifest.phrases,frames:frameCount};
  stage='Measure captions. Check the browser and bundled fonts or shorten the caption to fit two lines.';
  const serveUrl=await bundle({entryPoint:resolve('dist/packages/visuals/src/scene.js'),
    outDir:resolve(dir,'bundle'),publicDir:null});
  const composition=await selectComposition({serveUrl,id:'Router',browserExecutable:browserPath(),
    inputProps:{data},logLevel:'error'});
  const captions=(composition.props.data as VisualScene).captions;
  if(!captions || captions.length!==scene.phrases.length) throw new Error();
  const output=join(dir,'timeline.json');
  writeFileSync(output,JSON.stringify({revision,manifest,pins,eventFrames,captions,
    tailPaddingSamples:frameCount*1600-sampleCount},null,2));
  console.log('Local scene timeline saved to '+output);
}
main().catch(()=>{
  console.error('NEEDS_REVIEW. '+stage);
  process.exitCode=1;
});
