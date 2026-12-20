import test from 'node:test';import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,writeFile,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';import {pathToFileURL,fileURLToPath} from 'node:url';import {createHash} from 'node:crypto';
import {validateRamp,rampPreset,sourceSeconds,priceQuote,automaticCut,sceneScript} from './public/cinematic-model.mjs';
import {analyzeBeats,analyzeColor} from './cinematic-analysis.mjs';
import {validateVideoProject,renderVideo,runTool,probeMedia,createVideoEditor} from './video-editor.mjs';
import {execFileSync} from 'node:child_process';
import http from 'node:http';
import {captureChecklist} from './public/local-edit-plan.mjs';
const engine=new URL('./integrations/ffmpeg/',import.meta.url),ffmpeg=fileURLToPath(new URL('ffmpeg.exe',engine)),ffprobe=fileURLToPath(new URL('ffprobe.exe',engine));
const scene=()=>({mediaId:'clip',label:'Wohnzimmer',seconds:2,trim:0,speed:1,volume:0,speedRamp:rampPreset(2)});
const base=()=>({title:'',brand:'',branded:false,format:'16:9',quality:720,fit:'cover',transition:'cut',motion:false,audioId:null,audioVolume:.1,scenes:[scene()]});
const studio=()=>({draft:{id:'test'},media:[{id:'clip',kind:'video',hash:'clip-hash',ext:'.mp4'},{id:'photo',kind:'image',hash:'photo-hash',ext:'.jpg',name:'Küche'}]});
test('Speed ramp validates source mapping, monotonicity, bounds and explicit silent audio',()=>{
 assert.equal(sourceSeconds(scene()),2.5);assert.equal(validateRamp(scene(),'video').length,4);
 for(const patch of [{volume:1},{seconds:3},{speedRamp:[]},{speedRamp:[{outputFrame:0,sourceFrame:0},{outputFrame:60,sourceFrame:300}]},{speedRamp:[{outputFrame:0,sourceFrame:0},{outputFrame:60,sourceFrame:NaN}]}])assert.throws(()=>validateRamp({...scene(),...patch},'video'));
 assert.throws(()=>validateRamp(scene(),'image'));
 const p=validateVideoProject(base(),studio());assert.deepEqual(p.scenes[0].speedRamp,rampPreset(2));
});
test('Automatic production preserves source identity, never invents rooms and aligns photo cuts to onsets',()=>{
 const project={...base(),scenes:[{...scene(),mediaId:'photo',label:'Küche',seconds:1,speedRamp:undefined},{...scene(),label:'Eingang'}],captions:[{text:'old'}]};const before=structuredClone(project);const p=automaticCut(project,studio().media,[2.9,4]);
 assert.equal(p.scenes[0].label,'Eingang');assert.equal(p.scenes[1].seconds,.9);assert.equal(p.transition,'cut');assert.deepEqual(p.captions,[]);assert.deepEqual(project,before);assert.deepEqual(new Set(p.scenes.map(s=>s.mediaId)),new Set(project.scenes.map(s=>s.mediaId)));
 assert.throws(()=>automaticCut(project,studio().media,[2,1]));
});
test('Commercial prices use margin, not markup; script remains bounded to selected room labels',()=>{
 const q=priceQuote({hours:2,hourlyCents:7000,externalCents:0,margin:.3,tax:.19});assert.equal(q.netCents,20000);assert.equal(q.grossCents,23800);assert.throws(()=>priceQuote({hours:NaN,hourlyCents:1,externalCents:0}));assert.throws(()=>priceQuote({hours:1,hourlyCents:1,externalCents:0,margin:1}));for(const language of ['de','en','tr'])assert.match(sceneScript(base(),language)[0].text,/Wohnzimmer/);
});
test('Actual ramp renders both formats, rejects source overflow, preserves source hash, has synchronized audio and exact 60 frames',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'villanya-cinematic-'));t.after(()=>rm(dir,{recursive:true,force:true}));const root=pathToFileURL(dir+'/');await mkdir(new URL('media/',root));
 await runTool(ffmpeg,['-v','error','-nostdin','-n','-f','lavfi','-i','testsrc2=size=320x180:rate=30:duration=3','-f','lavfi','-i','sine=frequency=440:duration=3','-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac',fileURLToPath(new URL('media/clip.mp4',root))]);
 const source=new URL('media/clip.mp4',root),hash=()=>readFile(source).then(b=>createHash('sha256').update(b).digest('hex')),before=await hash();
 for(const format of ['9:16','16:9']){const project=validateVideoProject({...base(),format},studio()),directory=new URL(format.replace(':','-')+'/',root);await renderVideo({project,studio:studio(),audio:[],directory,ffmpeg,ffprobe});const info=await probeMedia(ffprobe,fileURLToPath(new URL('result.mp4',directory)));const video=info.streams.find(s=>s.codec_type==='video'),audio=info.streams.find(s=>s.codec_type==='audio');assert.equal(Number(video.nb_frames),60);assert.equal(video.r_frame_rate,'30/1');assert.equal(video.width,format==='9:16'?720:1280);assert.equal(video.height,format==='9:16'?1280:720);assert.ok(Math.abs(Number(video.duration)-2)<.04);assert.ok(Math.abs(Number(audio.duration)-2)<.06);
  if(format==='16:9'){const sample=(file,frame)=>execFileSync(ffmpeg,['-v','error','-i',file,'-vf',`select='eq(n,${frame})',scale=32:18`,'-frames:v','1','-pix_fmt','gray','-f','rawvideo','pipe:1']);for(const [outFrame,sourceFrame]of [[5,10],[25,35],[50,55]]){const expected=sample(fileURLToPath(source),sourceFrame),actual=sample(fileURLToPath(new URL('result.mp4',directory)),outFrame);assert.equal(actual.length,expected.length);const error=actual.reduce((n,x,i)=>n+Math.abs(x-expected[i]),0)/actual.length;assert.ok(error<12,`Quellzeit ${outFrame}→${sourceFrame}: ${error}`);}}
 }
 const bad=validateVideoProject({...base(),scenes:[{...scene(),trim:1}]},studio());await assert.rejects(renderVideo({project:bad,studio:studio(),audio:[],directory:new URL('bad/',root),ffmpeg,ffprobe}),/außerhalb/);assert.equal(await hash(),before);
});
test('Real FFmpeg luma analysis and synthetic musical pulses produce bounded suggestions',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'villanya-analysis-'));t.after(()=>rm(dir,{recursive:true,force:true}));const image=join(dir,'dark.png'),audio=join(dir,'beat.wav');
 await runTool(ffmpeg,['-v','error','-n','-f','lavfi','-i','color=c=0x303030:s=160x90','-frames:v','1',image]);const color=await analyzeColor(ffmpeg,image);assert.ok(color.luma<100);assert.ok(color.grade.brightness>0&&color.grade.brightness<=.12);
 await runTool(ffmpeg,['-v','error','-n','-f','lavfi','-i',"aevalsrc=if(lt(mod(t\\,0.5)\\,0.08)\\,sin(2*PI*440*t)\\,0):s=8000:d=3",audio]);const result=await analyzeBeats(ffmpeg,audio);assert.ok(result.beats.length>=4,result);assert.ok(result.beats.every(x=>Math.abs(x/.5-Math.round(x/.5))<.1));
});
test('Analysis HTTP enforces origin, object ownership, source hash and shared resource lock',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'villanya-analysis-api-'));t.after(()=>rm(dir,{recursive:true,force:true}));const root=pathToFileURL(dir+'/');await mkdir(new URL('media/',root));const id='11111111-1111-4111-8111-111111111111';const file=new URL('media/'+id+'.png',root);
 await runTool(ffmpeg,['-v','error','-n','-f','lavfi','-i','color=c=gray:s=160x90','-frames:v','1',fileURLToPath(file)]);const bytes=await readFile(file),hash=createHash('sha256').update(bytes).digest('hex');const current={revision:1,draft:{id:'test'},media:[{id,kind:'image',hash,ext:'.png'}]},resources={aiBusy:false,renderBusy:false};const handler=await createVideoEditor(root,()=>current,{resources,engineDirectory:engine});const server=http.createServer(async(req,res)=>{if(!await handler(req,res)){res.writeHead(404);res.end();}});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>new Promise(resolve=>server.close(resolve)));const origin='http://127.0.0.1:'+server.address().port;
 const post=(data,from=origin)=>fetch(origin+'/api/video-editor/cinematic-analysis',{method:'POST',headers:{Origin:from,'Content-Type':'application/json'},body:JSON.stringify(data)});const input={kind:'color',propertyId:'test',mediaIds:[id]};
 assert.equal((await post(input,'https://evil.example')).status,403);assert.equal((await post({...input,propertyId:'foreign'})).status,409);assert.equal((await post({...input,mediaIds:['../../private']})).status,400);resources.renderBusy=true;assert.equal((await post(input)).status,409);resources.renderBusy=false;
 const result=await post(input);assert.equal(result.status,200);assert.equal((await result.json())[0].mediaId,id);assert.equal(resources.aiBusy,false);const readiness=await post({kind:'readiness',propertyId:'test',project:{...base(),scenes:[{...scene(),mediaId:id,speedRamp:undefined}]}});assert.equal(readiness.status,200);assert.equal((await readiness.json()).renderFrames,60);await writeFile(file,Buffer.from('changed'));assert.equal((await post(input)).status,409);assert.equal(resources.aiBusy,false);
});
test('Capture readiness reports actual FPS/HDR/crop/source-time issues without mutating project',()=>{
 const p=base(),before=structuredClone(p);const report=captureChecklist(p,[{mediaId:'clip',kind:'video',duration:1,streams:[{codec_type:'video',width:720,height:1280,avg_frame_rate:'60/1',r_frame_rate:'60/1',color_transfer:'smpte2084'}]}]);assert.equal(report.canRender,false);assert.equal(report.renderFrames,60);assert.equal(report.externalCalls,0);assert.ok(report.scenes[0].notes.some(n=>n.includes('HDR')));assert.ok(report.scenes[0].notes.some(n=>n.includes('60-FPS')));assert.ok(report.scenes[0].errors.some(n=>n.includes('kurz')));assert.deepEqual(p,before);
});
test('Native media probe uses actual video duration even when the audio/container is longer',async t=>{
 const folder=await mkdtemp(join(tmpdir(),'villanya-track-duration-'));t.after(()=>rm(folder,{recursive:true,force:true}));const file=join(folder,'long-audio.mp4');await runTool(ffmpeg,['-v','error','-n','-f','lavfi','-i','testsrc2=size=160x90:rate=30:duration=1','-f','lavfi','-i','sine=duration=3','-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac',file]);const info=await probeMedia(ffprobe,file);assert.ok(info.duration>=.99&&info.duration<1.05);
});
test('Approved repository photo actually renders with camera motion and grading without changing the original',async t=>{
 const source=process.env.VILLANYA_APPROVED_PHOTO;if(!source){t.skip('VILLANYA_APPROVED_PHOTO not provided');return;}
 const dir=await mkdtemp(join(tmpdir(),'villanya-real-photo-'));t.after(()=>rm(dir,{recursive:true,force:true}));const root=pathToFileURL(dir+'/');await mkdir(new URL('media/',root));const original=await readFile(source),before=createHash('sha256').update(original).digest('hex');await runTool(ffmpeg,['-v','error','-n','-i',source,'-frames:v','1',fileURLToPath(new URL('media/photo.jpg',root))]);
 for(const format of ['16:9','9:16']){const input={...base(),format,scenes:[{...scene(),mediaId:'photo',speedRamp:undefined,cameraMove:'push',brightness:.06,contrast:1.08,saturation:1.08,seconds:1}]};const project=validateVideoProject(input,studio()),directory=new URL(format.replace(':','-')+'/',root);const output=await renderVideo({project,studio:studio(),audio:[],directory,ffmpeg,ffprobe});assert.ok(Math.abs(output.duration-1)<.1);const info=await probeMedia(ffprobe,fileURLToPath(new URL('result.mp4',directory)));assert.equal(Number(info.streams.find(s=>s.codec_type==='video').nb_frames),30);}
 assert.equal(createHash('sha256').update(await readFile(source)).digest('hex'),before);
});
