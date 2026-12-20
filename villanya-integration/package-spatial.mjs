// Upgrade only reviewed spatial files against the captured current Studio baseline.
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';import {createHash} from 'node:crypto';import {spawnSync} from 'node:child_process';import path from 'node:path';import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('./',import.meta.url)),work=fileURLToPath(new URL('../.villanya-work/',import.meta.url)),source=process.argv[2];
if(!source||JSON.parse(readFileSync(path.join(source,'package.json'),'utf8')).name!=='ozko-immobilienstudio')throw Error('Existing Villanya Studio required');
const manifest=JSON.parse(readFileSync(path.join(root,'manifest.json'),'utf8')),hash=bytes=>createHash('sha256').update(bytes).digest('hex');let patch='';
const changed=['video-editor.mjs','public/video-editor.js','public/local-edit-plan.mjs'],added=['cinematic-spatial.mjs','cinematic-spatial.test.mjs'];
for(const name of [...changed,...added]){
 const baseline=path.join(work,'spatial-baseline',name),target=path.join(source,name),updated=path.join(work,name),destination=path.join(root,'files',name);
 const before=existsSync(baseline)?hash(readFileSync(baseline)):null,current=existsSync(target)?hash(readFileSync(target)):null,bytes=readFileSync(updated),after=hash(bytes);
 if(current!==before&&current!==after)throw Error('Concurrent source edit; reconcile before packaging: '+name);
 const item={path:name,beforeSha256:before,afterSha256:after,acceptedBeforeSha256:[]},index=manifest.files.findIndex(x=>x.path===name);if(index<0)manifest.files.push(item);else manifest.files[index]=item;
 mkdirSync(path.dirname(destination),{recursive:true});writeFileSync(destination,bytes);
 if(before){const result=spawnSync('git',['diff','--no-index','--text','--',baseline,updated],{encoding:'utf8',maxBuffer:4*1024*1024});if(result.status>1)throw Error(result.stderr);patch+=result.stdout.replace(/^diff --git .*$/m,`diff --git a/${name} b/${name}`).replace(/^--- .*$/m,`--- a/${name}`).replace(/^\+\+\+ .*$/m,`+++ b/${name}`);}
}
manifest.integrationBaseline='Reviewed existing Studio with branding and local-music integration, 2026-12-11';
writeFileSync(path.join(root,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');writeFileSync(path.join(root,'spatial-existing-files.patch'),patch);console.log('Five spatial files packaged against current Studio hashes. No source installed.');
