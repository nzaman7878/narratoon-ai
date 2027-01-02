import {strict as assert} from 'node:assert';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {schedule} from '../dist/apps/worker/src/pacing.js';
import {validateMaster} from '../dist/apps/worker/src/master.js';
import {ff} from '../dist/apps/worker/src/pcm.js';
import {openSpeech} from '../dist/apps/worker/src/speech.js';

const segment=(speechFrames,silenceFrames=0)=>({speechFrames,silenceFrames,transitionFrames:0});
for(const frames of [1799,1800,2700,2701]){
  assert.equal(schedule([segment(frames)],false).ok,[1800,2700].includes(frames));
}
for(const direction of [-1,1]){
  const target=direction===1?1800:2700;
  const gaps=Array.from({length:10},()=>segment(target/10-10-direction*6,10));
  const result=schedule(gaps,true);
  assert.equal(result.total,target);
  assert.ok(result.segments.every(s=>Math.abs(s.changeFrames)<=7));
  gaps[0].speechFrames-=direction;
  assert.equal(schedule(gaps,true).ok,false);
}
assert.equal(schedule([segment(1792)],true).ok,false);
assert.equal(schedule([segment(1793)],true).total,1800);

const dir=mkdtempSync(join(tmpdir(),'narratoon-duration-'));
try{
  const image=join(dir,'pixel.png');
  writeFileSync(image,Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64'));
  const tone=['-f','lavfi','-i','sine=frequency=440:sample_rate=48000'];
  for(const format of ['wav','mp3']){
    const path=join(dir,'speech.'+format);
    ff([...tone,'-t','1',path]);
    assert.equal(openSpeech(dir).pcm.length,96000);
    rmSync(path);
  }
  console.log('T08 decoded both formats');
  for(const seconds of [60,90]){
    const file=join(dir,seconds+'.mp4');
    ff(['-loop','1','-framerate','30','-i',image,...tone,'-t',String(seconds),
      '-vf','scale=1080:1920','-pix_fmt','yuv420p','-c:v','libx264','-preset','ultrafast',
      '-c:a','aac',file]);
    const end=48000*seconds;
    const report=validateMaster(file,seconds*30,[{start:end-4800,end}]);
    assert.equal(report.seconds,seconds);
    console.log('T04 decoded',seconds,'seconds');
  }
}finally{rmSync(dir,{recursive:true,force:true});}
