import '@fontsource/manrope/latin-800.css';
import { Composition, registerRoot, useCurrentFrame } from 'remotion';
import { fps, frames, sceneAt } from './router.js';

const ink = '#261e35', paper = '#fff8e9', orange = '#ff794a', lilac = '#c2afff';
function Device({server}: {server: boolean}) {
  return <g stroke={ink} strokeWidth="8" strokeLinejoin="round" strokeLinecap="round">
    {server ? [0, 1, 2].map(i => <g key={i} transform={`translate(0 ${i*76-76})`}>
      <rect x="-109" y="-29" width="218" height="72" rx="17" fill={ink}/>
      <rect x="-109" y="-38" width="218" height="72" rx="17" fill={lilac}/>
      <circle cx="-75" cy="-3" r="10" fill={paper} strokeWidth="5"/>
      <path d="M15 -3h58"/>
    </g>) : <>
      <path d="M-85 30v-105M85 30v-105" strokeWidth="13"/>
      <path d="M-48 -66Q0 -112 48 -66M-27 -41Q0 -66 27 -41" fill="none" strokeWidth="11"/>
      <circle cy="-20" r="5"/>
      <rect x="-110" y="26" width="220" height="88" rx="24" fill={ink}/>
      <rect x="-110" y="13" width="220" height="88" rx="24" fill={orange}/>
      <path d="M-75 57h48M47 57h1M74 57h1" strokeWidth="14"/>
    </>}
    <text y="202" fontSize="46" stroke="none" fill={ink}>{server ? 'Server' : 'Router'}</text>
  </g>;
}

function Scene() {
  const f = useCurrentFrame();
  const {router, server, packet, caption} = sceneAt(f);
  const x = 350 + 292 * (packet ?? 0);
  const y = 852 - 170 * Math.sin(Math.PI * (packet ?? 0));
  return <svg width="1080" height="1920" textAnchor="middle" fontFamily="Manrope" fontWeight="800" fill={ink}>
    <defs><pattern id="dots" width="40" height="40" patternUnits="userSpaceOnUse">
      <circle cx="20" cy="20" r="2.5" fill="#decfbf"/>
    </pattern></defs>
    <rect width="1080" height="1920" fill={paper}/>
    <rect width="1080" height="1920" fill="url(#dots)"/>
    <rect x="90" y="170" width="810" height="75" rx="38" fill={ink}/>
    <text x="495" y="220" fontSize="33" letterSpacing="5" fill={paper}>INTERNET BASICS   /   03</text>
    <text x="495" y="413" fontSize="102" letterSpacing="-5">The request</text>
    <text x="495" y="526" fontSize="102" letterSpacing="-5" fill="#953544">moves on.</text>
    {server && <path d="M350 852 C447 625 545 625 642 852" fill="none" stroke={ink} strokeDasharray="8 18" strokeWidth="7" strokeLinecap="round"/>}
    {router && <g transform={`translate(221 ${856 + 18*Math.max(0,1-(f-3)/9)**2})`}><Device server={false}/></g>}
    {server && <g transform="translate(769 856)"><Device server/></g>}
    {packet !== null && <g transform={`translate(${x} ${y})`}>
      <circle r="60" fill={orange} opacity=".22"/>
      <rect x="-39" y="-29" width="78" height="58" rx="10" fill={orange} stroke={ink} strokeWidth="6"/>
      <path d="M-35 -22L0 3L35 -22" stroke={ink} strokeWidth="6" fill="none"/>
    </g>}
    <rect x="90" y="1200" width="810" height="14" rx="7" fill="#e9dfd0"/>
    <rect x="90" y="1200" width={810*(f+1)/frames} height="14" rx="7" fill="#953544"/>
    {caption && <g><rect x="90" y="1350" width="810" height="161" rx="36" fill={ink}/>
      <text x="495" y="1451" fontSize="63" fill={paper}>{caption}</text></g>}
  </svg>;
}

registerRoot(() => <Composition id="Router" component={Scene} durationInFrames={frames}
  fps={fps} width={1080} height={1920}/>);
