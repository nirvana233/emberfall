import fs from 'node:fs'
import {createRequire} from 'node:module'
const sharp = createRequire(new URL('../emberfall/package.json',import.meta.url))('sharp')
import {shots} from './timeline.mjs'
sharp.concurrency(1)
for(const name of process.argv.slice(2)){
 const dir=(process.env.QA?'qa/':'raw/')+name
 const files=fs.readdirSync(dir).filter(f=>f.endsWith('.jpg')&&(!process.env.STRIDE || (+f.slice(0,-4))%Number(process.env.STRIDE)===0 || (+f.slice(0,-4))===shots[name].frames-1)).sort()
 const frames=process.env.PICKS?process.env.PICKS.split(',').map(Number):Array.from({length:16},(_,i)=>Math.round((files.length-1)*i/15))
 const w=350,h=197,c=4
 const layers=[]
 for(const [i,f] of frames.entries()){
   const path=dir+'/'+files[f]
   const input=await sharp(path).resize(w,h,{fit:'fill'}).png().toBuffer()
   layers.push({input,left:i%c*w,top:Math.floor(i/c)*h})
 }
 const create={width:c*w,height:h*Math.ceil(frames.length/c),channels:3,background:'#192230'}
 await sharp({create}).composite(layers).jpeg({quality:94}).toFile('shots/'+name+'-sheet.jpg')
 const uniq=new Set(files.map(f=>fs.statSync(dir+'/'+f).size))
 console.log(name,files.length,uniq.size,frames.join(' '))
}
