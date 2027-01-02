import {execFile} from 'node:child_process';
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {z} from 'zod';
import type {Scene} from '../../contracts/src/index.js';

// The optional model runs in an isolated process. Only clean, mono 16 kHz
// samples go to stdin. Neither transcript nor model output goes to logs.
const transcribe = String.raw`
import sys, json, os
os.environ['HF_HUB_OFFLINE']='1'
import numpy as np
from faster_whisper import WhisperModel
from importlib.metadata import version
model=WhisperModel(sys.argv[1],device='cpu',compute_type='int8',local_files_only=True)
audio=np.frombuffer(sys.stdin.buffer.read(),dtype='<i2').astype(np.float32)/32768
segments,_=model.transcribe(audio,language=sys.argv[2] or None,word_timestamps=True,condition_on_previous_text=False)
words=[[w.word,round(w.start*1000),round(w.end*1000),float(w.probability)]
       for segment in segments for w in (segment.words or [])]
print(json.dumps(dict(version=version('faster-whisper'),words=words)))
`;
const ms=z.int().nonnegative();
const response=z.strictObject({
  version:z.string().regex(/^\d+(\.\d+)+$/),
  words:z.array(z.tuple([z.string(),ms,ms,z.number().min(0).max(1)])).min(1),
});
const normalize=(word:string)=>word.normalize('NFC').trim().toLowerCase().replace(/^\p{P}+|\p{P}+$/gu,'');

export async function align(scene:Scene,pcm16k:Buffer) {
  const model=resolve('private/model');
  if (!existsSync(model) || scene.narration.pronunciations.length) return;
  try {
    const language={english:'en',hindi:'hi',hinglish:''}[scene.language];
    const raw=await new Promise<string>((resolve,reject)=>{
      const child=execFile('python',['-I','-c',transcribe,model,language],{
        windowsHide:true,timeout:180000,encoding:'utf8',
      },(error,stdout)=>error?reject(error):resolve(stdout));
      child.stdin?.on('error',reject);
      child.stdin?.end(pcm16k);
    });
    const {words,version}=response.parse(JSON.parse(raw));
    let index=0, confidence=1, previous='';
    const phrases=scene.phrases.map(p=>{
      const bounds=p.spokenText.trim().split(/\s+/u).map(token=>{
        const observed=words[index++];
        const expected=normalize(token);
        if (!observed || !expected || expected===previous ||
            expected!==normalize(observed[0]) || observed[3]<0.85) throw new Error('UNCERTAIN');
        previous=expected;
        confidence=Math.min(confidence,observed[3]);
        return {startMs:observed[1],endMs:observed[2]};
      });
      return {id:p.id,startMs:bounds[0]!.startMs,endMs:bounds.at(-1)!.endMs,words:bounds};
    });
    if (index===words.length) return {phrases,confidence,version};
  } catch {
    // Missing runtimes, low confidence and unmatched text all need manual marks.
    return;
  }
}
