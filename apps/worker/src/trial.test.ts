import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {join} from 'node:path';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {duration, fps, lines, manual, slot, speech, validate, variants, voiceFor} from '../../../packages/visuals/src/internet.js';
import {bytesPerFrame} from './pcm.js';
import {detect, track} from './trial.js';

test('eight scenes, four scripts and 24 timed phrases per script',()=>{
  assert.equal(duration/fps,64);
  assert.equal(lines.length,8*3);
  assert.equal(manual.length,lines.length);
  assert.equal(validate(manual),manual);
  for(const line of lines) for(const caption of line.slice(0,4)) {
    assert.ok(caption.split('/').length<=2);
    assert.ok(caption.split('/').every(part=>part.trim().length>0));
  }
  assert.match(speech('en',4),/D N S/);
  assert.match(speech('en',5),/I P/);
  assert.match(speech('roman',1),/दो/);
  assert.equal(voiceFor('mixed'),voiceFor('roman'));
  for(const i of lines.keys()) assert.equal(speech('mixed',i),speech('roman',i));
  assert.equal(variants.length,4);
});

test('energy detector follows variable starts and ends without accumulating drift',()=>{
  const track = Buffer.alloc(duration*bytesPerFrame);
  const expected = manual.map((_,i)=>{
    const start=i*slot+3*(1+i%3);
    const end=i*slot+60+3*(i%4);
    track.fill(40,start*bytesPerFrame,end*bytesPerFrame);
    return {start,end};
  });
  assert.deepEqual(detect(track),expected);
  assert.throws(()=>detect(track.subarray(2)));
  track.fill(0,slot*bytesPerFrame,2*slot*bytesPerFrame);
  assert.throws(()=>detect(track));
});

test('manual cues reject missing, reversed and overlapping boundaries',()=>{
  assert.throws(()=>validate(manual.slice(1)));
  for(const end of [0,3,3.5,slot+5]) {
    assert.throws(()=>validate([{start:3,end},...manual.slice(1)]));
  }
});

test('manual Hinglish fallback uses the existing track with no detection', async()=>{
  const dir=mkdtempSync(join(tmpdir(),'timing-'));
  try {
    const {writeFileSync}=await import('node:fs');
    writeFileSync(join(dir,'roman.pcm'),Buffer.alloc(duration*bytesPerFrame,1));
    const result=await track(dir,'mixed',false,true);
    assert.deepEqual(result.cues,manual);
    assert.equal(result.path,join(dir,'roman.pcm'));
  } finally {
    rmSync(dir,{recursive:true,force:true});
  }
});
