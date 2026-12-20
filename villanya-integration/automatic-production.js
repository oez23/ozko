// Villanya automatic production v2
async function visualRoomOrder(media,propertyId,report){
 const status=await api('/api/local-edit');
 if(!status.visionAvailable)return media;
 const hints=new Map();
 for(let i=0;i<media.length;i+=12){
  const batch=media.slice(i,i+12);
  report('Raummotive lokal erkennen · '+(i+1)+'–'+(i+batch.length));
  const {id}=await api('/api/local-edit/vision',{propertyId,mediaIds:batch.map(m=>m.id)});
  const deadline=Date.now()+300000;
  for(;;){
   const job=(await api('/api/local-edit')).jobs.find(j=>j.id===id);
   if(!job||Date.now()>deadline)throw Error('Raumanalyse nicht verfügbar.');
   if(job.status==='done'){
    for(const item of job.result.items){
     if(item.accepted&&batch.some(m=>m.id===item.mediaId&&m.hash===item.hash))hints.set(item.mediaId,item.label);
    }
    break;
   }
   if(!['running','queued'].includes(job.status))throw Error(job.error||'Raumanalyse fehlgeschlagen.');
   await new Promise(resolve=>setTimeout(resolve,900));
  }
 }
 return media.map(m=>hints.has(m.id)?{...m,name:hints.get(m.id)}:m);
}
async function produceLocalFilm({source,media,propertyId,revision,voice,analyze,saveCopy,start,report,makeSpeech}){
 if(!source.scenes.length)throw Error('Fotos oder Clips zum Film hinzufügen.');
 const original=structuredClone(source);
 const ids=[...new Set(original.scenes.map(s=>s.mediaId))];
 if(ids.some(id=>!media.some(m=>m.id===id)))throw Error('Quelle fehlt.');
 const timed=original.captions?.length||original.scenes.some(s=>s.objectMask||s.trackedText||s.spatialText||s.soundEffect||s.speedRamp);
 let beats=[];
 if(original.audioId&&!voice&&!timed){
  report('Musik analysieren …');
  beats=(await analyze({kind:'beats',audioId:original.audioId,propertyId})).beats;
 }
 const film=timed?original:automaticCut(original,media,beats);
 if(!timed){
  film.transition='cut';
  for(const s of film.scenes){
   const old=source.scenes.find(v=>v.mediaId===s.mediaId);
   if(old?.cameraMove&&old.cameraMove!=='auto')s.cameraMove=old.cameraMove;
  }
 }
 film.name=('Automatik · '+(source.title||source.name||'Immobilienfilm')).slice(0,160);
 report('Belichtung und Farben prüfen …');
 const grades=new Map();
 for(let i=0;i<ids.length;i+=40){
  for(const item of await analyze({kind:'color',mediaIds:ids.slice(i,i+40),propertyId}))grades.set(item.mediaId,item.grade);
 }
 for(const s of film.scenes){
  if(!grades.has(s.mediaId))throw Error('Farbanalyse unvollständig.');
  if(!(s.brightness||((s.contrast??1)!==1)||((s.saturation??1)!==1)))Object.assign(s,grades.get(s.mediaId));
 }
 report('Quellen und Schnittzeiten prüfen …');
 const check=await analyze({kind:'readiness',project:film,propertyId});
 if(!check.canRender)throw Error(check.scenes.flatMap(s=>s.errors).join(' '));
 if(voice){
  report('Lokalen Sprechertext erstellen …');
  const text=voice.text.trim()||sceneScript(film,voice.language).map(s=>s.text).join(' ');
  const audio=await makeSpeech(text,voice.id,totalSeconds(film));
  revision=audio.revision;
  film.audioId=audio.id;film.audioVolume=.9;
  for(const s of film.scenes)s.volume=0;
 }
 report('Neue Schnittkopie speichern …');
 const saved=await saveCopy({revision,project:film});
 const copy=saved.projects.at(-1);
 if(!copy?.hash||copy.propertyId!==propertyId)throw Error('Schnittkopie prüfen.');
 await start({id:copy.id,hash:copy.hash,revision:saved.revision},copy,saved);
}
function mountAutomaticFilm(){
 const box=el('section');box.className='local-panel';
 $('summary').after(box);
 el('h3','Automatische Produktion',box);
 el('p','Erstellt eine eigene Schnittkopie mit Raumfolge nach Bezeichnungen, Kamerafahrten, Farbkorrektur und MP4. Bei vorhandenen Zeiteffekten oder Untertiteln bleibt der Schnitt erhalten. Mit Speed Ramps entfällt der Clipton.',box);
 const voice=el('select',undefined,el('label','Tonspur',box));
 el('option','Gewählte Musik und Clipton',voice).value='';
 const script=el('textarea',undefined,el('label','Sprechertext · leer für Entwurf aus Szenentiteln',box));
 script.maxLength=1200;script.hidden=true;
 voice.onchange=()=>{script.hidden=!voice.value;};
 api('/api/image-video').then(data=>{
  for(const v of data.voices||[]){
   const lang=v.language?.slice(0,2).toLowerCase();
   if(['de','en','tr'].includes(lang)){
    const opt=el('option','Lokale Stimme statt Musik und Clipton · '+v.language+' '+(v.name||''),voice);
    opt.value=v.id;opt.dataset.lang=lang;
   }
  }
 }).catch(()=>el('p','Lokale Stimmen derzeit nicht abrufbar.',box));
 const run=el('button','Automatisch schneiden und MP4 erstellen',box);run.type='button';
 const visionLabel=el('label','Raumfolge aus Bildmotiven ableiten · nur als Sortierhilfe',box);
 const vision=el('input',undefined,visionLabel);vision.type='checkbox';vision.checked=true;
 const progress=el('p','',box);progress.setAttribute('role','status');
 run.onclick=()=>action(async()=>{
  if(running||uploading||pendingFiles.length||assistantUI?.isBusy()||assistantUI?.hasPending())throw Error('Upload oder Bearbeitung zuerst abschließen.');
  sync();
  if(dirty){
   const previousId=id;
   id=null;
   try{await save();}catch(error){id=previousId;throw error;}
  }
  const selected=voice.value?{id:voice.value,language:voice.selectedOptions[0].dataset.lang,text:script.value}:null;
  const propertyId=studio.draft.id,revision=state.revision;
  const main=document.querySelector('main');
  main.inert=true;
  const report=msg=>{progress.textContent=msg;say(msg);};
  try{
   const current=await api('/api/studio');
   const ids=new Set(project.scenes.map(s=>s.mediaId));
   const media=[];
   for(const m of current.media.filter(m=>ids.has(m.id))){
    if(studio.media.find(old=>old.id===m.id)?.hash!==m.hash)throw Error('Quelle geändert. Neu laden.');
    media.push(await details(m));
   }
   let orderedMedia=media;
   if(vision.checked&&!project.captions?.length&&!project.scenes.some(s=>s.objectMask||s.trackedText||s.spatialText||s.soundEffect||s.speedRamp)){
    const hints=await visualRoomOrder(media,propertyId,report);
    orderedMedia=hints.map(m=>{
     const manual=project.scenes.find(s=>s.mediaId===m.id&&s.label?.trim());
     return manual?{...m,name:manual.label}:m;
    });
   }
   await produceLocalFilm({source:project,media:orderedMedia,propertyId,revision,voice:selected,report,
    analyze:payload=>api('/api/video-editor/cinematic-analysis',payload),
    makeSpeech:async(text,voiceId,duration)=>{
     const response=await fetch('/api/image-video/narration-preview',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({propertyId,narration:{enabled:true,text,voiceId}})});
     if(!response.ok)throw Error((await response.json()).error);
     const wav=await response.blob(),ctx=new AudioContext();
     try{if((await ctx.decodeAudioData(await wav.arrayBuffer())).duration>duration-.1)throw Error('Sprechertext kürzen oder Szenen verlängern.');}finally{await ctx.close();}
     const previous=await api('/api/video-editor');
     if(previous.revision!==revision)throw Error('Schnitt inzwischen geändert.');
     const upload=await fetch('/api/video-editor/audio',{method:'POST',headers:{'X-File-Name':'Villanya-Sprecher.wav'},body:wav});
     const next=await upload.json();
     if(!upload.ok)throw Error(next.error);
     if(next.revision!==revision+1)throw Error('Tonbibliothek geändert. Neu laden.');
     state=next;return {id:next.audio.at(-1).id,revision:next.revision};
    },
    saveCopy:async payload=>{
     await api('/api/studio');
     return api('/api/video-editor/project',payload);
    },
    start:async(payload,copy,saved)=>{
     state=saved;project=structuredClone(copy);id=copy.id;dirty=false;
     selectors();fields();scenes();step(3);$('finished').hidden=true;
     const job=await api('/api/video-editor/render',payload);
     jobId=job.id;lock(true);progress.textContent='';await poll();
    }
   });
  }catch(e){report(e.message);throw e;}finally{main.inert=false;}
 });
}
