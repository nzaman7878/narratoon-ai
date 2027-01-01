export const minFrames=1800, maxFrames=2700;
const maxChange=Math.floor(250*30/1000);
const maxTotal=Math.floor(2000*30/1000);

export type Segment={
  speechFrames:number;
  silenceFrames:number;
  transitionFrames:number;
};

export function schedule(input:Segment[],adjust:boolean) {
  if(!input.length || input.some((s,i)=>!Number.isSafeInteger(s.speechFrames) || s.speechFrames<=0 ||
    !Number.isSafeInteger(s.silenceFrames) || s.silenceFrames<0 ||
    !Number.isSafeInteger(s.transitionFrames) || s.transitionFrames<0 ||
    (i===input.length-1 && s.transitionFrames!==0))) throw new Error('INVALID_SEGMENT');

  const original=input.reduce((n,s)=>n+s.speechFrames+s.silenceFrames+s.transitionFrames,0);
  const delta=Math.min(maxFrames,Math.max(minFrames,original))-original;
  const changes=input.map(()=>0);
  let remaining=Math.abs(delta);
  const direction=Math.sign(delta);
  // Spread the correction over existing gaps and the final hold in whole frames.
  if(adjust && remaining<=maxTotal){
    for(let pass=0;pass<maxChange && remaining;pass++){
      for(const [i,s] of input.entries()){
        if(!remaining) break;
        if(s.silenceFrames===0 && i!==input.length-1) continue;
        if(direction<0 && s.silenceFrames+changes[i]! === 0) continue;
        changes[i]=changes[i]!+direction;
        remaining--;
      }
    }
  }
  if(remaining) return {ok:false as const,original,delta};
  let total=0;
  const segments=input.map((s,i)=>{
    const globalStartFrame=total;
    const changeFrames=changes[i]!;
    const frames=s.speechFrames+s.silenceFrames+changeFrames+s.transitionFrames;
    total+=frames;
    return {...s,globalStartFrame,changeFrames,frames};
  });
  return {ok:true as const,original,total,segments};
}
