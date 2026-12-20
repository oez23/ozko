// Calibrated plane pose + explicit contour rotoscoping. No semantic or full-room claims.
import {trackTemplate} from './cinematic-tracking.mjs';
import {trackingBinding,polygonAt,validateContour} from './public/local-edit-plan.mjs';
import {readFile,writeFile,unlink} from 'node:fs/promises';
import {createWriteStream} from 'node:fs';import {once} from 'node:events';
import {PNG} from './generative-runtime/node_modules/pngjs/lib/png.js';
const fail=message=>{throw Object.assign(Error(message),{status:422});};
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),norm=a=>Math.sqrt(dot(a,a)),scale=(a,k)=>a.map(x=>x*k),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export function solveLinear(a,b){
 const n=b.length,m=a.map((row,i)=>[...row,b[i]]);
 for(let col=0;col<n;col++){let pivot=col;for(let j=col+1;j<n;j++)if(Math.abs(m[j][col])>Math.abs(m[pivot][col]))pivot=j;
  if(Math.abs(m[pivot][col])<1e-9)fail('Fläche degeneriert oder Punkte nicht eindeutig.');[m[col],m[pivot]]=[m[pivot],m[col]];const d=m[col][col];for(let k=col;k<=n;k++)m[col][k]/=d;
  for(let j=0;j<n;j++)if(j!==col){const v=m[j][col];for(let k=col;k<=n;k++)m[j][k]-=v*m[col][k];}
 }return m.map(row=>row[n]);
}
export function homography(quad,width=1,height=1){
 const world=[[0,0],[width,0],[width,height],[0,height]],a=[],b=[];
 world.forEach(([x,y],i)=>{const {x:u,y:v}=quad[i];a.push([x,y,1,0,0,0,-u*x,-u*y],[0,0,0,x,y,1,-v*x,-v*y]);b.push(u,v);});return [...solveLinear(a,b),1];
}
export function project3d(pose,point,focal,aspect){const {r,t}=pose,[x,y,z]=point;const c=[0,1,2].map(i=>r[i*3]*x+r[i*3+1]*y+r[i*3+2]*z+t[i]);if(c[2]<=.01)return null;return {x:.5+focal*c[0]/c[2]/aspect,y:.5+focal*c[1]/c[2]};}
export function poseFromQuad(quad,{focal,aspect,planeWidth=1,planeHeight=1}){
 if(!Array.isArray(quad)||quad.length!==4||quad.some(p=>!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)))fail('Vier geordnete Flächenecken wählen.');
 const turns=quad.map((a,i)=>{const b=quad[(i+1)%4],c=quad[(i+2)%4];return (b.x-a.x)*(c.y-b.y)-(b.y-a.y)*(c.x-b.x);});if(turns.some(v=>v<=.00001))fail('Flächenecken im Uhrzeigersinn ohne Kreuzung wählen.');
 const h=homography(quad.map(p=>({x:(p.x-.5)*aspect/focal,y:(p.y-.5)/focal})),planeWidth,planeHeight),a=[h[0],h[3],h[6]],b=[h[1],h[4],h[7]],c=[h[2],h[5],1],s=2/(norm(a)+norm(b)),r1=scale(a,1/norm(a)),raw=b.map((x,i)=>x-dot(b,r1)*r1[i]),r2=scale(raw,1/norm(raw)),r3=cross(r1,r2),t=scale(c,s),r=[r1[0],r2[0],r3[0],r1[1],r2[1],r3[1],r1[2],r2[2],r3[2]],pose={r,t};
 const world=[[0,0,0],[planeWidth,0,0],[planeWidth,planeHeight,0],[0,planeHeight,0]];
 const error=Math.max(...world.map((p,i)=>{const q=project3d(pose,p,focal,aspect);return q?Math.hypot((q.x-quad[i].x)*aspect,q.y-quad[i].y):Infinity;}));
 if(!Number.isFinite(error)||error>.025||t[2]<=.01)fail('Fläche, Brennweite oder Seitenverhältnis unplausibel (Reprojektion > 2,5 % Bildhöhe).');return {...pose,reprojectionError:error};
}
export function pointInside(p,polygon){let inside=false;for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){const a=polygon[i],b=polygon[j];if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)inside=!inside;}return inside;}
export async function trackSpatial(options){
 const {scene,format,fit,sourceHash,input}=options,aspect=format.split(':').map(Number).reduce((a,b)=>a/b),base={...options,text:'anchor'};
 if(input.kind==='mask'){
  const polygon=input.polygon;if(!Array.isArray(polygon)||polygon.length<3||polygon.length>32||polygon.some(p=>!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.x>1||p.y<0||p.y>1))fail('Objektkontur mit 3–32 normierten Punkten wählen.');
  validateContour(polygon);const region=input.region;const tracked=await trackTemplate({...base,region});const first=tracked.points[0];if(!first.found)fail('Startziel nicht erkannt.');
  const keyframes=tracked.points.filter(p=>p.frame%3===0||p.frame===tracked.analysis.frames-1).map(p=>{const points=polygon.map(q=>({x:q.x+p.x-first.x,y:q.y+p.y-first.y}));return {frame:p.frame,found:p.found&&!tracked.points.some(q=>!q.found&&Math.abs(q.frame-p.frame)<=3)&&points.every(q=>q.x>=0&&q.x<=1&&q.y>=0&&q.y<=1),points:points.map(q=>({x:Math.max(0,Math.min(1,q.x)),y:Math.max(0,Math.min(1,q.y))}))};});
  return {binding:trackingBinding(scene,sourceHash,format,fit),method:'rigid-contour-template',keyframes,reviewRequired:true,notice:'Manuell gewählte Kontur, automatische Translation. Keine semantische Segmentierung; Verformungen durch Keyframes korrigieren. Bei Zielverlust wird der Text ausgeblendet.'};
 }
 const {corners,focal,planeWidth,planeHeight,depth,text}=input;
 if(!Array.isArray(corners)||corners.length!==4||corners.some(p=>!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<.06||p.x>.94||p.y<.06||p.y>.84)||!Number.isFinite(focal)||focal<.3||focal>5||!Number.isFinite(planeWidth)||planeWidth<.1||planeWidth>10||!Number.isFinite(planeHeight)||planeHeight<.1||planeHeight>10||!Number.isFinite(depth)||depth<0||depth>.3||typeof text!=='string'||!text.trim()||text.length>80||/[\x00-\x1f]/.test(text))fail('Vier strukturierte Flächenecken (TL, TR, BR, BL), Kalibrierung und Text prüfen.');
 poseFromQuad(corners,{focal,aspect,planeWidth,planeHeight});
 // Sequential probes share the existing local job lock; no parallel encoders.
 const tracks=[];for(const p of corners)tracks.push(await trackTemplate({...base,region:{x:p.x-.04,y:p.y-.04,width:.08,height:.08}}));
 const frames=tracks[0].analysis.frames,poses=[];let last,maxError=0,lost=0;
 for(const actual of Array.from({length:Math.ceil((frames-1)/3)+1},(_,i)=>Math.min(i*3,frames-1))){
  const sample=n=>{let l=tracks[n].points[0],r=tracks[n].points.at(-1);for(let j=1;j<tracks[n].points.length;j++)if(tracks[n].points[j].frame>=actual){l=tracks[n].points[j-1];r=tracks[n].points[j];break;}const t=(actual-l.frame)/(r.frame-l.frame||1),first=tracks[n].points[0];return {x:corners[n].x+l.x+(r.x-l.x)*t-first.x,y:corners[n].y+l.y+(r.y-l.y)*t-first.y,found:l.found&&r.found};};
  const quad=corners.map((_,n)=>sample(n));let found=quad.every(p=>p.found),pose;
  try{if(found)pose=poseFromQuad(quad,{focal,aspect,planeWidth,planeHeight});}catch{found=false;}
  if(!pose){lost++;if(!last)fail('3D-Pose am Szenenanfang nicht messbar.');pose=last;}else{last=pose;maxError=Math.max(maxError,pose.reprojectionError);}poses.push({frame:actual,found,r:pose.r,t:pose.t});
 }
 if(poses.at(-1).frame!==frames-1)poses.push({...poses.at(-1),frame:frames-1});
 if(lost>poses.length*.2)fail('3D-Fläche in mehr als 20 Prozent der Messungen verloren. Markantere Ecken oder kürzeren Clip verwenden.');
 return {mode:'calibrated-planar-3d',binding:trackingBinding(scene,sourceHash,format,fit),focal,aspect,planeWidth,planeHeight,depth,text:text.trim(),poses,reviewRequired:true,analysis:{method:'four-local-templates-calibrated-homography-pose',frames,maxReprojectionError:maxError,lostMeasurements:lost,scale:'relative-to-specified-plane',notice:'Kalibrierte ebene Referenz; keine freie Raumrekonstruktion. Brennweite und Flächenseitenverhältnis müssen zur Aufnahme passen.'}};
}
export function poseAt(poses,frame){let l=poses[0],r=poses.at(-1);for(let i=1;i<poses.length;i++)if(poses[i].frame>=frame){l=poses[i-1];r=poses[i];break;}if(!l.found||!r.found)return null;
 const t=(frame-l.frame)/(r.frame-l.frame||1),matrix=l.r.map((x,i)=>x+(r.r[i]-x)*t),a=[matrix[0],matrix[3],matrix[6]],b=[matrix[1],matrix[4],matrix[7]];if(norm(a)<.1)return null;const r1=scale(a,1/norm(a)),raw=b.map((x,i)=>x-dot(b,r1)*r1[i]);if(norm(raw)<.1)return null;const r2=scale(raw,1/norm(raw)),r3=cross(r1,r2);
 return {r:[r1[0],r2[0],r3[0],r1[1],r2[1],r3[1],r1[2],r2[2],r3[2]],t:l.t.map((x,i)=>x+(r.t[i]-x)*t)};
}
function paintWarp(pixels,width,height,texture,quad,dark=false){
 if(quad.some(p=>!p||p.x< -2||p.x>3||p.y< -2||p.y>3))return;
 let h;try{h=homography(quad.map(p=>({x:p.x*width,y:p.y*height})));}catch{return;}
 // Solve inverse homogeneous transform once per frame/layer.
 const inverse=[0,1,2].map(i=>solveLinear([[h[0],h[1],h[2]],[h[3],h[4],h[5]],[h[6],h[7],h[8]]],[i===0?1:0,i===1?1:0,i===2?1:0]));
 const minX=Math.max(0,Math.floor(Math.min(...quad.map(p=>p.x*width)))),maxX=Math.min(width-1,Math.ceil(Math.max(...quad.map(p=>p.x*width)))),minY=Math.max(0,Math.floor(Math.min(...quad.map(p=>p.y*height)))),maxY=Math.min(height-1,Math.ceil(Math.max(...quad.map(p=>p.y*height))));
 for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){const v=[x+.5,y+.5,1],c=[0,1,2].map(row=>inverse.reduce((sum,col,i)=>sum+col[row]*v[i],0)),u=c[0]/c[2],w=c[1]/c[2];if(u<0||u>=1||w<0||w>=1)continue;const s=(Math.floor(w*texture.height)*texture.width+Math.floor(u*texture.width))*4,d=(y*width+x)*4,a=texture.data[s+3]/255;if(!a)continue;const old=pixels[d+3]/255*(1-a),alpha=a+old;for(let k=0;k<3;k++)pixels[d+k]=Math.round(((dark?45:texture.data[s+k])*a+pixels[d+k]*old)/alpha);pixels[d+3]=Math.round(alpha*255);}
}
export async function writeSpatialOverlay({scene,project,directory,index,ffmpeg,runTool,signal}){
 const spatial=scene.spatialText,text=spatial?.text??scene.trackedText?.text;if(!text)return null;
 const aspect=project.format.split(':').map(Number).reduce((a,b)=>a/b),width=aspect>=1?320:Math.round(320*aspect/2)*2,height=aspect>=1?Math.round(320/aspect/2)*2:320,frames=Math.round(scene.seconds*30),stem='spatial-'+index;
 await writeFile(new URL(stem+'.txt',directory),text);
 const textWidth=Math.max(64,Math.min(1024,text.length*32+32)),fontSize=Math.max(9,Math.min(48,Math.floor((textWidth-24)/(.7*text.length))));
 await runTool(ffmpeg,['-v','error','-nostdin','-y','-f','lavfi','-i',`color=c=black@0:s=${textWidth}x96,format=rgba`,'-vf',`drawtext=fontfile='C\\:/Windows/Fonts/segoeui.ttf':textfile='${stem}.txt':expansion=none:fontsize=${fontSize}:fontcolor=white:x=(w-tw)/2:y=(h-th)/2`,'-frames:v','1',stem+'.png'],{cwd:directory,signal,timeout:30000});
 const texture=PNG.sync.read(await readFile(new URL(stem+'.png',directory))),file=new URL(stem+'.rgba',directory),stream=createWriteStream(file,{flags:'wx'});let streamError;stream.on('error',e=>{streamError=e;});
 try{for(let frame=0;frame<frames;frame++){
  if(signal?.aborted)throw Error('Abgebrochen.');if(streamError)throw streamError;const pixels=Buffer.alloc(width*height*4),mask=scene.objectMask?polygonAt(scene.objectMask.keyframes,frame):undefined;
  if(mask!==null){
   if(spatial){const pose=poseAt(spatial.poses,frame);if(pose){const pw=spatial.planeWidth,ph=spatial.planeHeight;for(let layer=0;layer<=6;layer++){const depth=spatial.depth*layer/6,quad=[[.1*pw,.35*ph,-depth],[.9*pw,.35*ph,-depth],[.9*pw,.65*ph,-depth],[.1*pw,.65*ph,-depth]].map(p=>project3d(pose,p,spatial.focal,spatial.aspect));paintWarp(pixels,width,height,texture,quad,layer<6);}}}
   else{const points=scene.trackedText.points,keys=points.map(p=>({frame:p.frame,found:p.found,points:[{x:p.x,y:p.y}]})),position=polygonAt(keys,frame)?.[0];if(position){const hw=.21,hh=.045*aspect;paintWarp(pixels,width,height,texture,[{x:position.x-hw,y:position.y-hh},{x:position.x+hw,y:position.y-hh},{x:position.x+hw,y:position.y+hh},{x:position.x-hw,y:position.y+hh}]);}}
   if(mask)for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(pointInside({x:(x+.5)/width,y:(y+.5)/height},mask))pixels[(y*width+x)*4+3]=0;
   if(project.transition==='fade'){const d=Math.min(.25,scene.seconds/4),alpha=Math.max(0,Math.min(1,frame/30/d,(scene.seconds-frame/30)/d));for(let i=3;i<pixels.length;i+=4)pixels[i]=Math.round(pixels[i]*alpha);}
  }
  if(!stream.write(pixels))await once(stream,'drain');
 }stream.end();await once(stream,'finish');return {file,width,height,frames};
 }catch(e){stream.destroy();await unlink(file).catch(()=>{});throw e;}
}
