import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {duration,fps,slot,validate} from '../dist/packages/visuals/src/internet.js';
import {validateMaster} from '../dist/apps/worker/src/master.js';
import {bytesPerFrame,ff,waveSamples} from '../dist/apps/worker/src/pcm.js';
import {detect} from '../dist/apps/worker/src/trial.js';

const folder=process.argv[2];
assert.match(folder??'',/^renders[/\\]internet-[a-zA-Z0-9_-]+$/);
const rows=[],marks=['mode,scene,phrase,scheduledMs,decodedSpeechMs,animationMs,heardMs,observedMs,intentionalOffsetMs'];
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const ms=frame=>Math.round(frame*1000/fps);
for(const label of ['cold','en','hi','roman','mixed']){
  const meta=JSON.parse(readFileSync(join(folder,label+'.json'),'utf8'));
  assert.equal(meta.recorded,false);
  const cues=validate(meta.cues);
  const file=join(folder,label+'.mp4');
  const profile=validateMaster(file,duration,cues.map(c=>({start:c.start*1600,end:c.end*1600})));
  const decode=args=>ff(['-xerror','-protocol_whitelist','file','-i',file,...args,'pipe:1']);
  const audio=decode(['-map','0:a:0','-c:a','copy','-f','adts']);
  const pcm=waveSamples(decode(['-map','0:a:0','-c:a','pcm_s16le','-f','wav']));
  const actual=detect(pcm.subarray(0,duration*bytesPerFrame));
  const errors=actual.map((cue,i)=>ms(Math.abs(cue.start-cues[i].start)));

  // A text-free patch inside the panel switches between cream and ink.
  const pixels=(x,y)=>decode(['-an','-vf','crop=8:8:'+x+':'+y+',scale=1:1,format=rgb24',
    '-c:v','rawvideo','-threads','1','-f','image2pipe']);
  const panel=pixels(200,1352);
  assert.equal(panel.length,duration*3);
  let mismatches=0;
  for(let frame=0;frame<duration;frame++){
    const cue=cues[Math.floor(frame/slot)];
    const scene=Math.floor(frame/(slot*3));
    const visible=(panel[frame*3]>128)===(scene===0||scene===7);
    if(visible!==(frame>=cue.start&&frame<cue.end))mismatches++;
  }

  // The moving orange packet appears on the second phrase in each scene.
  const packet=pixels(346,820);
  assert.equal(packet.length,duration*3);
  const animations=[];
  for(let scene=0;scene<8;scene++){
    const i=3*scene+1;
    let frame=scene*3*slot;
    const end=frame+3*slot;
    while(frame<end&&packet[3*frame]-packet[3*frame+2]<100)frame++;
    animations.push(frame===end?null:ms(frame));
    if([0,3,7].includes(scene)){
      for(const j of [i-1,i,i+1])marks.push([label,scene+1,j+1,ms(cues[j].start),ms(actual[j].start),
        j===i?animations.at(-1):'','','',''].join(','));
    }
  }
  const motionErrors=animations.map((v,i)=>v===null?null:Math.abs(v-ms(actual[i*3+1].start)));
  const row={label,profile,audio:digest(audio),cues,errors,animations,motionErrors,mismatches};
  rows.push(row);
  console.log(label,'frames',profile.frames,'caption mismatches',mismatches,
    'max start error ms',Math.max(...errors),'motion errors ms',motionErrors.join(','));
}
const [cold,en,,roman,mixed]=rows;
console.log('English identical',cold.profile.sha256===en.profile.sha256,'same Hinglish AAC',roman.audio===mixed.audio);
writeFileSync(join(folder,'playback-checks.json'),JSON.stringify(rows,null,2));
const sheet=join(folder,'cue-sheet.csv');
if(!existsSync(sheet))writeFileSync(sheet,marks.join('\r\n')+'\r\n',{flag:'wx'});
assert.equal(roman.audio,mixed.audio);
assert.deepEqual(roman.cues,mixed.cues);
assert.ok(rows.every(r=>r.mismatches===0&&[...r.errors,...r.motionErrors].every(e=>e!==null&&e<=200)));
