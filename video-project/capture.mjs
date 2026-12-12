import {createRequire} from 'node:module'
const {chromium} = createRequire(new URL('../emberfall/package.json',import.meta.url))('playwright')
import {installCapture} from './browser.mjs'
import {shots,active,keys,saveData,width,height,sequence} from './timeline.mjs'
import fs from 'node:fs'
import {join} from 'node:path'
const base=process.env.BASE_URL||'http://127.0.0.1:3000/'
const stride=Number(process.env.STRIDE)||1
const dry=stride>1
const requested=process.argv.slice(2)
const names=requested.length?requested:['bridge','transition','lion','mage','duel','party','dragon']
if(names.some(n=>!shots[n]))throw new Error('Unknown clip')
const browser=await chromium.launch({
  headless:true,executablePath:process.env.CHROME_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
  args:['--disable-webgl','--disable-dev-shm-usage','--disable-background-timer-throttling','--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows','--autoplay-policy=no-user-gesture-required','--disable-gpu','--num-raster-threads=1',
    '--disable-accelerated-2d-canvas','--mute-audio']
})
const log=(name,message)=>console.log(new Date().toISOString().slice(11,19),name,message)
const frameName=f=>String(f).padStart(4,'0')+'.jpg'
async function capture(name){
  const o=shots[name]
  const save=saveData(o)
  const p=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,locale:'zh-CN'})
  const c=await p.context().newCDPSession(p)
  const errors=[]
  p.on('pageerror',e=>{errors.push(String(e.stack));console.error(e.stack)})
  p.on('response',r=>{if(r.status()>=400)errors.push('Failed: '+r.url())})
  const folder=(dry?'qa/':'raw/')+name
  fs.mkdirSync(folder,{recursive:true})
  await p.addInitScript(installCapture,{save,seed:o.seed})
  await p.goto(base)
  await p.waitForSelector('#loading',{state:'detached',timeout:25000})
  await p.keyboard.press('Control')
  await p.evaluate(async()=>{
    await document.fonts.ready
    const files=['hero/cutin','hero/victory','frost/cutin','frost/victory','thunder/cutin','thunder/victory']
    if(document.querySelector('#hud .status .identity b')?.textContent==='绯璃')files.push('astral/cutin','astral/victory')
    await Promise.all(files.map(async f=>{const im=new Image();im.src='./art/'+f+'.webp';await im.decode()}))
  })
  await p.waitForFunction(()=>window.reel.banks.has('events'))
  await p.evaluate(()=>window.reel.hold())
  const drive=(ks,ticks=2)=>p.evaluate(([ks,ticks])=>window.reel.drive(ks,ticks),[ks,ticks])
  const waitRoom=async()=>{
    let wait=0
    while(await p.evaluate(()=>!!document.querySelector('#loading'))){
      if(++wait>250)throw Error('Transfer did not complete')
      await p.waitForTimeout(20)
      if(wait%15===0)await drive([],1)
    }
    return wait
  }
  await drive([],6)
  if(o.tower||o.duel||o.trial){
    const menu=o.tower?'KeyM':o.duel?'KeyY':'KeyO'
    await drive([menu])
    const actions=o.tower?['tab:tower','tower-resume']:o.duel?['local:couch','duel:couch']:['local:couch','begin:couch']
    await p.evaluate(([ids,seed])=>{
      for(const id of ids){
        window.reel.seed(seed)
        window.reel.click(id)
      }
    },[actions,o.seed])
    await waitRoom()
    if(o.tower)await drive([],103)
    else await drive([],o.duel?116:110)
  }
  await p.evaluate(async()=>{await document.fonts.ready})
  log(name,await p.evaluate(()=>window.reel.state()))
  const states=[],times=[],timesSkipped=[]
  const start=performance.now()
  const total=Math.min(Number(process.env.FRAMES)||o.frames,o.frames)
  let zero=0
  for(let f=-10;f<total;f++){
    const t=performance.now()
    if(!f)zero=await p.evaluate(()=>window.reel.now())
    if((name==='choose'||name==='transition')&&f===36){
      const box=await p.locator('[data-do="select-hero:frost"]').boundingBox()
      await p.mouse.move(box.x+box.width*.5,box.y+box.height*.5)
    }
    const loading=await drive(keys(active(o,f),o))
    if(loading){
      const t0=await p.evaluate(()=>window.reel.now())
      await waitRoom();await drive([],2)
      const t1=await p.evaluate(()=>window.reel.now())
      timesSkipped.push({at:t1,amount:t1-t0})
    }
    if(f<0)continue
    // The first menu paint can precede the last portrait or skill icon on
    // a cold cache. Decode the actual UI images without advancing game time.
    if((name==='transition'||name==='choose')&&f===0){
      await p.evaluate(async()=>{
        await document.fonts.ready
        const icons=[...document.querySelectorAll('.hero-select img')]
        await Promise.all(icons.map(im=>im.decode()))
      })
    }
    if(f%stride===0||f===total-1){
      const {data}=await c.send('Page.captureScreenshot',{format:'jpeg',quality:97,fromSurface:true,optimizeForSpeed:true})
      fs.writeFileSync(join(folder,frameName(f)),Buffer.from(data,'base64'))
    }
    if(f%10===0||f===total-1){
      const state=await p.evaluate(()=>window.reel.state())
      states.push({f,...state})
      if(f%60===0)log(name,[f,state.char,state.loc,state.hp,state.mp,state.combo,state.boss,state.sfx,state.active,state.notices].join(' | '))
    }
    times.push(performance.now()-t)
  }
  const events=await p.evaluate(()=>window.reel.events)
  const out={name,source:base,n:total,zero,states,errors,events:events.map(e=>({...e,at:e.at-zero-timesSkipped.reduce((t,j)=>t+(e.at>=j.at-1e-5?j.amount:0),0)}))}
  fs.writeFileSync('logs/'+name+(dry?'-draft':'')+'.json',JSON.stringify(out,null,2))
  log(name,`${total}f in ${((performance.now()-start)/1000).toFixed(1)}s. ${events.length} sounds. ${errors.length} errors.`)
  if(errors.length)console.error(errors)
  await p.close()
  if(errors.length)throw Error(name+' capture failed')
}
try{for(const name of names)await capture(name)}finally{await browser.close()}
