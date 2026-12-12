// Clock and event tap for the isolated recording page. The game itself
// runs unmodified, including Phaser, its HUD and the combat simulation.
export function installCapture({save,seed}) {
  localStorage.setItem('emberfall.save.v1',JSON.stringify(save))
  const perf=performance.now.bind(performance)
  const realDate=Date.now.bind(Date)
  const nativeFrame=requestAnimationFrame.bind(window)
  const nativeCancel=cancelAnimationFrame.bind(window)
  const timer=window.setTimeout.bind(window)
  const clear=window.clearTimeout.bind(window)
  let paused=false, virtualNow=0, nextId=1e7
  const jobs=new Map(), rafs=new Map(), names=new WeakMap(), anims=new WeakMap()
  const events=[], up=new Set()
  let virtualStart=0, animStart=0
  Object.defineProperty(performance,'now',{value:()=>paused?virtualNow:perf()})
  Date.now=()=>paused?Math.round(virtualNow+virtualStart):realDate()
  function seeded(){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return seed/4294967296
  }
  Math.random=seeded
  const rAF=cb=>{
    const id=++nextId
    const task={cb}
    rafs.set(id,task)
    if(!paused)task.live=nativeFrame(t=>{
      if(paused||!rafs.delete(id))return
      virtualNow=t
      cb(t)
    })
    return id
  }
  window.requestAnimationFrame=rAF
  window.cancelAnimationFrame=id=>{
    const task=rafs.get(id)
    if(task?.live)nativeCancel(task.live)
    rafs.delete(id)
  }
  window.setTimeout=(cb,delay=0,...args)=>{
    if(!paused||typeof cb!=='function')return timer(cb,delay,...args)
    const id=++nextId
    jobs.set(id,{cb,args,at:virtualNow+delay})
    return id
  }
  window.clearTimeout=id=>{
    if(jobs.has(id))jobs.delete(id)
    else clear(id)
  }
  function syncAnimations(){
    for(const a of document.getAnimations()){
      const end=a.effect?.getComputedTiming()?.endTime??Infinity
      if(!anims.has(a)){
        const origin=virtualNow-(a.currentTime??0)
        anims.set(a,origin)
        a.pause()
      }
      const current=virtualNow-anims.get(a)
      if(current>=end){
        if(a.playState!=='finished'){
          a.currentTime=end
          try{a.finish()}catch{}
        }
      }else a.currentTime=Math.max(0,current)
    }
  }
  function hold(){
    if(paused)return
    paused=true
    virtualStart=realDate()-virtualNow
    animStart=virtualNow
    for(const task of rafs.values())if(task.live)nativeCancel(task.live)
    syncAnimations()
  }
  function tick(){
    virtualNow+=1000/60+1e-7
    for(const [id,j] of jobs)if(j.at<=virtualNow){
      jobs.delete(id)
      j.cb(...j.args)
    }
    const due=[...rafs.entries()]
    for(const [id,task] of due)if(rafs.delete(id))task.cb(virtualNow)
    syncAnimations()
  }
  const connect=AudioNode.prototype.connect
  const edges=new WeakMap()
  AudioNode.prototype.connect=function(dest,...args){
    edges.set(this,dest)
    return connect.call(this,dest,...args)
  }
  const readBody=Response.prototype.arrayBuffer
  Response.prototype.arrayBuffer=async function(...args){
    const buf=await readBody.call(this,...args)
    if(this.url.includes('.mp3'))names.set(buf,this.url.split('/').pop().split('.')[0])
    return buf
  }
  const decode=BaseAudioContext.prototype.decodeAudioData
  const banks=new Set()
  BaseAudioContext.prototype.decodeAudioData=async function(bytes,...args) {
    const name=names.get(bytes)
    const decoded=await decode.call(this,bytes,...args)
    if(name){names.set(decoded,name);banks.add(name)}
    return decoded
  }
  const original=Object.getOwnPropertyDescriptor(BaseAudioContext.prototype,'currentTime')
  const start=AudioBufferSourceNode.prototype.start
  Object.defineProperty(BaseAudioContext.prototype,'currentTime',{get(){return paused?(virtualNow-animStart)/1000+100:original.get.call(this)}})
  AudioBufferSourceNode.prototype.start=function(when,offset,duration) {
    if(!paused||!duration||this.loop) return start.call(this,when,offset,duration)
    const gain=edges.get(this),panner=edges.get(gain),rate=this.playbackRate.value
    const bank=names.get(this.buffer)??this.buffer.duration
    events.push({at:(virtualNow-animStart)/1000,bank,offset,duration,rate,gain:gain?.gain?.value??1,pan:panner?.pan?.value??0})
    setTimeout(()=>this.onended?.call(this,new Event('ended')),duration*1000/rate)
  }
  function key(code,down=true){
    const event=new KeyboardEvent(down?'keydown':'keyup',{key:code.replace('Key','').toLowerCase(),code,bubbles:true,cancelable:true})
    window.dispatchEvent(event)
  }
  function click(id) {
    const selector='[data-do="'+id+'"]'
    const element=document.querySelector(selector)
    if(!element||element.disabled) throw Error('Control unavailable: '+id+' '+[...document.querySelectorAll('[data-do]')].map(el=>el.getAttribute('data-do')).join(' '))
    element.click()
  }
  function drive(keys,ticks=2){
    for(const k of up)if(!keys.includes(k)){
      key(k,false)
      up.delete(k)
    }
    for(const k of keys)if(!up.has(k)) {
      if(k[0]==='!')click(k.slice(1))
      else{key(k);up.add(k)}
    }
    for(let i=0;i<ticks;i++)tick()
    return !!document.querySelector('#loading')
  }
  const txt=id=>document.querySelector(id)?.textContent
  const state=()=>({
    time:(virtualNow-animStart)/1000,
    loading:!!document.querySelector('#loading'),
    char:txt('.identity b'),loc:txt('#location'),hp:txt('#hp-value'),mp:txt('#mp-value'),
    combo:txt('#combo-count'),boss:txt('#boss-health'),banner:document.querySelector('#banner:not([hidden]) b')?.textContent??null,
    overlay:document.querySelector('#overlay:not([hidden])')?.innerText?.slice(0,90)??'',
    notices:txt('#notices'),sfx:events.length,queued:rafs.size,banks:[...banks],active:document.getAnimations().length,
    timeleft:txt('#round-time'),task:txt('#task-count'),
  })
  window.reel={hold,tick,drive,events,state,click,key,banks,now:()=>((virtualNow-animStart)/1000),seed:v=>seed=v>>>0}
}
