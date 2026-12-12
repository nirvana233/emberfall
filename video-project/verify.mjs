import {ffmpeg,probe,level,decode} from './audio.mjs'
import {width,height,fps} from './timeline.mjs'
import {execFileSync,spawnSync} from 'node:child_process'
import fs from 'node:fs'
const path=process.argv[2]||'emberfall.mp4'
const streams=probe(path).streams
const v=streams[0],a=streams[1]
const entries=JSON.parse(fs.readFileSync('logs/sequence.json'))
const n=entries.reduce((s,e)=>s+e.frames,0)
const pts=String(execFileSync('ffprobe',['-v','error','-select_streams','v','-show_entries','packet=pts_time','-of','csv=p=0',path])).trim().split('\n').map(Number).sort((a,b)=>a-b)
if(pts.length!==n||pts.some((v,i)=>Math.abs(v-i/fps)>.0005)||Math.abs(+a.duration-n/fps)>.001||v.width!==width||v.height!==height)throw Error('Stream duration or frame rate drifted')
console.log(path,n+' frames',n/fps+' s',v.codec_name,v.width+'x'+v.height,v.avg_frame_rate,v.color_space,a.codec_name,a.sample_rate,level(decode(path)))
const lengths=entries.map(e=>({name:e.name,frames:e.frames}))
let total=0
for(const item of lengths){
 const {name,frames}=item
 // A fresh recording includes individual JPEGs. The shipped project uses the
 // individual H.264 clips, verified against the timeline and each event log.
 if (!fs.existsSync('raw/'+name)) {
   const log=JSON.parse(fs.readFileSync('logs/'+name+'.json'))
   const clip=probe('clips/'+name+'.mp4').streams.find(stream=>stream.codec_type==='video')
   if(!clip || clip.width!==width || clip.height!==height || clip.avg_frame_rate!==fps+'/1'||Number(clip.nb_frames)!==frames||log.n!==frames||log.errors.length)throw Error(name+' clip or event mismatch')
   if(fs.statSync('stems/'+name+'.f32').size!==frames*44100/fps*8)throw Error(name+' stem duration mismatch')
   total+=log.events.length
   console.log(name,frames,'frames in clip. Checked audio stem and cue log.')
   continue
 }
 const list=fs.readdirSync('raw/'+name).filter(f=>f.endsWith('.jpg')&&parseInt(f)<frames).sort()
 let prev,duplicates=[]
 for(let i=0;i<list.length;i++){
  const now=fs.readFileSync('raw/'+name+'/'+list[i])
  if(prev?.equals(now))duplicates.push(i)
  prev=now
 }
 const unexpected=duplicates.filter(f=>!(name==='dragon'&&f>=248)&&!((name==='choose'||name==='transition')&&f<=55))
 if(unexpected.length)console.warn(name,'Check duplicate frames',unexpected)
 const sizes=list.map(f=>fs.statSync('raw/'+name+'/'+f).size)
 const low=Math.min(...sizes), high=Math.max(...sizes)
 const possible=sizes.flatMap((s,i)=>(s<sizes[i-1]*.6&&s<sizes[i+1]*.6)?[i]:[])
 console.log(name,(frames-duplicates.length)+'/'+frames,'distinct consecutive images, min',low,'max',high,'possible dropped frames',possible.join(',')||'none')
 const log=JSON.parse(fs.readFileSync('logs/'+name+'.json'))
 if(process.env.SOURCE_CHECK&&log.source!==process.env.SOURCE_CHECK)throw Error('Wrong capture source: '+name)
 total+=log.events.length
 if(log.errors.length||possible.length||frames!==list.length)throw Error(name+' incomplete')
}
console.log(total,'sound events')
const best={
 bridge:[0,55,87,132],transition:[42,77,193,225],lion:[13,83,141,177],mage:[21,115,141,156],
 duel:[6,56,132,200],party:[1,33,99,124],dragon:[8,160,192,280]
}
const picks=entries.flatMap(e=>(best[e.name]??[0,.30,.725,.93].map(x=>Math.floor(e.frames*x))).map(f=>e.first+f))
ffmpeg('-i',path,'-vf','select='+picks.map(n=>'eq(n\\,'+n+')').join('+')+',scale=320:180:flags=lanczos,tile=4x'+entries.length,'-frames:v',1,'-q:v',3,'-threads:v',1,'shots/master.jpg')
const check=spawnSync('ffmpeg',['-nostdin','-hide_banner','-threads','1','-filter_threads','1','-filter_complex_threads','1','-i',path,
 '-vf','blackdetect=d=0.032:pic_th=.96:pix_th=.06,freezedetect=n=-60dB:d=0.25','-af','ebur128=peak=true','-threads','1','-f','null','-'],{encoding:'utf8',maxBuffer:8*1024*1024})
if(check.status!==0)throw Error(check.stderr)
fs.writeFileSync('logs/verify.log',check.stderr)
const cues=check.stderr.split(/[\n\r]/).filter(s=>s.includes('black_start:')||s.includes('freeze_')||/^\s+(I|Peak|LRA):/.test(s))
console.log(cues.join('\n'))
