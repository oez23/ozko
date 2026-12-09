import {createCreativeStudio} from './creative-studio.mjs';
import {createSocialPublishing} from './social-publishing.mjs';
import {createSocialStudio} from './social-studio.mjs';
import {lockStudioDirectory} from './studio-instance-lock.mjs';
import {createMediaRoomIntegration,startMediaRoomGuest} from './media-room-integration.mjs';
import {createListingProduction} from './listing-production.mjs';
import {createEstateAccess} from './estate-access.mjs';
import {createBrevoStatusMail} from './brevo-status-mail.mjs';
import {startEstateCustomer} from './estate-customer-server.mjs';
import {createPropertyRadar} from './property-radar.mjs';
import {createWordCut} from './word-cut.mjs';
import {createImageVideo} from './image-video.mjs';
import {createEstateHub} from './estate-hub.mjs';
import {createSalesWorkspace} from './sales-workspace.mjs';
import {createGenerativeEdit} from './generative-edit.mjs';
import {createStagingReferences} from './staging-references.mjs';
import {createRoomStaging} from './room-staging.mjs';
import {createCadDetection} from './cad-detection.mjs';
import {createBuildingModel} from './building-model.mjs';
import {createReconstructionBoard} from './reconstruction-board.mjs';
import {createReconstruction} from './reconstruction.mjs';
import {createRenderLab} from './render-lab.mjs';
import {createLocalEdit} from './local-edit.mjs';
import {createUiVersion} from './ui-version.mjs';
import {createBudget} from './assistant-budget.mjs';
import {createLibrary} from './library.mjs';
import {createExposeDesigner} from './expose-designer.mjs';
import {createVideoEditor,streamVideo} from './video-editor.mjs';
import {filmCuts,referenceCuts,starterCuts} from './public/film-cuts.mjs';

const cutExampleIds=new Set([...referenceCuts,...filmCuts,...starterCuts].map(cut=>cut.id));
import {createAutomation} from './automation.mjs';
import {createImmoStageConnector} from './immostage-connector.mjs';
import {createMarketing} from './marketing.mjs';
import QRCode from 'qrcode';
import {safeTourLink} from './tour-options.mjs';
import http from 'node:http';
import {createCyclesRender} from './visualization-cycles.mjs';
import {readFile, writeFile, mkdir, rename} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {feed} from './feed.mjs';
import {createDistribution} from './distribution.mjs';
import {createPedraProvider} from './pedra-provider.mjs';
import {createTemplates} from './templates.mjs';
import {createProduction} from './production.mjs';
import {createWalkthrough} from './walkthrough.mjs';
import {createWalkthroughGeneration} from './walkthrough-higgsfield.mjs';
import {createInbox} from './inbox.mjs';
import {createMailProvider} from './mail-provider.mjs';
import {createImapSmtpProvider} from './imap-smtp.mjs';

const port = Number(process.env.STUDIO_PORT || 4817);
const origin = 'http://127.0.0.1:' + port;
const storage = new URL('./private/', import.meta.url);
await mkdir(storage,{recursive:true});
const studioInstance=await lockStudioDirectory(storage);
const propertyRadar=await createPropertyRadar(storage);
const distribution = await createDistribution(storage);
const pedra = await createPedraProvider(storage, distribution);
const immostage = createImmoStageConnector();
const marketing = await createMarketing(storage, distribution.getState);
const automation = await createAutomation(storage, distribution.getState);
const mediaResources={aiBusy:false,renderBusy:false};
const creativeStudio=await createCreativeStudio(storage,distribution);
const cyclesRender=createCyclesRender(storage,origin,mediaResources);
const wordCut=await createWordCut(storage,distribution.getState,mediaResources);
const renderLab=createRenderLab(storage,distribution.getState,mediaResources);
const reconstruction=await createReconstruction(storage,distribution.getState,mediaResources);
const reconstructionBoard=await createReconstructionBoard(storage,distribution.getState);
const generativeEdit=await createGenerativeEdit(storage,distribution,mediaResources);
const stagingReferences=await createStagingReferences(storage,distribution.getState);
const roomStaging=await createRoomStaging(storage,distribution,mediaResources,stagingReferences);
const cadDetection=await createCadDetection(storage,distribution.getState,mediaResources);
const buildingModel=await createBuildingModel(storage,distribution.getState);
const videoEditor = await createVideoEditor(storage, distribution.getState,{resources:mediaResources});
const imageVideo = await createImageVideo(storage,distribution,{resources:mediaResources,getAudio:videoEditor.getAudioCatalog});
const socialPublicationBridge={};
const socialStudio=await createSocialStudio(storage,distribution,{publicationBridge:socialPublicationBridge,resources:mediaResources,getAudio:videoEditor.getAudioCatalog});
const socialPublishing=await createSocialPublishing(storage,{bridge:socialPublicationBridge});
const localEdit = await createLocalEdit(storage, distribution.getState,{resources:mediaResources});
const library = createLibrary(storage, distribution.getState);
let salesAvailability=()=>({});
const estateHub = await createEstateHub(storage, distribution.getState,{resources:mediaResources,availability:id=>salesAvailability(id)});
const salesWorkspace=await createSalesWorkspace(storage,estateHub.salesSnapshot);
salesAvailability=salesWorkspace.availability;
const mailProvider=process.env.STUDIO_MAIL_PROVIDER==='graph'?createMailProvider():createImapSmtpProvider();
const statusMail=process.env.STUDIO_STATUS_MAIL_PROVIDER==='brevo'?createBrevoStatusMail():mailProvider;
const customerPort=Number(process.env.STUDIO_CUSTOMER_PORT||4821);
const estateAccess=await createEstateAccess(storage,{getCatalog:estateHub.catalogSnapshot,getPhoto:estateHub.getPropertyImage,getDocument:estateHub.getCatalogDocument,customerOrigin:'http://127.0.0.1:'+customerPort,mail:statusMail,automaticStatusEmail:process.env.STUDIO_STATUS_EMAIL_AUTO==='1'});
await startEstateCustomer(estateAccess,{port:customerPort});
if(process.env.STUDIO_STATUS_EMAIL_AUTO==='1'&&statusMail.describe().configured)setInterval(()=>estateAccess.dispatchStatusEmail().catch(()=>{}),30000).unref();
const exposeDesigner = await createExposeDesigner(storage, distribution.getState);
const mediaRoomPort=Number(process.env.MEDIA_ROOM_GUEST_PORT||4825);
const mediaRoom=await createMediaRoomIntegration(storage,distribution,{guestOrigin:'http://127.0.0.1:'+mediaRoomPort,propertyReader:exposeDesigner.reader});
if(!mediaRoom.describe().configured)await startMediaRoomGuest(mediaRoom,{port:mediaRoomPort});
const templates = await createTemplates(storage, distribution.getState);
const production = await createProduction(storage, distribution.getState);
const walkthroughGeneration = await createWalkthroughGeneration(storage, distribution);
const walkthrough = await createWalkthrough(storage, distribution.getState, walkthroughGeneration);
const inbox=await createInbox(storage,mailProvider,{properties:async()=>{try{const s=JSON.parse(await readFile(new URL('distribution.json',storage),'utf8'));return [{id:s.draft.id,title:s.draft.title},...(s.portfolio||[]).map(p=>({id:p.draft.id,title:p.draft.title}))];}catch(e){if(e.code!=='ENOENT')throw e;return [{id:'kargicak-pilot',title:'Villa Kargıcak'}];}}});
const listingProduction=await createListingProduction(storage,imageVideo.listing,{mail:mailProvider});
const mailPollSeconds=Number(process.env.STUDIO_MAIL_POLL_SECONDS??120);
if(!Number.isFinite(mailPollSeconds)||(mailPollSeconds!==0&&(mailPollSeconds<60||mailPollSeconds>86400)))throw Error('Postfachabruf: 0 (manuell) oder 60 bis 86400 Sekunden einstellen.');
if(mailProvider.describe().configured&&mailPollSeconds>0)setInterval(()=>inbox.syncMailbox().catch(()=>{}),mailPollSeconds*1000).unref();
const assistantBudget = createBudget(storage);
const approval = new URL('approved.xml',storage);
const uiVersion=createUiVersion(new URL('./public/',import.meta.url),{serverDirectory:new URL('./',import.meta.url)});
const staticFiles = {'/photo-branding':['photo-branding.html','text/html; charset=utf-8'],'/photo-branding.js':['photo-branding.js','text/javascript; charset=utf-8'],'/photo-branding-model.mjs':['photo-branding-model.mjs','text/javascript; charset=utf-8'],'/creative-studio':['creative-studio.html','text/html; charset=utf-8'],'/creative-studio.js':['creative-studio.js','text/javascript; charset=utf-8'],'/creative-catalog.mjs':['creative-catalog.mjs','text/javascript; charset=utf-8'],'/creative-studio.css':['creative-studio.css','text/css; charset=utf-8'],'/visualization-library.mjs':['visualization-library.mjs','text/javascript; charset=utf-8'],'/visualization-sync.mjs':['visualization-sync.mjs','text/javascript; charset=utf-8'],'/visualization-tracer.mjs':['visualization-tracer.mjs','text/javascript; charset=utf-8'],'/vendor/three/addons/exporters/GLTFExporter.js':['vendor/three/addons/exporters/GLTFExporter.js','text/javascript; charset=utf-8'],'/villanya-livesync-blender.zip':['villanya-livesync-blender.zip','application/zip'],'/visualization-match.mjs':['visualization-match.mjs','text/javascript; charset=utf-8'],'/glb-model.mjs':['glb-model.mjs','text/javascript; charset=utf-8'],'/vendor/three/addons/loaders/GLTFLoader.js':['vendor/three/addons/loaders/GLTFLoader.js','text/javascript; charset=utf-8'],'/vendor/three/addons/utils/BufferGeometryUtils.js':['vendor/three/addons/utils/BufferGeometryUtils.js','text/javascript; charset=utf-8'],'/vendor/three/addons/utils/SkeletonUtils.js':['vendor/three/addons/utils/SkeletonUtils.js','text/javascript; charset=utf-8'],'/visualization':['visualization.html','text/html; charset=utf-8'],'/visualization.js':['visualization.js','text/javascript; charset=utf-8'],'/visualization.css':['visualization.css','text/css; charset=utf-8'],'/visualization-settings.mjs':['visualization-settings.mjs','text/javascript; charset=utf-8'],'/visualization-scene.mjs':['visualization-scene.mjs','text/javascript; charset=utf-8'],'/image-metadata.mjs':['image-metadata.mjs','text/javascript; charset=utf-8'],'/photo-upload.mjs':['photo-upload.mjs','text/javascript; charset=utf-8'],'/estate-workbench':['estate-workbench.html','text/html; charset=utf-8'],'/estate-workbench.js':['estate-workbench.js','text/javascript; charset=utf-8'],'/estate-workbench.css':['estate-workbench.css','text/css; charset=utf-8'],'/estate-calculators.mjs':['estate-calculators.mjs','text/javascript; charset=utf-8'],'/social-publishing.js':['social-publishing.js','text/javascript; charset=utf-8'],'/estate-offline-tools.js':['estate-offline-tools.js','text/javascript; charset=utf-8'],'/social-studio':['social-studio.html','text/html; charset=utf-8'],'/social-studio-ui.js':['social-studio-ui.js','text/javascript; charset=utf-8'],'/social-studio.css':['social-studio.css','text/css; charset=utf-8'],'/estate-media.js':['estate-media.js','text/javascript; charset=utf-8'],'/estate-appointments.js':['estate-appointments.js','text/javascript; charset=utf-8'],'/word-cut':['word-cut.html','text/html; charset=utf-8'],'/word-cut.js':['word-cut.js','text/javascript; charset=utf-8'],'/presenter-media.mjs':['presenter-media.mjs','text/javascript; charset=utf-8'],'/listing-production-ui.js':['listing-production-ui.js','text/javascript; charset=utf-8'],'/estate-extension.js':['estate-extension.js','text/javascript; charset=utf-8'],'/estate-map.js':['estate-map.js','text/javascript; charset=utf-8'],'/camera-access.mjs':['camera-access.mjs','text/javascript; charset=utf-8'],'/listing-video':['image-video.html','text/html; charset=utf-8'],'/listing-video.js':['listing-video.js','text/javascript; charset=utf-8'],'/listing-video.css':['listing-video.css','text/css; charset=utf-8'],'/presenter-workflows.mjs':['presenter-workflows.mjs','text/javascript; charset=utf-8'],'/property-radar':['property-radar.html','text/html; charset=utf-8'],'/property-radar.js':['property-radar.js','text/javascript; charset=utf-8'],'/property-radar-model.mjs':['property-radar-model.mjs','text/javascript; charset=utf-8'],'/property-catalog':['property-catalog.html','text/html; charset=utf-8'],'/property-catalog.js':['property-catalog.js','text/javascript; charset=utf-8'],'/property-catalog.css':['property-catalog.css','text/css; charset=utf-8'],'/portal-center':['portal-center.html','text/html; charset=utf-8'],'/portal-center.js':['portal-center.js','text/javascript; charset=utf-8'],'/portal-center.css':['portal-center.css','text/css; charset=utf-8'],'/portal-center-model.mjs':['portal-center-model.mjs','text/javascript; charset=utf-8'],'/image-video-branding.mjs':['image-video-branding.mjs','text/javascript; charset=utf-8'],'/camera-presets.mjs':['camera-presets.mjs','text/javascript; charset=utf-8'],'/video-transitions.mjs':['video-transitions.mjs','text/javascript; charset=utf-8'],'/reconstruction-board.css':['reconstruction-board.css','text/css; charset=utf-8'],'/board-gestures.mjs':['board-gestures.mjs','text/javascript; charset=utf-8'],'/room-staging':['room-staging.html','text/html; charset=utf-8'],'/room-staging.js':['room-staging.js','text/javascript; charset=utf-8'],'/room-layout.mjs':['room-layout.mjs','text/javascript; charset=utf-8'],'/staging':['generative-edit.html','text/html; charset=utf-8'],'/staging-presets.mjs':['staging-presets.mjs','text/javascript; charset=utf-8'],'/image-compare.mjs':['image-compare.mjs','text/javascript; charset=utf-8'],'/eids':['eids.html','text/html; charset=utf-8'],'/eids.js':['eids.js','text/javascript; charset=utf-8'],"/reference-list.mjs":["reference-list.mjs","text/javascript; charset=utf-8"],"/metric-fit.mjs":["metric-fit.mjs","text/javascript; charset=utf-8"],"/generative-edit":["generative-edit.html","text/html; charset=utf-8"],"/generative-edit.js":["generative-edit.js","text/javascript; charset=utf-8"],"/cad-recognition":["cad-recognition.html","text/html; charset=utf-8"],"/cad-recognition.js":["cad-recognition.js","text/javascript; charset=utf-8"],"/building-model":["building-model.html","text/html; charset=utf-8"],"/building-model.js":["building-model.js","text/javascript; charset=utf-8"],"/building-geometry.mjs":["building-geometry.mjs","text/javascript; charset=utf-8"],"/flight-route.mjs":["flight-route.mjs","text/javascript; charset=utf-8"],"/geometry-measures.mjs":["geometry-measures.mjs","text/javascript; charset=utf-8"],"/vendor/three/addons/exporters/OBJExporter.js":["vendor/three/addons/exporters/OBJExporter.js","text/javascript; charset=utf-8"],"/reconstruction-board":["reconstruction-board.html","text/html; charset=utf-8"],"/reconstruction-board.js":["reconstruction-board.js","text/javascript; charset=utf-8"],"/vendor/three/addons/loaders/OBJLoader.js":["vendor/three/addons/loaders/OBJLoader.js","text/javascript; charset=utf-8"],"/vendor/three/addons/loaders/MTLLoader.js":["vendor/three/addons/loaders/MTLLoader.js","text/javascript; charset=utf-8"],'/drone-shots':['reconstruction.html','text/html; charset=utf-8'],'/drone-presets.mjs':['drone-presets.mjs','text/javascript; charset=utf-8'],'/video-thumbnail.mjs':['video-thumbnail.mjs','text/javascript; charset=utf-8'],"/reconstruction":["reconstruction.html","text/html; charset=utf-8"],"/reconstruction.js":["reconstruction.js","text/javascript; charset=utf-8"],"/reconstruction-viewer.mjs":["reconstruction-viewer.mjs","text/javascript; charset=utf-8"],"/vendor/three/three.module.js":["vendor/three/three.module.js","text/javascript; charset=utf-8"],"/vendor/three/three.core.js":["vendor/three/three.core.js","text/javascript; charset=utf-8"],"/vendor/three/addons/controls/OrbitControls.js":["vendor/three/addons/controls/OrbitControls.js","text/javascript; charset=utf-8"],"/vendor/three/addons/loaders/PLYLoader.js":["vendor/three/addons/loaders/PLYLoader.js","text/javascript; charset=utf-8"],'/render-lab':['render-lab.html','text/html; charset=utf-8'],'/render-lab.js':['render-lab.js','text/javascript; charset=utf-8'],'/photo-tools.mjs':['photo-tools.mjs','text/javascript; charset=utf-8'],'/local-edit-plan.mjs':['local-edit-plan.mjs','text/javascript; charset=utf-8'],'/video-assistant.js':['video-assistant.js','text/javascript; charset=utf-8'],'/video-recipes.mjs':['video-recipes.mjs','text/javascript; charset=utf-8'],'/video-order.mjs':['video-order.mjs','text/javascript; charset=utf-8'],'/studio-navigation.mjs':['studio-navigation.mjs','text/javascript; charset=utf-8'],'/navigation-model.mjs':['navigation-model.mjs','text/javascript; charset=utf-8'],'/studio-live.mjs':['studio-live.mjs','text/javascript; charset=utf-8'],'/studio-navigation.css':['studio-navigation.css','text/css; charset=utf-8'],'/studio-guide.mjs':['studio-guide.mjs','text/javascript; charset=utf-8'],'/guide-model.mjs':['guide-model.mjs','text/javascript; charset=utf-8'],'/studio-guide.css':['studio-guide.css','text/css; charset=utf-8'],'/studio-assistant.js':['studio-assistant.js','text/javascript; charset=utf-8'],'/assistant-planner.mjs':['assistant-planner.mjs','text/javascript; charset=utf-8'],'/':['dashboard.html','text/html; charset=utf-8'],'/app.js':['app.js','text/javascript; charset=utf-8'],'/style.css':['style.css','text/css'],'/pilot.jpg':['pilot.jpg','image/jpeg']};

http.createServer(async (req,res)=>{
  const reply=(code,type,body)=>{res.writeHead(code,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(body);};
  try {
    if(req.headers.host!==new URL(origin).host) return reply(403,'text/plain','Host nicht erlaubt');
    if(req.method==='GET'&&['/cinematic-editor.mjs','/cinematic-model.mjs'].includes(new URL(req.url,origin).pathname)){const name=new URL(req.url,origin).pathname.slice(1);return reply(200,'text/javascript; charset=utf-8',await readFile(new URL('./public/'+name,import.meta.url)));}
    if(await cyclesRender(req,res))return;
    if(await uiVersion(req,res))return;
    if(await creativeStudio(req,res))return;
    if(await propertyRadar(req,res))return;
    if(req.method==='GET'&&['/radar-language.mjs','/radar-view.mjs','/radar-geo.mjs','/radar-sw.js','/radar-leaflet.js','/radar-leaflet.css'].includes(new URL(req.url,origin).pathname)){const p=new URL(req.url,origin).pathname;const name=p==='/radar-leaflet.js'?'vendor/leaflet/leaflet.js':p==='/radar-leaflet.css'?'vendor/leaflet/leaflet.css':p.slice(1);return reply(200,p.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8',await readFile(new URL('./public/'+name,import.meta.url)));}
    if(req.url==='/api/assistant/budget'&&req.method==='GET'){try{return reply(200,'application/json',JSON.stringify(await assistantBudget.status()));}catch{return reply(503,'application/json',JSON.stringify({error:'Budgetstand nicht verfügbar. KI-Aufrufe gesperrt.'}));}}
    if(req.url==='/api/tour-qr'&&req.method==='POST'){if(req.headers.origin!==origin||req.headers['content-type']!=='application/json')return reply(403,'application/json',JSON.stringify({error:'Anfrage abgelehnt.'}));const chunks=[];let n=0;for await(const c of req){n+=c.length;if(n>4000)return reply(413,'application/json',JSON.stringify({error:'Anfrage zu groß.'}));chunks.push(c);}try{const input=JSON.parse(Buffer.concat(chunks));if(typeof input.url!=='string'||input.url.length>1500)throw Error();const url=safeTourLink(input.url);if(!url)throw Error();return reply(200,'application/json',JSON.stringify({dataUrl:await QRCode.toDataURL(url,{width:320,margin:2,errorCorrectionLevel:'M'})}));}catch{return reply(400,'application/json',JSON.stringify({error:'Gültige HTTPS-Adresse erforderlich.'}));}}
    if(req.method==='GET'&&['/integrations','/integrations.js','/integration-catalog.mjs'].includes(req.url)){const name=req.url==='/integrations'?'integrations.html':req.url.slice(1);return reply(200,req.url==='/integrations'?'text/html; charset=utf-8':'text/javascript; charset=utf-8',await readFile(new URL('./public/'+name,import.meta.url)));}
    if(req.method==='GET'&&['/tour-viewer.mjs','/tour-export.mjs','/tour-viewer.css'].includes(req.url))return reply(200,req.url.endsWith('.css')?'text/css':'text/javascript; charset=utf-8',await readFile(new URL('./public'+req.url,import.meta.url)));
    if(await immostage(req,res))return;
    if(await socialPublishing(req,res))return;
    if(await socialStudio(req,res))return;
    if(await marketing(req,res))return;
    if(await automation(req,res))return;
    if(await stagingReferences(req,res))return;
    if(await roomStaging(req,res))return;
    if(await generativeEdit(req,res))return;
    if(await cadDetection(req,res))return;
    if(await buildingModel(req,res))return;
    if(await reconstructionBoard(req,res))return;
    if(await reconstruction(req,res))return;
    if(await renderLab(req,res))return;
    if(await wordCut(req,res))return;
    if(await localEdit(req,res))return;
    if(await videoEditor(req,res))return;
    if(await listingProduction(req,res))return;
    if(await imageVideo(req,res))return;
    const salesPreviewAsset=/^\/sales-preview-(inventory|payments)\.(mp4|jpg|vtt)$/.exec(new URL(req.url,origin).pathname);
    if(salesPreviewAsset&&['GET','HEAD'].includes(req.method)){
      const file=new URL('./public/'+salesPreviewAsset[0].slice(1),import.meta.url);
      if(salesPreviewAsset[2]==='mp4')return await streamVideo(req,res,file);
      return reply(200,salesPreviewAsset[2]==='vtt'?'text/vtt; charset=utf-8':'image/jpeg',req.method==='HEAD'?'':await readFile(file));
    }
    const localWorkflowAsset=/^\/local-workflow-(shotcut|audacity)\.(mp4|jpg|vtt)$/.exec(new URL(req.url,origin).pathname);
    if(localWorkflowAsset&&['GET','HEAD'].includes(req.method)){
      const file=new URL('./public/'+localWorkflowAsset[0].slice(1),import.meta.url);
      if(localWorkflowAsset[2]==='mp4')return await streamVideo(req,res,file);
      return reply(200,localWorkflowAsset[2]==='vtt'?'text/vtt; charset=utf-8':'image/jpeg',req.method==='HEAD'?'':await readFile(file));
    }
    const droneAsset=/^\/drone-preview-(reveal-shot|poi-3d|crane-shot|pull-out-rotation)\.(mp4|jpg)$/.exec(req.url);
    if(droneAsset&&['GET','HEAD'].includes(req.method)){
      const file=new URL('./public/'+droneAsset[0].slice(1),import.meta.url);
      if(droneAsset[2]==='mp4')return await streamVideo(req,res,file);
      return reply(200,'image/jpeg',req.method==='HEAD'?'':await readFile(file));
    }
    const cutAsset=/^\/film-cut-([a-z0-9-]+)\.(mp4|jpg)$/.exec(req.url);
    if(cutAsset&&cutExampleIds.has(cutAsset[1])&&['GET','HEAD'].includes(req.method)){
      const file=new URL('./public/'+cutAsset[0].slice(1),import.meta.url);
      if(cutAsset[2]==='mp4')return await streamVideo(req,res,file);
      if(req.method==='HEAD'){
        const poster=await readFile(file);
        res.writeHead(200,{'Content-Type':'image/jpeg','Content-Length':poster.length,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
        res.end();return;
      }
      return reply(200,'image/jpeg',await readFile(file));
    }
    if(req.method==='GET'&&['/film-cuts.mjs','/bath-effects.mjs','/image-to-video','/image-video.js','/image-video.css','/image-video-plan.mjs','/camera-tempo.mjs'].includes(new URL(req.url,origin).pathname)){const path=new URL(req.url,origin).pathname,name=path==='/image-to-video'?'image-video.html':path.slice(1);return reply(200,name.endsWith('.html')?'text/html; charset=utf-8':name.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8',await readFile(new URL('./public/'+name,import.meta.url)));}
    if(await mediaRoom.admin(req,res))return;
    if(req.method==='GET'&&['/media-room','/media-room.js','/media-room.css','/album.js'].includes(new URL(req.url,origin).pathname)){
      const path=new URL(req.url,origin).pathname,name=path==='/media-room'?'media-room.html':path.slice(1);
      return reply(200,name.endsWith('.html')?'text/html; charset=utf-8':name.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8',await readFile(new URL('./public/'+name,import.meta.url)));
    }
    if(await exposeDesigner(req,res))return;
    if(await library(req,res))return;
    if(await estateAccess.admin(req,res))return;
    if(await salesWorkspace(req,res))return;
    if(['GET','HEAD'].includes(req.method)&&['/sales-workspace','/sales-workspace.js','/sales-workspace.css'].includes(new URL(req.url,origin).pathname)){
      const path=new URL(req.url,origin).pathname,name=path==='/sales-workspace'?'sales-workspace.html':path.slice(1);
      return reply(200,name.endsWith('.html')?'text/html; charset=utf-8':name.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8',req.method==='HEAD'?'':await readFile(new URL('./public/'+name,import.meta.url)));
    }
    if(await estateHub(req,res))return;
    if(req.method==='GET'&&['/estate-hub','/estate-hub.js','/estate-hub.css','/estate-templates.mjs','/estate-showcase','/estate-showcase.js','/estate-showcase.css'].includes(new URL(req.url,origin).pathname)){const path=new URL(req.url,origin).pathname,name=path.slice(1)+(path==='/estate-hub'||path==='/estate-showcase'?'.html':'');return reply(200,name.endsWith('.html')?'text/html; charset=utf-8':name.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8',await readFile(new URL('./public/'+name,import.meta.url)));}
    if(req.method==='GET'&&['/marketing','/marketing.js','/presenter','/presenter.js','/automation','/automation.js','/video-editor','/video-editor.js','/capture','/capture.js','/library','/library.js'].includes(new URL(req.url,origin).pathname)){const path=new URL(req.url,origin).pathname,name=path.slice(1)+(path.endsWith('.js')?'':'.html');return reply(200,path.endsWith('.js')?'text/javascript; charset=utf-8':'text/html; charset=utf-8',await readFile(new URL('./public/'+name,import.meta.url)));}
    if(await pedra(req,res)) return;
    if(req.method==='GET'&&['/pedra','/pedra.js'].includes(req.url))return reply(200,req.url.endsWith('.js')?'text/javascript; charset=utf-8':'text/html; charset=utf-8',await readFile(new URL('./public/'+(req.url.endsWith('.js')?'pedra.js':'pedra.html'),import.meta.url)));
    if(await templates(req,res)) return;
    if(req.method==='GET' && ['/templates','/templates.js','/templates.css','/template-catalog.mjs','/template-renderer.mjs'].includes(req.url)){const name=req.url.slice(1)+(req.url==='/templates'?'.html':'');return reply(200,req.url.endsWith('.css')?'text/css':req.url==='/templates'?'text/html; charset=utf-8':'text/javascript; charset=utf-8',await readFile(new URL('./public/'+name,import.meta.url)));}
    if(await production(req,res)) return;
    if(req.method==='GET' && ['/panorama','/photo-editor','/production','/expose','/panorama.js','/photo-editor.js','/production.js','/expose.js','/studio-client.js'].includes(req.url)){const name=req.url.slice(1)+(req.url.endsWith('.js')?'':'.html');return reply(200,req.url.endsWith('.js')?'text/javascript; charset=utf-8':'text/html; charset=utf-8',await readFile(new URL('./public/'+name,import.meta.url)));}
    if(await walkthrough(req,res)) return;
    if(await distribution(req,res)) return;
    if(await inbox(req,res)) return;
    if(req.method==='GET'&&['/media-studio','/tools','/legacy-studio'].includes(req.url))return reply(200,'text/html; charset=utf-8',await readFile(new URL('./public/'+(req.url==='/tools'?'media-studio.html':req.url==='/legacy-studio'?'index.html':'dashboard.html'),import.meta.url)));
    if(req.method==='GET'&&['/dashboard.js','/dashboard.css','/capture.css'].includes(req.url))return reply(200,req.url.endsWith('.css')?'text/css':'text/javascript; charset=utf-8',await readFile(new URL('./public'+req.url,import.meta.url)));
    if(req.method==='GET' && ['/walkthrough','/walkthrough.js'].includes(req.url)) return reply(200,req.url.endsWith('.js')?'text/javascript; charset=utf-8':'text/html; charset=utf-8',await readFile(new URL('./public/'+(req.url.endsWith('.js')?'walkthrough.js':'walkthrough.html'),import.meta.url)));
    if(req.method==='GET' && ['/inbox','/inbox.js'].includes(req.url)) return reply(200,req.url.endsWith('.js')?'text/javascript; charset=utf-8':'text/html; charset=utf-8',await readFile(new URL('./public/'+(req.url.endsWith('.js')?'inbox.js':'inbox.html'),import.meta.url)));
    if(req.method==='GET' && req.url==='/portal-catalog.js') return reply(200,'text/javascript; charset=utf-8',await readFile(new URL('./public/portal-catalog.js',import.meta.url)));
    if(req.method==='GET' && ['/distribution','/distribution.js'].includes(req.url)) return reply(200,req.url.endsWith('.js')?'text/javascript; charset=utf-8':'text/html; charset=utf-8',await readFile(new URL('./public/'+(req.url.endsWith('.js')?'distribution.js':'distribution.html'),import.meta.url)));
    if(req.method==='GET' && req.url==='/matching') return reply(200,'text/html; charset=utf-8',await readFile(new URL('./public/matching.html',import.meta.url)));
    if(req.method==='GET' && req.url==='/matching.js') return reply(200,'text/javascript; charset=utf-8',await readFile(new URL('./public/matching.js',import.meta.url)));
    if(req.method==='GET'&&new URL(req.url,origin).pathname.startsWith('/estate-map-vendor/')){const name=new URL(req.url,origin).pathname.slice('/estate-map-vendor/'.length),allowed=['leaflet.js','leaflet.css','images/marker-icon.png','images/marker-icon-2x.png','images/marker-shadow.png','images/layers.png','images/layers-2x.png'];if(!allowed.includes(name))return reply(404,'text/plain','Nicht gefunden');return reply(200,name.endsWith('.js')?'text/javascript':name.endsWith('.css')?'text/css':'image/png',await readFile(new URL('./node_modules/leaflet/dist/'+name,import.meta.url)));}
    if(req.method==='GET' && Object.hasOwn(staticFiles,new URL(req.url,origin).pathname)){
      const [name,type]=staticFiles[new URL(req.url,origin).pathname];
      return reply(200,type,await readFile(new URL('./public/'+name,import.meta.url)));
    }
    if(req.method==='GET' && req.url==='/feed.xml'){
      try {const bytes=await readFile(approval);if(bytes.includes(Buffer.from('<country>TR</country>')))return reply(409,'text/plain; charset=utf-8','Für türkische Immobilien den aktuellen Portalexport mit EİDS-Nachweisen verwenden.');return reply(200,'application/xml; charset=utf-8',bytes);}
      catch(e){if(e.code==='ENOENT') return reply(404,'text/plain','Keine freigegebene Version');throw e;}
    }
    if(req.method==='POST' && req.url==='/approve'){
      if(req.headers.origin!==origin || req.headers['content-type']!=='application/json') return reply(403,'text/plain','Anfrage abgelehnt');
      const parts=[]; let size=0;
      for await(const part of req){size+=part.length;if(size>32768){reply(413,'text/plain','Anfrage zu groß');return;}parts.push(part);}
      let xml;
      try{const data=JSON.parse(Buffer.concat(parts).toString('utf8'));if(data.country==='TR')throw Error('Für türkische Immobilien den Portalexport mit EİDS-Nachweisen verwenden.');xml=feed(data);}
      catch(e){return reply(400,'text/plain; charset=utf-8',e.message);}
      const temp=new URL('approved-'+crypto.randomUUID()+'.tmp',storage);
      await writeFile(temp,xml,{flag:'wx'});
      await rename(temp,approval);
      return reply(200,'application/xml; charset=utf-8',xml);
    }
    reply(404,'text/plain','Nicht gefunden');
  }catch(e){console.error(e);reply(500,'text/plain','Lokaler Fehler. Details im Terminal.');}
}).listen(port,'127.0.0.1',()=>console.log('Immobilienstudio: '+origin));
