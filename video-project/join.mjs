// Concatenate just the original, closed-GOP game captures. Audio is built
// separately on the sample grid so AAC priming never delays a cut.
import fs from 'node:fs'
import {sequence,fps,width,height} from './timeline.mjs'
import {sr,spf,bank,ffmpeg,probe,read,save,level,limit,fade,decode} from './audio.mjs'
fs.mkdirSync('tmp',{recursive:true})
const paths=[], cues=[], beds=[]
let total=0
const linked=!process.env.SEPARATE_TAKES&&fs.existsSync('clips/transition.mp4')
const order=linked ? ['bridge','transition',...sequence.slice(3)] : sequence
for(const name of order){
 const clip='clips/'+name+'.mp4', stem='stems/'+name+'.f32'
 if(name==='mage'&&(!fs.existsSync(clip)||process.env.OMIT_MAGE))continue
 const {streams}=probe(clip)
 const v=streams.find(s=>s.codec_type==='video')
 const frames=Number(v.nb_frames)
 if(v.width!==width||v.height!==height||v.codec_name!=='h264'||v.avg_frame_rate!==fps+'/1'||v.pix_fmt!=='yuv420p'||!Number.isInteger(frames))throw Error('Expected 720p 30fps H.264 in '+clip)
 const cut=name+'-video.mp4'
 ffmpeg('-i',clip,'-map','0:v:0','-an','-c:v','copy','-video_track_timescale',30000,'tmp/'+cut)
 paths.push("file '"+cut+"'\nduration "+(frames/fps).toFixed(8))
 const count=frames*spf
 const pcm=fs.existsSync(stem)&&fs.statSync(stem).size===count*8 ? read(stem) : streams.some(s=>s.codec_type==='audio') ? decode(clip) : new Float32Array(count*2)
 beds.push(pcm.subarray(0,count*2))
 cues.push({name,frames,seconds:frames/fps,first:total,start:total/fps})
 total+=frames
}
const outline=cues.map(c=>c.name+' '+c.start.toFixed(3)+'-'+((c.first+c.frames)/fps).toFixed(3)).join('\n')
console.log(outline)
fs.writeFileSync('tmp/sequence.ffconcat','ffconcat version 1.0\n'+paths.join('\n')+'\n')
fs.writeFileSync('logs/sequence.json',JSON.stringify(cues,null,2))
const len=total*spf
const fx=new Float32Array(len*2)
for(const [i,clip] of cues.entries())fx.set(beds[i],clip.first*spf*2)
const music=new Float32Array(len*2), mix=new Float32Array(len*2)
const score=bank('arena')
// The arena music is 150 bpm with an exact 0.18s loop lead-in. Its antiphonal
// call-and-response bars accompany the duel. The return of the opening theme
// on the last downbeat coincides with the dragon's final hit.
const death=Math.round((cues.find(c=>c.name==='dragon').start+6.40)*sr)
const loopIn=Math.round(.18*sr), bar=Math.round(1.6*sr)
const drums=death-12*bar, finale=death-8*bar
const sections=[[0,0],[drums,24*bar],[finale,32*bar],[death,0]]
for(let part=0;part<sections.length;part++){
 const [at,source]=sections[part]
 const xfade=part===0?0:Math.round(sr*(part===3?.002:.042))
 const stop=sections[part+1]?.[0]??death+Math.round(.39*sr)
 for(let i=at-xfade;i<stop;i++){
   const j=(i-at+source+loopIn)*2, k=i*2
   const a=i<at?fade((i-at+xfade)/xfade):1
   const ending=part===3?fade((stop-i)/(.33*sr)):1
   music[k]=music[k]*(1-a)+score[j]*a*ending
   music[k+1]=music[k+1]*(1-a)+score[j+1]*a*ending
 }
}
const rise=1-Math.exp(-1/(sr*.010)),release=1-Math.exp(-1/(sr*.100))
let envelope=0
for(let i=0;i<len;i++){
 const k=2*i,l=fx[k],r=fx[k+1]
 const peak=(l*l+r*r)*.5
 envelope+=(peak-envelope)*(peak>envelope?rise:release)
 const reduction=1-.32*fade((Math.sqrt(envelope)-.065)/.20)
 const gain=reduction*.89*fade(i/(sr*.002))*(1+.15*fade((i-drums)/(.1*sr))*fade((finale-i)/(.1*sr)))
 const effectGain=i>death+Math.round(1.82*sr)?1.06:.92
 for(let c=0;c<2;c++){
   music[k+c]*=gain
   mix[k+c]=music[k+c]+fx[k+c]*effectGain
 }
}
console.log('SFX  ',level(fx))
console.log('Score',level(music))
console.log('Sum  ',level(mix))
limit(mix,.815)
console.log('Bus  ',level(mix))
save('tmp/score.f32',music)
save('tmp/mix.f32',mix)
const output=process.env.OUT||'emberfall.mp4'
ffmpeg('-f','concat','-safe',0,'-i','tmp/sequence.ffconcat','-f','f32le','-ar',sr,'-ac',2,'-i','tmp/mix.f32',
 '-map','0:v:0','-map','1:a:0','-c:v','copy','-c:a','aac','-b:a','224k','-threads:a',1,'-video_track_timescale',30000,'-movflags','+faststart',output)
const movie=probe(output)
if(+movie.streams[0].nb_frames!==total||Math.abs(+movie.format.duration-total/fps)>.002)throw Error('Duration mismatch')
console.log(output,total+'f',total/fps+'s',(movie.format.size/(1024*1024)).toFixed(2)+' MiB')
