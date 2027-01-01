import '@fontsource/manrope/latin-800.css';
import '@fontsource/noto-sans-devanagari/devanagari-700.css';
import { AbsoluteFill, Composition, registerRoot, useCurrentFrame } from 'remotion';
import {measureCaptions} from './captions.js';
import { fps, frames } from './router.js';
import { TemplateFrame, type VisualScene } from './templates.js';

type Props = {
  data:VisualScene|null;
  boundary?:{frames:number;next:VisualScene|null};
};

function Scene({data,boundary}:Props) {
  const frame=useCurrentFrame();
  if(!data) throw new Error('APPROVED_SCENE_REQUIRED');
  if(!boundary) return <TemplateFrame data={data} frame={frame}/>;
  // Only silent interstitials use endpoint frames. Neither scene loses speech.
  const t=(frame+1)/(boundary.frames+1);
  return <AbsoluteFill>
    <TemplateFrame data={data} frame={data.frames-1} hideCaption/>
    {boundary.next && <AbsoluteFill style={{opacity:t*t*(3-2*t)}}>
      <TemplateFrame data={boundary.next} frame={0} hideCaption/>
    </AbsoluteFill>}
  </AbsoluteFill>;
}

const defaults:Props={data:null};
registerRoot(() => <Composition id="Router" component={Scene} defaultProps={defaults}
  calculateMetadata={async ({props})=>{
    const data=props.data;
    if(!data) throw new Error('APPROVED_SCENE_REQUIRED');
    if(props.boundary) return {durationInFrames:props.boundary.frames,props};
    const captions=await measureCaptions(data.scene.phrases.map(p=>p.displayText));
    return {durationInFrames:data.frames,props:{data:{...data,captions}}};
  }}
  durationInFrames={frames} fps={fps} width={1080} height={1920}/>);
