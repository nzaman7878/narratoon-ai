import {createHash} from 'node:crypto';
import {existsSync,readFileSync,statSync} from 'node:fs';
import {resolve} from 'node:path';
import type {Scene} from '../../../packages/contracts/src/index.js';
import {style} from '../../../packages/contracts/src/narration.js';
import {ff,waveSamples} from './pcm.js';

const hash=(input:Buffer|string)=>createHash('sha256').update(input).digest('hex');
export function audioKey(operation:string,provider:string,model:string,voiceId:string,language:string,phrases:string[]){
  return hash(JSON.stringify(['mono48-v1',operation,provider,model,voiceId,language,style,phrases]));
}
export function spokenRevision(scene:Scene){
  return hash(JSON.stringify([scene.id,scene.language,scene.narration,
    scene.phrases.map(p=>[p.id,p.spokenText]),scene.animations]));
}

export function openSpeech(folder:string){
  const files=['speech.wav','speech.mp3'].filter(f=>existsSync(resolve(folder,f)));
  if(files.length!==1) throw new Error('EXPECTED_ONE_CLIP');
  const file=resolve(folder,files[0]!);
  if(!statSync(file).isFile()) throw new Error('EXPECTED_FILE');
  const clipChecksum=hash(readFileSync(file));
  const unchanged=()=>hash(readFileSync(file))===clipChecksum;
  const format=file.endsWith('.wav')?'wav':'mp3';
  const decode=(rate:string)=>waveSamples(ff(['-xerror','-protocol_whitelist','file','-f',format,'-i',file,
    '-map','0:a:0','-ac','1','-ar',rate,'-f','wav','pipe:1']));
  const pcm=decode('48000');
  if(!pcm.some(Boolean) || pcm.length>90*48000*2 || !unchanged()) throw new Error('INVALID_SPEECH');
  return {clipChecksum,pcm,unchanged,decode};
}
