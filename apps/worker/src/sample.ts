import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import synth from 'espeak-ng';
import { fps, frames, phrases } from '../../../packages/visuals/src/router.js';
import { executable } from './media-tools.js';
import { prepareRouter, fixture } from './router-contract.js';
import { browserPath, bytesPerFrame, decode, ff } from './pcm.js';

async function narration(dir: string, recorded: boolean) {
  const track = Buffer.alloc(frames * bytesPerFrame);
  if (recorded) {
    const pcm = decode(resolve('recordings/router.wav'), frames);
    if (pcm.length < phrases[1].end * bytesPerFrame) throw new Error('Incomplete recording');
    pcm.copy(track);
  } else {
    for (const phrase of phrases) {
      const voice = await synth({arguments: ['-v','hi','-s',String(phrase.speed),'-z','-w','voice.wav',phrase.speech]});
      const path = join(dir, phrase.start + '.wav');
      writeFileSync(path, voice.FS.readFile('voice.wav'));
      decode(path, phrase.end - phrase.start).copy(track, phrase.start * bytesPerFrame);
    }
  }
  for (const {start, end} of phrases) {
    if (!track.subarray(start * bytesPerFrame, end * bytesPerFrame).some(Boolean)) {
      throw new Error('Empty phrase');
    }
  }
  const path = join(dir, 'speech.pcm');
  writeFileSync(path, track);
  return path;
}

let stage = 'preflight';
async function main() {
  const checked=prepareRouter(fixture('v1'));
  if (!checked.ok) {
    for (const {code,field} of checked.errors) console.error(code,field);
    process.exitCode=1;
    return;
  }
  const browserExecutable = browserPath();
  mkdirSync('renders', {recursive:true});
  const dir = mkdtempSync(resolve('renders/router-'));
  stage = 'speech preparation (check WAV timing and format)';
  const speech = await narration(dir, process.argv.includes('--recorded'));
  stage = 'local bundle';
  const serveUrl = await bundle({entryPoint: resolve('dist/packages/visuals/src/scene.js'),
    outDir: join(dir,'bundle'), publicDir: null});
  stage = 'browser startup';
  const inputProps = {data:checked.value.data};
  const composition = await selectComposition({inputProps, serveUrl, id: 'Router', browserExecutable});
  const silent = join(dir,'silent.mp4');
  stage = 'scene render';
  await renderMedia({inputProps, composition, serveUrl, browserExecutable, codec:'h264', outputLocation: silent,
    concurrency: 2, muted:true, pixelFormat:'yuv420p', crf:16});
  stage = 'audio mux';
  const output = join(dir,'router.mp4');
  ff(['-i',silent,'-f','s16le','-ar','48000','-ac','1','-i',speech,
    '-c:v','copy','-c:a','aac','-b:a','128k','-movflags','+faststart',output]);
  stage = 'media validation';
  const report = JSON.parse(execFileSync(executable('ffprobe'),
    ['-v','error','-show_streams','-of','json',output], {encoding:'utf8',windowsHide:true,stdio:'pipe'}));
  const [video,audio] = report.streams;
  if (video.codec_name !== 'h264' || video.width !== 1080 || video.height !== 1920 ||
      video.avg_frame_rate !== '30/1' || Number(video.nb_frames) !== frames ||
      audio.codec_name !== 'aac' || Number(audio.sample_rate) !== 48000 ||
      !Number.isFinite(Number(audio.duration)) || Math.abs(Number(audio.duration) - frames / fps) > 0.025) throw new Error('Unexpected media');
  console.log('Verified 105 frames and AAC audio. Open renders/' + basename(dir) + '/router.mp4');
}

main().catch(() => {
  console.error('Router fixture failed during ' + stage + '. Check local prerequisites in README.');
  process.exitCode = 1;
});
