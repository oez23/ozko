import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
const root=process.cwd(),read=f=>fs.readFileSync(join(root,f),'utf8');
if(!fs.existsSync(join(root,'tools/portrait-1214/selfie.tflite')))throw Error('Studio fehlt');
function patch(s,a,b){
 if(s.split(a).length!==2)throw Error('Abweichung '+a);
 return s.replace(a,()=>b);
}
let s=read('video-editor.mjs'),ui=read('public/video-editor.js');
s="import {vision} from './vision.mjs';\n"+s;
s=patch(s,"'track','mask','planar3d'","'track','mask','planar3d','person','camera'");
s=patch(s,"const result=input.kind==='track'?",`if(['person','camera'].includes(input.kind)){
     const data=await vision(input.kind,options,runTool);
     await verify(media,file);unchanged();
     return reply(200,input.kind==='camera'?data:validateSpatialEffects({...scene,objectMask:data},media,project).objectMask);
    }
    const result=input.kind==='track'?`);
s=patch(s,'spatialTrackingAvailable:true','visionAvailable:true,spatialTrackingAvailable:true');
s=patch(s,'return {...validateSpatialEffects(s,m,input),',`if(s.removeObject===true&&!s.objectMask)fail('Zur Entfernung ist eine gültige Maske erforderlich.');
 return {...validateSpatialEffects(s,m,input),...(s.removeObject===true?{removeObject:true}:{}),`);
s=patch(s,"const videoMap=scene.bathEffect?",`let cleaned;
  if(scene.removeObject){
   cleaned=await vision('remove',{ffmpeg,file:source,scene,format:project.format,fit:project.fit},runTool,signal,[w,h]);
   args.push('-i',cleaned.file);
   filters.splice(0,2);
   filters.push("drawtext=text='Visualisierung - Objekt digital entfernt':fontsize="+Math.round(w*.032)+":fontcolor=white:box=1:boxcolor=black@0.75:x=16:y=16");
  }
  const videoMap=cleaned?(info.audio?'1:v:0':'2:v:0'):scene.bathEffect?`);
s=patch(s,'await runTool(ffmpeg,args,{cwd:folder,signal,timeout:240000});if(scene.soundEffect)',`try{await runTool(ffmpeg,args,{cwd:folder,signal,timeout:240000});}finally{await cleaned?.dispose();}if(scene.soundEffect)`);
const anchor="el('summary','Objektmasken & kalibriertes 3D-Flächentracking',panel);";
ui=patch(ui,anchor,anchor+`
 if(state.visionAvailable&&media.kind==='video'){
  const note=el('p','Lokal bis 15 s. Person ersetzt die aktuelle Maske. Kamerapfad mit geschätzter Brennweite und relativem Maßstab.',panel);
  for(const [kind,title] of [['person','Größte Person segmentieren'],['camera','Freie 3D-Kamera als JSON exportieren']]){
   const b=el('button',title,panel);b.type='button';
   b.onclick=()=>action(async()=>{
    b.disabled=true;
    try{
     const snapshot=JSON.stringify([scene,project.format,project.fit,studio.draft.id]);
     const single={...project,scenes:[{...scene,objectMask:undefined,removeObject:false,trackedText:undefined,spatialText:undefined}]};
     const result=await api('/api/video-editor/cinematic-analysis',{kind,propertyId:studio.draft.id,project:single});
     if(snapshot!==JSON.stringify([scene,project.format,project.fit,studio.draft.id])||!panel.isConnected)throw Error('Szene geändert. Analyse wiederholen.');
     if(kind==='person'){scene.objectMask=result;delete scene.removeObject;changed();scenes();return;}
     const link=document.createElement('a');
     link.href=URL.createObjectURL(new Blob([JSON.stringify(result)],{type:'application/json'}));
     link.download='villanya-camera.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
     note.textContent=result.poses.length+' Kameraposen und '+result.landmarks.length+' Raumpunkte exportiert.';
    }finally{b.disabled=false;}
   });
  }
  if(scene.objectMask||scene.removeObject){
   const label=el('label',undefined,panel),box=el('input',undefined,label);
   box.type='checkbox';box.checked=!!scene.removeObject;
   box.onchange=()=>{scene.removeObject=box.checked;changed();};
   label.append(' Maskiertes Objekt beim Export digital entfernen (unter 25 %, bildweise, mögliche Flimmerartefakte)');
  }
 }`);
const files={'video-editor.mjs':s,'public/video-editor.js':ui};
for(const f of ['vision.py','vision.mjs']){
 if(fs.existsSync(f))throw Error('Bereits installiert '+f);
 files[f]=fs.readFileSync(new URL(f,import.meta.url),'utf8');
}
for(const [f,data] of Object.entries(files))if(!f.endsWith('.py'))execFileSync(process.execPath,['--input-type=module','--check'],{input:data});
const backup=join(root,'backups','vision-'+Date.now());
fs.mkdirSync(backup,{recursive:true});
for(const f of ['video-editor.mjs','public/video-editor.js'])fs.copyFileSync(f,join(backup,f.split('/').pop()));
for(const [f,data] of Object.entries(files))fs.writeFileSync(f,data);
console.log(backup);
