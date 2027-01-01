import {openStorage,StartupError} from '../../../packages/storage/src/index.js';
import {address,port} from './http.js';
import {application} from './application.js';

async function start(){
  const storage=await openStorage();
  try{
    const server=application(storage).listen(port,address,()=>{
      console.log('Local API listening on http://'+address+':'+port+'/api/v1');
    });
    const sweep=()=>storage.deletions.resume().catch(()=>console.error('Project cleanup pending.'));
    void sweep();
    const cleanup=setInterval(sweep,4000);
    const close=async()=>{clearInterval(cleanup);await storage.close().catch(()=>{process.exitCode=1;});};
    server.on('error',()=>{
      console.error('Cannot start the local API. Check whether the port is available.');
      process.exitCode=1;
      void close();
    });
    const stop=()=>server.close(()=>{void close();});
    process.once('SIGTERM',stop);
    process.once('SIGINT',stop);
  }catch{
    await storage.close();
    throw new Error('STARTUP_FAILED');
  }
}

start().catch(error=>{
  console.error(error instanceof StartupError?error.message:'Local API startup failed.');
  process.exitCode=1;
});
