import {createRequire} from 'node:module';
import {dirname,join,resolve} from 'node:path';
import {mkdtempSync,readFileSync,rmdirSync,unlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {openStorage,StartupError} from '../../../packages/storage/src/index.js';
import {installed} from '../../../packages/visuals/src/registry.js';
import {browserPath,ff} from './pcm.js';
import {probe} from './diagnostics.js';

function fonts(){
  const require=createRequire(import.meta.url);
  for(const sheet of ['@fontsource/manrope/latin-800.css','@fontsource/noto-sans-devanagari/devanagari-700.css']){
    const file=require.resolve(sheet);
    const ref=readFileSync(file,'utf8').match(/url\(['"]?([^'")]+\.woff2)['"]?\)/)?.[1];
    if(!ref || readFileSync(resolve(dirname(file),ref)).toString('ascii',0,4)!=='wOF2') throw new Error();
  }
}

function codecs(){
  if(!probe('ffmpeg','-version') || !probe('ffprobe','-version')) throw new Error();
  const dir=mkdtempSync(join(tmpdir(),'narratoon-codec-'));
  const video=join(dir,'sample.yuv'),audio=join(dir,'sample.pcm'),clip=join(dir,'sample.mp4');
  try{
    writeFileSync(video,Buffer.alloc(64*64*3,128));
    writeFileSync(audio,Buffer.alloc(2*1600*2));
    ff(['-f','rawvideo','-pixel_format','yuv420p','-video_size','64x64','-framerate','30','-i',video,
      '-f','s16le','-ar','48000','-ac','1','-i',audio,'-c:v','libx264','-c:a','aac',clip]);
    ff(['-xerror','-i',clip,'-c:v','rawvideo','-c:a','pcm_s16le','-f','null','-']);
  } finally {
    for(const file of [video,audio,clip]){
      try {unlinkSync(file);} catch { /* A failed encoder may leave no output. */ }
    }
    rmdirSync(dir);
  }
}

async function main(){
  const action=process.argv[2]??'status';
  if(!['status','create'].includes(action) || process.argv.length>3){
    console.error('Use npm run storage or npm run storage -- create.');
    process.exitCode=1;
    return;
  }
  const storage=await openStorage();
  try{
    console.log('Local database, indexes and private media access ready.');
    if(storage.availableBytes<256*1024*1024){
      console.error('Low space. Free storage before rendering.');
      process.exitCode=1;
    }
    const {projects}=storage.library;
    if(action==='create'){
      const created=await projects.create('Untitled project',{mode:'manual',plan:{schemaVersion:1}});
      if(!await projects.open(created.id)) throw new Error();
      console.log('Blank project saved.');
    }
    const records=await projects.list();
    for(const project of records) if(!await projects.open(project._id)) throw new Error();
    console.log('Projects with saved drafts',records.length);
  } finally {await storage.close();}
  const checks=[
    ['Rendering browser',browserPath,'Install a supported browser.'],
    ['Latin and Devanagari font files',fonts,'Restore bundled font packages.'],
    ['Asset registry',()=>{if(!installed.size) throw new Error();},'Restore bundled artwork.'],
    ['Audio and video codecs',codecs,'Check FFmpeg, ffprobe and temporary storage.'],
  ] as const;
  for(const [name,run,repair] of checks){
    try {run();console.log(name+' ready.');}
    catch {console.error(name+' unavailable. '+repair);process.exitCode=1;}
  }
}

main().catch(error=>{
  console.error(error instanceof StartupError?error.message:'Library operation failed. Check database access and saved draft references.');
  process.exitCode=1;
});
