import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir,homedir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {rampSetpts,sourceSeconds,trackingBinding,polygonAt} from './public/local-edit-plan.mjs';

export async function vision(kind,{ffmpeg,file,scene,format,fit,sourceHash},run,signal,size){
 const frames=Math.round(scene.seconds*30);
 if(frames<15||frames>450||Math.abs(scene.seconds*30-frames)>1e-6)throw Error('0,5 bis 15 Sekunden auf ganzen Frames wählen.');
 const [x,y]=format.split(':').map(Number);
 const [w,h]=size??[x*2*Math.floor(360/Math.max(x,y)),y*2*Math.floor(360/Math.max(x,y))];
 const job={kind,frames};
 if(kind==='remove'){
  job.polygons=Array.from({length:frames},(_,i)=>{
   const p=polygonAt(scene.objectMask.keyframes,i);
   if(!p)throw Error('Maskenverlust. Bitte Kontur korrigieren.');
   return p.map(({x,y})=>[x,y]);
  });
 }
 const cwd=await mkdtemp(join(tmpdir(),'villanya-vision-'));
 try{
  const scale='scale='+w+':'+h+':force_original_aspect_ratio=';
  const crop=fit==='contain'?scale+'decrease,pad='+w+':'+h+':(ow-iw)/2:(oh-ih)/2:color=0x10251e':scale+'increase,crop='+w+':'+h;
  await writeFile(join(cwd,'job.json'),JSON.stringify(job));
  await run(ffmpeg,['-v','error','-nostdin','-protocol_whitelist','file,pipe','-ss',String(scene.trim),'-t',String(sourceSeconds(scene)-scene.trim),'-i',file,'-an','-vf',[rampSetpts(scene),crop,'setsar=1','fps=30','tpad=stop_mode=clone:stop_duration=0.2'].join(','),'-frames:v',String(frames),'-c:v','ffv1','input.avi'],{cwd,signal});
  const python=process.env.VILLANYA_PYTHON||join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe');
  const data=JSON.parse(await run(python,['-I',fileURLToPath(new URL('./vision.py',import.meta.url))],{cwd,signal}));
  if(data.error)throw Object.assign(Error(data.error),{status:422});
  if(kind==='remove')return {file:join(cwd,'clean.avi'),dispose:()=>rm(cwd,{recursive:true,force:true})};
  await rm(cwd,{recursive:true,force:true});
  return {...data,binding:trackingBinding(scene,sourceHash,format,fit)};
 }catch(e){await rm(cwd,{recursive:true,force:true});throw e;}
}
