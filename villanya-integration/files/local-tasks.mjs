import {readFile,writeFile,rename,mkdir,stat,lstat,realpath,rm} from 'node:fs/promises';import {createReadStream} from 'node:fs';import {randomUUID} from 'node:crypto';import {fileURLToPath} from 'node:url';import {resolve,relative,sep,basename} from 'node:path';
export async function createLocalTasks({storage,name,route,getStudio,resources,validate,execute,capabilities=async()=>({}),extra,maxBytes=180000,allowDelete=false}){
 const file=new URL(name+'.json',storage);let state={revision:0,jobs:[]};try{state=JSON.parse(await readFile(file,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}for(const j of state.jobs)if(j.status==='running')Object.assign(j,{status:'interrupted',error:'Studio wurde während der Verarbeitung beendet. Auftrag erneut starten.'});let queue=Promise.resolve(),active;
 const save=fn=>{const p=queue.then(async()=>{const next=structuredClone(state);fn(next);next.revision++;const temp=new URL(name+'-'+randomUUID()+'.tmp',storage);await writeFile(temp,JSON.stringify(next,null,2),{flag:'wx'});await rename(temp,file);state=next;});queue=p.catch(()=>{});return p;};
 let capabilityCheck, capabilitySnapshot, capabilityCheckedAt=0;
 function readCapabilities(){
  if(!capabilityCheck){
   capabilityCheck=Promise.resolve().then(capabilities).then(result=>{
    capabilitySnapshot=result;
    capabilityCheckedAt=Date.now();
    return result;
   }).finally(()=>{capabilityCheck=undefined;});
  }
  return capabilityCheck;
 }
 const view=propertyId=>({revision:state.revision,jobs:state.jobs.filter(j=>j.propertyId===propertyId),localOnly:true,busyElsewhere:!!active&&active.propertyId!==propertyId});
 return async(req,res)=>{const url=new URL(req.url,'http://local');if(url.pathname!==route&&!url.pathname.startsWith(route+'/'))return false;const reply=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data));return true;};
  try{const studio=getStudio(),propertyId=studio.draft.id,ownJob=id=>state.jobs.find(j=>j.id===id&&j.propertyId===propertyId),directory=id=>new URL(name+'-job-'+id+'/',storage);
   if(req.method==='GET'&&url.pathname===route){
    if(url.searchParams.get('capabilities')!=='background'){
     let timer;
     try{
      const checked=await Promise.race([readCapabilities().then(value=>({value})),new Promise(resolve=>{timer=setTimeout(()=>resolve(null),2000);})]);
      return reply(200,{...view(propertyId),capabilities:checked?.value??capabilitySnapshot??{},capabilitiesChecking:!checked});
     }finally{clearTimeout(timer);}
    }
    if(Date.now()-capabilityCheckedAt>30000)void readCapabilities().catch(()=>{
     capabilitySnapshot={available:false,reason:'Die lokalen Modelle konnten nicht geprüft werden.'};
     capabilityCheckedAt=Date.now();
    });
    return reply(200,{...view(propertyId),capabilities:capabilitySnapshot??{},capabilitiesChecking:!capabilitySnapshot});
   }
   if(req.method==='GET'&&url.pathname===route+'/result'){const job=ownJob(url.searchParams.get('id'));return job?.status==='done'?reply(200,job.result):reply(404,{error:'Fertiges Ergebnis fehlt.'});}
   if(req.method==='GET'&&url.pathname===route+'/file'){const job=ownJob(url.searchParams.get('id')),name=url.searchParams.get('name');if(job?.status!=='done'||!job.files?.includes(name)||!/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,100}$/.test(name))return reply(404,{error:'Datei fehlt.'});const file=new URL(name,directory(job.id)),info=await stat(file),extension=name.split('.').at(-1),types={png:'image/png',jpg:'image/jpeg',json:'application/json',obj:'text/plain',txt:'text/plain',webm:'video/webm',mp4:'video/mp4'};res.writeHead(200,{'Content-Type':types[extension]||'application/octet-stream','Content-Length':info.size,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});const stream=createReadStream(file);res.on('close',()=>stream.destroy());stream.on('error',()=>res.destroy());stream.pipe(res);return true;}
   if(req.method!=='POST')return reply(404,{error:'Nicht gefunden.'});if(req.headers.origin!==`http://${req.headers.host}`||req.headers['content-type']!=='application/json')return reply(403,{error:'Anfrage abgelehnt.'});let size=0;const chunks=[];for await(const b of req){size+=b.length;if(size>maxBytes)return reply(413,{error:'Anfrage zu groß.'});chunks.push(b);}let input;try{input=JSON.parse(Buffer.concat(chunks));if(!input||typeof input!=='object'||Array.isArray(input))throw Error();}catch{return reply(400,{error:'JSON prüfen.'});}
   if(input.propertyId!==propertyId)return reply(409,{error:'Aktive Immobilie gewechselt. Seite neu laden.'});
   if(url.pathname===route+'/cancel'){if(active?.id!==input.id||active.propertyId!==propertyId)return reply(409,{error:'Kein passender laufender Auftrag.'});active.controller.abort();return reply(200,{cancelRequested:true});}
   if(url.pathname===route+'/delete'&&allowDelete){
    const job=ownJob(input.id);if(!job)return reply(404,{error:'Auftrag dieser Immobilie fehlt.'});if(active||resources.aiBusy||resources.renderBusy)return reply(409,{error:'Laufenden Auftrag zuerst beenden.'});if(!['done','failed','cancelled','interrupted'].includes(job.status))return reply(409,{error:'Nur beendete Aufträge können entfernt werden.'});
    if(typeof job.id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(job.id))return reply(400,{error:'Ungültige Auftragskennung.'});
    resources.aiBusy=true;let moved=false,committed=false,original,trash;
    try{
     const root=await realpath(fileURLToPath(storage));original=resolve(root,name+'-job-'+job.id);if(basename(original)!==name+'-job-'+job.id||relative(root,original).startsWith('..'+sep)||relative(root,original)==='..'||relative(root,original).includes(':'+sep))throw Object.assign(Error('Ungültiger Auftragsordner.'),{status:409});
     try{const info=await lstat(original),canonical=await realpath(original);if(info.isSymbolicLink()||canonical!==original||!info.isDirectory())throw Object.assign(Error('Verknüpfte Auftragsordner werden nicht entfernt.'),{status:409});trash=resolve(root,name+'-discard-'+randomUUID());if(!trash.startsWith(root+sep))throw Error('Unsafe discard path');await rename(original,trash);moved=true;}catch(e){if(e.code!=='ENOENT')throw e;}
     await save(s=>{const index=s.jobs.findIndex(j=>j.id===job.id&&j.propertyId===propertyId);if(index<0)throw Object.assign(Error('Auftrag inzwischen geändert.'),{status:409});s.jobs.splice(index,1);});committed=true;
     if(moved)await rm(trash,{recursive:true,force:false});return reply(200,{deleted:true,id:job.id,originalMediaPreserved:true});
    }catch(e){if(moved&&!committed)await rename(trash,original).catch(()=>{});if(committed)return reply(200,{deleted:true,id:job.id,originalMediaPreserved:true,cleanupWarning:'Dateireste konnten noch nicht vollständig entfernt werden.'});throw e;}finally{resources.aiBusy=false;}
   }
   if(extra&&url.pathname!==route+'/start'){const value=await extra({path:url.pathname,input,studio,ownJob,directory,save});if(value)return reply(value.status??200,value.data);}
   if(url.pathname!==route+'/start')return reply(404,{error:'Nicht gefunden.'});if(active||resources.aiBusy||resources.renderBusy)return reply(409,{error:'Zuerst laufenden Export oder Analyse beenden.'});if(state.jobs.length>=30)return reply(409,{error:allowDelete?'Höchstens 30 lokale Aufträge über alle Immobilien. Beendete Aufträge im jeweiligen Objektverlauf entfernen.':'Höchstens 30 lokale Aufträge. Speicher vor weiterem Ausbau prüfen.'});if(input.studioRevision!==studio.revision)return reply(409,{error:'Objekt oder Medien geändert. Neu laden.'});
   const checked=await validate(input,studio);if(active||resources.aiBusy||resources.renderBusy)return reply(409,{error:'Ein anderer lokaler Auftrag läuft bereits.'});if(getStudio().draft.id!==propertyId||getStudio().revision!==input.studioRevision)return reply(409,{error:'Objekt inzwischen geändert. Neu laden.'});
   const job={id:randomUUID(),propertyId,status:'running',stage:'Vorbereitung',progress:0,createdAt:new Date().toISOString()},controller=new AbortController();active={id:job.id,propertyId,controller};resources.aiBusy=true;
   try{await save(s=>s.jobs.push(job));}catch(e){resources.aiBusy=false;active=null;throw e;}
   (async()=>{try{const folder=directory(job.id);await mkdir(folder,{recursive:true});if(controller.signal.aborted)throw Error('Cancelled before execution');const output=await execute({input:checked,studio,directory:folder,signal:controller.signal,onProgress:values=>save(s=>Object.assign(s.jobs.find(j=>j.id===job.id),values))});await save(s=>Object.assign(s.jobs.find(j=>j.id===job.id),{status:controller.signal.aborted?'cancelled':'done',progress:100,result:output.result,files:output.files}));}catch(e){await save(s=>Object.assign(s.jobs.find(j=>j.id===job.id),{status:controller.signal.aborted?'cancelled':'failed',error:controller.signal.aborted?'Auftrag abgebrochen.':e.status?e.message:'Lokale Verarbeitung fehlgeschlagen. Eingaben und Ressourcen prüfen.'}));}finally{resources.aiBusy=false;active=null;}})().catch(()=>console.error('Lokalen Auftragsstatus nicht gespeichert. Datenträger prüfen.'));return reply(202,{id:job.id});
  }catch(e){return reply(e.status||500,{error:e.status?e.message:'Lokale Anfrage fehlgeschlagen.'});}
 };
}
