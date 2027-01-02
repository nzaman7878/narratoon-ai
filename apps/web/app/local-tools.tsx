'use client';

import {useEffect,useRef,useState} from 'react';
import {ArrowLeft,Check,Download,FolderOpen,HardDrive,RotateCw} from 'lucide-react';
import {request,version,type Project} from './library';
import {Modal} from './card';
import './local-tools.css';

type Usage={id:string;title:string;used:number;masters:number;originals:number;pinned:number;reclaimable:number;busy:boolean};
type Disk={freeBytes:number;totalBytes:number;projects:Usage[]};
type Backup={id:string;bytes:number;createdAt:string};
type Inventory={id:string;title:string;drafts:number;revisions:number;recordings:number;exports:number;bytes:number};
type Diagnostic={stage:string;version?:number;elapsed:number;reused?:number;retries:number;category?:string;action:string};
type Props={address:string;projects:Project[];home:()=>void;offline:boolean;down:boolean;refresh:()=>Promise<void>};
const tabs=['Setup','Storage','Backups','Diagnostics'];
const checks:Record<string,[string,string]>={
  database:['Local database','Start MongoDB, then retry.'],
  media:['Media folder','Reconnect your media drive and check write access.'],
  renderer:['Rendering tools','Check FFmpeg, FFprobe and the local Chrome or Edge installation.'],
  fonts:['Rendering fonts','Restore the local font packages and restart the API.'],
};
const messages:Record<string,string>={
  PROJECT_BUSY:'The project changed or another operation is running. Refresh and try again when idle.',
  MEDIA_UNAVAILABLE:'A source file is missing or changed. Restore the original before backing up.',
  DISK_FULL:'There is not enough free space. Review storage and retry.',
  BACKUP_LIMIT:'This project exceeds the archive size limits.',
  VERIFICATION_FAILED:'Verification failed. Choose another backup or check the original media and retry.',
  '422':'This backup could not be verified. Choose another backup.',
  '507':'Not enough space. Clear unused cache and try again.',
  '409':'The project changed or is busy. Refresh before trying again.',
};
function size(bytes:number){
  if(!bytes)return '0 B';
  const i=Math.min(3,Math.floor(Math.log10(bytes)/3));
  return (bytes/1000**i).toLocaleString('en',{maximumFractionDigits:2})+' '+['B','KB','MB','GB'][i];
}
async function operation<T>(path:string,body:unknown,update:(s:string)=>void){
  const {jobId}=await request<{jobId:string}>(path,'POST',body);
  for(;;){
    const status=await request<{state:string;stage:string;result:T;error:string}>('/maintenance/'+jobId);
    if(status.state==='COMPLETED')return status.result;
    if(status.state==='FAILED')throw new Error(status.error);
    update(status.stage+'…');
    await new Promise(resolve=>setTimeout(resolve,750));
  }
}
function Setup({down}:{down:boolean}){
  const [access,setAccess]=useState<{mock:boolean;remotePlanning:boolean;remoteSpeech:boolean;eligible:{text:boolean;speech:boolean}}>();
  const [states,setStates]=useState<Record<string,string>>({});
  async function check(key:string){
    setStates(old=>({...old,[key]:'Checking…'}));
    const row=await request<{ready:boolean}>('/library/setup/'+key).catch(()=>null);
    setStates(old=>({...old,[key]:row?.ready?'Ready':'Needs setup'}));
  }
  useEffect(()=>{
    for(const key of Object.keys(checks))void check(key);
    let live=true;
    const update=()=>request<{adapters:NonNullable<typeof access>}>('/provider-status')
      .then(row=>{if(live)setAccess(row.adapters);}).catch(()=>{if(live)setAccess(undefined);});
    void update();
    const timer=setInterval(()=>{if(!document.hidden)void update();},15000);
    return ()=>{live=false;clearInterval(timer);};
  },[down]);
  return <section>
    <h2>Local setup</h2><p>Use your own recordings and set timing manually, even without internet.</p>
    <div className="utilityLine"><strong>Local service</strong>{down?'Needs setup':'Ready'}</div>
    {Object.entries(checks).map(([key,[name,repair]])=><div className="utilityLine" key={key}>
      <div><strong>{name}</strong>{key==='media'&&<details><summary>Change folder</summary>
        <p>Use a verified backup to move to a new local library. Stop the API and worker, configure a separate database and private media folder, restart and restore the backup. Each database stays linked to its original folder.</p></details>}
        {states[key]==='Needs setup'&&<p>{repair}</p>}</div>
      <span className="state">{states[key]==='Ready'&&<Check/>}{states[key]}</span>
      <button className="link" disabled={states[key]==='Checking…'} onClick={()=>check(key)}>Check again</button>
    </div>)}
    <div className="utilityLine"><strong>Automatic alignment</strong>Optional · Use manual timing</div>
    <div className="utilityLine"><div><strong>AI features · Optional</strong>
      <p>{access?.mock?'Local simulation only.':[access?.remotePlanning?'Planning available.':'Planning disabled.',access?.remoteSpeech?'Speech available.':'Speech disabled.'].join(' ')} Manual mode available.</p>
      <p>Worker eligibility · Text {access?.eligible.text?'confirmed':'unconfirmed'} · Speech {access?.eligible.speech?'confirmed':'unconfirmed'}</p>
    </div></div>
  </section>;
}

export function LocalTools({address,projects,home,offline,down,refresh}:Props){
  const [tab,origin,jobId]=address.split('/');
  const [chosen,setChosen]=useState('');
  const selected=projects.find(p=>p.id===(chosen||origin))??projects[0];
  const id=selected?.id;
  const [disk,setDisk]=useState<Disk>();
  const [files,setFiles]=useState<Backup[]>([]);
  const [inventory,setInventory]=useState<Inventory>();
  const [diagnostic,setDiagnostic]=useState<Diagnostic|null>();
  const [confirm,setConfirm]=useState<Usage>();
  const [notice,setNotice]=useState('');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [restored,setRestored]=useState('');
  const [reload,setReload]=useState(0);
  const [required,setRequired]=useState(0);
  const lock=useRef(false);
  const picker=useRef<HTMLInputElement>(null);
  const route=(name:string)=>{location.hash='tools/'+name+(origin?'/'+origin+(jobId?'/'+jobId:''):'');};
  useEffect(()=>{
    let live=true;
    setError('');setNotice('');setDiagnostic(undefined);setDisk(undefined);setRequired(0);
    async function load(){
      if(tab==='storage'){
        const result=await request<Disk>('/library/storage');
        if(live)setDisk(result);
        if(origin&&jobId){
          const status=await request<{recovery?:{requiredBytes?:number}}>('/projects/'+origin+'/jobs/'+jobId);
          if(live)setRequired(status.recovery?.requiredBytes??256*1024**2);
        }
      }
      if(tab==='backups'){
        const data=await request<{items:Backup[]}>('/backups');
        if(live)setFiles(data.items);
      }
      if(tab==='diagnostics'&&id){
        const data=await request<{job:Diagnostic|null}>('/projects/'+id+'/diagnostics');
        if(live)setDiagnostic(data.job);
      }
    }
    void load().catch(()=>{if(live)setError('Could not load local information. Check the service and retry.');});
    return ()=>{live=false;};
  },[tab,id,reload,origin,jobId]);
  async function work(label:string,fn:()=>Promise<void>){
    if(lock.current)return;
    lock.current=true;setBusy(true);setError('');setNotice(label);
    try{await fn();}
    catch(e){
      setNotice('');setError(messages[e instanceof Error?e.message:'']??'Local operation interrupted. Refresh to check its status before retrying.');
    }finally{setBusy(false);lock.current=false;setConfirm(undefined);}
  }
  function clear(row:Usage){
    void work('Clearing cache…',async()=>{
      const result=await request<{reclaimedBytes:number;skipped:number}>('/projects/'+row.id+'/cache/clear','POST',
        {confirmProjectId:row.id,bytes:row.reclaimable});
      setDisk(await request<Disk>('/library/storage'));
      setNotice(size(result.reclaimedBytes)+' reclaimed.'+(result.skipped?' Some files were in use. Retry after closing them.':''));
    });
  }
  function inspect(key?:string,file?:File){
    setInventory(undefined);setRestored('');
    void work('Checking backup integrity…',async()=>{
      const data=file?await request<Inventory>('/backups/import','POST',file):
        await operation<Inventory>('/backups/'+key+'/inspect',{},setNotice);
      setInventory(data);setNotice('Backup checksums verified. Confirm the project below.');
      setFiles((await request<{items:Backup[]}>('/backups')).items);
    });
  }
  const selector=<label>Project<select disabled={busy} value={id??''} onChange={e=>setChosen(e.target.value)}>
    {projects.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select></label>;
  return <main className="container localTools">
    <button className="link" onClick={home}><ArrowLeft/>Back to library</button>
    <div className="row"><h1>Local tools</h1>
      <button className="outline" disabled={busy} onClick={()=>{setReload(n=>n+1);void refresh();}}><RotateCw/>Refresh</button></div>
    <nav aria-label="Local tools">{tabs.map(label=><button key={label} disabled={busy}
      aria-current={tab===label.toLowerCase()?'page':undefined} onClick={()=>route(label.toLowerCase())}>{label}</button>)}</nav>
    {down?<p className="banner" role="alert">Local service unavailable. Start MongoDB and the API, then refresh. Keep unsaved edits open.</p>:
      offline&&<p className="banner">Internet offline. Local recordings, playback and backups remain available.</p>}
    {error&&<p role="alert" className="banner">{error}</p>}
    {notice&&<p role="status" className="banner">{notice}</p>}
    {tab==='setup'&&<Setup down={down}/>}
    {tab==='storage'&&disk&&<>
      {jobId&&origin&&required>0&&<section><h2>Generation paused</h2>
        <p>{size(required)} required · {size(disk.freeBytes)} available. Your approved video is safe.</p>
        <button className="primary" disabled={busy} onClick={()=>work('Checking space…',async()=>{
          const data=await request<Disk>('/library/storage');setDisk(data);
          if(data.freeBytes>=required)location.hash='project/'+origin+'/job/'+jobId;
          else setNotice('Free another '+size(required-data.freeBytes)+' before returning to generation.');
        })}>Recheck space</button></section>}
      <section><div className="row"><h2>Media drive</h2><span className="state"><HardDrive/>{size(disk.freeBytes)} free</span></div>
        <div className="drive"><div style={{width:(100-100*disk.freeBytes/disk.totalBytes)+'%'}}/></div>
        <p>{size(disk.totalBytes-disk.freeBytes)} used of {size(disk.totalBytes)} · {size(disk.projects.reduce((n,p)=>n+p.reclaimable,0))} in rebuildable cache</p>
      </section>
      <section><h2>Project storage</h2><p>Clearing cache keeps recordings, timings, approved videos and downloaded copies.</p>
        {!disk.projects.length&&<p>No saved projects yet.</p>}
        {disk.projects.map(row=><div className="utilityLine" key={row.id}>
          <div><strong>{row.title} · {size(row.used)}</strong>
            <p>Originals {size(row.originals)} · Pinned files and timing {size(row.pinned)} · Masters {size(row.masters)}</p>
            <p>Rebuildable cache {size(row.reclaimable)}{row.busy?' · Wait until generation stops.':''}</p></div>
          <button className="outline" disabled={busy||row.busy||!row.reclaimable} onClick={()=>setConfirm(row)}>Clear cache</button>
        </div>)}
      </section>
    </>}
    {tab==='backups'&&<div className="backupColumns">
      <section><h2>Create a local backup</h2>
        {id?selector:<p>Create a project to make a backup.</p>}
        <p>Includes drafts, approved stories, original recordings, pinned assets, timing, video masters and a checksum manifest.</p>
        <p>Saved in the local Backups folder. Credentials and rebuildable cache are excluded. Keep private copies on a separate drive.</p>
        {selected?.activeJob&&<p>Wait for generation to finish before creating a backup.</p>}
        <button className="primary" disabled={!id||busy||!!selected?.activeJob} onClick={()=>work('Reading project…',async()=>{
          const result=await operation<Inventory>('/projects/'+id+'/backups',{},setNotice);
          setFiles((await request<{items:Backup[]}>('/backups')).items);
          setNotice('Backup verified for '+result.title+'. Save a copy below.');
        })}>Create local backup</button>
        <h3>Local archives</h3>
        {!files.length&&<p>No backups here yet.</p>}
        {files.map(f=><div key={f.id} className="archive">
          <strong>{new Date(f.createdAt).toLocaleString()} · {size(f.bytes)}</strong>
          <div className="row"><button className="link" disabled={busy} onClick={()=>inspect(f.id)}>Inspect backup</button>
            <a href={'/api/v1/backups/'+f.id+'/download'} download><Download/>Save a copy</a></div>
        </div>)}
      </section>
      <section><h2>Restore as new project</h2>
        <p>Browse copies the archive into local Backups and checks it. The original project stays unchanged.</p>
        <input type="file" hidden ref={picker} accept=".narratoon" onChange={e=>{
          const file=e.target.files?.[0];e.target.value='';if(file)inspect(undefined,file);
        }}/>
        <button className="outline" disabled={busy} onClick={()=>picker.current?.click()}><FolderOpen/>{error?'Choose another backup':'Browse backup'}</button>
        {inventory&&<><h3>{inventory.title}</h3>
          <p>{inventory.drafts} drafts · {inventory.revisions} stories · {inventory.recordings} recordings · {inventory.exports} approved exports</p>
          <p>{size(inventory.bytes)} of media</p>
          {restored?<button className="primary" onClick={()=>{location.hash='project/'+restored;}}>Open restored project</button>:
            <button className="primary" disabled={busy} onClick={()=>work('Checking archive…',async()=>{
              const result=await operation<{projectId:string}>('/restores',{backupId:inventory.id},setNotice);
              setRestored(result.projectId);setNotice('Restored and verified a separate project.');void refresh();
            })}>Restore as new project</button>}
        </>}
      </section>
    </div>}
    {tab==='diagnostics'&&<section><h2>Latest generation</h2>
      {id?selector:<p>No projects yet.</p>}
      {diagnostic===null&&<p>No generation recorded yet.</p>}
      {diagnostic&&<>
        {Object.entries({'Stage':diagnostic.stage.replaceAll('_',' '),'Revision':version(diagnostic.version),
          'Elapsed':diagnostic.elapsed+' s','Reused scenes':diagnostic.reused??'Unavailable',
          'Retries':diagnostic.retries,'Error category':diagnostic.category??'None'}).map(([key,value])=>
          <div key={key} className="utilityLine"><strong>{key}</strong>{value}</div>)}
        <button className="outline" onClick={()=>{
          if(diagnostic.action==='storage')route('storage');
          else location.hash='project/'+id+(diagnostic.action==='timing'?'/draft':'');
        }}>{diagnostic.action==='storage'?'Review storage':diagnostic.action==='timing'?'Open manual timing':'Open project'}</button>
      </>}
    </section>}
    {confirm&&<Modal title="Clear cache?" locked={busy} close={()=>setConfirm(undefined)}>
      <h2>Clear cache?</h2><p>Remove {size(confirm.reclaimable)} of rebuildable files from {confirm.title}? Regeneration may take longer. Originals, timings, approved videos and downloads stay safe.</p>
      <footer><button data-initial className="outline" disabled={busy} onClick={()=>setConfirm(undefined)}>Cancel</button>
        <button className="primary" disabled={busy} onClick={()=>clear(confirm)}>Clear {size(confirm.reclaimable)}</button></footer>
    </Modal>}
  </main>;
}
