import type {Scene} from './scene.js';

export const audition={
  english:'Your router sends the request to a server.',
  hindi:'राउटर आपका अनुरोध सर्वर तक भेजता है।',
  hinglish:'Router aapki request server tak bhejta hai.',
};
export const style='Clear and conversational, with natural pauses.';
export function spokenPhrases(scene:Scene){
  return scene.phrases.map(p=>{
    const edits=scene.narration.pronunciations.filter(h=>h.phraseId===p.id).map(h=>({
      ...h,start:p.spokenText.indexOf(h.written),
    })).sort((a,b)=>b.start-a.start);
    let text=p.spokenText;
    for(const {start,written,spoken} of edits){
      if(start<0)throw new Error('INVALID_PRONUNCIATION');
      text=text.slice(0,start)+spoken+text.slice(start+written.length);
    }
    return text.normalize('NFC').trim().replace(/\s+/gu,' ');
  });
}
