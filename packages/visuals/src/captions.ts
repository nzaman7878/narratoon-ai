export type Caption={lines:string[];size:number};
const graphemes=new Intl.Segmenter('und',{granularity:'grapheme'});
const family='Manrope, "Noto Sans Devanagari", sans-serif';

export async function measureCaptions(texts:string[]):Promise<Caption[]> {
  const fonts=await Promise.all([
    document.fonts.load('800 59px Manrope','Aa'),
    document.fonts.load('700 59px "Noto Sans Devanagari"','क'),
  ]);
  await document.fonts.ready;
  if(fonts.some(list=>!list.length)) throw new Error('CAPTION_FONT_UNAVAILABLE');
  const canvas=document.createElement('canvas').getContext('2d');
  if(!canvas) throw new Error('CAPTION_MEASUREMENT_UNAVAILABLE');
  canvas.textAlign='center';
  return texts.map((text,index)=>{
    const parts=text.split(/\r\n?|[\n\u2028\u2029]/u).map(line=>line.trim().replace(/\s+/gu,' '));
    const single=parts[0]!;
    const words=single.split(' ');
    const splits=(units:string[],join:string)=>units.slice(1).map((_,i)=>[
      units.slice(0,i+1).join(join).trim(),units.slice(i+1).join(join).trim(),
    ]).sort((a,b)=>Math.abs(a[0]!.length-a[1]!.length)-Math.abs(b[0]!.length-b[1]!.length));
    const preferred=parts.length===1 ? [parts,...splits(words,' ')] : [parts];
    // Preserve explicit line breaks. Only split a word if no word break fits.
    for(const fallback of [false,true]){
      if(fallback && parts.length!==1) break;
      const choices=fallback ? splits(Array.from(graphemes.segment(single),s=>s.segment),'') : preferred;
      for(const size of [59,56,53,50,47,44,41,38]){
        canvas.font='800 '+size+'px '+family;
        const lines=choices.find(candidate=>candidate.length<=2 && candidate.every(line=>{
          const m=canvas.measureText(line);
          return line.length>0 && m.width<=750 && Math.max(m.actualBoundingBoxLeft,m.actualBoundingBoxRight)<=375 &&
            m.actualBoundingBoxAscent<=70 && m.actualBoundingBoxDescent<=30;
        }));
        if(lines) return {lines,size};
      }
    }
    throw new Error('SHORTEN_CAPTION_'+index);
  });
}
