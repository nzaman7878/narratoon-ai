import {copyFileSync,existsSync,mkdirSync,readFileSync,renameSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {fingerprint,validateSegment} from './master.js';

const defaultRoot=join('renders','segment-cache-v1');
export type Piece={
  kind:'scene'|'hold'|'transition';
  frames:number;
  key:string;
};
export type CacheEntry=Piece & {
  position:number;
  status:'hit'|'miss'|'rebuilt';
  bytes:number;
  sha256:string;
};

export async function materialize(piece:Piece,position:number,output:string,
  render:()=>Promise<void>,root=defaultRoot):Promise<CacheEntry>{
  mkdirSync(root,{recursive:true});
  const video=join(root,piece.key+'.mp4');
  const meta=join(root,piece.key+'.json');
  const present=existsSync(meta) || existsSync(video);
  if(present){
    try {
      const stored=JSON.parse(readFileSync(meta,'utf8'));
      if(stored.key===piece.key && stored.kind===piece.kind && stored.frames===piece.frames){
        // Verify the private run copy so a concurrent cache replacement cannot
        // change the segment between verification and concat.
        const copy=output+'.reuse';
        copyFileSync(video,copy);
        const actual=fingerprint(copy);
        if(actual.bytes===stored.bytes && actual.sha256===stored.sha256){
          validateSegment(copy,piece.frames);
          renameSync(copy,output);
          return {...piece,position,...actual,status:'hit'};
        }
      }
    } catch {
      // Missing, incomplete and damaged entries are recoverable misses.
    }
  }
  await render();
  validateSegment(output,piece.frames);
  const record={...piece,...fingerprint(output)};
  // Both temporary names live in this unique assembly run on the cache volume.
  copyFileSync(output,output+'.pending');
  writeFileSync(output+'.json',JSON.stringify(record));
  renameSync(output+'.pending',video);
  renameSync(output+'.json',meta);
  return {...record,position,status:present?'rebuilt':'miss'};
}
