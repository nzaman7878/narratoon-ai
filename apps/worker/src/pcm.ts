import {execFileSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {samplesPerFrame} from '../../../packages/visuals/src/router.js';
import {executable} from './media-tools.js';

export const bytesPerFrame = samplesPerFrame * 2;
export const ff = (args: string[]) => execFileSync(executable('ffmpeg'), ['-v','error','-nostdin', ...args],
  {windowsHide: true, stdio: ['ignore','pipe','pipe'], maxBuffer: 90 * 48000 * 2 + 65536});

export function decode(path: string, maxFrames: number) {
  const wave = ff(['-protocol_whitelist','file','-f','wav','-i',path,'-ac','1','-ar','48000','-c:a','pcm_s16le','-f','wav','pipe:1']);
  const pcm=waveSamples(wave);
  if (!pcm.some(Boolean) || pcm.length > maxFrames * bytesPerFrame) {
    throw new Error('Invalid length or silent WAV');
  }
  return pcm;
}

export function waveSamples(wave:Buffer) {
  // FFmpeg writes unbounded chunk sizes to pipes. Skip metadata, then read to EOF.
  let offset = 12;
  while (offset + 8 <= wave.length && wave.toString('ascii', offset, offset+4) !== 'data') {
    const length = wave.readUInt32LE(offset+4);
    offset += 8 + length + (length % 2);
  }
  if(offset+8>=wave.length || wave.length%2) throw new Error('INVALID_AUDIO');
  return wave.subarray(offset+8);
}

export function browserPath() {
  const browserExecutable = ['C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/usr/bin/google-chrome','/usr/bin/chromium','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
    .find(path => existsSync(path));
  if (!browserExecutable) throw new Error('Browser required');
  return browserExecutable;
}
