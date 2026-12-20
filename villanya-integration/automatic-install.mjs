import fs from 'node:fs';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {spawnSync} from 'node:child_process';
const root=fs.realpathSync(process.argv[2]);
if(JSON.parse(fs.readFileSync(path.join(root,'package.json'))).name!=='ozko-immobilienstudio')throw Error('Wrong Studio');
const target=path.join(root,'public','video-editor.js');
if(fs.realpathSync(target)!==target)throw Error('Linked editor');
const old=fs.readFileSync(target,'utf8');
const code=fs.readFileSync(new URL('automatic-production.js',import.meta.url),'utf8');
const anchor='attachCinematicPanel({getProject:()=>project';
if(old.includes('// Villanya automatic production v2')){
 if(!old.endsWith(code))throw Error('Existing automation differs');
 console.log('Already integrated');process.exit(0);
}
if(old.split(anchor).length!==2||!old.includes('function lock(')||!old.includes('function step('))throw Error('Editor changed');
const marker=old.indexOf('// Villanya automatic production v1');
if(marker>=0){
 const previous=spawnSync('git',['show','5e7f160:villanya-integration/automatic-production.js'],{encoding:'utf8'});
 if(previous.status!==0||previous.stdout.replaceAll('\r','')!==old.slice(marker).replaceAll('\r',''))throw Error('Local automation changed');
}
const next=marker>=0?old.slice(0,marker)+code:old.replace(anchor,'mountAutomaticFilm();'+anchor)+'\n'+code;
const check=spawnSync(process.execPath,['--input-type=module','--check'],{input:next});
if(check.status!==0)throw Error(check.stderr.toString());
const hash=createHash('sha256').update(old).digest('hex');
console.log('Editor SHA256',hash);
if(process.argv[3]!=='--apply')process.exit(0);
if(hash!==process.argv[4])throw Error('Concurrent edit');
const backup=path.join(root,'backups','auto-'+randomUUID());
fs.mkdirSync(backup);
fs.writeFileSync(path.join(backup,'video-editor.js'),old,{flag:'wx'});
const tmp=target+'.'+randomUUID();
fs.writeFileSync(tmp,next,{flag:'wx'});
if(fs.readFileSync(target,'utf8')!==old)throw Error('Concurrent edit');
fs.renameSync(tmp,target);
console.log('Backup',backup);
