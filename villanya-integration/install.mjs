// Updates source only; never starts/stops a service, changes env, or touches media.
import {readFile,writeFile,mkdir,rename,copyFile,stat,realpath,rm} from 'node:fs/promises';import {createHash,randomUUID} from 'node:crypto';import path from 'node:path';import {fileURLToPath} from 'node:url';
const packageRoot=fileURLToPath(new URL('./',import.meta.url));const [targetArg,mode='--check',selection]=process.argv.slice(2);
if(!targetArg||!['--check','--apply'].includes(mode))throw Error('node install.mjs <existing-studio-path> [--check|--apply]');
const target=await realpath(targetArg),manifest=JSON.parse(await readFile(new URL('./manifest.json',import.meta.url),'utf8'));
if(selection){
 if(!selection.startsWith('--only='))throw Error('Expected --only=path[,path]');
 const requested=selection.slice(7).split(',');
 if(requested.some(file=>!manifest.files.some(item=>item.path===file)))throw Error('Unknown integration file');
 manifest.files=manifest.files.filter(item=>requested.includes(item.path));
}
const packageInfo=JSON.parse(await readFile(path.join(target,'package.json'),'utf8'));if(packageInfo.name!==manifest.targetPackage)throw Error('Wrong project: expected existing Villanya Studio');
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');const currentHash=async file=>{try{return hash(await readFile(file));}catch(e){if(e.code==='ENOENT')return null;throw e;}};
const inside=(base,file)=>{const relative=path.relative(base,file);return relative!==''&&!relative.startsWith('..'+path.sep)&&relative!=='..'&&!path.isAbsolute(relative);};
const checked=[];
for(const item of manifest.files){
 const destination=path.resolve(target,item.path),source=path.resolve(packageRoot,'files',item.path);if(!inside(target,destination)||!inside(path.join(packageRoot,'files'),source)||item.path.split('/').some(x=>x==='private'||x==='.env'||x==='node_modules'))throw Error('Unsafe integration path');
 const parent=await realpath(path.dirname(destination));if(parent!==target&&!inside(target,parent))throw Error('Symlinked directory outside Studio');
 try{const existing=await realpath(destination);if(!inside(target,existing))throw Error('Symlinked file outside Studio');const info=await stat(destination);if(!info.isFile())throw Error('Not a file');}catch(e){if(e.code!=='ENOENT')throw e;}
 const content=await readFile(source);if(hash(content)!==item.afterSha256)throw Error('Package hash mismatch: '+item.path);
 const before=await currentHash(destination);if(before!==item.beforeSha256&&before!==item.afterSha256&&!(item.acceptedBeforeSha256??[]).includes(before))throw Error('Local file changed; refusing overwrite: '+item.path);
 checked.push({...item,beforeSha256:before,destination,content,alreadyApplied:before===item.afterSha256});
}
console.log(JSON.stringify({target,mode,files:checked.length,alreadyApplied:checked.filter(x=>x.alreadyApplied).length}));
if(mode==='--apply'){
 const pending=checked.filter(x=>!x.alreadyApplied);if(!pending.length){console.log('Already applied.');process.exit(0);}
 const stamp=new Date().toISOString().replace(/[:.]/g,'-')+'-'+randomUUID(),backup=path.join(target,'backups','cinematic-'+stamp);await mkdir(backup,{recursive:true});
 if(!inside(target,await realpath(backup)))throw Error('Backup directory outside Studio');
 await writeFile(path.join(backup,'manifest.json'),JSON.stringify({...manifest,files:pending.map(({path,beforeSha256,afterSha256})=>({path,beforeSha256,afterSha256}))},null,2),{flag:'wx'});const written=[];
 try{
  for(const item of pending){if(await currentHash(item.destination)!==item.beforeSha256)throw Error('Concurrent edit: '+item.path);if(item.beforeSha256){const saved=path.join(backup,item.path);await mkdir(path.dirname(saved),{recursive:true});await copyFile(item.destination,saved);}const temporary=item.destination+'.cinematic-'+stamp;await writeFile(temporary,item.content,{flag:'wx'});if(await currentHash(item.destination)!==item.beforeSha256){await rm(temporary);throw Error('Concurrent edit: '+item.path);}await rename(temporary,item.destination);written.push(item);}
 }catch(error){for(const item of written.reverse()){if(await currentHash(item.destination)!==item.afterSha256)continue;if(item.beforeSha256)await copyFile(path.join(backup,item.path),item.destination);else await rm(item.destination);}throw error;}
 console.log('Source integrated. Backup: '+backup+'. Existing server was not restarted.');
}
