import '@fontsource/manrope/latin-800.css';
import '@fontsource/noto-sans-devanagari/devanagari-700.css';
import {Composition, registerRoot, useCurrentFrame} from 'remotion';
import {duration, fps, lines, manual, slot, variants, type Variant, type Cue} from './internet.js';

const ink='#231f3c', cream='#fff8e9', orange='#ff8352', lilac='#bfaaff', wine='#943344';
const titles = [
  ['One tap','एक स्पर्श'], ['Finding the IP','आईपी का पता'], ['Home Wi-Fi','घर का वाई-फ़ाई'],
  ['The next hop','अगला पड़ाव'], ['At the server','सर्वर पर'], ['Small packets','छोटे पैकेट'],
  ['Back in order','सही क्रम में'], ['Page loaded','पन्ना तैयार'],
];
const pairs = [
  ['phone','page'],['search','ip'],['phone','router'],['router','network'],
  ['network','server'],['server','packets'],['packets','phone'],['phone','page'],
] as const;
const names = {
  phone:['Phone','फ़ोन'],page:['Page','पन्ना'],search:['DNS','डीएनएस'],ip:['IP','आईपी'],
  router:['Router','राउटर'],network:['Internet','इंटरनेट'],server:['Server','सर्वर'],packets:['Data','डेटा'],
};
type Icon = keyof typeof names;
function SymbolArt({kind}: {kind: Icon}) {
  switch (kind) {
    case 'phone': return <>
      <rect x="-74" y="-118" width="148" height="236" rx="26" fill={cream}/>
      <path d="M-25 -97h50M-15 94h30"/>
      <rect x="-47" y="-58" width="94" height="94" rx="18" fill={orange}/>
      <path d="M-21 -9h42m-19 -19l19 19L2 10"/>
    </>;
    case 'page': return <>
      <rect x="-106" y="-94" width="212" height="188" rx="19" fill={cream}/>
      <path d="M-106 -49h212M-83 -71h1m20 0h1M-80 62H80"/>
      <path d="M-80 31l43 -54L-3 9L30 -14L80 31Z" fill={orange}/>
    </>;
    case 'search': return <>
      <circle cx="-18" cy="-19" r="79" fill={lilac}/>
      <path d="M41 40l62 63M-59 -16h82M-59 -43h52M-59 11h33"/>
    </>;
    case 'ip': return <>
      <rect x="-116" y="-65" width="232" height="130" rx="27" fill={cream}/>
      <text y="12" fontSize="35" fill={ink} stroke="none">192.0.2.1</text>
    </>;
    case 'router': return <>
      <path d="M-80 21v-87M80 21v-87M-42 -56Q0 -95 42 -56M-20 -29Q0 -49 20 -29" fill="none"/>
      <rect x="-110" y="12" width="220" height="85" rx="21" fill={orange}/>
      <path d="M-76 54h55M45 54h1M73 54h1"/>
    </>;
    case 'network': return <>
      <circle r="104" fill={lilac}/><ellipse rx="48" ry="104" fill="none"/>
      <path d="M-95 -38H95M-95 38H95"/>
    </>;
    case 'server': return <>{[-73,0,73].map(y=><g key={y} transform={`translate(0 ${y})`}>
      <rect x="-107" y="-32" width="214" height="64" rx="14" fill={lilac}/>
      <path d="M-75 0h5M15 0h55"/></g>)}</>;
    case 'packets': return <>{[-1,0,1].map(i=><g key={i} transform={`translate(${i*49} ${i*48})`}>
      <rect x="-59" y="-44" width="118" height="88" rx="14" fill={i===0?lilac:orange}/>
      <path d="M-50 -35L0 4L50 -35" fill="none"/></g>)}</>;
  }
}

type Props = {variant:Variant; cues:Cue[]};
function Playback({variant,cues}:Props) {
  const frame = useCurrentFrame();
  const scene = Math.floor(frame/(slot*3));
  const phrase = Math.floor(frame/slot);
  const lang = variant==='hi' ? 1 : 0;
  const [a,b] = pairs[scene]!;
  const cue = cues[phrase]!;
  const move = cues[scene*3+1]!.start;
  const stop = cues[scene*3+2]!.end;
  const progress = (frame-move)/(stop-move);
  const cap = frame>=cue.start && frame<cue.end ? lines[phrase]![variants.indexOf(variant)]!.split('/') : [];
  const dark = scene===0 || scene===7;
  const fg = dark?cream:ink;
  const bg = dark?ink:cream;
  const title = titles[scene]![lang]!;
  return <svg width="1080" height="1920" fontFamily="Manrope, Noto Sans Devanagari" fontWeight="800" textAnchor="middle" fill={fg}>
    <rect width="1080" height="1920" fill={bg}/>
    <circle cx="1090" cy="50" r="335" fill={dark?lilac:orange} opacity=".12"/>
    <circle cx="-80" cy="1850" r="320" fill={dark?orange:lilac} opacity=".17"/>
    <text x="96" y="228" textAnchor="start" fontSize="36" letterSpacing="2">{lang?'इंटरनेट का सफ़र':'INTERNET BASICS'}</text>
    <text x="897" y="228" textAnchor="end" fontSize="36">0{scene+1} / 08</text>
    {pairs.map((_,i)=><rect key={i} x={95+i*102} y="274" width="89" height="12" rx="6"
      fill={i===scene?orange:fg} opacity={i<=scene?1:.16}/>)}
    <text x="495" y="490" fontSize={title.length>12?91:103} letterSpacing={lang?0:-4}>{title}</text>
    {frame>=move && <path d="M343 838Q495 524 647 838" stroke={fg} strokeDasharray="7 18" strokeLinecap="round" strokeWidth="7" fill="none"/>}
    {[a,b].map((kind,i)=>{
      const t=frame-cues[scene*3+i]!.start;
      if(t<0)return null;
      const scale=.8+.2*Math.min(t/9,1);
      return <g key={kind} transform={`translate(${i?750:240} 870)`}>
        <circle r="149" fill={dark?'#393452':'#f2e8d8'}/>
        <g stroke={ink} strokeLinecap="round" strokeLinejoin="round" strokeWidth="9" transform={`scale(${scale})`}>
          <SymbolArt kind={kind}/>
        </g>
        <text y="231" fontSize="46">{names[kind][lang]}</text>
      </g>;
    })}
    {progress>=0 && progress<1 && <g transform={`translate(${343+304*progress} ${838-628*progress*(1-progress)})`}>
      <circle r="54" fill={orange} opacity=".3"/>
      <rect x="-37" y="-27" width="74" height="54" rx="10" stroke={ink} strokeWidth="6" fill={orange}/>
      <path d="M-32 -20L0 4L32 -20" stroke={ink} strokeWidth="6" fill="none"/>
    </g>}
    <rect x="95" y="1220" width="800" height="10" rx="5" fill={fg} opacity=".1"/>
    <rect x="95" y="1220" width={800*(frame%240+1)/240} height="10" rx="5" fill={dark?orange:wine}/>
    {cap.length>0 && <g>
      <rect x="90" y="1335" width="810" height="255" rx="40" fill={fg}/>
      {cap.map((text,i)=><text key={i} x="495" y={cap.length===1?1480:1441+i*80} fill={bg} fontSize={text.length>21?52:59}>{text}</text>)}
    </g>}
  </svg>;
}
registerRoot(() => <Composition id="Internet" component={Playback} fps={fps} durationInFrames={duration}
  width={1080} height={1920} defaultProps={{variant:'en' as Variant,cues:manual}}/>);
