import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import synth from 'espeak-ng';
import { fps, frames, phrases, samplesPerFrame } from '../../../packages/visuals/src/router.js';
import { executable } from './media-tools.js';

const bytesPerFrame = samplesPerFrame * 2;
const ff = (args: string[]) => execFileSync(executable('ffmpeg'), ['-v','error','-nostdin', ...args],
  {windowsHide: true, stdio: ['ignore','pipe','pipe'], maxBuffer: 4_000_000});

function decode(path: string, maxFrames: number) {
  const wave = ff(['-protocol_whitelist','file','-f','wav','-i',path,'-ac','1','-ar','48000','-c:a','pcm_s16le','-f','wav','pipe:1']);
  // FFmpeg writes unbounded chunk sizes to pipes. Skip metadata, then read to EOF.
  let offset = 12;
  while (offset + 8 <= wave.length && wave.toString('ascii', offset, offset+4) !== 'data') {
    const length = wave.readUInt32LE(offset+4);
    offset += 8 + length + (length % 2);
  }
  const pcm = wave.subarray(offset+8);
  if (!pcm.some(Boolean) || pcm.length > maxFrames * bytesPerFrame) {
    throw new Error('Invalid length or silent WAV');
  }
  return pcm;
}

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
  const browserExecutable = ['C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/usr/bin/google-chrome','/usr/bin/chromium','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
    .find(path => existsSync(path));
  if (!browserExecutable) throw new Error('Browser required');
  mkdirSync('renders', {recursive:true});
  const dir = mkdtempSync(resolve('renders/router-'));
  stage = 'speech preparation (check WAV timing and format)';
  const speech = await narration(dir, process.argv.includes('--recorded'));
  stage = 'local bundle';
  const serveUrl = await bundle({entryPoint: resolve('dist/packages/visuals/src/scene.js'),
    outDir: join(dir,'bundle'), publicDir: null});
  stage = 'browser startup';
  const composition = await selectComposition({serveUrl, id: 'Router', browserExecutable});
  const silent = join(dir,'silent.mp4');
  stage = 'scene render';
  await renderMedia({composition, serveUrl, browserExecutable, codec:'h264', outputLocation: silent,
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
