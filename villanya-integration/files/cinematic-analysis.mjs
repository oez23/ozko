import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {suggestGrade} from './public/local-edit-plan.mjs';
const execute=promisify(execFile);
export async function analyzeBeats(ffmpeg,file,{signal}={}){
 const {stdout}=await execute(ffmpeg,['-v','error','-nostdin','-protocol_whitelist','file,pipe','-i',file,'-t','300','-vn','-ac','1','-ar','8000','-f','f32le','pipe:1'],{encoding:'buffer',maxBuffer:12*1024*1024,timeout:90000,windowsHide:true,signal});
 const energy=[];for(let i=0;i+640<=stdout.length;i+=640){let sum=0;for(let j=0;j<160;j++){const n=stdout.readFloatLE(i+j*4);sum+=n*n;}energy.push(Math.sqrt(sum/160));}
 const beats=[];for(let i=2;i<energy.length-1;i++){const previous=energy.slice(Math.max(0,i-25),i),mean=previous.reduce((a,b)=>a+b,0)/previous.length;if(energy[i]>.015&&energy[i]>mean*1.5&&energy[i]>=energy[i-1]&&energy[i]>energy[i+1]&&(!beats.length||i*.02-beats.at(-1)>.2))beats.push(Number((i*.02).toFixed(3)));}
 return {method:'energy-onset-20ms',beats,notice:'Energie-Onsets, keine garantierte musikalische Takterkennung. Vorschlag manuell prüfen.'};
}
export async function analyzeColor(ffmpeg,file,{signal}={}){
 const {stdout}=await execute(ffmpeg,['-v','error','-nostdin','-protocol_whitelist','file,pipe','-i',file,'-an','-vf',"select='not(mod(n,30))',scale=160:90,signalstats,metadata=print:file=-",'-frames:v','8','-f','null','-'],{encoding:'utf8',maxBuffer:1024*1024,timeout:45000,windowsHide:true,signal});
 const samples=[...stdout.matchAll(/lavfi.signalstats.YAVG=([\d.]+)/g)].map(m=>Number(m[1]));if(!samples.length)throw Error('Keine analysierbaren Bildwerte.');const luma=samples.reduce((a,b)=>a+b,0)/samples.length;return {method:'sampled-luma',samples:samples.length,luma,grade:suggestGrade(luma)};
}
