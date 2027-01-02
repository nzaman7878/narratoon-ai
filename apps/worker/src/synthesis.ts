import {providerResponse} from './provider-response.js';
import {execFileSync} from 'node:child_process';
import synth from 'espeak-ng';
import type {Send} from './providers.js';
import {waveSamples} from './pcm.js';
import {executable} from './media-tools.js';

export function convert(input:Buffer,format:'wav'|'s16le',rate:number){
  const wave=execFileSync(executable('ffmpeg'),['-v','error','-nostdin','-xerror','-protocol_whitelist','pipe',
    '-f',format,...(format==='s16le'?['-ar','24000','-ac','1']:[]),'-i','pipe:0',
    '-ac','1','-ar',String(rate),'-f','wav','pipe:1'],
    {input,windowsHide:true,timeout:15000,maxBuffer:90*96000+1024,stdio:['pipe','pipe','pipe']});
  return rate===48000?wave:waveSamples(wave);
}

export function cleanWave(input:Buffer,format:'wav'|'s16le'){
  const bytes=convert(input,format,48000);
  let pos=12;
  while(pos+8<=bytes.length&&bytes.toString('ascii',pos,pos+4)!=='data'){
    const length=bytes.readUInt32LE(pos+4);
    pos+=8+length+length%2;
  }
  const size=bytes.length-pos-8;
  if(size<=0||size%2||size>90*96000||!bytes.subarray(pos+8).some(Boolean))throw new Error('INVALID_AUDIO');
  bytes.writeUInt32LE(bytes.length-8,4);
  bytes.writeUInt32LE(size,pos+4);
  return {bytes,sampleCount:size/2,durationMs:Math.ceil(size/96)};
}

const transcript=(content:Record<string,string|string[]>)=>
  Array.isArray(content.phrases)?content.phrases.join(' '):String(content.sentence);
export const demoSpeech:Send=async({content})=>{
  const voice=content.language==='hindi'||String(content.voice).endsWith('hindi')?'hi':'en';
  const result=await synth({arguments:['-v',voice,'-s','155','-w','demo.wav','--',transcript(content)]});
  return cleanWave(Buffer.from(result.FS.readFile('demo.wav')),'wav');
};

export function geminiSpeech(model:string,credential:string):Send{
  return async({content})=>{
    const headers=new Headers({'Content-Type':'application/json'});
    headers.set('x-goog-api-key',credential);
    const direction=content.language?'Read in '+content.language+'. '+content.style:'Read the following sentence naturally.';
    const payload=await providerResponse('https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent',{
      method:'POST',headers,redirect:'error',signal:AbortSignal.timeout(60000),
      body:JSON.stringify({
        contents:[{role:'user',parts:[{text:direction+'\nRead only this transcript verbatim:\n'+transcript(content)}]}],
        generationConfig:{responseModalities:['AUDIO'],speechConfig:{voiceConfig:{
          prebuiltVoiceConfig:{voiceName:content.voice},
        }}},
      }),
    });
    type Part={inlineData?:{mimeType:string;data:string}};
    const response=payload as {candidates?:{finishReason:string;content?:{parts:Part[]}}[]};
    const candidate=response.candidates?.[0];
    const audio=candidate?.content?.parts.flatMap(p=>p.inlineData??[])??[];
    if(candidate?.finishReason!=='STOP'||!audio.length)throw new Error('INCOMPLETE_AUDIO');
    const chunks=audio.map(a=>{
      if(!/^audio\/(?:L16|pcm)\b/i.test(a.mimeType)||!/\brate=24000\b/.test(a.mimeType)||
        !/^[A-Za-z0-9+/]+={0,2}$/.test(a.data))throw new Error('INVALID_AUDIO');
      return Buffer.from(a.data,'base64');
    });
    const pcm=Buffer.concat(chunks);
    if(pcm.length%2||pcm.length>90*48000)throw new Error('INVALID_AUDIO');
    return cleanWave(pcm,'s16le');
  };
}
