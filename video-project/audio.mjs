import {execFileSync} from 'node:child_process'
import fs from 'node:fs'
import {join} from 'node:path'
import {fps} from './timeline.mjs'
export const sr=44100, spf=sr/fps
const sound=process.env.GAME_AUDIO||'../emberfall/public/sound'
const cache=new Map()
export function ffmpeg(...args){
  return execFileSync('ffmpeg',['-nostdin','-hide_banner','-loglevel','error','-y','-threads','1','-filter_threads','1','-filter_complex_threads','1',...args.map(String)],{maxBuffer:96*1024*1024})
}
export function probe(filename){
  return JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-show_format','-of','json',filename]))
}
export const save=(path,data)=>fs.writeFileSync(path,Buffer.from(data.buffer,data.byteOffset,data.byteLength))
const samples=b=>new Float32Array(b.buffer,b.byteOffset,b.byteLength/4)
export const read=path=>samples(fs.readFileSync(path))
export function decode(path){
  return samples(ffmpeg('-i',path,'-vn','-ac',2,'-ar',sr,'-f','f32le','-'))
}
export function bank(name){
  if(!cache.has(name))cache.set(name,decode(join(sound,name+'.mp3')))
  return cache.get(name)
}
export function level(data){
  let peak=0,sum=0
  for(const v of data){peak=Math.max(peak,Math.abs(v));sum+=v*v}
  return 'rms '+(10*Math.log10(sum/data.length)).toFixed(2)+' dB, peak '+(20*Math.log10(peak)).toFixed(2)+' dB'
}
export const fade=t=>Math.max(0,Math.min(1,t))**2*(3-2*Math.max(0,Math.min(1,t)))
// Delay-free peak limiter with a 6ms lookahead and a smooth release envelope.
export function limit(data,ceiling=.81){
 const n=data.length/2, rise=1-Math.exp(-1/(.001*sr)), fall=1-Math.exp(-1/(.060*sr))
 const ahead=Math.round(.006*sr), hold=new Float32Array(n)
 let gain=1
 for(let i=n-1;i>=0;i--){
  const want=Math.min(1,ceiling/(Math.max(Math.abs(data[i*2]),Math.abs(data[i*2+1]))+1e-9))
  gain=Math.min(want,gain+(1-gain)*rise)
  hold[i]=gain
 }
 let at=0, floor=1
 gain=1
 for(let i=0;i<n;i++){
   while(at<n&&at<=i+ahead)floor=Math.min(floor,hold[at++])
   if(i>0&&floor<1&&hold[i-1]===floor){
     floor=1
     for(let j=i;j<at;j++)floor=Math.min(floor,hold[j])
   }
   gain=Math.min(hold[i],gain+(floor-gain)*(floor<gain?rise:fall))
   data[i*2]*=gain
   data[i*2+1]*=gain
 }
 return data
}
// Replay AudioBufferSourceNode playbackRate, per-note gain and the stereo
// panner curve from the real scene on a 44.1 kHz timeline, free of wall jitter.
export function effects({n,events,name}){
 const count=n*spf, data=new Float32Array(count*2)
 for(const e of events){
   if(typeof e.bank!=='string'||!Number.isFinite(e.offset+e.duration+e.gain+e.rate+e.pan+e.at))throw Error('Bad sound event '+JSON.stringify(e))
   const src=bank(e.bank)
   const start=Math.round((e.at>=0?Math.max(0,e.at-1/60):e.at-1/60)*sr), off=e.offset*sr
   const len=Math.min(Math.floor(e.duration*sr/e.rate),count-start)
   const pan=e.pan, angle=(pan<0?pan+1:pan)*Math.PI*.5
   const s=Math.sin(angle),c=Math.cos(angle)
   for(let i=Math.max(0,-start);i<len;i++){
     const index=off+i*e.rate, a=Math.floor(index)*2
     if(a+3>=src.length)break
     const frac=index-a/2
     const l=src[a]+(src[a+2]-src[a])*frac,r=src[a+1]+(src[a+3]-src[a+1])*frac
     const j=(start+i)*2
     const g=e.gain*.88*.85*Math.min(1,(i+1)/40,(len-i)/90)
     data[j]+=g*(pan<0?l+r*c:l*c)
     data[j+1]+=g*(pan<0?r*s:r+l*s)
   }
 }
 const end=name==='dragon'?.32:.055
 for(let i=0;i<count;i++){
   const gain=fade(Math.min(i/(sr*.003),(count-i)/(sr*end)))
   data[i*2]*=gain;data[i*2+1]*=gain
 }
 return limit(data)
}
