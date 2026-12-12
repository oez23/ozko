import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';import {spawnSync} from 'node:child_process';import path from 'node:path';import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('./',import.meta.url)),work=fileURLToPath(new URL('../.villanya-work/',import.meta.url));
const source=process.argv[2],baseline=process.argv[3];if(!source||!existsSync(path.join(source,'server.mjs')))throw Error('Existing Villanya Studio path required');
const previous=existsSync(path.join(root,'manifest.json'))?JSON.parse(readFileSync(path.join(root,'manifest.json'),'utf8')).files:[];
if(previous.some(item=>item.path==='cinematic-spatial.mjs'))throw Error('Advanced Studio baseline: use package-spatial.mjs with the reviewed spatial-baseline snapshot; refusing legacy repackaging.');
// Server/navigation have advanced independently; do not overwrite those sources.
const files=['video-editor.mjs','public/video-editor.js','public/local-edit-plan.mjs','public/cinematic-model.mjs','cinematic-analysis.mjs','cinematic-suite.test.mjs','cinematic-tracking.mjs','cinematic-tracking.test.mjs','cinematic-sfx.test.mjs','local-tasks.mjs','local-tasks.test.mjs'];
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');const manifest=[];let patch='';
for(const file of files){const original=baseline&&existsSync(path.join(baseline,file))?path.join(baseline,file):path.join(source,file),updated=path.join(work,file),destination=path.join(root,'files',file);mkdirSync(path.dirname(destination),{recursive:true});const bytes=readFileSync(updated);writeFileSync(destination,bytes);const old=previous.find(x=>x.path===file),before=old?old.beforeSha256:existsSync(original)?hash(readFileSync(original)):null;manifest.push({path:file,beforeSha256:before,afterSha256:hash(bytes),acceptedBeforeSha256:[...new Set([...(old?.acceptedBeforeSha256??[]),...(old?[old.afterSha256]:[])])].filter(x=>x!==before&&x!==hash(bytes))});
 if(before&&hash(readFileSync(original))!==before)throw Error('Original baseline mismatch: '+file);
 if(before){const result=spawnSync('git',['diff','--no-index','--text','--',original,updated],{encoding:'utf8',maxBuffer:4*1024*1024});if(result.status>1)throw Error(result.stderr);patch+=result.stdout.replace(/^diff --git .*$/m,`diff --git a/${file} b/${file}`).replace(/^--- .*$/m,`--- a/${file}`).replace(/^\+\+\+ .*$/m,`+++ b/${file}`);}
}
writeFileSync(path.join(root,'manifest.json'),JSON.stringify({schemaVersion:1,targetPackage:'ozko-immobilienstudio',files:manifest},null,2)+'\n');writeFileSync(path.join(root,'existing-files.patch'),patch);console.log(manifest.length+' hash-bound integration files packaged.');
