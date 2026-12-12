import test from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,mkdir,writeFile,readFile,copyFile,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import path from 'node:path';import {fileURLToPath} from 'node:url';import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const root=fileURLToPath(new URL('./',import.meta.url)),manifest=JSON.parse(await readFile(new URL('manifest.json',import.meta.url),'utf8'));
test('Packaged source bytes match manifest on every platform',async()=>{for(const item of manifest.files){const bytes=await readFile(path.join(root,'files',item.path));assert.equal(createHash('sha256').update(bytes).digest('hex'),item.afterSha256,item.path);}});
test('Integration refuses wrong projects and drift, applies once with backup, and preserves unrelated files',async t=>{
 const source=process.env.VILLANYA_STUDIO_SOURCE;if(!source){t.skip('Set VILLANYA_STUDIO_SOURCE to unchanged source or backup');return;}
 const dir=await mkdtemp(path.join(tmpdir(),'villanya-install-'));t.after(()=>rm(dir,{recursive:true,force:true}));await writeFile(path.join(dir,'package.json'),JSON.stringify({name:manifest.targetPackage}));
 for(const item of manifest.files.filter(x=>x.beforeSha256)){await mkdir(path.dirname(path.join(dir,item.path)),{recursive:true});await copyFile(path.join(source,item.path),path.join(dir,item.path));}
 await writeFile(path.join(dir,'unrelated.txt'),'preserve');const run=mode=>spawnSync(process.execPath,[path.join(root,'install.mjs'),dir,mode],{encoding:'utf8'});
 assert.equal(run('--check').status,0);const applied=run('--apply');assert.equal(applied.status,0,applied.stderr);assert.match(applied.stdout,/Backup:/);assert.equal(run('--apply').status,0);assert.equal(await readFile(path.join(dir,'unrelated.txt'),'utf8'),'preserve');
 const backup=applied.stdout.match(/Backup: (.+?)\. Existing server/)[1];for(const mode of ['--check','--apply']){const result=spawnSync(process.execPath,[path.join(root,'rollback.mjs'),dir,backup,mode],{encoding:'utf8'});assert.equal(result.status,0,result.stderr);}assert.equal(run('--check').status,0);assert.equal(run('--apply').status,0);
 await writeFile(path.join(dir,manifest.files[0].path),'concurrent edit');const drift=run('--apply');assert.notEqual(drift.status,0);assert.match(drift.stderr,/refusing overwrite/);assert.equal(await readFile(path.join(dir,manifest.files[0].path),'utf8'),'concurrent edit');
 const selected=spawnSync(process.execPath,[path.join(root,'install.mjs'),dir,'--apply','--only=local-tasks.mjs'],{encoding:'utf8'});assert.equal(selected.status,0,selected.stderr);assert.equal(await readFile(path.join(dir,manifest.files[0].path),'utf8'),'concurrent edit');
 assert.notEqual(spawnSync(process.execPath,[path.join(root,'install.mjs'),dir,'--apply','--only=../private.json'],{encoding:'utf8'}).status,0);
 await writeFile(path.join(dir,'package.json'),'{}');assert.notEqual(run('--check').status,0);
});
