import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {executable} from './media-tools.js';
import {ff,waveSamples} from './pcm.js';
import {minFrames,maxFrames} from './pacing.js';

type Speech={start:number;end:number};
export function requireSpeech(pcm:Buffer,intervals:Speech[]){
  if(!intervals.length) throw new Error('MISSING_SPEECH');
  for(const {start,end} of intervals){
    if(start<0 || end<=start || end*2>pcm.length) throw new Error('TRUNCATED_AUDIO');
    let energy=0;
    for(let i=start;i<end;i++) energy+=pcm.readInt16LE(i*2)**2;
    if(energy/(end-start)<32**2) throw new Error('QUIET_PHRASE');
  }
}

function probe(file:string,args:string[]){
  return JSON.parse(execFileSync(executable('ffprobe'),
    ['-v','error','-protocol_whitelist','file',...args,'-of','json',file],
    {encoding:'utf8',stdio:'pipe',windowsHide:true,maxBuffer:4_000_000}));
}

export function fingerprint(file:string){
  const bytes=readFileSync(file);
  return {bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')};
}

export function validateMaster(file:string,frames:number,intervals:Speech[]){
  if(!Number.isInteger(frames) || frames<minFrames || frames>maxFrames) throw new Error('DURATION');
  const {streams,format}=probe(file,['-show_streams','-show_format']);
  const [v,a]=streams;
  const seconds=frames/30;
  const close=(value:unknown,target:number,tolerance:number)=>Math.abs(Number(value)-target)<=tolerance;
  if(streams.length!==2 || !format.format_name.split(',').includes('mp4') ||
    !close(format.duration,seconds,0.001) || !(Number(format.duration)>=60 && Number(format.duration)<=90) ||
    v.codec_type!=='video' || v.codec_name!=='h264' || v.width!==1080 || v.height!==1920 ||
    v.pix_fmt!=='yuv420p' || v.avg_frame_rate!=='30/1' || v.r_frame_rate!=='30/1' ||
    Number(v.nb_frames)!==frames || !close(v.duration,seconds,0.00001) ||
    a.codec_type!=='audio' || a.codec_name!=='aac' || Number(a.sample_rate)!==48000 ||
    a.channels!==1 || !close(a.duration,seconds,0.001) ||
    ![v,a].every(s=>close(s.start_time,0,0.00001))) throw new Error('MASTER_PROFILE');

  const decoded=probe(file,['-select_streams','v:0','-show_frames',
    '-show_entries','frame=best_effort_timestamp_time,width,height,pix_fmt']).frames;
  if(decoded.length!==frames || decoded.some((frame:Record<string,unknown>,i:number)=>
    frame.width!==1080 || frame.height!==1920 || frame.pix_fmt!=='yuv420p' ||
    !close(frame.best_effort_timestamp_time,i/30,0.00001))) throw new Error('FRAME_DRIFT');

  ff(['-xerror','-err_detect','explode','-protocol_whitelist','file','-i',file,
    '-map','0:v:0','-c:v','rawvideo','-f','null','-']);
  const pcm=waveSamples(ff(['-xerror','-err_detect','explode','-protocol_whitelist','file','-i',file,
    '-map','0:a:0','-c:a','pcm_s16le','-f','wav','pipe:1']));
  // AAC decoding can expose the last packet's encoder padding.
  const extra=pcm.length/2-frames*1600;
  if(extra<0 || extra>=1024) throw new Error('AUDIO_LENGTH');
  requireSpeech(pcm,intervals);
  return {...fingerprint(file),frames,seconds,width:v.width,height:v.height,fps:30,
    video:v.codec_name,audio:a.codec_name,sampleRate:48000};
}

export function validateSegment(file:string,frames:number){
  const {streams}=probe(file,['-show_streams','-count_packets']);
  const [v]=streams;
  if(streams.length!==1 || v.codec_type!=='video' || v.codec_name!=='h264' ||
    v.width!==1080 || v.height!==1920 || v.pix_fmt!=='yuv420p' ||
    v.avg_frame_rate!=='30/1' || Number(v.nb_read_packets)!==frames ||
    !(Math.abs(Number(v.duration)-frames/30)<=0.00001)) throw new Error('INVALID_SEGMENT');
}
