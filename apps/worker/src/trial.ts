import {readFileSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import synth from 'espeak-ng';
import {duration, fps, lines, manual, slot, speech, validate, voiceFor, type Variant} from '../../../packages/visuals/src/internet.js';
import {bytesPerFrame, decode} from './pcm.js';

// A local, phrase-only trial. Measure speech energy in 10 ms windows within
// each known recording slot. Never infer words or fill an empty slot.
export function detect(pcm: Buffer) {
  if (pcm.length !== duration * bytesPerFrame) throw new Error('Wrong duration');
  const block = 480;
  return validate(lines.map((_,i) => {
    const base = i * slot * bytesPerFrame;
    const active: number[] = [];
    for (let j=0; j+block*2<=slot*bytesPerFrame; j+=block*2) {
      let energy = 0;
      for (let k=0; k<block; k++) energy += pcm.readInt16LE(base+j+2*k)**2;
      if (energy/block > 180**2) active.push(j/(block*2));
    }
    if (active.length < 10) throw new Error('Check speech');
    return {start: i*slot + Math.floor(active[0]!*fps/100),
      end: i*slot + Math.ceil((active.at(-1)!+1)*fps/100)};
  }));
}

async function fixture(dir: string, v: Variant) {
  const pcm = Buffer.alloc(duration*bytesPerFrame);
  const wav = join(dir,'phrase.wav');
  for (const [i,cue] of manual.entries()) {
    let speed = 150;
    for (let pass=0; pass<4; pass++) {
      const engine = await synth({arguments:['-v',v==='en'?'en-us':'hi','-s',String(speed),'-z','-w','a.wav',speech(v,i)]});
      const bytes = engine.FS.readFile('a.wav');
      const seconds = (bytes.length-44)/44100;
      const next = Math.max(105,Math.round(speed*seconds/2.24));
      if (pass < 3 && next !== speed && (seconds<2.05 || seconds>2.37)) {
        speed = next;
        continue;
      }
      writeFileSync(wav,bytes);
      decode(wav, cue.end-cue.start).copy(pcm,cue.start*bytesPerFrame);
      break;
    }
  }
  return pcm;
}

export async function track(dir: string, v: Variant, recorded: boolean, fallback: boolean) {
  const voice = voiceFor(v);
  const path = join(dir,voice+'.pcm');
  const pcm = v==='mixed' ? readFileSync(path) : recorded
    ? decode(resolve('recordings',voice+'.wav'),duration) : await fixture(dir,v);
  if (pcm.length !== duration*bytesPerFrame) throw new Error('Expected 64 seconds');
  if (v!=='mixed') writeFileSync(path,pcm);
  const start = performance.now();
  const cues = fallback ? validate(manual) : detect(pcm);
  const alignmentMs = performance.now()-start;
  const offsets = cues.map((c,i) => [c.start-manual[i]!.start,c.end-manual[i]!.end]);
  return {path,cues,alignmentMs,offsets};
}
