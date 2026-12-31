import {createHash} from 'node:crypto';
import {mkdirSync,mkdtempSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {approve,validateTiming,type Scene} from '../../../packages/contracts/src/index.js';
import {GlyphArt} from '../../../packages/visuals/src/art.js';
import {applyShape,catalog,installed,proposeShape} from '../../../packages/visuals/src/registry.js';
import {TemplateFrame,type VisualScene} from '../../../packages/visuals/src/templates.js';

const locale={schemaVersion:1,language:'english',captionScript:'latin'} as const;
type NodeSpec=[slot:string,asset:string,label:string];
function scene(order:number,template:Scene['template'],purpose:string,lines:string[],nodes:NodeSpec[],
  extra:Scene['animations']=[]):Scene {
  const phrases=lines.map((text,i)=>({id:'p'+(i+1),spokenText:text,displayText:text}));
  const objects=nodes.map(([slot,asset,label])=>({id:slot,slot,asset,label}));
  return {...locale,id:'scene_'+order,order,template,purpose,phrases,objects,
    estimatedDurationMs:1500*lines.length,narration:{text:lines.join(' '),pronunciations:[]},
    animations:[...objects.filter(o=>o.slot!=='path').map((o,i)=>({
      type:'reveal' as const,objectId:o.id,anchorPhraseId:phrases[i]!.id,
    })),...extra]};
}
const move={type:'move_along_path',objectId:'path',from:'left',to:'right',anchorPhraseId:'p2'} as const;
const focus={type:'emphasis',objectId:'hero',anchorPhraseId:'p2'} as const;
function connect(from:string,to:string,anchorPhraseId:string) {
  return {type:'connect' as const,objectId:from,from,to,anchorPhraseId};
}
const internet=[
  scene(1,'hook','Where does a tap go?',['You tap a link.','A request goes out.'],
    [['hero','network.phone','Phone'],['badge','network.packet','Request']],[focus]),
  scene(2,'labeled_diagram','The route online',['Your phone','uses a router','to reach a server.'],
    [['left','network.phone','Phone'],['center','network.router','Router'],['right','network.server','Server']],
    [connect('left','center','p2'),connect('center','right','p3')]),
  scene(3,'process_flow','A packet travels',['The router forwards','a packet to the server.'],
    [['left','network.router','Router'],['right','network.server','Server'],['path','network.packet','']],[move]),
  scene(4,'takeaway','A two-way trip',['The server replies.','Your phone gets data.'],
    [['hero','network.server','Server'],['summary','network.phone','Phone']],[focus]),
];
const plant=[
  scene(1,'hook','How do plants grow?',['A tiny seedling','needs energy.'],
    [['hero','plant.seedling','Seedling'],['badge','plant.sun','Light']],[focus]),
  scene(2,'labeled_diagram','What leaves need',['Leaves use','sunlight','and water','with carbon dioxide.'],
    [['center','plant.seedling','Leaves'],['top','plant.sun','Sunlight'],['left','plant.water','Water'],
      ['right','primitive.label','CO2']],
    [connect('top','center','p2'),connect('left','center','p3'),connect('right','center','p4')]),
  scene(3,'process_flow','Water on the move',['Roots take in water.','It travels to leaves.'],
    [['left','plant.roots','Roots'],['right','plant.seedling','Leaves'],['path','plant.water','']],[move]),
  scene(4,'takeaway','Fuel for growth',['Plants use light','to make sugar.'],
    [['hero','plant.sun','Light energy'],['summary','plant.seedling','Growth']],[focus]),
];

function prepare(title:string,scenes:Scene[]) {
  const result=approve({...locale,title,objective:title,scenes},catalog);
  if(!result.ok) throw new Error(result.errors[0]!.code);
  const {plan,pins}=result.value;
  let globalStartFrame=0;
  return plan.scenes.map((scene):VisualScene=>{
    const frames=45*scene.phrases.length;
    const timing=validateTiming(scene,{
      sceneId:scene.id,durationMs:scene.estimatedDurationMs,frameCount:frames,globalStartFrame,
      clipChecksum:'0'.repeat(64),dependencyVersions:{specimen:'1.0'},alignment:{method:'manual',confirmed:true},
      phrases:scene.phrases.map(({id},i)=>({id,startFrame:i*45,endFrame:(i+1)*45,startMs:i*1500,endMs:(i+1)*1500})),
    });
    if(!timing.ok) throw new Error(timing.errors[0]!.code);
    globalStartFrame+=frames;
    const {manifest,eventFrames}=timing.value;
    return {scene,pins,frames,eventFrames,phrases:manifest.phrases};
  });
}

function card(data:VisualScene) {
  const images=Array.from({length:data.frames},(_,frame)=>{
    const svg=renderToStaticMarkup(createElement(TemplateFrame,{data,frame}));
    return Buffer.from(svg).toString('base64');
  });
  return `<article><img alt="Scene ${data.scene.order}"><div><button>Play</button>
    <input type="range" aria-label="Frame" min="0" max="${data.frames-1}" value="${data.frames-1}">
    <output></output></div><script type="application/json">${JSON.stringify(images)}</script></article>`;
}

function generate() {
  const missing=process.argv.includes('--missing');
  if(missing){
    const diagram=plant[1]!;
    const item={...diagram.objects[1]!,asset:'plant.unavailable'};
    const proposal=proposeShape(item);
    if(!process.argv.includes('--accept-shape')){
      console.error('Missing sunlight illustration. Proposed replacement is a shape labeled Sunlight. To accept, add --accept-shape.');
      process.exitCode=1;
      return;
    }
    diagram.objects[1]=applyShape(item,proposal,true);
  }
  const groups={Internet:prepare('Internet',internet),Plants:prepare('Plants',plant)};
  const html=`<!doctype html><html lang="en"><meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1"><title>Narratoon · Specimens</title>
  <style>body{margin:4vw auto;background:#241e32;color:#fff8e9;font:16px system-ui;width:min(92%,1200px)}
  section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(230px,100%),1fr));gap:20px}
  img{width:100%;border-radius:14px}div{display:flex;align-items:center;gap:8px;margin:12px 0}
  input{min-width:0;flex:1;accent-color:#ff9166}button{background:#ff9166;border:none;border-radius:20px;
  padding:8px 14px;cursor:pointer}output{font-variant-numeric:tabular-nums}</style>
  <h1>Narratoon · Motion specimens</h1><p>30 fps · Synthetic timing · Silent${missing?' · Sunlight replacement applied':''}</p>
  ${Object.entries(groups).map(([title,list])=>'<h2>'+title+'</h2><section>'+list.map(card).join('')+'</section>').join('')}
  <script>
  for(const card of document.querySelectorAll('article')){
    const images=JSON.parse(card.querySelector('script').textContent);
    const slider=card.querySelector('input'), button=card.querySelector('button');
    let timer;
    function show(i){
      slider.value=i;
      card.querySelector('img').src='data:image/svg+xml;base64,'+images[i];
      card.querySelector('output').value=(i+1)+'/'+images.length;
    }
    function stop(){clearInterval(timer);timer=null;button.textContent='Play'}
    slider.oninput=()=>{stop();show(+slider.value)};
    button.onclick=()=>{
      if(timer)return stop();
      if(+slider.value===images.length-1)show(0);
      button.textContent='Pause';
      timer=setInterval(()=>{show(+slider.value+1);if(+slider.value===images.length-1)stop()},1000/30);
    };
    show(+slider.value);
  }
  </script></html>`;
  const assets=[...installed.values()].map(asset=>{
    const markup=renderToStaticMarkup(createElement(GlyphArt,{name:asset.glyph}));
    return {...asset,sha256:createHash('sha256').update(markup).digest('hex')};
  });
  mkdirSync('renders',{recursive:true});
  const dir=mkdtempSync(join('renders','specimens-'));
  writeFileSync(join(dir,'registry.json'),JSON.stringify({assets,groups},null,2));
  writeFileSync(join(dir,'index.html'),html);
  console.log('Open '+join(dir,'index.html'));
}
generate();
