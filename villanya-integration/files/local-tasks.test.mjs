import test from 'node:test';import assert from 'node:assert/strict';import http from 'node:http';import {mkdtemp,rm,writeFile} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';import {pathToFileURL} from 'node:url';import {createLocalTasks} from './local-tasks.mjs';
test('Normal status remains readable when model probing stalls, without duplicate probes or false readiness',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'studio-status-bound-'));let finish,checks=0;
 const pending=new Promise(resolve=>{finish=resolve;});
 const handler=await createLocalTasks({storage:pathToFileURL(dir+'/'),name:'tasks',route:'/api/tasks',getStudio:()=>({draft:{id:'one'}}),resources:{},capabilities:()=>{checks++;return pending;}});
 const server=http.createServer((q,r)=>handler(q,r));await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(async()=>{finish({available:false});server.closeAllConnections();await new Promise(resolve=>server.close(resolve));await rm(dir,{recursive:true,force:true});});
 const url='http://127.0.0.1:'+server.address().port+'/api/tasks';
 const states=await Promise.all([1,2].map(async()=>{const response=await fetch(url,{signal:AbortSignal.timeout(6000)});assert.equal(response.status,200);return response.json();}));
 for(const state of states){assert.deepEqual(state.jobs,[]);assert.deepEqual(state.capabilities,{});assert.equal(state.capabilitiesChecking,true);}
 assert.equal(checks,1);finish({available:true});await new Promise(resolve=>setImmediate(resolve));
 const ready=await(await fetch(url+'?capabilities=background')).json();assert.equal(ready.capabilities.available,true);assert.equal(ready.capabilitiesChecking,false);assert.equal(checks,1);
});
test('Local task queue serializes work, persists results, rejects CSRF, races and foreign property access',async t=>{const dir=await mkdtemp(join(tmpdir(),'studio-local-tasks-')),storage=pathToFileURL(dir+'/');let studio={draft:{id:'one'},revision:4},release;const resources={aiBusy:false,renderBusy:false},handler=await createLocalTasks({storage,name:'tasks',route:'/api/tasks',getStudio:()=>structuredClone(studio),resources,validate:async i=>{if(i.delay)studio.revision++;return i;},execute:async({directory,signal})=>{await new Promise(resolve=>{release=resolve;signal.addEventListener('abort',resolve,{once:true});});if(signal.aborted)throw Error('Cancelled');await writeFile(new URL('result.png',directory),'own fixture');return {result:{own:true},files:['result.png']};}}),server=http.createServer((q,r)=>handler(q,r));await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(async()=>{release?.();await new Promise(r=>server.close(r));await rm(dir,{recursive:true,force:true});});const origin='http://127.0.0.1:'+server.address().port,post=(path,body,from=origin)=>fetch(origin+'/api/tasks/'+path,{method:'POST',headers:{Origin:from,'Content-Type':'application/json'},body:JSON.stringify(body)}),input=()=>({propertyId:studio.draft.id,studioRevision:studio.revision});assert.equal((await post('start',input(),'https://evil.test')).status,403);assert.equal((await post('start',{...input(),propertyId:'other'})).status,409);assert.equal((await post('start',{...input(),delay:true})).status,409);resources.renderBusy=true;assert.equal((await post('start',input())).status,409);resources.renderBusy=false;let response=await post('start',input());assert.equal(response.status,202);const id=(await response.json()).id;assert.equal(resources.aiBusy,true);assert.equal((await post('start',input())).status,409);while(!release)await new Promise(r=>setTimeout(r,10));release();let state;for(const deadline=Date.now()+5000;Date.now()<deadline;){state=await(await fetch(origin+'/api/tasks')).json();if(state.jobs[0].status==='done')break;await new Promise(r=>setTimeout(r,20));}assert.equal(state.jobs[0].status,'done');assert.equal(resources.aiBusy,false);assert.equal((await fetch(origin+'/api/tasks/file?id='+id+'&name=../tasks.json')).status,404);assert.equal((await fetch(origin+'/api/tasks/result?id='+id)).status,200);studio.draft.id='two';assert.equal((await fetch(origin+'/api/tasks/result?id='+id)).status,404);assert.equal((await(await fetch(origin+'/api/tasks')).json()).jobs.length,0);studio.draft.id='one';response=await post('start',input());const cancelId=(await response.json()).id;assert.equal((await post('cancel',{propertyId:'one',id:cancelId})).status,200);for(const deadline=Date.now()+5000;Date.now()<deadline;){state=await(await fetch(origin+'/api/tasks')).json();if(state.jobs.at(-1).status==='cancelled')break;await new Promise(r=>setTimeout(r,20));}assert.equal(state.jobs.at(-1).status,'cancelled');});



test('Background status responds while a model check is pending and shares one probe',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'studio-local-tasks-model-'));
 const storage=pathToFileURL(dir+'/');
 const studio={draft:{id:'test'},revision:0};
 let finishCheck,checks=0;
 const pending=new Promise(resolve=>{finishCheck=resolve;});
 const handler=await createLocalTasks({storage,name:'models',route:'/api/models',getStudio:()=>studio,resources:{},capabilities:async()=>{checks++;return pending;}});
 const server=http.createServer((req,res)=>handler(req,res));
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(async()=>{
  finishCheck({available:false});
  await new Promise(resolve=>server.close(resolve));
  assert.ok(dir.startsWith(join(tmpdir(),'studio-local-tasks-model-')));
  await rm(dir,{recursive:true,force:true});
 });
 const url='http://127.0.0.1:'+server.address().port+'/api/models';
 const fetchState=async path=>(await fetch(path,{signal:AbortSignal.timeout(4000)})).json();
 const checking=await Promise.all(Array.from({length:3},()=>fetchState(url+'?capabilities=background')));
 for(const state of checking){
  assert.equal(state.capabilitiesChecking,true);
  assert.deepEqual(state.capabilities,{});
  assert.deepEqual(state.jobs,[]);
 }
 assert.equal(checks,1);
 finishCheck({available:true,operations:{furnish:{available:true}}});
 const ready=await fetchState(url+'?capabilities=background');
 assert.equal(ready.capabilitiesChecking,false);
 assert.equal(ready.capabilities.operations.furnish.available,true);
 assert.equal(checks,1);
 assert.equal((await fetchState(url)).capabilities.available,true);
 assert.equal(checks,2);
});
