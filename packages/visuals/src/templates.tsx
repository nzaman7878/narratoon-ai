import type {Caption} from './captions.js';
import {templateRules} from '../../contracts/src/templates.js';
import type {Approval,Scene} from '../../contracts/src/index.js';
import {GlyphArt,ink,coral,paper,violet} from './art.js';
import {pinnedAsset,type Point} from './registry.js';

type Item=Scene['objects'][number];
type Position=readonly [x:number,y:number,width:number];
type Layout=Record<string,Position>;
type MeasuredPhrase={startFrame:number;endFrame:number;id:string};
export type VisualScene={
  captions?:Caption[];
  scene: Scene;
  pins: Approval['pins'];
  eventFrames:number[];
  phrases:MeasuredPhrase[];
  frames:number;
};
type Props={data:VisualScene;frame:number};

function positions(s:Scene):Layout {
  switch(s.template){
    case 'hook':return {hero:[490,805,395],badge:[793,558,112]};
    case 'takeaway':return {hero:[495,667,310],summary:[495,1083,118]};
    case 'labeled_diagram':return {
      top:[495,494,142],center:[495,796,204],left:[202,796,154],
      right:[788,796,154],bottom:[495,1100,142],
    };
    case 'process_flow':return s.objects.some(o=>o.slot==='center')?
      {left:[210,800,174],center:[495,800,174],right:[780,800,174]}:
      {left:[222,824,220],right:[768,824,220]};
  }
}

function port(from:Position,to:Position,item:Item,pins:Approval['pins']):Point {
  const [x,y,w]=from;
  const dx=to[0]-x,dy=to[1]-y;
  const side=Math.abs(dx)>Math.abs(dy)?(dx>0?'right':'left'):(dy>0?'bottom':'top');
  const [u,v]=pinnedAsset(item.asset,pins).ports[side];
  return [x+(u/200-.5)*w,y+(v/200-.5)*w];
}

const clamp=(p:number)=>Math.max(0,Math.min(1,p));
function Art({item,pins,x,y,size}:{item:Item;pins:Approval['pins'];x:number;y:number;size:number}) {
  const {glyph}=pinnedAsset(item.asset,pins);
  return <g transform={`translate(${x-size/2} ${y-size/2}) scale(${size/200})`}><GlyphArt name={glyph}/></g>;
}

function Link({data,index,frame,boxes}:Props & {index:number;boxes:Map<string,Position>}) {
  const {scene,pins,eventFrames,phrases}=data;
  const a=scene.animations[index]!;
  const start=eventFrames[index]!;
  if(!a.from || !a.to || frame<start)return null;
  const object=(id:string)=>scene.objects.find(o=>o.id===id)!;
  const from=boxes.get(a.from)!,to=boxes.get(a.to)!;
  const [x,y]=port(from,to,object(a.from),pins);
  const [u,v]=port(to,from,object(a.to),pins);
  const item=object(a.objectId);
  const moving=a.type==='move_along_path';
  const bend=scene.template==='process_flow' && Math.abs(x-u)>170 ? 245 : 0;
  const cx=(x+u)/2,cy=(y+v)/2-bend;
  const end=phrases.find(p=>p.id===a.anchorPhraseId)!.endFrame;
  const t=clamp((frame-start)/Math.max(1,end-1-start));
  const q=1-t;
  const px=q*q*x+2*q*t*cx+t*t*u,py=q*q*y+2*q*t*cy+t*t*v;
  const arrow=!moving && item.asset!=='network.connector';
  return <g>
    <path d={`M${x} ${y} Q${cx} ${cy} ${u} ${v}`} fill="none" stroke={ink}
      strokeWidth="7" strokeLinecap="round" strokeDasharray={arrow?undefined:'6 18'}/>
    {arrow && <path d="M-20 -12L0 0L-20 12" transform={`translate(${u} ${v}) rotate(${Math.atan2(v-cy,u-cx)*180/Math.PI})`}
      fill="none" stroke={ink} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"/>}
    {moving && frame<end && <g><circle cx={px} cy={py} r="47" fill={paper}/>
      <Art item={item} pins={pins} x={px} y={py} size={item.sizePreset==='small'?46:73}/>
      {item.label && <text x={px} y={py-57} fontSize="29">{item.label}</text>}</g>}
  </g>;
}

export function TemplateFrame({data,frame,hideCaption}:Props & {hideCaption?:boolean}) {
  const {scene,pins,eventFrames,phrases}=data;
  const name=scene.template;
  if(templateRules[name].version!==pins.templates[name])throw new Error('PINNED_TEMPLATE_UNAVAILABLE');
  const layout=positions(scene);
  const boxes=new Map<string,Position>();
  const nodes=scene.objects.filter(o=>o.slot!=='path');
  for(const node of nodes){
    const [x,y,w]=layout[node.slot]!;
    boxes.set(node.id,[x,y,node.sizePreset==='small'?w*.75:w]);
  }
  const current=phrases.find(p=>frame>=p.startFrame && frame<p.endFrame);
  const index=scene.phrases.findIndex(p=>p.id===current?.id);
  const measured=data.captions?.[index];
  const caption=measured?.lines ?? scene.phrases[index]?.displayText.split('\n') ?? [];
  const hook=name==='hook';
  const title=scene.purpose.split('\n');
  const headings=scene.language==='hindi'?
    {hook:'सवाल',labeled_diagram:'एक नज़र',process_flow:'यह कैसे काम करता है',takeaway:'याद रखें'}:
    scene.captionScript==='mixed'?
    {hook:'एक सवाल',labeled_diagram:'एक example',process_flow:'Process समझें',takeaway:'याद रखें'}:
    scene.captionScript==='roman'?
    {hook:'Ek sawaal',labeled_diagram:'Ek example',process_flow:'Process samjhein',takeaway:'Yaad rakhein'}:
    {hook:'THE QUESTION',labeled_diagram:'INSIDE THE SYSTEM',process_flow:'HOW IT WORKS',takeaway:'REMEMBER'};
  return <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1920" width="1080" height="1920" fontFamily="Manrope, Noto Sans Devanagari, sans-serif"
    fontWeight="800" textAnchor="middle" fill={ink} role="img" aria-label={scene.purpose}>
    <rect width="1080" height="1920" fill={paper}/>
    <path d="M920 0H1080V1920H920Z" fill="#f5eddf"/>
    <circle cx="1064" cy="69" r="195" fill={hook?coral:violet} opacity=".32"/>
    <rect x="90" y="166" width="810" height="73" rx="37" fill={ink}/>
    <text x="495" y="214" fontSize="31" letterSpacing={scene.language==='english'?4:0} fill={paper}>{headings[name]}</text>
    {title.map((line,i)=><text key={i} x="495" y={345+85*i} fontSize={Math.min(86,1280/Math.max(1,line.length))}>{line}</text>)}
    {hook && <circle cx="490" cy="805" r="284" fill="#f9e4cd"/>}
    {name==='takeaway' && <rect x="104" y="438" width="782" height="828" rx="65" fill="#efe7f9"/>}
    {scene.animations.map((a,i)=>a.from && a.to ?
      <Link key={i} index={i} boxes={boxes} data={data} frame={frame}/>:null)}
    {nodes.map(o=>{
      const [x,y,w]=boxes.get(o.id)!;
      const events=scene.animations.map((a,i)=>({...a,at:eventFrames[i]!})).filter(a=>a.objectId===o.id && a.at<=frame);
      const reveal=events.find(a=>a.type==='reveal');
      if(!reveal)return null;
      const highlight=events.some(a=>a.type==='emphasis' && frame-a.at<24);
      const progress=clamp((frame-reveal.at+1)/8);
      const vertical=name==='labeled_diagram' && ['top','center','bottom'].includes(o.slot);
      const labelX=vertical && o.slot!=='center'?x+w/2+26:x;
      const labelY=labelX===x?y+w/2+53:y+13;
      const limit=name==='labeled_diagram'||nodes.length===3?215:o.slot==='badge'?160:430;
      return <g key={o.id} opacity={progress}>
        {highlight && <circle cx={x} cy={y} r={w*.55} stroke={coral} strokeWidth="10" fill="none"/>}
        <Art item={o} pins={pins} x={x} y={y} size={w*(.93+.07*progress)}/>
        <text x={labelX} y={labelY} textAnchor={labelX===x?'middle':'start'}
          fontSize={Math.min(o.labelSize==='large'?56:o.labelSize==='small'?34:43,limit*1.5/Math.max(1,o.label.length))}>{o.label}</text>
      </g>;
    })}
    {!hideCaption && caption.length>0 && <g><rect x="90" y="1330" width="810" height="260" rx="40" fill={ink}/>
      {caption.map((line,i)=><text key={i} x="495" y={caption.length===1?1480:1430+i*103}
        fontSize={measured?.size ?? Math.min(59,1260/Math.max(1,line.length))} fill={paper}>{line}</text>)}</g>}
  </svg>;
}
