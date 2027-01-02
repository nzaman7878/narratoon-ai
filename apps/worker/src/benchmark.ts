import {execFileSync} from 'node:child_process';
import {mkdirSync, mkdtempSync, readdirSync, statfsSync, statSync, writeFileSync} from 'node:fs';
import {basename, join, resolve} from 'node:path';
import {cpus, freemem, release, totalmem} from 'node:os';
import {bundle} from '@remotion/bundler';
import {renderMedia, renderStill, selectComposition} from '@remotion/renderer';
import {duration, fps, variants, type Variant} from '../../../packages/visuals/src/internet.js';
import {browserPath, ff} from './pcm.js';
import {executable} from './media-tools.js';
import {track} from './trial.js';

let stage = 'setup';
function used(dir:string,transient=false):number {
  return readdirSync(dir,{withFileTypes:true}).reduce((sum,entry)=>{
    const path = join(dir,entry.name);
    const temporary=transient||entry.name==='temp';
    try {
      return sum + (entry.isDirectory()?used(path,temporary):entry.isFile()?statSync(path).size:0);
    } catch(error) {
      // Chrome may remove a file even during the baseline scan between runs.
      if(temporary && ['ENOENT','EBUSY','EPERM','EACCES'].includes((error as NodeJS.ErrnoException).code??'')) return sum;
      throw error;
    }
  },0);
}

function verify(file:string) {
  const {streams} = JSON.parse(execFileSync(executable('ffprobe'),
    ['-v','error','-show_streams','-of','json',file],{encoding:'utf8',windowsHide:true,stdio:'pipe'}));
  const [video,audio] = streams;
  if (video.codec_name!=='h264' || video.pix_fmt!=='yuv420p' || video.color_space!=='bt709' ||
      video.color_range!=='tv' || video.width!==1080 || video.height!==1920 ||
      video.avg_frame_rate!=='30/1' || Number(video.nb_frames)!==duration ||
      audio.codec_name!=='aac' || Number(audio.sample_rate)!==48000 ||
      ![video,audio].every(s=>Math.abs(Number(s.duration)-duration/fps)<.025)) throw new Error('Invalid master');
  ff(['-xerror','-i',file,'-c:v','rawvideo','-c:a','pcm_s16le','-f','null','-']);
}

async function run(dir:string, variant:Variant, label:string) {
  stage='storage baseline';
  const start = performance.now();
  const elapsed = () => Math.round(performance.now()-start);
  const disk = statfsSync(dir);
  const initialBytes = used(dir);
  let peakSystemBytes = 0, peakWorkerBytes = 0, peakRunBytes = 0;
  function sample() {
    peakSystemBytes = Math.max(peakSystemBytes,totalmem()-freemem());
    peakWorkerBytes = Math.max(peakWorkerBytes,process.memoryUsage().rss);
    peakRunBytes = Math.max(peakRunBytes,used(dir)-initialBytes);
  }
  const timer = setInterval(sample,1000);
  try {
    stage='audio';
    const manual = process.argv.includes('--manual');
    const recorded = process.argv.includes('--recorded');
    const {path,cues,alignmentMs,offsets} = await track(dir,variant,recorded,manual);
    const audioMs = elapsed();
    stage='bundle';
    const serveUrl = await bundle({entryPoint:resolve('dist/packages/visuals/src/playback.js'),
      outDir:join(dir,'bundle-'+label),publicDir:null,enableCaching:false});
    const browserExecutable = browserPath();
    const chromiumOptions = {gl:'swiftshader' as const};
    const inputProps = {variant,cues};
    const options = {serveUrl,browserExecutable,chromiumOptions,inputProps};
    stage='browser';
    const composition = await selectComposition({...options,id:'Internet'});
    if (process.argv.includes('--preview')) {
      stage='preview';
      await renderStill({...options,composition,frame:405,scale:0.5,imageFormat:'png',
        output:join(dir,label+'.png')});
      console.log('Preview',label,'ms',elapsed());
      return;
    }
    const video = join(dir,label+'-silent.mp4');
    let firstFrameMs = 0, next = 240;
    stage='render';
    await renderMedia({...options,composition,outputLocation:video,codec:'h264',colorSpace:'bt709',pixelFormat:'yuv420p',
      hardwareAcceleration:'disable',x264Preset:'veryfast',concurrency:2,crf:17,muted:true,
      onProgress:({renderedFrames})=>{
        if(renderedFrames>0 && !firstFrameMs) { firstFrameMs=elapsed(); console.log(label,'first frame ms',firstFrameMs); }
        if(renderedFrames>=next) {
          console.log(label,'frames',next,'elapsed ms',elapsed());
          next+=240;
        }
      }});
    stage='mux';
    const output = join(dir,label+'.mp4');
    ff(['-i',video,'-f','s16le','-ar','48000','-ac','1','-i',path,'-c:v','copy',
      '-c:a','aac','-b:a','128k','-movflags','+faststart',output]);
    const exportMs = elapsed();
    stage='validation';
    verify(output);
    sample();
    const result = {variant,manual,recorded,firstFrameMs,audioMs,alignmentMs,offsets,cues,exportMs,
      verifiedMs:elapsed(),peakSystemBytes,peakWorkerBytes,peakRunBytes,outputBytes:statSync(output).size,
      freeBytes:disk.bavail*disk.bsize,ram:totalmem(),os:release(),cpu:cpus()[0]?.model};
    writeFileSync(join(dir,label+'.json'),JSON.stringify(result,null,2));
    console.log('Verified',label,'export ms',exportMs);
  } finally {
    clearInterval(timer);
  }
}

async function main() {
  mkdirSync('renders',{recursive:true});
  const dir=mkdtempSync(resolve('renders/internet-'));
  console.log('Playback directory: renders/'+basename(dir));
  // Keep browser profiles and intermediate files within the measured run.
  const temp=join(dir,'temp');
  mkdirSync(temp);
  process.env.TEMP=temp;
  process.env.TMP=temp;
  process.env.TMPDIR=temp;
  if (!process.argv.includes('--preview')) await run(dir,'en','cold');
  for (const v of variants) await run(dir,v,v);
}

main().catch(()=>{
  console.error('Playback trial failed during '+stage+'. Check the README prerequisites.');
  process.exitCode=1;
});
