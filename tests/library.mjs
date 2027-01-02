import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtempSync,rmSync} from 'node:fs';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as wait} from 'node:timers/promises';
import assert from 'node:assert/strict';
import next from 'next';
import {browserPath} from '../dist/apps/worker/src/pcm.js';

process.env.NEXT_TELEMETRY_DISABLED='1';
const app=next({dev:false,dir:'apps/web'});
await app.prepare();
const handle=app.getRequestHandler();
const server=createServer((req,res)=>{
  if(!req.url.startsWith('/api/'))return handle(req,res);
  res.setHeader('Content-Type','application/json');
  res.end(JSON.stringify(req.url.endsWith('/bootstrap')?{defaults:{}}:
    req.url.includes('/projects')?{items:[],nextCursor:null}:{pending:[],freeBytes:1e9}));
}).listen(0,'127.0.0.1');
await once(server,'listening');
const profile=mkdtempSync(join(tmpdir(),'narratoon-library-'));
const chrome=spawn(browserPath(),['--headless=new','--disable-background-networking','--no-first-run',
  '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','--remote-debugging-pipe',
  '--user-data-dir='+profile,'about:blank'],{stdio:['ignore','ignore','ignore','pipe','pipe'],windowsHide:true});
let seq=0,buffer='',sessionId;
const responses=new Map();
chrome.stdio[4].setEncoding('utf8').on('data',part=>{
  const rows=(buffer+part).split('\0');
  buffer=rows.pop();
  for(const row of rows){
    const msg=JSON.parse(row);
    responses.get(msg.id)?.(msg);
  }
});
function send(method,params={}){
  const id=++seq;
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error(method)),10000);
    responses.set(id,msg=>{
      responses.delete(id);
      clearTimeout(timer);
      if(msg.error)reject(Error(method));
      else resolve(msg.result);
    });
    chrome.stdio[3].write(JSON.stringify({method,params,id,sessionId})+'\0');
  });
}
try{
  const {targetId}=await send('Target.createTarget',{url:'about:blank'});
  sessionId=(await send('Target.attachToTarget',{targetId,flatten:true})).sessionId;
  const value=async expression=>(await send('Runtime.evaluate',{expression,returnByValue:true})).result.value;
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  await send('Page.navigate',{url:'http://127.0.0.1:'+server.address().port});
  const loaded="document.body?.innerText.includes('Create your first video')";
  for(let i=0;i<100&&!await value(loaded);i++)await wait(100);
  assert.equal(await value(loaded),true);
  for(const width of [320,1280]){
    await send('Emulation.setDeviceMetricsOverride',{width,height:800,deviceScaleFactor:1,mobile:false});
    await wait(200);
    assert.equal(await value('innerWidth'),width);
    assert.equal(await value('document.documentElement.scrollWidth <= document.documentElement.clientWidth'),true);
    assert.equal(await value("matchMedia('(prefers-reduced-motion: reduce)').matches"),true);
    await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
    await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
    assert.equal(await value("document.activeElement.matches('button,a,input,select')"),true);
    console.log('T17 empty library, Tab and reduced motion',width);
  }
}catch(error){process.exitCode=1; console.error(error);
}finally{
  sessionId=undefined;
  await send('Browser.close').catch(()=>chrome.kill());
  if(chrome.exitCode===null&&chrome.signalCode===null)await once(chrome,'exit');
  server.closeAllConnections();
  server.close();
  await app.close();
  rmSync(profile,{recursive:true,force:true,maxRetries:5});
}
