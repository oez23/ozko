import {readFile,writeFile,mkdtemp,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash,randomUUID} from 'node:crypto';
import {spawn} from 'node:child_process';
import http from 'node:http';
import assert from 'node:assert/strict';
const studio=pathToFileURL(resolve(process.argv[2])+'/');
const {createVideoEditor}=await import(new URL('video-editor.mjs',studio));
const folder=await mkdtemp(join(tmpdir(),'villanya-auto-ui-')),root=pathToFileURL(folder+'/');
const bytes=await readFile('fotos/optimiert/4.jpg'),id=randomUUID();
await mkdir(join(folder,'media'));
await writeFile(join(folder,'media',id+'.jpg'),bytes);
const data={draft:{id:'qa',title:'Testfilm'},media:[{id,name:'Wohnzimmer.jpg',kind:'image',ext:'.jpg',type:'image/jpeg',hash:createHash('sha256').update(bytes).digest('hex')}],revision:1};
const resources={aiBusy:false,renderBusy:false};
const handler=await createVideoEditor(root,()=>data,{resources,engineDirectory:new URL('integrations/ffmpeg/',studio)});
const {createLocalEdit}=await import(new URL('local-edit.mjs',studio));
const local=await createLocalEdit(root,()=>data,{resources});
let visionStarted=false;
const check=async()=>{
 const get=id=>document.getElementById(id);
 let phase='Initialisierung';
 const wait=async fn=>{for(let i=0;i<1500;i++){if(fn())return;await new Promise(r=>setTimeout(r,300));}throw Error('Timeout');};
 const send=body=>fetch('/qa-result',{method:'POST',body:JSON.stringify(body)});
 try{
 await wait(()=>get('media')?.options.length&&!get('add').disabled);
 get('add').click();phase='Foto';
 await wait(()=>!get('save').disabled);
 document.querySelector('[data-step="3"]').click();phase='Schritt 4';
 const buttons=[...document.querySelectorAll('button')].filter(b=>b.textContent.includes('Automatisch schneiden und MP4 erstellen'));
 if(buttons.length!==1||!buttons[0].getClientRects().length||buttons[0].disabled)throw Error('Automatik nicht bedienbar');
 phase='Export';buttons[0].click();
 await wait(()=>!get('finished').hidden&&get('result').src);
 const video=get('result');video.muted=true;await video.play();
 await wait(()=>video.currentTime>0);
 await send({ok:true,width:video.videoWidth,height:video.videoHeight,duration:video.duration});
 }catch(e){await send({phase,error:e.message,status:get('status')?.textContent});}
};
let finish;
const outcome=new Promise(r=>finish=r);
const server=http.createServer(async(req,res)=>{
 try{
 const path=new URL(req.url,'http://localhost').pathname;
 if(path==='/qa-result'){let body='';for await(const c of req)body+=c;res.end();finish(JSON.parse(body));return;}
 if(path==='/api/studio'){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify(data));}
 if(path==='/api/studio/media/'+id){res.setHeader('Content-Type','image/jpeg');return res.end(bytes);}
 if(path==='/api/local-edit/vision')visionStarted=true;
 if(await local(req,res)||await handler(req,res))return;
 if(path==='/video-editor'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(await readFile(new URL('public/video-editor.html',studio),'utf8')+'<script type="module">('+check.toString()+')()</script>');}
 if(/^\/[\w.-]+\.(m?js|css)$/.test(path)){res.setHeader('Content-Type',path.endsWith('.css')?'text/css':'text/javascript');return res.end(await readFile(new URL('public'+path,studio)));}
 res.writeHead(404);res.end();
 }catch{res.writeHead(500);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-background-networking','--no-first-run','--disable-gpu','--user-data-dir='+join(folder,'chrome'),'http://127.0.0.1:'+server.address().port+'/video-editor'],{windowsHide:true,stdio:'ignore'});
const timer=setTimeout(()=>finish({error:'Browser timeout'}),510000);
try{const result=await outcome;console.log(result,{visionStarted});assert.ok(result.ok&&result.width&&result.duration>0&&visionStarted);}
finally{clearTimeout(timer);chrome.kill();server.closeAllConnections();server.close();await rm(folder,{recursive:true,force:true,maxRetries:5,retryDelay:500});}
