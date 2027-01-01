import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {GlyphArt,ink,paper,violet,coral} from '../../../packages/visuals/src/art.js';
import {pinnedAsset} from '../../../packages/visuals/src/registry.js';
import type {VisualScene} from '../../../packages/visuals/src/templates.js';

export const encoding={
  codec:'h264',colorSpace:'bt709',pixelFormat:'yuv420p',crf:17,muted:true,hardwareAcceleration:'disable',
} as const;

// Inputs are plain data. Preserve array order, including the order of SVG layers.
export function digest(input:unknown){
  const json=JSON.stringify(input,(_,v)=>v && typeof v==='object' && !Array.isArray(v)
    ?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
  return createHash('sha256').update(json).digest('hex');
}

export function rendererKey(){
  const version=(name:string)=>JSON.parse(readFileSync('node_modules/'+name+'/package.json','utf8')).version;
  const code=['templates','scene','captions'].map(file=>readFileSync('dist/packages/visuals/src/'+file+'.js','utf8'));
  return digest({schema:1,code,encoding,width:1080,height:1920,fps:30,palette:[ink,paper,violet,coral],
    libraries:['remotion','@remotion/renderer','react','react-dom','@fontsource/manrope',
      '@fontsource/noto-sans-devanagari'].map(version)});
}

export function visualKey(renderer:string,data:VisualScene){
  const {scene,pins,captions,frames,eventFrames,phrases}=data;
  if(!captions || captions.length!==phrases.length) throw new Error('MISSING_LAYOUT');
  const assets=scene.objects.map(o=>{
    const {glyph,version,ports,viewBox}=pinnedAsset(o.asset,pins);
    const markup=renderToStaticMarkup(createElement(GlyphArt,{name:glyph}));
    return {version,ports,viewBox,markup};
  });
  return digest({kind:'scene',renderer,frames,assets,template:scene.template,
    version:pins.templates[scene.template],purpose:scene.purpose,objects:scene.objects,
    animations:scene.animations,eventFrames,script:scene.captionScript,
    phrases:phrases.map(({id,startFrame,endFrame},i)=>({
      id,startFrame,endFrame,text:scene.phrases[i]!.displayText,layout:captions[i],
    }))});
}
