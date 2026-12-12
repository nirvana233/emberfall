import {sequence,fps} from './timeline.mjs'
import {sr,ffmpeg,probe,save,level,effects} from './audio.mjs'
import fs from 'node:fs'
const want=process.argv.slice(2)
const names=want.length?want:[...sequence,'transition'].filter(k=>fs.existsSync('logs/'+k+'.json'))
for(const name of names){
 const log=JSON.parse(fs.readFileSync('logs/'+name+'.json'))
 if(log.errors.length)throw Error(log.errors.join(', '))
 const {n,events}=log
 const wav=effects(log)
 const path='stems/'+name+'.f32'
 save(path,wav)
 const out='clips/'+name+'.mp4'
 const footage='raw/'+name+'/%04d.jpg'
 const scale='sidedata=mode=delete:type=ICC_PROFILE,scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p,setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709'
 const filter=scale+(name==='dragon'?',fade=t=out:s='+(n-21)+':n=20':'')
 console.log(name,n+'f',events.length+' cues',level(wav))
 if(process.env.AUDIO_ONLY)continue
 ffmpeg('-framerate',fps,'-start_number',0,'-i',footage,'-f','f32le','-ar',sr,'-ac',2,'-i',path,
    '-t',n/fps,'-vf',filter,
    '-c:v','libx264','-threads:v',2,'-x264-params','lookahead-threads=1','-crf',16,'-preset','medium','-r',fps,'-pix_fmt','yuv420p',
    '-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-video_track_timescale',30000,
    '-c:a','aac','-threads:a',1,'-b:a','192k','-movflags','+faststart',out)
 const measured=probe(out)
 const v=measured.streams[0]
 if(+v.nb_frames!==n||v.avg_frame_rate!=='30/1')throw Error('Length mismatch in '+out)
 console.log(new Date().toISOString().slice(11,19),out,n/fps+'s',Math.round(+measured.format.size/1024)+' KiB')
}
