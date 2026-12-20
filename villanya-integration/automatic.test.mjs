import {readFile,mkdir,mkdtemp,rm,copyFile} from 'node:fs/promises';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash,randomUUID} from 'node:crypto';
import http from 'node:http';
import assert from 'node:assert/strict';
import test from 'node:test';
const studio=pathToFileURL(resolve(process.argv[2])+'/');
const {createVideoEditor,probeMedia}=await import(new URL('video-editor.mjs',studio));
const model=await import(new URL('public/local-edit-plan.mjs',studio));
const code=await readFile(new URL('automatic-production.js',import.meta.url),'utf8');
const produce=Function('automaticCut','sceneScript','totalSeconds',code+'\nreturn produceLocalFilm;')(model.automaticCut,model.sceneScript,model.totalSeconds);
test('real editor analyses, save and MP4 queue',async t=>{
 const folder=await mkdtemp(join(tmpdir(),'studio-auto-')),root=pathToFileURL(folder+'/');
 await mkdir(join(folder,'media'));
 const id=randomUUID(),photo=resolve('fotos/optimiert/4.jpg');
 const hash=async()=>createHash('sha256').update(await readFile(photo)).digest('hex');
 const media=[{id,kind:'image',hash:await hash(),name:'Wohnzimmer',ext:'.jpg'}];
 await copyFile(photo,join(folder,'media',id+'.jpg'));
 const engineDirectory=new URL('integrations/ffmpeg/',studio);
 const handler=await createVideoEditor(root,()=>({draft:{id:'qa'},media,revision:1}),{resources:{},engineDirectory});
 const server=http.createServer((req,res)=>handler(req,res));
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 t.after(async()=>{server.closeAllConnections();await new Promise(r=>server.close(r));await rm(folder,{recursive:true,force:true});});
 const origin='http://127.0.0.1:'+server.address().port;
 async function api(route='',body){
  const response=await fetch(origin+'/api/video-editor'+route,body?{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(body)}:{});
  const data=await response.json();if(!response.ok)throw Error(data.error);return data;
 }
 for(const format of ['16:9','9:16']){
  const source={title:'Villanya',format,quality:720,transition:'cut',fit:'contain',motion:false,audioId:null,scenes:[{mediaId:id,seconds:2,trim:0,speed:1,volume:0,label:'Wohnzimmer'}]};
  const before=structuredClone(source);
  const options={source,propertyId:'qa',media,revision:(await api()).revision,report:console.log,analyze:x=>api('/cinematic-analysis',x),saveCopy:x=>api('/project',x),start:async x=>{
   const job=await api('/render',x);
   for(let i=0;i<480;i++){
    const entry=(await api()).jobs.find(j=>j.id===job.id);
    if(entry.status==='done')break;
    if(!['running','queued'].includes(entry.status))throw Error(entry.error);
    await new Promise(r=>setTimeout(r,500));
   }
   const file=join(folder,'video-job-'+job.id,'result.mp4');
   const info=await probeMedia(fileURLToPath(new URL('ffprobe.exe',engineDirectory)),file);
   assert.ok(info.audio&&info.video&&Math.abs(info.duration-2)<.1);
   const stream=info.streams.find(s=>s.codec_type==='video');
   assert.equal(stream.width>stream.height,format==='16:9');
   await copyFile(file,resolve('.villanya-work','auto-'+format.replace(':','-')+'.mp4'));
  }};
  await produce(options);
  assert.deepEqual(source,before);
  assert.equal(await hash(),media[0].hash);
  const count=(await api()).projects.length;
  await assert.rejects(produce({...options,propertyId:'foreign'}));
  assert.equal((await api()).projects.length,count);
 }
});
