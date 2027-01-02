export function noteBlocks(notes:string|null|undefined=''){
  return (notes??'').split(/\r?\n[ \t]*\r?\n/).map(text=>text.trim()).filter(Boolean)
    .map((text,index)=>({id:'note-'+(index+1),text}));
}
export const sources=(notes?:string|null)=>new Set(noteBlocks(notes).map(block=>block.id));
