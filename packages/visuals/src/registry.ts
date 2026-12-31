import {templateRules} from '../../contracts/src/templates.js';
import type {Approval,Catalog,Scene} from '../../contracts/src/index.js';
import type {Glyph} from './art.js';

type Template=Scene['template'];
export type Point=readonly [number,number];
const ports={left:[0,100],right:[200,100],top:[100,0],bottom:[100,200]} as const;
const nodes=['hero','center','top','left','right','bottom','badge','summary'];
function entry(key:string,glyph:Glyph,tags:string[],slots=nodes,type='illustration') {
  return {
    key,version:'1.0',glyph,tags,slots,type,ports,width:200,height:200,viewBox:'0 0 200 200',
    sizes:['small','regular'],source:'Narratoon AI',rights:'Original project artwork',
    fileId:'art.tsx#'+glyph,
    templates:(Object.keys(templateRules) as Template[]).filter(t=>slots.some(s=>templateRules[t].slots.includes(s))),
  };
}
const records=[
  entry('network.phone','phone',['internet','mobile','device']),
  entry('network.router','router',['internet','wireless','wifi']),
  entry('network.server','server',['internet','web','host']),
  entry('network.packet','packet',['internet','data','request'],['path','badge','hero'],'icon'),
  entry('plant.seedling','plant',['plant','photosynthesis','leaves']),
  entry('plant.sun','sun',['light','energy','sunlight']),
  entry('plant.roots','roots',['plant','soil','absorption']),
  entry('plant.water','water',['rain','moisture','drop'],[...nodes,'path']),
  entry('primitive.label','shape',['shape','label','fallback'],[...nodes,'path'],'primitive'),
  entry('network.connector','connector',['network','link'],['path'],'connector'),
  entry('primitive.arrow','arrow',['direction','flow'],['path'],'connector'),
];
export type Asset=typeof records[number];
// Keep older entries here when adding a revision. Exact lookups never select a newer version.
const versions=new Map(records.map(a=>[a.key+'@'+a.version,a]));
export const installed=new Map(records.map(a=>[a.key,a]));
export const catalog:Catalog={
  templates:new Map((Object.keys(templateRules) as Template[]).map(t=>[t,templateRules[t].version])),
  assets:installed,
};
export function findAssets(template:Template,slot:string,query='') {
  const term=query.trim().toLowerCase();
  if(!templateRules[template].slots.includes(slot)) return [];
  return [...installed.values()].filter(a=>a.templates.includes(template) && a.slots.includes(slot) &&
    [a.key,...a.tags].some(tag=>tag.includes(term)));
}

export function pinnedAsset(key:string,pins:Approval['pins']) {
  const asset=versions.get(key+'@'+pins.assets[key]);
  if(!asset) throw new Error('PINNED_ASSET_UNAVAILABLE');
  return asset;
}

type Item=Scene['objects'][number];
export function proposeShape(item:Item) {
  if(installed.has(item.asset)) throw new Error('ASSET_ALREADY_INSTALLED');
  return {missing:item.asset,objectId:item.id,slot:item.slot,label:item.label};
}
export function applyShape(item:Item,proposal:ReturnType<typeof proposeShape>,confirmed:boolean):Item {
  if(!confirmed || !proposal.label.trim() || item.asset!==proposal.missing || item.id!==proposal.objectId ||
     item.slot!==proposal.slot || installed.has(item.asset)) throw new Error('FALLBACK_REVIEW_REQUIRED');
  return {...item,asset:'primitive.label',label:proposal.label.trim()};
}
