// Bounded, local template tracking. Not a 3D camera solve or semantic segmentation.
import {execFile} from 'node:child_process';import {promisify} from 'node:util';
import {mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import path from 'node:path';
import {rampSetpts,sourceSeconds,trackingBinding} from './public/local-edit-plan.mjs';
const execute=promisify(execFile);
const fail=message=>{throw Object.assign(Error(message),{status:400});};
export function validateRegion(region){
 if(!region||typeof region!=='object'||Array.isArray(region))fail('Zielbereich auswählen.');
 const {x,y,width,height}=region;for(const n of [x,y,width,height])if(typeof n!=='number'||!Number.isFinite(n))fail('Zielbereich prüfen.');
 if(x<0||y<0||width<.04||height<.04||width>.5||height>.5||x+width>1||y+height>1)fail('Zielbereich muss innerhalb des Bildes liegen und 4–50 Prozent pro Seite umfassen.');
 return {x,y,width,height};
}
export async function trackTemplate({ffmpeg,file,scene,format,fit,sourceHash,region,text,signal}){
 region=validateRegion(region);if(!Number.isFinite(scene.seconds)||scene.seconds>15||scene.seconds<.5||Math.abs(scene.seconds*30-Math.round(scene.seconds*30))>1e-6)fail('Tracking benötigt 0,5–15 Sekunden auf vollständigen 30-FPS-Frames.');
 if(typeof text!=='string'||!text.trim()||text.length>100||/[\x00-\x1f]/.test(text))fail('Tracking-Text bis 100 Zeichen eingeben.');
 const ratio=format.split(':').map(Number);const width=ratio[0]>=ratio[1]?320:Math.round(320*ratio[0]/ratio[1]/2)*2,height=ratio[0]>=ratio[1]?Math.round(320*ratio[1]/ratio[0]/2)*2:320;
 const size=fit==='cover'?`scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height}`:`scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:color=black`;
 const work=await mkdtemp(path.join(tmpdir(),'villanya-track-'));const run=args=>execute(ffmpeg,['-v','error','-nostdin','-n',...args],{cwd:work,encoding:'utf8',timeout:90000,maxBuffer:2*1024*1024,windowsHide:true,signal});
 try{
  const frames=Math.round(scene.seconds*30);
  const encoded=await run(['-protocol_whitelist','file,pipe','-ss',String(scene.trim),'-t',String(sourceSeconds(scene)-scene.trim),'-i',file,'-an','-vf',`${rampSetpts(scene)},${size},setsar=1,fps=30,format=yuv420p`,'-frames:v',String(frames),'-c:v','libx264','-preset','ultrafast','-progress','pipe:1','reference.mp4']);if(Number([...encoded.stdout.matchAll(/^frame=(\d+)/gm)].at(-1)?.[1])!==frames)fail('Tracking-Referenz deckt die Szenendauer nicht ab.');
  const w=Math.max(8,Math.round(region.width*width/2)*2),h=Math.max(8,Math.round(region.height*height/2)*2),x=Math.min(width-w,Math.round(region.x*width/2)*2),y=Math.min(height-h,Math.round(region.y*height/2)*2);
  await run(['-i','reference.mp4','-vf',`crop=${w}:${h}:${x}:${y},format=gray`,'-frames:v','1','target.pgm']);
  const texture=await run(['-i','target.pgm','-vf','signalstats,metadata=print:file=-','-frames:v','1','-f','null','-']);const low=Number(texture.stdout.match(/lavfi.signalstats.YMIN=([\d.]+)/)?.[1]),high=Number(texture.stdout.match(/lavfi.signalstats.YMAX=([\d.]+)/)?.[1]);if(!Number.isFinite(low)||!Number.isFinite(high)||high-low<16)fail('Zielbereich enthält zu wenig erkennbare Struktur. Markanteres Objekt auswählen.');
  const {stdout}=await run(['-i','reference.mp4','-vf','format=gray,find_rect=object=target.pgm:threshold=0.1:mipmaps=2,metadata=print:file=-','-frames:v',String(frames),'-f','null','-']);
  const observations=new Map();for(const chunk of stdout.split(/(?=frame:\d+)/)){const frame=Number(chunk.match(/^frame:(\d+)/)?.[1]);if(!Number.isInteger(frame)||frame>=frames)continue;const n=name=>Number(chunk.match(new RegExp('lavfi.rect.'+name+'=([^\\r\\n]+)'))?.[1]);const px=n('x'),py=n('y'),score=n('score'),found=Number.isFinite(score)&&score<=.1&&Number.isFinite(px)&&Number.isFinite(py);observations.set(frame,{frame,x:found?(px+w/2)/width:.5,y:found?Math.min(.95,(py+h)/height+.04):.5,score:found?score:1,found});}
  // FFmpeg emits no rect metadata for a failed match. Never hold stale coordinates.
  const decoded=Array.from({length:frames},(_,frame)=>observations.get(frame)??{frame,x:.5,y:.5,score:1,found:false});
  const points=decoded.filter(p=>p.frame%3===0||p.frame===frames-1||!p.found||decoded[p.frame-1]?.found===false);
  if(points.length>300)fail('Ziel zu oft verloren. Kürzere Szene oder markanteres Ziel verwenden.');
  const lost=decoded.filter(p=>!p.found).length;if(lost>frames*.2)fail('Ziel in mehr als 20 Prozent der Frames verloren. Anderen Zielbereich auswählen.');
  return {mode:'template-2d',text:text.trim(),binding:trackingBinding(scene,sourceHash,format,fit),points,reviewRequired:true,analysis:{width,height,frames,lostFrames:lost,method:'ffmpeg-find-rect',notice:'Echtes lokales 2D-Template-Tracking. Keine 3D-Geometrie, Rotation, Perspektivrekonstruktion oder Objektmaske.'}};
 }finally{await rm(work,{recursive:true,force:true});}
}

