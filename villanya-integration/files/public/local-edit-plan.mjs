import {catalog} from './template-catalog.mjs';
import {transitionIds,transitionTiming} from './video-transitions.mjs';
export const estateThemes=[...catalog.templates.filter(t=>t.realEstate),...[['own-vintage','Altbau · warme Raumtour','warm'],['own-sky','Penthouse · kompakter Rundgang','luxury'],['own-agent','Makler · eigene Vorstellung','frame'],['own-lake','Seehaus · kurzer Überblick','clean']].map(([id,name,style])=>({id,name,style,format:'9:16',realEstate:true,kind:'local-theme',source:'https://shortyedit.com/real-estate'}))];
export const formats=['9:16','4:5','3:4','1:1','4:3','16:9','21:9'];
export const transitions=transitionIds;
export const editorSceneLimit=40;
export const editorSceneSeconds=60;
export const editorFilmSeconds=300;
export function editorHandoffReason(duration){
 if(!Number.isFinite(duration)||duration<.5)return 'Die Videodauer konnte nicht gelesen werden.';
 if(duration>editorFilmSeconds+.04)return 'Der Videoeditor verarbeitet Filme bis 5 Minuten. Diesen Film kannst du als MP4 herunterladen oder im Objekt speichern.';
 return '';
}
export function editorClipParts(mediaId,duration){
 const reason=editorHandoffReason(duration);
 if(reason)throw Error(reason);
 const seconds=Math.min(duration,editorFilmSeconds);
 const count=Math.ceil(seconds/editorSceneSeconds),part=seconds/count;
 return Array.from({length:count},(_,index)=>({mediaId,label:'',seconds:part,trim:index*part,speed:1,volume:1}));
}
const fold=s=>String(s).toLocaleLowerCase('de').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const template=id=>estateThemes.find(t=>t.id===id);
export function themeSettings(id){const t=template(id);if(!t)throw Error('Immobilienvorlage fehlt.');const styles={luxury:'dissolve',slide:'slideright',sweep:'wipeleft',curtain:'circleopen',frame:'wipeleft',split:'slideright',dusk:'dissolve',call:'cut',notes:'dissolve',mono:'cut'};return {themeId:t.id,format:t.format,transition:styles[t.style]||'dissolve',motion:true,accent:t.style==='sand'||t.style==='notes'?'#cfb58b':'#c6a56b',branded:true,subtitle:'',cta:'Besichtigung anfragen'};}
export function totalSeconds(project){return transitionTiming(project).duration;}
export function planEdit({brief,media,current,reference,mode='new'}){
 if(typeof brief!=='string'||brief.length>4000||!brief.trim())throw Error('Bitte einen Schnittauftrag eingeben.');
 if(!Array.isArray(media)||!media.length)throw Error('Zuerst eigene Medien hochladen.');
 const q=fold(brief),warnings=[],steps=[];let p=current?structuredClone(current):{title:'',brand:'',format:'9:16',quality:720,transition:'cut',fit:'contain',motion:false,audioId:null,audioVolume:.15,scenes:[]};
 if(mode!=='revision'){if(p.captions?.length)warnings.push('Bei einem neuen Schnitt müssen Untertitel neu zeitlich zugeordnet werden. Die bisherigen Untertitel wurden im Vorschlag geleert.');p.captions=[];
  const seen=new Set();let chosen=media.filter(m=>{if(seen.has(m.hash))return false;seen.add(m.hash);return true;});
  const exclusions=[...q.matchAll(/(?:ohne|entferne|exclude|remove)\s+(?:das?\s+)?([\p{L}\d_-]+)/gu)].map(m=>m[1]).filter(x=>!['logo','marke','musik','ton','branding'].includes(x));
  chosen=chosen.filter(m=>!exclusions.some(x=>fold(m.name).includes(x)));
  if(/beste|besten|highlights|automatisch/.test(q)){chosen.sort((a,b)=>(b.score??0)-(a.score??0));steps.push('Bildhelligkeit und Dateiduplikate für die Auswahl verwendet; keine Raumerkennung.');}
  const order=brief.match(/(?:reihenfolge|order)\s*:\s*([^.;\n]+)/i)?.[1]?.split(',').map(fold);
  if(order){const rank=m=>{const i=order.findIndex(k=>fold(m.name).includes(k.trim()));return i<0?999:i;};chosen.sort((a,b)=>rank(a)-rank(b));steps.push('Reihenfolge anhand deiner Raum-/Dateinamen angewendet.');}
  chosen=chosen.filter(m=>m.kind==='image'||m.duration>=.5).slice(0,30);
  if(!chosen.length)throw Error('Nach der Auswahl bleiben keine nutzbaren Medien übrig.');
  const target=Math.min(300,Math.max(.5,Number(q.match(/(\d+(?:[.,]\d+)?)\s*(?:sekunden|sek\b|seconds|s\b)/)?.[1]?.replace(',','.'))||Number(reference?.suggestedSeconds)||chosen.length*4));
  const count=Math.min(chosen.length,Math.max(1,Math.floor(target/.5)));chosen=chosen.slice(0,count);
  const seconds=Math.min(60,target/chosen.length);
  p.scenes=chosen.map(m=>({mediaId:m.id,label:m.name.replace(/\.[^.]+$/,'').slice(0,120),seconds:m.kind==='video'?Math.min(seconds,Math.floor(m.duration*1000)/1000):seconds,trim:0,speed:1,volume:1}));
  if(reference){p.format=reference.format;p.motion=false;p.transition=reference.cutsPerMinute>20?'cut':'dissolve';steps.push('Format und Schnittdichte der eigenen Referenz angenähert; keine exakte Stilkopie.');}
 }
 const fmt=brief.match(/(?:9:16|4:5|3:4|1:1|4:3|16:9|21:9)/)?.[0];if(fmt)p.format=fmt;else if(/reel|shorts|tiktok|hochkant/.test(q))p.format='9:16';else if(/youtube|querformat|landschaft/.test(q))p.format='16:9';
 if(/sanft|ruhig|smooth|blende/.test(q)){p.transition='dissolve';p.motion=true;}
 if(/direkt|schnell|quick|harter schnitt/.test(q))p.transition='cut';
 if(/schwarzwei|black.*white|monochrom/.test(q))p.scenes.forEach(s=>s.saturation=0);
 if(/heller|bright/.test(q))p.scenes.forEach(s=>s.brightness=.06);
 if(/ohne (?:logo|marke|branding)|unbranded/.test(q)){p.branded=false;steps.push('Marke und Kontaktabschluss ausgeblendet.');}
 if(/ohne (?:musik|ton)|stumm|mute/.test(q)){p.audioId=null;p.scenes.forEach(s=>s.volume=0);}
 const title=brief.match(/(?:titel|title)\s*:\s*([^\n;]+)/i)?.[1];if(title)p.title=title.trim().slice(0,120);
 const price=brief.match(/(?:preis|price)\s*:\s*([^\n;]+)/i)?.[1];if(price)p.subtitle=price.trim().slice(0,200);
 const closing=brief.match(/(?:abschluss|cta)\s*:\s*([^\n;]+)/i)?.[1];if(closing)p.cta=closing.trim().slice(0,160);
 if(mode==='revision'){
  const remove=Number(q.match(/(?:entferne|losche|remove)\s+szene\s+(\d+)/)?.[1]);if(remove){if(remove>p.scenes.length)throw Error('Diese Szene gibt es nicht.');p.scenes.splice(remove-1,1);steps.push('Szene '+remove+' aus dem Schnitt entfernt.');}
  for(const match of q.matchAll(/szene\s+(\d+)\s*(?:auf|:|=)?\s*(\d+(?:[.,]\d+)?)\s*(?:sekunden|sek|s\b)/g)){const s=p.scenes[Number(match[1])-1];if(!s)throw Error('Diese Szene gibt es nicht.');s.seconds=Math.min(60,Math.max(.5,Number(match[2].replace(',','.'))));}
  const swap=q.match(/(?:tausche|swap)\s+szene\s+(\d+)\s+(?:mit|und|with)\s+(?:szene\s+)?(\d+)/);if(swap){const a=Number(swap[1])-1,b=Number(swap[2])-1;if(!p.scenes[a]||!p.scenes[b])throw Error('Diese Szene gibt es nicht.');[p.scenes[a],p.scenes[b]]=[p.scenes[b],p.scenes[a]];}
  if(/langer/.test(q))for(const s of p.scenes){const m=media.find(m=>m.id===s.mediaId);if(m&&q.includes(fold(s.label||m.name).split(/[ ._-]/)[0]))s.seconds=Math.min(60,s.seconds+1);}
 }
 if(!p.scenes.length)throw Error('Ein Film braucht mindestens eine Szene.');
 for(const s of p.scenes){const m=media.find(m=>m.id===s.mediaId);if(!m)throw Error('Quellmedium fehlt.');if(m.kind==='video'&&s.trim+s.seconds*s.speed>m.duration+.08)throw Error('Die gewünschte Dauer passt nicht in den Clip.');}
 if(totalSeconds(p)>300)throw Error('Der Schnitt wäre länger als fünf Minuten.');
 if(/vorhang|tag.{0,12}nacht|3d|avatar|stimme erzeug|gesicht|objekt entfern/.test(q))warnings.push('Räumliche/generative Änderungen, neue Stimmen oder Objektentfernung sind in diesem lokalen Schnittassistenten nicht enthalten.');
 warnings.push('Regelbasierter lokaler Assistent: keine freie KI, keine automatische Erkennung von Räumen oder Personen.');
 if(reference)warnings.push('Die Referenzanalyse misst Format, Dauer und Bildwechsel. Sie kopiert weder Bildmaterial noch Musik oder Spezialeffekte.');
 steps.push(p.scenes.length+' Szenen · '+totalSeconds(p).toFixed(1)+' Sekunden · '+p.format);
 return {project:p,steps,warnings,method:'local-rules'};
}
export function parseSrt(source){
 if(typeof source!=='string'||source.length>100000)throw Error('Untertitel maximal 100 KB.');
 const time=s=>{const m=s.match(/^(\d{1,2}):(\d{2}):(\d{2})[,.](\d{3})$/);if(!m||Number(m[2])>59||Number(m[3])>59)throw Error('Zeitmarke prüfen.');return +m[1]*3600+ +m[2]*60+ +m[3]+ +m[4]/1000;};
 return source.replace(/^\uFEFF/,'').replace(/\r/g,'').trim().split(/\n\s*\n/).filter(Boolean).map(block=>{const lines=block.split('\n');if(/^\d+$/.test(lines[0]))lines.shift();const timing=lines.shift()?.split(/\s*-->\s*/);if(timing?.length!==2)throw Error('SRT-Zeitmarken fehlen.');const start=time(timing[0]),end=time(timing[1]);const text=lines.join(' ').replace(/<[^>]*>/g,'').trim();if(end<=start||!text||text.length>300)throw Error('Untertiteltext oder Dauer prüfen.');return {start,end,text};});
}

// Villanya Cinematic extensions; existing exports and behavior are preserved.
// Shared by the existing Villanya Videoeditor and its server; no filesystem or keys.
const fail=message=>{throw Object.assign(Error(message),{status:400});};
const finite=(n,min,max)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max;
export function validateRamp(scene,kind){
 if(scene.speedRamp===undefined)return undefined;
 if(kind!=='video'||scene.volume!==0)fail('Speed Ramp benötigt einen Videoclip mit stummem Originalton. Musik/Sprecher separat verwenden.');
 const points=scene.speedRamp;
 if(!Array.isArray(points)||points.length<2||points.length>32)fail('2–32 Rampenpunkte erforderlich.');
 const durationFrames=Math.round(scene.seconds*30);
 if(Math.abs(scene.seconds*30-durationFrames)>1e-6)fail('Rampendauer muss auf einem vollständigen 30-FPS-Frame liegen.');
 const checked=points.map((p,i)=>{
  if(!p||!Number.isInteger(p.outputFrame)||!finite(p.outputFrame,0,durationFrames)||!Number.isInteger(p.sourceFrame)||!finite(p.sourceFrame,0,216000))fail('Rampenpunkte müssen endliche Frame-Zeitpunkte sein.');
  if(i){const prev=points[i-1],rate=(p.sourceFrame-prev.sourceFrame)/(p.outputFrame-prev.outputFrame);if(p.outputFrame<=prev.outputFrame||!finite(rate,.25,4))fail('Rampen-Geschwindigkeit zwischen 0,25 und 4 wählen.');}
  return {outputFrame:p.outputFrame,sourceFrame:p.sourceFrame};
 });
 if(checked[0].outputFrame!==0||checked[0].sourceFrame!==0||checked.at(-1).outputFrame!==durationFrames)fail('Rampen müssen bei 0 starten und die gesamte Szene abdecken.');
 return checked;
}
export function rampPreset(seconds){const n=Math.round(seconds*30),a=Math.round(n*.25),b=Math.round(n*.75);return [{outputFrame:0,sourceFrame:0},{outputFrame:a,sourceFrame:a*2},{outputFrame:b,sourceFrame:a*2+Math.round((b-a)*.5)},{outputFrame:n,sourceFrame:a*2+Math.round((b-a)*.5)+(n-b)*2}];}
export function sourceSeconds(scene){return scene.trim+(scene.speedRamp?scene.speedRamp.at(-1).sourceFrame/30:scene.seconds*scene.speed);}
export function rampSetpts(scene){
 if(!scene.speedRamp)return `setpts=(PTS-STARTPTS)/${scene.speed}`;
 const points=validateRamp(scene,'video'),time='(PTS-STARTPTS)*TB';let expression='';
 for(let i=points.length-2;i>=0;i--){const a=points[i],b=points[i+1],rate=(b.sourceFrame-a.sourceFrame)/(b.outputFrame-a.outputFrame),value=`((${time}-${a.sourceFrame/30})/${rate}+${a.outputFrame/30})`;expression=i===points.length-2?value:`if(lt(${time},${b.sourceFrame/30}),${value},${expression})`;}
 return `setpts='(${expression})/TB'`;
}
export const gradePresets={neutral:{brightness:0,contrast:1,saturation:1},bright:{brightness:.06,contrast:1.08,saturation:1.08},soft:{brightness:.02,contrast:.92,saturation:.85},mono:{brightness:0,contrast:1,saturation:0}};
export function suggestGrade(luma){if(!finite(luma,0,255))fail('Helligkeitsanalyse ungültig.');return {brightness:Number(Math.max(-.12,Math.min(.12,(128-luma)/1024)).toFixed(3)),contrast:1.03,saturation:1};}
export function priceQuote({hours,hourlyCents,externalCents,margin=.3,tax=.19}){if(!finite(hours,0,10000)||!Number.isSafeInteger(hourlyCents)||!finite(hourlyCents,0,1e7)||!Number.isSafeInteger(externalCents)||!finite(externalCents,0,1e9)||!finite(margin,0,.95)||!finite(tax,0,1))fail('Kalkulationswerte prüfen.');const costCents=Math.round(hours*hourlyCents+externalCents),netCents=Math.ceil(costCents/(1-margin));return {currency:'EUR',costCents,netCents,grossCents:Math.round(netCents*(1+tax)),profitCents:netCents-costCents,margin,tax};}
export function sceneScript(project,language='de'){
 const words={de:['Entdecken Sie','Nächster Blick'],en:['Discover','Next view'],tr:['Keşfedin','Sonraki görünüm']};if(!words[language])fail('Sprache nicht unterstützt.');
 return project.scenes.map((s,i)=>({index:i,text:`${words[language][i===0?0:1]}: ${String(s.label||`Raum ${i+1}`).slice(0,120)}.`,seconds:s.seconds}));
}
export function automaticCut(project,media,beats=[]){
 if(!Array.isArray(beats)||beats.length>3000||beats.some((x,i)=>!finite(x,0,300)||(i&&x<=beats[i-1])))fail('Beat-Zeiten prüfen.');
 const order=['eingang','wohnzimmer','living','salon','kueche','küche','kitchen','mutfak','flur','schlaf','bedroom','bad','bath','terrass','pool'];
 const rank=s=>{const name=(s.label+' '+(media.find(m=>m.id===s.mediaId)?.name||'')).toLowerCase();const i=order.findIndex(x=>name.includes(x));return i<0?999:i;};
 let start=0;const scenes=project.scenes.map(s=>({...s})).sort((a,b)=>rank(a)-rank(b)).map((s,i)=>{
  const m=media.find(m=>m.id===s.mediaId);
  if(m?.kind==='image'){
   // Beat alignment uses hard cuts; overlaps would move downstream beat positions.
   const candidates=beats.filter(t=>t-start>=.5&&t-start<=60&&Math.abs(t-start-s.seconds)<=.4).sort((a,b)=>Math.abs(a-start-s.seconds)-Math.abs(b-start-s.seconds));
   if(candidates.length)s.seconds=Math.round((candidates[0]-start)*30)/30;
   s.cameraMove=i%2?'pull':'push';
  }
  if(m?.kind==='video'&&Number.isFinite(m.duration)&&m.duration>=s.trim+rampPreset(s.seconds).at(-1).sourceFrame/30){s.speedRamp=rampPreset(s.seconds);s.volume=0;}
  if(s.trackedText&&s.trackedText.binding!==trackingBinding(s,m?.hash,project.format,project.fit))delete s.trackedText;
  for(const key of ['objectMask','spatialText'])if(s[key]&&s[key].binding!==trackingBinding(s,m?.hash,project.format,project.fit))delete s[key];
  start+=s.seconds;return s;
 });
 if(start>300)fail('Automatik überschreitet 5 Minuten.');
 return {...project,scenes,transition:beats.length?'cut':'dissolve',captions:[]};
}
export const cinematicCapabilities=[
 {id:'tracking2d',label:'Lokales 2D-Objekttracking',status:'local',path:'/video-editor'},
 {id:'camera',label:'Kamerafahrten',status:'local',path:'/image-to-video'},
 {id:'ramp',label:'Speed Ramps',status:'local',path:'/video-editor'},
 {id:'grade',label:'Farbkorrektur',status:'local',path:'/video-editor'},
 {id:'staging',label:'Virtual Staging',status:'existing-provider-workflow',path:'/creative-studio?tool=staging'},
 {id:'night',label:'Tag / Nacht',status:'existing-provider-workflow',path:'/creative-studio?tool=time-of-day'},
 {id:'renovation',label:'Renovierung',status:'existing-provider-workflow',path:'/creative-studio?tool=renovate-interior'},
 {id:'removal',label:'Objekte entfernen',status:'existing-provider-workflow',path:'/creative-studio?tool=empty'},
 {id:'generative-camera',label:'Kling / Higgsfield',status:'existing-provider-workflow',path:'/walkthrough'},
 {id:'tracking',label:'Kalibriertes 3D-Flächentracking & Konturmasken',status:'local',path:'/video-editor'},
];

export function trackingBinding(scene,sourceHash,format,fit){return JSON.stringify({mediaId:scene.mediaId,sourceHash,trim:scene.trim,seconds:scene.seconds,speed:scene.speed,speedRamp:scene.speedRamp??null,format,fit});}
export function polygonAt(keys,frame){
 let left=keys[0],right=keys.at(-1);for(let i=1;i<keys.length;i++)if(keys[i].frame>=frame){left=keys[i-1];right=keys[i];break;}
 if(left.found===false||right.found===false)return null;
 const t=right.frame===left.frame?0:Math.max(0,Math.min(1,(frame-left.frame)/(right.frame-left.frame)));
 return left.points.map((p,i)=>({x:p.x+(right.points[i].x-p.x)*t,y:p.y+(right.points[i].y-p.y)*t}));
}
export function validateContour(points){
 if(!Array.isArray(points)||points.length<3||points.length>32||points.some(p=>!p||!finite(p.x,0,1)||!finite(p.y,0,1)))fail('Kontur mit 3–32 Punkten innerhalb des Bildes wählen.');
 const turn=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);let area=0;
 for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length];area+=a.x*b.y-b.x*a.y;
  for(let j=i+1;j<points.length;j++){const c=points[j],d=points[(j+1)%points.length];if(Math.hypot(a.x-c.x,a.y-c.y)<1e-5)fail('Konturpunkte dürfen sich nicht wiederholen.');if(j===i+1||(i===0&&j===points.length-1))continue;
   if(turn(a,b,c)*turn(a,b,d)<=0&&turn(c,d,a)*turn(c,d,b)<=0&&Math.max(a.x,b.x)>=Math.min(c.x,d.x)&&Math.max(c.x,d.x)>=Math.min(a.x,b.x)&&Math.max(a.y,b.y)>=Math.min(c.y,d.y)&&Math.max(c.y,d.y)>=Math.min(a.y,b.y))fail('Objektkontur darf sich nicht selbst schneiden.');
  }
 }if(Math.abs(area)<.0002)fail('Objektkontur ist zu klein oder degeneriert.');return points.map(p=>({x:p.x,y:p.y}));
}
export function validateSpatialEffects(scene,media,project){
 const result={},frames=Math.round(scene.seconds*30),binding=trackingBinding(scene,media.hash,project.format,project.fit);
 const checkKeys=keys=>{if(!Array.isArray(keys)||keys.length<2||keys.length>151||keys[0]?.frame!==0||keys.at(-1)?.frame!==frames-1)fail('Keyframes müssen die ganze Szene abdecken (höchstens 151).');for(let i=0;i<keys.length;i++)if(!Number.isInteger(keys[i]?.frame)||keys[i].frame<0||keys[i].frame>=frames||(i&&keys[i].frame<=keys[i-1].frame))fail('Keyframe-Zeiten prüfen.');};
 if(scene.objectMask!==undefined||scene.spatialText!==undefined){if(media.kind!=='video'||scene.seconds>15||scene.seconds<.5||Math.abs(scene.seconds*30-frames)>1e-6)fail('Masken und 3D-Tracking benötigen einen Videoclip mit 0,5–15 Sekunden auf vollständigen 30-FPS-Frames.');}
 if(scene.objectMask!==undefined){const mask=scene.objectMask;if(!mask||mask.binding!==binding)fail('Objektmaske passt nicht mehr zu Quelle, Format oder Zeitkurve.');checkKeys(mask.keyframes);const count=mask.keyframes[0].points?.length;if(!Number.isInteger(count)||count<3||count>32)fail('Objektkontur mit 3–32 Punkten wählen.');const keyframes=mask.keyframes.map(k=>{if(typeof k.found!=='boolean'||!Array.isArray(k.points)||k.points.length!==count||k.points.some(p=>!p||!finite(p.x,0,1)||!finite(p.y,0,1)))fail('Maskenpunkte prüfen; gleiche Punktzahl in jedem Keyframe.');return {frame:k.frame,found:k.found,points:k.found?validateContour(k.points):k.points.map(p=>({x:p.x,y:p.y}))};});result.objectMask={binding,keyframes,method:'polygon-keyframes',reviewRequired:true};}
 if(scene.spatialText!==undefined){const data=scene.spatialText,aspect=project.format.split(':').map(Number).reduce((a,b)=>a/b);if(scene.trackedText)fail('Für diese Szene entweder 2D- oder 3D-Text verwenden.');if(!data||data.mode!=='calibrated-planar-3d'||data.binding!==binding||!finite(data.focal,.3,5)||!finite(data.planeWidth,.1,10)||!finite(data.planeHeight,.1,10)||!finite(data.depth,0,.3)||!finite(data.aspect,.2,5)||Math.abs(data.aspect-aspect)>1e-6)fail('Kalibrierung oder Quellenbindung des 3D-Trackings prüfen.');if(typeof data.text!=='string'||!data.text.trim()||data.text.length>80||/[\x00-\x1f]/.test(data.text))fail('3D-Text bis 80 Zeichen eingeben.');checkKeys(data.poses);
 const poses=data.poses.map(p=>{if(!p||typeof p.found!=='boolean'||!Array.isArray(p.r)||p.r.length!==9||p.r.some(v=>!finite(v,-1.001,1.001))||!Array.isArray(p.t)||p.t.length!==3||p.t.some(v=>!finite(v,-10000,10000))||p.t[2]<=.01)fail('Ungültige 3D-Kamerapose.');const r=p.r;for(let a=0;a<3;a++)for(let b=0;b<3;b++){let dot=0;for(let k=0;k<3;k++)dot+=r[k*3+a]*r[k*3+b];if(Math.abs(dot-(a===b?1:0))>.015)fail('3D-Rotation ist nicht orthonormal.');}const det=r[0]*(r[4]*r[8]-r[5]*r[7])-r[1]*(r[3]*r[8]-r[5]*r[6])+r[2]*(r[3]*r[7]-r[4]*r[6]);if(det<.98)fail('3D-Rotation ist gespiegelt.');return {frame:p.frame,found:p.found,r:[...r],t:[...p.t]};});result.spatialText={mode:data.mode,binding,text:data.text.trim(),focal:data.focal,aspect:data.aspect,planeWidth:data.planeWidth,planeHeight:data.planeHeight,depth:data.depth,poses,reviewRequired:true};}
 return result;
}
export function validateTrackedText(scene,media,project){
 const tracking=scene.trackedText;if(tracking===undefined)return undefined;
 if(media.kind!=='video'||scene.seconds>15||!tracking||tracking.mode!=='template-2d'||tracking.binding!==trackingBinding(scene,media.hash,project.format,project.fit))fail('Tracking passt nicht mehr zu Quelle, Zuschnitt oder Zeitkurve. Erneut analysieren oder Tracking entfernen.');
 if(typeof tracking.text!=='string'||!tracking.text.trim()||tracking.text.length>100||/[\x00-\x1f]/.test(tracking.text))fail('Tracking-Text prüfen.');
 const frames=Math.round(scene.seconds*30),points=tracking.points;
 if(!Array.isArray(points)||points.length<2||points.length>300||points[0]?.frame!==0||points.at(-1)?.frame!==frames-1)fail('Tracking muss gesamte Szene abdecken.');
 const checked=points.map((p,i)=>{if(!p||!Number.isInteger(p.frame)||!finite(p.frame,0,frames-1)||!finite(p.x,0,1)||!finite(p.y,0,1)||!finite(p.score,0,1)||typeof p.found!=='boolean'||(p.found&&p.score>.1)||(i&&(p.frame<=points[i-1].frame||p.frame-points[i-1].frame>3)))fail('Ungültige Trackingpunkte.');return {frame:p.frame,x:p.x,y:p.y,score:p.score,found:p.found};});
 return {mode:'template-2d',text:tracking.text.trim(),binding:tracking.binding,points:checked,reviewRequired:true};
}
export function trackedTextAss(tracking,width,height,frames){
 const time=frame=>{const cs=Math.round(frame/30*100);return `${Math.floor(cs/360000)}:${String(Math.floor(cs/6000)%60).padStart(2,'0')}:${String(Math.floor(cs/100)%60).padStart(2,'0')}.${String(cs%100).padStart(2,'0')}`;};
 const text=tracking.text.replace(/[\\{}]/g,'').replace(/[\r\n]/g,' ');
 let ass=`[Script Info]\nScriptType: v4.00+\nPlayResX: ${width}\nPlayResY: ${height}\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, OutlineColour, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV\nStyle: Tracked,Segoe UI,${Math.round(Math.min(width,height)*.045)},&H00FFFFFF,&H00102018,1,2,1,5,10,10,10\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n`;
 for(let i=0;i<tracking.points.length;i++){const p=tracking.points[i],next=tracking.points[i+1]??{...p,frame:frames};if(!p.found||!next.found)continue;const xy=q=>`${Math.round(q.x*width)},${Math.round(q.y*height)}`;ass+=`Dialogue: 0,${time(p.frame)},${time(next.frame)},Tracked,,0,0,0,,{\\an5\\move(${xy(p)},${xy(next)})}${text}\n`;}
 return ass;
}

export function validateSoundEffect(scene,audio){
 if(scene.soundEffect===undefined)return undefined;const effect=scene.soundEffect;
 if(!effect||typeof effect!=='object'||!finite(effect.volume,0,1)||!finite(effect.offsetSeconds,0,scene.seconds-.05))fail('Soundeffekt-Lautstärke oder Einsatzzeit prüfen.');
 const track=audio.find(a=>a.id===effect.audioId);if(!track||!/^[-a-f0-9]{36}$/i.test(track.id)||!['.wav','.mp3','.ogg'].includes(track.ext)||!Number.isFinite(track.duration)||track.duration<.05||!/^[a-f0-9]{64}$/.test(track.hash))fail('Eigenen gespeicherten Soundeffekt auswählen.');
 return {audioId:track.id,hash:track.hash,volume:effect.volume,offsetSeconds:effect.offsetSeconds};
}

export function captureChecklist(project,reports){
 const rate=value=>{if(typeof value!=='string')return null;const [n,d=1]=value.split('/').map(Number);const fps=n/d;return Number.isFinite(fps)&&fps>0?fps:null;};
 const scenes=project.scenes.map((scene,index)=>{
  const report=reports.find(r=>r.mediaId===scene.mediaId);if(!report)fail('Medienprüfung unvollständig.');const video=report.streams.find(s=>s.codec_type==='video'),notes=[],errors=[],fps=rate(video?.avg_frame_rate),nominal=rate(video?.r_frame_rate);
  if(!video?.width||!video?.height)errors.push('Keine lesbare Bildspur.');
  if(report.kind==='video'){
   if(sourceSeconds(scene)>report.duration+.04)errors.push('Quellclip ist für Start, Dauer oder Geschwindigkeit zu kurz.');
   if(fps&&fps<24)notes.push('Niedrige Quellbildrate: Zeitlupe kann sichtbar Frames wiederholen.');
   if(fps&&fps>=50)notes.push('50/60-FPS-Quelle: Zeitlupe ist bei ausreichender Cliplänge möglich.');
   if(fps&&nominal&&Math.abs(fps-nominal)>.1)notes.push('Abweichende durchschnittliche und nominelle Bildrate; Bewegungen im Export prüfen.');
   if(['smpte2084','arib-std-b67'].includes(video?.color_transfer))notes.push('HDR-Quelle: Diese Pipeline garantiert kein HDR-Tonemapping. Vor Veröffentlichung prüfen.');
  }
  const [w,h]=project.format.split(':').map(Number);if(video&&project.fit==='cover'&&Math.abs(video.width/video.height-w/h)>.1)notes.push('Formatfüllender Beschnitt: Bildränder und wichtige Raumdetails prüfen.');
  notes.push('Bildkomposition und Raumanschlüsse am tatsächlichen Material prüfen.');return {scene:index+1,kind:report.kind,width:video?.width??null,height:video?.height??null,sourceFps:fps,exportFps:30,notes,errors};
 });
 return {schemaVersion:1,canRender:scenes.every(s=>s.errors.length===0),renderFrames:Math.round(totalSeconds(project)*30),trackingFrames:project.scenes.filter(s=>s.trackedText).reduce((n,s)=>n+Math.round(s.seconds*30),0),externalCalls:0,scenes};
}
