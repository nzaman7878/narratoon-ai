export type Approved={id:string;checksum:string;version?:number;renderId:string;availability:string};
export type Project={
  id:string;title:string;language?:string;updatedAt:string;failed:boolean;
  revisionJobId?:string;translationJobId?:string;speechJobId?:string;planningJobId?:string;latestJobId?:string;latestMatchesDraft?:boolean;
  activeJob:{id:string;state:string;version?:number}|null;
  lastRender:{id:string;seconds?:number;availability:string}|null;
  approvedExport:Approved|null;
};
export type Pending={id:string;title:string;blocked:boolean};
export type Status={pending:Pending[];freeBytes:number};
export type Language='english'|'hindi'|'hinglish';
export type CaptionScript='latin'|'devanagari'|'roman'|'mixed';
export type Pointer={draftId:string;draftVersion:number};
export type Mark={id:string;startMs:number|null;endMs:number|null};
export type Clip={sceneId:string;assetId:string;durationMs:number;format:'wav'|'mp3';
  confirmed:boolean;phrases:Mark[];reviewedPhraseFallbacks:number[]};
export type TimingIssue={sceneId:string;field:string;code:string};
export type Opened={project:Project;draft:Pointer & {
  storyApprovalId?:string;confirmDisplay?:boolean;clips?:Clip[];
  mode:'manual'|'assisted';notes:string;voice:Record<string,unknown>;
  issues?:{field:string;code:string}[];unresolved?:string[];
  plan:{title?:string;objective?:string;audience?:string;language?:Language;captionScript?:CaptionScript;scenes?:unknown[]}
}};
export const filters=['All','Drafts','Generating','Ready','Needs attention'] as const;
export type Filter=typeof filters[number];
export const version=(n?:number)=>n?' v'+String(n).padStart(2,'0'):'';
export function stateOf(p:Project):Filter{
  if(p.failed || (p.activeJob && ['NEEDS_REVIEW','WAITING_FOR_QUOTA','FAILED'].includes(p.activeJob.state))
    || (p.approvedExport && p.approvedExport.availability!=='AVAILABLE')
    || (p.lastRender && p.lastRender.availability!=='AVAILABLE')) return 'Needs attention';
  if(p.activeJob) return 'Generating';
  if(p.lastRender || p.approvedExport) return 'Ready';
  return 'Drafts';
}
export function statusText(p:Project){
  switch(stateOf(p)){
    case 'Generating':return p.revisionJobId?'Revising':p.translationJobId?'Translating':p.speechJobId?'Narration':p.planningJobId?'Planning':'Generating'+version(p.activeJob?.version);
    case 'Ready':return p.approvedExport?.renderId===p.lastRender?.id?'Approved · Download available':'Ready for review';
    case 'Needs attention':return p.activeJob?.state==='WAITING_FOR_QUOTA'?'Paused · Quota':
      (p.revisionJobId||p.translationJobId||p.speechJobId||p.planningJobId)&&p.activeJob?.state==='NEEDS_REVIEW'?'Paused · Retry available':'Needs attention';
    default:return 'Draft';
  }
}
export function elapsed(value:string){
  const mins=Math.floor((Date.now()-Date.parse(value))/60000);
  if(mins<1) return 'Just now';
  if(mins<60) return mins+' minute'+(mins===1?'':'s')+' ago';
  if(mins<1440) return Math.floor(mins/60)+' hr ago';
  return new Date(value).toLocaleDateString('en',{month:'short',day:'numeric',year:'numeric'});
}

const endpoint='/api/v1';
let session='';
export async function request<T>(path:string,method='GET',body?:unknown,key?:string,base?:Pointer):Promise<T>{
  const headers=new Headers();
  if(base)headers.set('If-Match','"'+base.draftId+':'+base.draftVersion+'"');
  if(method!=='GET'){
    if(!session) await bootstrap();
    headers.set('X-Session-Token',session);
    if(!(body instanceof FormData))headers.set('Content-Type',body instanceof Blob?'application/octet-stream':'application/json');
    if(method==='POST') headers.set('Idempotency-Key',key??crypto.randomUUID());
  }
  const response=await fetch(endpoint+path,{method,headers,cache:'no-store',
    body:body instanceof Blob||body instanceof FormData?body:body?JSON.stringify(body):undefined,
    signal:AbortSignal.timeout(body instanceof Blob?600000:body instanceof FormData?60000:15000)});
  if(response.status===403) session='';
  if(!response.ok&&body instanceof FormData){
    const problem=await response.json().catch(()=>null);
    throw new Error(problem?.error?.code??String(response.status));
  }
  if(!response.ok) throw new Error(String(response.status));
  return response.json();
}
export async function bootstrap(){
  const info=await request<{sessionToken:string;defaults:{language?:Language;captionScript?:CaptionScript}}>('/bootstrap');
  session=info.sessionToken;
  return info.defaults;
}
export async function list(){
  const all=new Map<string,Project>();
  let cursor:string|null=null;
  const seen=new Set<string>();
  do{
    const page:{items:Project[];nextCursor:string|null}=await request('/projects?limit=100'+(cursor?'&cursor='+cursor:''));
    for(const item of page.items) all.set(item.id,item);
    cursor=page.nextCursor;
    if(cursor && seen.has(cursor)) throw new Error('CURSOR');
    if(cursor) seen.add(cursor);
  }while(cursor);
  return [...all.values()];
}
export async function download(p:Project,entry:Approved=p.approvedExport!){
  const response=await fetch(endpoint+'/projects/'+p.id+'/exports/'+entry.id+'/download');
  if(!response.ok || !response.headers.get('Content-Type')?.startsWith('video/mp4')) throw new Error(String(response.status));
  const bytes=await response.arrayBuffer();
  const hash=await crypto.subtle.digest('SHA-256',bytes);
  const actual=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
  if(actual!==entry.checksum)throw new Error('410');
  const url=URL.createObjectURL(new Blob([bytes],{type:'video/mp4'}));
  const link=document.createElement('a');
  link.href=url;
  const disposition=response.headers.get('Content-Disposition')??'';
  const encoded=/filename\*=UTF-8''([^;]+)/i.exec(disposition)?.[1];
  link.download=(encoded?decodeURIComponent(encoded):/filename="([^"]+)"/i.exec(disposition)?.[1])
    ??'Narratoon'+version(entry.version)+'.mp4';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}
