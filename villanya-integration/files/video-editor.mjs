import {trackTemplate} from './cinematic-tracking.mjs';
import {trackSpatial,writeSpatialOverlay} from './cinematic-spatial.mjs';
import {validateSpatialEffects} from './public/local-edit-plan.mjs';
import {validateRamp,sourceSeconds,rampSetpts,validateTrackedText,trackedTextAss,validateSoundEffect,captureChecklist} from './public/local-edit-plan.mjs';
import {analyzeBeats,analyzeColor} from './cinematic-analysis.mjs';
import {writeBathOverlay} from './bath-overlay.mjs';
import {normalizeBathEffect} from './public/bath-effects.mjs';
import {validCameraPace} from './public/camera-tempo.mjs';
import {cameraMoves,cameraMotionFilter} from './camera-motion.mjs';
import {validateEffects,overlapFor,captionsAss,themeFilters} from './video-effects.mjs';
import {formats,transitions,totalSeconds,editorSceneLimit,editorSceneSeconds,editorFilmSeconds} from './public/local-edit-plan.mjs';
import {readFile,writeFile,mkdir,rename,stat,unlink} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {randomUUID,createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {packetDuration} from './packet-duration.mjs';

const fail=(message,status=400)=>{throw Object.assign(Error(message),{status});};
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const text=(s,n)=>{if(typeof s!=='string'||s.length>n||/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(s))fail('Text prüfen.');return s.trim();};
const num=(n,min,max)=>{if(typeof n!=='number'||!Number.isFinite(n)||n<min||n>max)fail('Schnittwerte prüfen.');return n;};
export function validateVideoProject(input,studio,audio=[]){
 if(!input||!Array.isArray(input.scenes)||!input.scenes.length||input.scenes.length>editorSceneLimit)fail(`1 bis ${editorSceneLimit} Szenen auswählen.`);
 if(!formats.includes(input.format)||![720,1080].includes(input.quality)||!transitions.includes(input.transition)||!['contain','cover'].includes(input.fit))fail('Videoformat prüfen.');
 const edited=(m,seen=new Set())=>{if(!m||seen.has(m.id))return false;seen.add(m.id);return Boolean(m.transformation&&!['photo-adjustment','social-card'].includes(m.transformation))||edited(studio.media.find(x=>x.id===m.sourceId),seen);};
 const scenes=input.scenes.map(s=>{if(!s||typeof s!=='object'||Array.isArray(s))fail('Szenenwerte prüfen.');const m=studio.media.find(m=>m.id===s.mediaId);if(!m)fail('Quellmedium fehlt.');if(s.cameraMove!==undefined&&(!cameraMoves.includes(s.cameraMove)||m.kind!=='image'))fail('Kamerabewegung nur für Fotos auswählen.');if(s.cameraPace!==undefined&&(!validCameraPace(s.cameraPace)||m.kind!=='image'))fail('Kameratempo nur für Fotos auswählen.');const speedRamp=validateRamp(s,m.kind),trackedText=validateTrackedText(s,m,input),soundEffect=validateSoundEffect(s,audio);return {...validateSpatialEffects(s,m,input),...(soundEffect?{soundEffect}:{}),...(trackedText?{trackedText}:{}),...(speedRamp?{speedRamp}:{}),...(s.cameraPace!==undefined&&s.cameraPace!=='slow'?{cameraPace:s.cameraPace}:{}),...(s.cameraMove!==undefined?{cameraMove:s.cameraMove}:{}),mediaId:m.id,hash:m.hash,label:text(s.label??'',120),seconds:num(s.seconds,.5,editorSceneSeconds),trim:m.kind==='video'?num(s.trim,0,7200):0,speed:m.kind==='video'?num(s.speed,.5,2):1,volume:num(s.volume,0,2),brightness:num(s.brightness??0,-.3,.3),contrast:num(s.contrast??1,.5,1.5),saturation:num(s.saturation??1,0,2),aiEdited:edited(m)};});
 if(scenes.reduce((n,s)=>n+s.seconds,0)>editorFilmSeconds)fail('Maximal 5 Minuten pro Film.');
 const audioId=input.audioId||null;if(audioId&&!audio.some(a=>a.id===audioId))fail('Tondatei fehlt.');
 return {...validateEffects(input,scenes),name:text(input.name??'',160),propertyId:studio.draft.id,title:text(input.title??'',120),brand:text(input.brand??'',60),format:input.format,quality:input.quality,transition:input.transition,fit:input.fit,motion:input.motion===true,audioId,audioVolume:num(input.audioVolume??.15,0,1),scenes};
}
export function dimensions(format,quality){const [w,h]=format.split(':').map(Number);return w>=h?[Math.round(quality*w/h/2)*2,quality]:[quality,Math.round(quality*h/w/2)*2];}
export function runTool(executable,args,{cwd,signal,timeout=180000}={}){return new Promise((resolve,reject)=>{let out='',err='',done=false;const child=spawn(executable,args,{cwd,windowsHide:true,shell:false,stdio:['ignore','pipe','pipe']});const stop=()=>child.kill();signal?.addEventListener('abort',stop,{once:true});if(signal?.aborted)stop();let timedOut=false;const timer=setTimeout(()=>{timedOut=true;stop();},timeout);child.stdout.on('data',x=>{if(out.length<1000000)out+=x;});child.stderr.on('data',x=>err=(err+x).slice(-16000));child.on('error',finish);child.on('close',code=>finish(code===0?null:timedOut?Object.assign(Error('Lokale Medienverarbeitung hat das Zeitlimit überschritten.'),{status:504}):Error(signal?.aborted?'Abgebrochen.':'Lokale Medienverarbeitung fehlgeschlagen.'),out));function finish(error,value){if(done)return;done=true;clearTimeout(timer);signal?.removeEventListener('abort',stop);if(error){error.nativeDetails=err.slice(-12000);error.nativeOutput=out.slice(-12000);reject(error);}else resolve(value);}});}
export async function probeMedia(executable,path,signal){let data;try{data=JSON.parse(await runTool(executable,['-v','error','-protocol_whitelist','file,pipe','-show_format','-show_streams','-of','json',path],{signal,timeout:20000}));}catch{fail('Datei konnte lokal nicht gelesen werden.');}let duration=Number(data.format?.duration)||0;const video=data.streams?.find(s=>s.codec_type==='video');const tag=video?.tags?.DURATION;const tagged=typeof tag==='string'&&/^\d+:\d{2}:\d{2}(\.\d+)?$/.test(tag)?tag.split(':').map(Number).reduce((n,x)=>n*60+x,0):0;if(Number(video?.duration)>0)duration=Number(video.duration);else if(tagged>0)duration=tagged;else if(video&&/matroska|webm/.test(data.format?.format_name||''))duration=await packetDuration(executable,path,signal);if(duration<=0&&data.streams?.some(s=>s.codec_type==='video')&&/matroska|webm/.test(data.format?.format_name||''))duration=await packetDuration(executable,path,signal);return {duration,audio:data.streams?.some(s=>s.codec_type==='audio'),video:data.streams?.some(s=>s.codec_type==='video'),streams:data.streams||[]};}
const lines=s=>{let out='',row='';for(const word of s.split(/\s+/)){if((row+' '+word).length>34){out+=(out?'\n':'')+row;row=word;}else row+=(row?' ':'')+word;}return (out+(out?'\n':'')+row).split('\n').slice(0,3).join('\n');};

export async function joinTransitionSegments({project,overlap,directory,ffmpeg,signal,onProgress=()=>{}}){
 const cwd=fileURLToPath(directory),scenes=project.scenes,starts=[0],groups=[];
 for(let i=1;i<scenes.length;i++)starts.push(starts[i-1]+scenes[i-1].seconds-overlap);
 const total=totalSeconds(project),midpoint=i=>Math.round((starts[i]+scenes[i].seconds/2)*30)/30;
 const seconds=n=>Number(n.toFixed(6)).toString();
 // Each neighboring pair of blocks shares a scene. Cut in the middle of that
 // scene, where there is no transition, and join the already encoded video.
 const scenesPerBlock=8;
 for(let first=0;first<scenes.length-1;){
  const last=Math.min(first+scenesPerBlock-1,scenes.length-1);
  const start=first===0?0:midpoint(first),end=last===scenes.length-1?total:midpoint(last);
  groups.push({first,last,start,end,file:'transition-'+groups.length+'.nut'});
  first=last;
 }
 try{
  for(const [groupIndex,{first,last,start,end,file}] of groups.entries()){
   const args=['-hide_banner','-loglevel','error','-nostdin','-y','-filter_complex_threads','1'];
   const chain=[];
   for(let i=first;i<=last;i++){
    const index=i-first;
    args.push('-threads','1','-i','segment-'+i+'.mp4');
    chain.push('['+index+':v]settb=AVTB,setpts=PTS-STARTPTS[v'+index+']');
    chain.push('['+index+':a]atrim=duration='+seconds(scenes[i].seconds)+',asetpts=PTS-STARTPTS[a'+index+']');
    if(index>0){
     chain.push('['+(index===1?'v0':'x'+(index-1))+'][v'+index+']xfade=transition='+project.transition+':duration='+overlap+':offset='+seconds(starts[i]-starts[first])+'[x'+index+']');
     chain.push('['+(index===1?'a0':'m'+(index-1))+'][a'+index+']acrossfade=d='+overlap+'[m'+index+']');
    }
   }
   const bounds='start='+seconds(start-starts[first])+':end='+seconds(end-starts[first]),tail=last-first;
   chain.push('[x'+tail+']trim='+bounds+',setpts=PTS-STARTPTS,format=yuv420p[vout]');
   chain.push('[m'+tail+']atrim='+bounds+',asetpts=PTS-STARTPTS[aout]');
   args.push('-filter_complex',chain.join(';'),'-map','[vout]','-map','[aout]','-threads','2','-c:v','libx264','-preset','veryfast','-crf','23','-pix_fmt','yuv420p','-c:a','pcm_s16le','-ar','48000','-ac','2',file);
   const timeout=Math.min(900000,120000+Math.ceil(end-start)*10000);
   await runTool(ffmpeg,args,{cwd,signal,timeout});
   await onProgress(85+Math.round((groupIndex+1)/groups.length*12),'Film wird zusammengefügt');
  }
  const list=groups.map(({file,start,end})=>"file '"+file+"'\nduration "+seconds(end-start)).join('\n');
  await writeFile(new URL('transition-parts.txt',directory),list);
  await runTool(ffmpeg,['-hide_banner','-loglevel','error','-nostdin','-y','-f','concat','-safe','1','-i','transition-parts.txt','-map','0:v:0','-map','0:a:0','-t',seconds(total),'-c:v','copy','-c:a','aac','-ar','48000','-ac','2','joined.mp4'],{cwd,signal,timeout:Math.max(180000,Math.ceil(total)*1000)});
 }finally{
  await Promise.allSettled([...groups.map(group=>group.file),'transition-parts.txt'].map(file=>unlink(new URL(file,directory))));
 }
}


export async function renderVideo({project,studio,audio,directory,ffmpeg,ffprobe,signal,onProgress=()=>{}}){
 const folder=fileURLToPath(directory),[w,h]=dimensions(project.format,project.quality),total=totalSeconds(project);await mkdir(directory,{recursive:true});
 try{
 for(let i=0;i<project.scenes.length;i++){
  if(signal?.aborted)throw Error('Abgebrochen.');const scene=project.scenes[i],m=studio.media.find(m=>m.id===scene.mediaId&&m.hash===scene.hash);if(!m)fail('Quellmedium geändert.',409);const source=fileURLToPath(new URL('../media/'+m.id+m.ext,directory));const info=await probeMedia(ffprobe,source,signal);if(m.kind==='video'&&(!info.video||sourceSeconds(scene)>info.duration+.08))fail('Szene '+(i+1)+': Start und Dauer liegen außerhalb des Clips.');
  const args=['-hide_banner','-loglevel','error','-nostdin','-y','-threads','2','-protocol_whitelist','file,pipe'];if(m.kind==='image')args.push('-loop','1','-framerate','30');else args.push('-ss',String(scene.trim),'-t',String(sourceSeconds(scene)-scene.trim));args.push('-i',source);if(!info.audio||m.kind==='image')args.push('-f','lavfi','-i','anullsrc=r=48000:cl=stereo');
  const fit=project.fit==='contain'?`scale=${w}:${h}:force_original_aspect_ratio=decrease,pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2:color=0x10251e`:`scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h}`;
  const filters=[rampSetpts(scene),fit,`eq=brightness=${scene.brightness??0}:contrast=${scene.contrast??1}:saturation=${scene.saturation??1}`,'setsar=1','fps=30','format=yuv420p'];if(m.kind==='image'){const move=scene.cameraMove??'auto',directed=cameraMotionFilter(move,scene.seconds,w,h,scene.cameraPace);if(directed)filters.push(directed);else if(move==='auto'&&project.motion)filters.push(`zoompan=z='min(1.04,1+on*0.0003)':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=1:s=${w}x${h}:fps=30`);}
  const label=[i===0?[project.title,scene.label].filter(Boolean).join('\n'):scene.label,scene.aiEdited?'KI-bearbeitet':'',project.branded===false?'':project.brand].filter(Boolean).join('\n');if(project.themeId||project.subtitle||project.cta||project.captions?.length){filters.push(...await themeFilters({project,scene,index:i,width:w,height:h,directory}));}else if(label){await writeFile(new URL('label-'+i+'.txt',directory),lines(label));filters.push(`drawtext=fontfile='C\\:/Windows/Fonts/segoeui.ttf':textfile='label-${i}.txt':expansion=none:fontsize=${Math.round(Math.min(w,h)*.043)}:fontcolor=white:box=1:boxcolor=black@0.55:boxborderw=14:x=32:y=h-th-48`);}
  if(scene.trackedText&&!scene.objectMask&&!scene.spatialText){await writeFile(new URL('tracking-'+i+'.ass',directory),trackedTextAss(scene.trackedText,w,h,Math.round(scene.seconds*30)));filters.push('ass=tracking-'+i+'.ass');}
  if(project.transition==='fade'){const d=Math.min(.25,scene.seconds/4);filters.push(`fade=t=in:st=0:d=${d}`,`fade=t=out:st=${scene.seconds-d}:d=${d}`);}
  const videoMap=scene.bathEffect?'[bathout]':'0:v:0';
  if(scene.bathEffect){
   const effect=normalizeBathEffect(scene.bathEffect);
   if(m.kind!=='image'||scene.seconds>8)fail('Badeffekte sind für Fotosequenzen bis acht Sekunden pro Szene verfügbar.');
   const file='bath-fx-'+i+'.rgba';
   const overlay=await writeBathOverlay({effect,seconds:scene.seconds,out:fileURLToPath(new URL(file,directory)),width:w,height:h,signal});
   args.push('-f','rawvideo','-pixel_format','rgba','-video_size',overlay.width+'x'+overlay.height,'-framerate','30','-i',file);
   const base=filters.slice(0,5).join(','),finish=filters.slice(5);
   const chain='[0:v:0]'+base+'[base];[2:v:0]scale='+w+':'+h+':flags=bilinear[fx];'+
    '[base][fx]overlay=shortest=1'+(finish.length?','+finish.join(','):'')+'[bathout]';
   args.push('-filter_complex_threads','1','-filter_complex',chain);
  }else args.push('-vf',filters.join(','));
  const audioIndex=info.audio&&m.kind==='video'?0:1;args.push('-map',videoMap,'-map',audioIndex+':a:0','-af',`asetpts=PTS-STARTPTS,atempo=${scene.speed},volume=${scene.volume},aresample=48000,apad`,'-t',String(scene.seconds),'-c:v','libx264','-preset','veryfast','-crf','23','-pix_fmt','yuv420p','-c:a','aac','-b:a','160k','-ar','48000','-ac','2','-video_track_timescale','15360','segment-'+i+'.mp4');await runTool(ffmpeg,args,{cwd:folder,signal,timeout:240000});if(scene.soundEffect){
   const effect=scene.soundEffect,track=audio.find(t=>t.id===effect.audioId&&t.hash===effect.hash);if(!track)fail('Soundeffekt geändert.',409);
   const file=fileURLToPath(new URL('../editor-audio/'+track.id+track.ext,directory)),hash=createHash('sha256');for await(const bytes of createReadStream(file))hash.update(bytes);if(hash.digest('hex')!==effect.hash)fail('Soundeffekt-Datei geändert.',409);
   await runTool(ffmpeg,['-v','error','-nostdin','-n','-protocol_whitelist','file,pipe','-i','segment-'+i+'.mp4','-protocol_whitelist','file,pipe','-i',file,'-filter_complex','[1:a]volume='+effect.volume+',adelay='+Math.round(effect.offsetSeconds*1000)+':all=1[fx];[0:a][fx]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95[a]','-map','0:v:0','-map','[a]','-t',String(scene.seconds),'-c:v','copy','-c:a','aac','-ar','48000','-ac','2','segment-'+i+'-sfx.mp4'],{cwd:folder,signal,timeout:60000});
   await rename(new URL('segment-'+i+'-sfx.mp4',directory),new URL('segment-'+i+'.mp4',directory));
  }
  if(scene.spatialText||(scene.objectMask&&scene.trackedText)){
   const overlay=await writeSpatialOverlay({scene,project,directory,index:i,ffmpeg,runTool,signal});
   try{await runTool(ffmpeg,['-v','error','-nostdin','-y','-filter_complex_threads','1','-i','segment-'+i+'.mp4','-f','rawvideo','-pixel_format','rgba','-video_size',overlay.width+'x'+overlay.height,'-framerate','30','-i',fileURLToPath(overlay.file),'-filter_complex',`[1:v]scale=${w}:${h}:flags=bilinear[fx];[0:v][fx]overlay=shortest=1:format=auto,format=yuv420p[v]`,'-map','[v]','-map','0:a:0','-t',String(scene.seconds),'-c:v','libx264','-preset','veryfast','-crf','23','-c:a','copy','spatial-segment-'+i+'.mp4'],{cwd:folder,signal,timeout:240000});await rename(new URL('spatial-segment-'+i+'.mp4',directory),new URL('segment-'+i+'.mp4',directory));}finally{await unlink(overlay.file).catch(()=>{});}
  }
  if(scene.bathEffect)await unlink(new URL('bath-fx-'+i+'.rgba',directory));await onProgress(Math.round((i+1)/project.scenes.length*85));
 }
 const overlap=overlapFor(project);
 if(overlap&&project.scenes.length>1){
  await joinTransitionSegments({project,overlap,directory,ffmpeg,signal,onProgress});
 }else{
  await onProgress(85,'Film wird zusammengefügt');
  await writeFile(new URL('concat.txt',directory),project.scenes.map((_,i)=>`file 'segment-${i}.mp4'`).join('\n'));await runTool(ffmpeg,['-hide_banner','-loglevel','error','-nostdin','-y','-f','concat','-safe','1','-i','concat.txt','-c','copy','joined.mp4'],{cwd:folder,signal});}
 if(project.audioId){const track=audio.find(a=>a.id===project.audioId);if(!track)fail('Tondatei fehlt.');await mixBackgroundAudio({ffmpeg,videoFile:fileURLToPath(new URL('joined.mp4',directory)),musicFile:fileURLToPath(new URL('../editor-audio/'+track.id+track.ext,directory)),outputFile:fileURLToPath(new URL('result.mp4',directory)),seconds:total,volume:project.audioVolume,fadeIn:project.audioFadeInSeconds??0,signal});}else await runTool(ffmpeg,['-hide_banner','-loglevel','error','-nostdin','-y','-i','joined.mp4','-c','copy','-movflags','+faststart','result.mp4'],{cwd:folder,signal});
 if(project.captions?.length){await writeFile(new URL('captions.ass',directory),captionsAss(project.captions,w,h,project.captionMode));await rename(new URL('result.mp4',directory),new URL('caption-base.mp4',directory));await runTool(ffmpeg,['-hide_banner','-loglevel','error','-nostdin','-y','-threads','2','-i','caption-base.mp4','-vf','ass=captions.ass','-c:v','libx264','-preset','veryfast','-crf','23','-c:a','copy','-movflags','+faststart','result.mp4'],{cwd:folder,signal,timeout:300000});}
 const output=new URL('result.mp4',directory),info=await probeMedia(ffprobe,fileURLToPath(output),signal);if(!info.video||!info.audio||Math.abs(info.duration-total)>.25)fail('Exportprüfung fehlgeschlagen.');if((await stat(output)).size>100*1024*1024)fail('Export ist größer als 100 MB. Niedrigere Auflösung oder kürzeren Film wählen.');return {duration:info.duration,width:w,height:h};
 }finally{
  const temporary=['concat.txt','joined.mp4','caption-base.mp4',...project.scenes.map((_,index)=>'segment-'+index+'.mp4'),...project.scenes.flatMap((scene,i)=>scene.bathEffect?['bath-fx-'+i+'.rgba']:[])];
  await Promise.allSettled(temporary.map(file=>unlink(new URL(file,directory))));
 }
}

/** Shared local mixing for photo films and imported clips. Callers bind actual audio bytes first. */
export async function mixBackgroundAudio({ffmpeg,videoFile,musicFile,outputFile,seconds,volume,fadeIn=0,sourceHasAudio=true,signal}){
 if(!Number.isFinite(seconds)||seconds<=0||seconds>300||!Number.isFinite(volume)||volume<0||volume>1||!Number.isFinite(fadeIn)||fadeIn<0||fadeIn>1.2)fail('Musikmischung prüfen.');
 const intro=fadeIn>0?'afade=t=in:st=0:d='+Math.min(fadeIn,seconds/4)+',':'';
 const music='[1:a]volume='+volume+','+intro+'afade=t=out:st='+Math.max(0,seconds-.7)+':d=0.7';
 const filter=sourceHasAudio?music+'[m];[0:a][m]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95[a]':music+',alimiter=limit=0.95[a]';
 await runTool(ffmpeg,['-hide_banner','-loglevel','error','-nostdin','-y','-threads','2','-filter_complex_threads','1','-protocol_whitelist','file,pipe','-i',videoFile,'-stream_loop','-1','-protocol_whitelist','file,pipe','-i',musicFile,'-filter_complex',filter,'-map','0:v:0','-map','[a]','-t',String(seconds),'-c:v','copy','-c:a','aac','-b:a','192k','-movflags','+faststart',outputFile],{signal});
}

export async function createVideoEditor(directory,getStudio,{resources={aiBusy:false,renderBusy:false},engineDirectory=new URL('./integrations/ffmpeg/',import.meta.url)}={}){
 const file=new URL('video-editor.json',directory),ffmpeg=fileURLToPath(new URL('ffmpeg.exe',engineDirectory)),ffprobe=fileURLToPath(new URL('ffprobe.exe',engineDirectory));let available=false;try{await stat(ffmpeg);await stat(ffprobe);available=true;}catch{}let state={revision:0,projects:[],audio:[],jobs:[]};try{state=JSON.parse(await readFile(file,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}for(const j of state.jobs)if(['queued','running'].includes(j.status)){j.status='interrupted';j.error='Studio wurde während des Exports beendet. Erneut starten.';}let queue=Promise.resolve(),active;
 const save=fn=>{const task=queue.then(async()=>{const next=structuredClone(state),result=await fn(next);next.revision++;const temp=new URL('editor-'+randomUUID()+'.tmp',directory);await writeFile(temp,JSON.stringify(next,null,2),{flag:'wx'});await rename(temp,file);state=next;return result;});queue=task.catch(()=>{});return task;};
 const metadataCache=new Map();
 async function mediaInfo(media){if(media.kind==='image')return {duration:null,audio:false};if(resources.aiBusy)fail('Zuerst lokale KI-Analyse beenden.',409);if(!available)fail('Lokale Renderengine fehlt.',409);const key=media.id+':'+media.hash;if(metadataCache.has(key))return metadataCache.get(key);const info=await probeMedia(ffprobe,fileURLToPath(new URL('media/'+media.id+media.ext,directory)));if(!info.video||!Number.isFinite(info.duration)||info.duration<.5)fail('Videoclip ist nicht lesbar oder kürzer als eine halbe Sekunde.');const value={duration:info.duration,audio:!!info.audio};if(metadataCache.size>=60)metadataCache.clear();metadataCache.set(key,value);return value;}
 const stale=p=>p.propertyId!==getStudio().draft.id||p.scenes.some(s=>!getStudio().media.some(m=>m.id===s.mediaId&&m.hash===s.hash));
 const view=()=>({...state,cinematicAvailable:true,spatialTrackingAvailable:true,tracking2dAvailable:true,effectAudioAvailable:true,captureCheckAvailable:true,engineAvailable:available,localOnly:true,projects:state.projects.map(p=>({...p,stale:stale(p)}))});
 async function processJob(id,project){const controller=new AbortController();active={id,controller};resources.renderBusy=true;try{await save(s=>Object.assign(s.jobs.find(j=>j.id===id),{status:'running'}));const output=await renderVideo({project,studio:getStudio(),audio:state.audio,directory:new URL('video-job-'+id+'/',directory),ffmpeg,ffprobe,signal:controller.signal,onProgress:progress=>save(s=>s.jobs.find(j=>j.id===id).progress=progress)});await save(s=>Object.assign(s.jobs.find(j=>j.id===id),{status:controller.signal.aborted?'cancelled':'done',progress:100,output}));}catch(e){await save(s=>Object.assign(s.jobs.find(j=>j.id===id),{status:controller.signal.aborted?'cancelled':'failed',error:controller.signal.aborted?'Export abgebrochen.':e.status?e.message:'Lokaler Export fehlgeschlagen. Clip prüfen oder kürzere Auswahl versuchen.'}));}finally{active=null;resources.renderBusy=false;}}
 const handler=async(req,res)=>{const url=new URL(req.url,'http://local'),path=url.pathname;if(path!=='/api/video-editor'&&!path.startsWith('/api/video-editor/'))return false;const reply=(status,x,type='application/json; charset=utf-8')=>{res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(type.startsWith('application/json')?JSON.stringify(x):x);return true;};try{
 if(req.method==='GET'&&path==='/api/video-editor')return reply(200,view());
 if(['GET','HEAD'].includes(req.method)&&path==='/api/video-editor/audio'){const track=state.audio.find(a=>a.id===url.searchParams.get('id'));if(!track||!/^[-a-f0-9]{36}$/.test(track.id)||!['.mp3','.wav','.ogg'].includes(track.ext))fail('Tondatei fehlt.',404);return await streamVideo(req,res,new URL('editor-audio/'+track.id+track.ext,directory),{'.mp3':'audio/mpeg','.wav':'audio/wav','.ogg':'audio/ogg'}[track.ext]);}
 if(req.method==='GET'&&path==='/api/video-editor/media'){const media=getStudio().media.find(m=>m.id===url.searchParams.get('id'));if(!media)fail('Quellmedium fehlt.',404);return reply(200,await mediaInfo(media));}
 if(['GET','HEAD'].includes(req.method)&&path==='/api/video-editor/result'){const job=state.jobs.find(j=>j.id===url.searchParams.get('id'));if(job?.status!=='done')fail('Noch kein fertiger Export.',409);return await streamVideo(req,res,new URL('video-job-'+job.id+'/result.mp4',directory));}
 if(req.method!=='POST')return reply(404,{error:'Nicht gefunden.'});if(req.headers.origin!==`http://${req.headers.host}`)fail('Anfrage abgelehnt.',403);const parts=[];let n=0;const max=path==='/api/video-editor/audio'?30*1024*1024:512000;for await(const c of req){n+=c.length;if(n>max)fail('Datei oder Anfrage zu groß.',413);parts.push(c);}const bytes=Buffer.concat(parts);
 if(path==='/api/video-editor/audio'){if(!available)fail('Lokale Renderengine fehlt.',409);if(active||resources.aiBusy||resources.renderBusy)fail('Zuerst laufende lokale Medienverarbeitung beenden.',409);if(state.audio.length>=20)fail('Maximal 20 Tondateien.');let ext;if(bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WAVE')ext='.wav';else if(bytes.toString('ascii',0,3)==='ID3'||(bytes[0]===255&&(bytes[1]&224)===224))ext='.mp3';else if(bytes.toString('ascii',0,4)==='OggS')ext='.ogg';else fail('MP3, WAV oder OGG verwenden.');const id=randomUUID(),path=new URL('editor-audio/'+id+ext,directory);await mkdir(new URL('editor-audio/',directory),{recursive:true});await writeFile(path,bytes,{flag:'wx'});try{const info=await probeMedia(ffprobe,fileURLToPath(path));if(!info.audio||info.video||!Number.isFinite(info.duration)||info.duration<.5||info.duration>7200)fail('Reine Tondatei mit 0,5 Sekunden bis 2 Stunden Dauer verwenden.');let name;try{name=decodeURIComponent(req.headers['x-file-name']||'Ton');}catch{fail('Dateiname prüfen.');}await save(s=>{if(s.audio.length>=20)fail('Maximal 20 Tondateien.');s.audio.push({id,ext,name:text(name.replace(/[\/\\]/g,'_'),180),duration:info.duration,hash:createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length});});return reply(201,view());}catch(e){await unlink(path).catch(()=>{});throw e;}}
 if(req.headers['content-type']!=='application/json')fail('JSON erforderlich.',415);let input;try{input=JSON.parse(bytes);if(!input||typeof input!=='object'||Array.isArray(input))throw Error();}catch{fail('JSON prüfen.');}
 if(path==='/api/video-editor/cinematic-analysis'){
  if(!available)fail('Lokale Renderengine fehlt.',409);
  if(input.propertyId!==getStudio().draft.id)fail('Aktive Immobilie geändert.',409);
  const sourceRevision=getStudio().revision;
  const unchanged=()=>{if(input.propertyId!==getStudio().draft.id||sourceRevision!==getStudio().revision)fail('Objektmedien während der Analyse geändert.',409);};
  const verify=async(media,file)=>{const hash=createHash('sha256');for await(const bytes of createReadStream(file))hash.update(bytes);if(hash.digest('hex')!==media.hash)fail('Quelldatei geändert. Erneut importieren.',409);};
  if(resources.aiBusy||resources.renderBusy)fail('Lokale Medienverarbeitung läuft bereits.',409);
  resources.aiBusy=true;
  try{
   if(input.kind==='readiness'){
    const bound=getStudio(),project=validateVideoProject(input.project,bound,state.audio),reports=[];
    for(const id of new Set(project.scenes.map(s=>s.mediaId))){const media=bound.media.find(m=>m.id===id);if(!/^[-a-f0-9]{36}$/.test(media.id)||!['.jpg','.jpeg','.png','.webp','.mp4','.mov','.webm'].includes(media.ext))fail('Objektmedium fehlt.');const file=fileURLToPath(new URL('media/'+media.id+media.ext,directory));await verify(media,file);reports.push({mediaId:id,kind:media.kind,...await probeMedia(ffprobe,file)});await verify(media,file);unchanged();}
    return reply(200,captureChecklist(project,reports));
   }
   if(['track','mask','planar3d'].includes(input.kind)){

    const bound=getStudio(),project=validateVideoProject(input.project,bound,state.audio);
    if(project.scenes.length!==1)fail('Tracking benötigt genau eine Szene.');
    const scene=project.scenes[0],media=bound.media.find(m=>m.id===scene.mediaId);
    if(media.kind!=='video'||!/^[-a-f0-9]{36}$/.test(media.id)||!['.mp4','.mov','.webm'].includes(media.ext))fail('Eigenen Videoclip auswählen.');
    const file=fileURLToPath(new URL('media/'+media.id+media.ext,directory));await verify(media,file);
    const info=await probeMedia(ffprobe,file);if(!info.video||sourceSeconds(scene)>info.duration+.04)fail('Tracking-Zeiten liegen außerhalb des Clips.');
    const options={ffmpeg,file,scene,format:project.format,fit:project.fit,sourceHash:media.hash,region:input.region,text:input.text,input};
    const result=input.kind==='track'?await trackTemplate(options):await trackSpatial(options);
    if(input.kind!=='track')validateSpatialEffects({...scene,[input.kind==='mask'?'objectMask':'spatialText']:result},media,project);
    await verify(media,file);unchanged();return reply(200,result);
   }
   if(input.kind==='beats'){
    const track=state.audio.find(a=>a.id===input.audioId);
    if(!track||!/^[-a-f0-9]{36}$/.test(track.id)||!['.wav','.mp3','.ogg'].includes(track.ext))fail('Gespeicherte Musik auswählen.');
    const file=fileURLToPath(new URL('editor-audio/'+track.id+track.ext,directory));await verify(track,file);const result=await analyzeBeats(ffmpeg,file);await verify(track,file);unchanged();
    return reply(200,result);
   }
   if(input.kind!=='color'||!Array.isArray(input.mediaIds)||!input.mediaIds.length||input.mediaIds.length>40||new Set(input.mediaIds).size!==input.mediaIds.length)fail('Analyseauswahl prüfen.');
   const studio=getStudio(),selected=input.mediaIds.map(id=>{const m=studio.media.find(m=>m.id===id);if(!m||!/^[-a-f0-9]{36}$/.test(m.id)||!['.jpg','.jpeg','.png','.webp','.mp4','.mov','.webm'].includes(m.ext))fail('Objektmedium fehlt.');return m;});
   const result=[];for(const m of selected){const file=fileURLToPath(new URL('media/'+m.id+m.ext,directory));await verify(m,file);result.push({mediaId:m.id,...await analyzeColor(ffmpeg,file)});await verify(m,file);unchanged();}
   return reply(200,result);
  }finally{resources.aiBusy=false;}
 }
 if(path==='/api/video-editor/cancel'){const target=state.jobs.find(j=>j.id===input.id),live=active&&state.jobs.find(j=>j.id===active.id);if(!active||(active.id!==input.id&&(!target?.batchId||target.batchId!==live?.batchId)))fail('Kein passender laufender Export.',409);active.controller.abort();if(live.batchId)await save(s=>{for(const job of s.jobs)if(job.batchId===live.batchId&&job.status==='queued')Object.assign(job,{status:'cancelled',error:'Exportserie abgebrochen.'});});return reply(200,{cancelRequested:true});}
 if(path==='/api/video-editor/project'){const bound=getStudio(),checked=validateVideoProject(input.project,bound,state.audio);for(const [i,scene]of checked.scenes.entries()){const m=bound.media.find(m=>m.id===scene.mediaId);if(m.kind==='video'){const info=await mediaInfo(m);if(sourceSeconds(scene)>info.duration+.08)fail('Szene '+(i+1)+': Start und Dauer liegen außerhalb des Clips.');}}await save(s=>{if(getStudio().draft.id!==bound.draft.id)fail('Aktive Immobilie gewechselt. Seite neu laden.',409);if(input.revision!==s.revision)fail('Inzwischen geändert. Neu laden.',409);const project=validateVideoProject(input.project,getStudio(),s.audio),id=input.id||randomUUID();const i=s.projects.findIndex(p=>p.id===id);if(input.id&&i<0)fail('Projekt fehlt.',404);if(i<0&&s.projects.length>=100)fail('Maximal 100 Projekte.');const p={...project,id,updatedAt:new Date().toISOString()};p.hash=digest(project);if(i<0)s.projects.push(p);else s.projects[i]=p;});return reply(200,view());}
 if(path==='/api/video-editor/render-batch'){if(!available)fail('Lokale Renderengine fehlt.',409);if(active||state.jobs.some(j=>['queued','running'].includes(j.status)))fail('Ein Export läuft bereits.',409);if(!Array.isArray(input.ids)||input.ids.length!==3||new Set(input.ids).size!==3)fail('Drei verschiedene gespeicherte Varianten auswählen.');const batchId=randomUUID(),plans=[];await save(s=>{if(resources.aiBusy||resources.renderBusy)fail('Zuerst laufenden Export oder lokale KI-Analyse beenden.',409);if(input.revision!==s.revision||s.jobs.some(j=>['queued','running'].includes(j.status)))fail('Inzwischen geändert. Neu laden.',409);if(s.jobs.length+3>20)fail('Nicht genügend freie Exportplätze für drei Varianten.');for(const projectId of input.ids){const p=s.projects.find(p=>p.id===projectId);if(!p||stale(p))fail('Aktuelle Varianten zuerst speichern und prüfen.',409);const id=randomUUID();plans.push({id,project:structuredClone(p)});s.jobs.push({id,batchId,projectId:p.id,projectHash:p.hash,status:'queued',progress:0,createdAt:new Date().toISOString()});}resources.renderBusy=true;});resources.renderBusy=true;setImmediate(async()=>{for(const plan of plans){if(state.jobs.find(j=>j.id===plan.id)?.status==='queued')await processJob(plan.id,plan.project);}});return reply(202,{ids:plans.map(p=>p.id),batchId});}
 if(path==='/api/video-editor/render'){if(!available)fail('Lokale Renderengine fehlt.',409);if(active||state.jobs.some(j=>['queued','running'].includes(j.status)))fail('Ein Export läuft bereits.',409);const id=randomUUID();let project;await save(s=>{if(resources.aiBusy||resources.renderBusy)fail('Zuerst laufenden Export oder lokale KI-Analyse beenden.',409);if(input.revision!==s.revision)fail('Inzwischen geändert. Neu laden.',409);if(s.jobs.some(j=>['queued','running'].includes(j.status)))fail('Ein Export läuft bereits.',409);if(s.jobs.length>=20)fail('Maximal 20 Exporte. Gespeicherte Exporte vor weiteren Aufträgen archivieren.');project=s.projects.find(p=>p.id===input.id);if(!project||project.hash!==input.hash||stale(project))fail('Aktuellen Schnitt zuerst speichern und prüfen.',409);project=structuredClone(project);s.jobs.push({id,projectId:project.id,projectHash:project.hash,status:'queued',progress:0,createdAt:new Date().toISOString()});resources.renderBusy=true;});resources.renderBusy=true;setImmediate(()=>processJob(id,project));return reply(202,{id});}
 return reply(404,{error:'Nicht gefunden.'});
 }catch(e){return reply(e.status||500,{error:e.status?e.message:'Lokaler Editorfehler.'});}};
 handler.getAudioCatalog=()=>structuredClone(state.audio);
 return handler;
}

// Stream bounded local MP4 files; byte ranges allow seeking without reloading the whole film.
export async function streamVideo(req,res,file,contentType='video/mp4'){
 const {size}=await stat(file);const headers={'Content-Type':contentType,'Accept-Ranges':'bytes','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};let start=0,end=size-1,status=200;
 if(req.headers.range){const match=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range);if(!match||(!match[1]&&!match[2])){res.writeHead(416,{...headers,'Content-Range':'bytes */'+size});res.end();return true;}
 if(!match[1]){const suffix=Number(match[2]);if(!Number.isSafeInteger(suffix)||suffix<=0){res.writeHead(416,{...headers,'Content-Range':'bytes */'+size});res.end();return true;}start=Math.max(0,size-suffix);}else{start=Number(match[1]);if(match[2])end=Math.min(end,Number(match[2]));}
 if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>=size||end<start){res.writeHead(416,{...headers,'Content-Range':'bytes */'+size});res.end();return true;}status=206;headers['Content-Range']='bytes '+start+'-'+end+'/'+size;}
 headers['Content-Length']=end-start+1;res.writeHead(status,headers);if(req.method==='HEAD'){res.end();return true;}const stream=createReadStream(file,{start,end});res.on('close',()=>stream.destroy());stream.on('error',()=>res.destroy());stream.pipe(res);return true;
}

