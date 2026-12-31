import {writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {z} from 'zod';
import {boundary} from '../../../packages/contracts/src/timing.js';
import {id,type Scene} from '../../../packages/contracts/src/scene.js';

export const manualInput=z.strictObject({
  clipChecksum:z.string(),revision:z.string(),confirmed:z.literal(true),
  phrases:z.array(boundary.extend({id})),
  reviewedPhraseFallbacks:z.array(z.int().nonnegative()).optional(),
});

// Offline marking aid. Keep user text out of executable markup and external requests.
export function writeMarks(dir:string,scene:Scene,pcm:Buffer,clipChecksum:string,revision:string) {
  const header=Buffer.alloc(44);
  header.write('RIFF');
  header.writeUInt32LE(pcm.length+36,4);
  header.write('WAVEfmt ',8);
  header.writeUInt32LE(16,16);
  header.writeUInt16LE(1,20);
  header.writeUInt16LE(1,22);
  header.writeUInt32LE(48000,24);
  header.writeUInt32LE(96000,28);
  header.writeUInt16LE(2,32);
  header.writeUInt16LE(16,34);
  header.write('data',36);
  header.writeUInt32LE(pcm.length,40);
  const wave=Buffer.concat([header,pcm]).toString('base64');
  const phrases=scene.phrases.map(({id})=>({id,startMs:null,endMs:null}));
  const template={clipChecksum,revision,confirmed:false,phrases,reviewedPhraseFallbacks:[]};
  writeFileSync(join(dir,'marks.json'),JSON.stringify(template,null,2));
  const text=JSON.stringify(scene.phrases.map(p=>p.spokenText)).replaceAll('<','\\u003c');
  const spans=scene.animations.flatMap((a,i)=>a.wordSpan?[i]:[]);
  writeFileSync(join(dir,'mark.html'),`<!doctype html><html lang="en"><meta charset="utf-8">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; media-src data:; script-src 'unsafe-inline'; style-src 'unsafe-inline'">
    <title>Mark speech boundaries</title>
    <style>body{max-width:760px;margin:5vh auto;font:18px system-ui;background:#fff8e9;color:#261e35}
    audio{width:100%;position:sticky;top:0}button,input{font:inherit;padding:6px;margin:4px}
    input{width:110px}button{background:#e1d6ff;border:1px solid;border-radius:8px}</style>
    <h1>Mark speech boundaries</h1>
    <p>Play the clip. Tap Start and End for each phrase or type milliseconds. Confirm after listening.</p>
    <audio controls src="data:audio/wav;base64,${wave}"></audio>
    <form><section></section><p id="notice"></p><button>Confirm and save marks</button></form>
    <script>
    const audio=document.querySelector('audio'), form=document.querySelector('form');
    const data=${JSON.stringify(template)}, text=${text};
    const section=form.querySelector('section');
    data.phrases.forEach((p,i)=>{
      const label=document.createElement('p');
      label.textContent=(i+1)+'. '+text[i];
      section.append(label);
      for(const field of ['startMs','endMs']){
        const button=document.createElement('button'), input=document.createElement('input');
        button.type='button';button.textContent=field==='startMs'?'Start':'End';
        input.type='number';input.required=true;input.min=0;input.max=${Math.ceil(pcm.length/96)};
        input.setAttribute('aria-label','Phrase '+(i+1)+' '+field);
        input.oninput=()=>p[field]=input.valueAsNumber;
        button.onclick=()=>{input.value=Math.round(audio.currentTime*1000);input.oninput()};
        section.append(button,input);
      }
    });
    for(const index of ${JSON.stringify(spans)}){
      const label=document.createElement('label'), box=document.createElement('input');
      box.type='checkbox';box.required=true;box.value=index;
      label.append(box,'Use phrase start for animation index '+index+' instead of word timing');
      section.append(document.createElement('br'),label);
    }
    form.onsubmit=e=>{
      e.preventDefault();
      if(data.phrases.some((p,i)=>p.startMs>=p.endMs || (i && p.startMs<data.phrases[i-1].endMs))){
        document.getElementById('notice').textContent='Correct reversed or overlapping intervals.';
        return;
      }
      data.confirmed=true;
      data.reviewedPhraseFallbacks=Array.from(section.querySelectorAll(':checked'),box=>Number(box.value));
      const link=document.createElement('a');
      link.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
      link.download='marks.json';link.click();
    };
    </script></html>`);
}
