import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const load=f=>import(pathToFileURL(path.resolve(f)));
const {runTool,validateVideoProject,renderVideo}=await load('video-editor.mjs');
const {vision}=await load('vision.mjs');
const {trackingBinding}=await load('public/local-edit-plan.mjs');
const [src,dest,format='9:16',duration='4']=process.argv.slice(2);
const folder=fs.mkdtempSync(path.resolve(dest,'vision-'));
fs.mkdirSync(path.join(folder,'media'));
const file=path.join(folder,'media/clip.mp4');
fs.copyFileSync(src,file);
const digest=f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const hash=digest(file),studio={draft:{id:'test'},revision:0,media:[{id:'clip',kind:'video',ext:'.mp4',hash}]};
const scene={mediaId:'clip',label:'',seconds:Number(duration),trim:0,speed:1,volume:0};
const ffmpeg=path.resolve('integrations/ffmpeg/ffmpeg.exe'),ffprobe=path.resolve('integrations/ffmpeg/ffprobe.exe');
const fit='cover',options={scene,file,ffmpeg,format,fit,sourceHash:hash};
console.log(folder);
for(const kind of (process.argv[6]||'person,camera,remove').split(',')){
 try{
 if(kind!=='remove'){
 const r=await vision(kind,options,runTool);
 console.log(kind,r.poses?.length,r.landmarks?.length,r.keyframes?.filter(k=>k.found).length);
 if(r.keyframes)validateVideoProject({title:'',brand:'',branded:false,format,quality:720,fit,transition:'cut',motion:false,audioId:null,audioVolume:.1,scenes:[{...scene,objectMask:r}]},studio);
 continue;
 }
 const points=[{x:.79,y:.43},{x:.9,y:.43},{x:.9,y:.54},{x:.79,y:.54}];
 const box=(left,right)=>[[left,78],[right,78],[right,105],[left,105]].map(([x,y])=>({x:x/320,y:y/180}));
 const objectMask={binding:trackingBinding(scene,hash,format,fit),keyframes:[0,scene.seconds*30-1].map(frame=>({frame,found:true,points:process.argv[7]==='switch'?(frame?box(49,68):box(63,80)):points}))};
 const project=validateVideoProject({title:'',brand:'',branded:false,format,quality:720,fit,transition:'cut',motion:false,audioId:null,audioVolume:.1,scenes:[{...scene,objectMask,removeObject:true}]},studio);
 const directory=pathToFileURL(folder+'/render/');
 await renderVideo({project,studio,audio:[],directory,ffmpeg,ffprobe});
 const out=path.join(folder,'render/result.mp4');
 console.log('render',fs.statSync(out).size,'original',digest(src)===hash);
 await runTool(ffmpeg,['-v','error','-i',out,'-frames:v','1','-vf','scale=360:-2',path.join(folder,'sample.jpg')]);
 }catch(e){console.log(kind,e.message,e.nativeDetails?.slice(-550));process.exitCode=1;}
}
