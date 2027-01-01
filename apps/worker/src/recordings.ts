import {existsSync,readdirSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {z} from 'zod';

const identity=z.object({manifest:z.object({sceneId:z.string()})});

// Numbered folders are storage slots. The timeline owns the scene identity.
export function recordings(root='recordings'){
  const folders=new Map<string,string>();
  const occupied=new Set<string>();
  for(const entry of readdirSync(root,{withFileTypes:true})){
    if(!entry.isDirectory() || !/^[1-9][0-9]*$/.test(entry.name)) continue;
    const folder=join(root,entry.name);
    const file=join(folder,'timeline.json');
    if(!existsSync(file)) continue;
    const {sceneId}=identity.parse(JSON.parse(readFileSync(file,'utf8'))).manifest;
    if(folders.has(sceneId)) throw new Error('DUPLICATE_RECORDING');
    folders.set(sceneId,folder);
    occupied.add(folder);
  }
  return {folders,occupied};
}

export function timingFolder(id:string,order:number){
  if(!existsSync('recordings')) return 'recordings';
  const {folders,occupied}=recordings();
  const existing=folders.get(id);
  if(existing) return existing;
  const folder=join('recordings',String(order));
  if(occupied.has(folder)) throw new Error('RECORDING_SLOT_IN_USE');
  return existsSync(folder)?folder:'recordings';
}
