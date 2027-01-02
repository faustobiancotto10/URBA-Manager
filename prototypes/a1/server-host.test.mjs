import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';

async function freePort(){
 const probe=createServer();
 probe.listen(0,'127.0.0.1');
 await once(probe,'listening');
 const {port}=probe.address();
 await new Promise((resolve,reject)=>probe.close(error=>error?reject(error):resolve()));
 return port;
}

test('LAN host is opt-in and still serves only the local prototype',async(t)=>{
 const port=await freePort();
 const cwd=fileURLToPath(new URL('.',import.meta.url));
 const child=spawn(process.execPath,['playable/server.mjs'],{
  cwd,
  env:{...process.env,PORT:String(port),URBA_HOST:'0.0.0.0'},
  stdio:['ignore','pipe','pipe']
 });
 let stdout='';
 let stderr='';
 child.stdout.setEncoding('utf8').on('data',chunk=>{stdout+=chunk});
 child.stderr.setEncoding('utf8').on('data',chunk=>{stderr+=chunk});
 t.after(async()=>{
  if(child.exitCode===null){child.kill('SIGTERM');await once(child,'exit')}
 });
 const deadline=Date.now()+5000;
 while(!stdout.includes('0.0.0.0:'+port)&&Date.now()<deadline){
  if(child.exitCode!==null)throw new Error('server exited early: '+stderr);
  await new Promise(resolve=>setTimeout(resolve,25));
 }
 assert.ok(stdout.includes('0.0.0.0:'+port),stdout+' '+stderr);
 const home=await fetch('http://127.0.0.1:'+port+'/',{redirect:'manual'});
 assert.equal(home.status,302);
 assert.equal(home.headers.get('location'),'/playable/index.html');
 const page=await fetch('http://127.0.0.1:'+port+'/playable/index.html');
 assert.equal(page.status,200);
 assert.match(await page.text(),/Clubhouse|URBA/i);
 const outside=await fetch('http://127.0.0.1:'+port+'/package.json');
 assert.equal(outside.status,404);
});
