import '@fontsource/manrope/latin-800.css';
import '@fontsource/noto-sans-devanagari/devanagari-700.css';
import { Composition, registerRoot, useCurrentFrame } from 'remotion';
import { fps, frames } from './router.js';
import { TemplateFrame, type VisualScene } from './templates.js';

type Props = {data: VisualScene | null};
function Scene({data}: Props) {
  const frame = useCurrentFrame();
  if (!data) throw new Error('APPROVED_SCENE_REQUIRED');
  return <TemplateFrame data={data} frame={frame}/>;
}

const defaults: Props = {data:null};
registerRoot(() => <Composition id="Router" component={Scene} defaultProps={defaults}
  durationInFrames={frames} fps={fps} width={1080} height={1920}/>);
