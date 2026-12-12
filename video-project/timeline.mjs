// Times are output frames. All gameplay runs at 60 native simulation ticks/sec.
export const fps=30, width=1280,height=720
export const sequence=['bridge','choose','reef','lion','mage','duel','party','dragon']
export const shots={
 bridge:{frames:168,style:'wind',mode:2,level:4,seed:633,take:[[-7,'R',28],[14,'x',56],[53,'a'],[70,'s'],[86,'d'],[120,'f']]},
 choose:{frames:72,style:'wind',area:1,realm:'sea',level:9,mode:2,seed:139,take:[[0,'n'],[55,'!select-hero:frost']]},
 reef:{frames:168,style:'frost',realm:'sea',area:1,mode:2,level:9,seed:139,take:[[-6,'R',25],[4,'s'],[20,'d'],[49,'f'],[74,'z'],[91,'a'],[101,'x',8],[111,'h']]},
 lion:{frames:192,style:'thunder',mode:0,level:15,seed:287,tower:8,take:[[-4,'R',23],[3,'g'],[18,'s'],[37,'x',30],[63,'z'],[79,'d'],[112,'f'],[134,'h']]},
 mage:{frames:192,style:'astral',mode:2,level:12,seed:27,area:3,take:[[-4,'R',16],[0,'x',29],[24,'g'],[43,'s'],[56,'R',28],[60,'d'],[85,'L',11],[86,'z'],[97,'a'],[110,'f'],[136,'h']]},
 duel:{frames:216,style:'thunder',duel:'wind',seed:963,take:[[0,'R',26],[20,'s'],[42,'x',31],[72,'a'],[89,'f'],[110,'g'],[130,'d'],[155,'s'],[169,'x',28],[185,'d'],[209,'x',7],[2,'2L',27],[13,'2g'],[40,'2x',40],[50,'2s'],[96,'2z'],[111,'2f'],[134,'2d'],[167,'2a'],[174,'2x',18],[195,'2z'],[205,'2x',11]]},
 party:{frames:144,style:'wind',trial:'frost',seed:165,take:[[-5,'R',20],[6,'g'],[24,'s'],[45,'a'],[62,'x',15],[80,'d'],[106,'R',31],[109,'z'],[132,'f'],[153,'x',33],[-4,'2R',25],[10,'2s'],[29,'2d'],[60,'2g'],[82,'2R',35],[86,'2z'],[110,'2f'],[128,'2a'],[137,'2x',22],[164,'2s']]},
 dragon:{frames:336,style:'wind',area:4,realm:'sea',mode:0,level:30,seed:36,tier:4,plus:6,skill:5,take:[[-6,'R',43],[0,'g'],[30,'z'],[40,'s'],[57,'x',30],[79,'d'],[107,'f'],[127,'a'],[141,'x',12],[153,'h']]},
}
// Optional single, continuous take starts in the character selector.
shots.transition={
 ...shots.choose,frames:shots.choose.frames+shots.reef.frames,
 take:[...shots.choose.take,...shots.reef.take.map(([f,...rest])=>[f+shots.choose.frames,...rest])]
}
if(process.env.GROVE)shots.grove={...shots.mage,level:7,seed:62,area:1}
export function saveData(o) {
 const {level=6,mode=0,style,realm='sky',seed,area=0,tier=1,plus=0,skill=1}=o
 const base={
   version:1,style,level,xp:0,gold:level*120+260,hp:5,mp:4,points:0,
   items:['weapon','armor','boots','charm'].map((slot,i)=>({slot,id:i+1,tier,plus})),
   nextId:5,equipped:{weapon:1,armor:2,boots:3,charm:4},skills:{rise:skill,rush:skill,spin:skill,slam:skill,wave:skill,ultimate:skill},
   highest:[4,4,4],sea:[4,4,4],best:[0,0,0],seaBest:[0,0,0],claimed:[],
   stats:{kills:0,combo:0,dodges:0,victories:0,upgrades:0,casts:0},
   inTown:false,settings:{master:.88,music:0,sfx:.85,muted:false,shake:true,flashes:true,numbers:true,controls:'classic',touch:false},
   run:{realm,mode,area,wave:0,phase:'ready',hp:0,mp:0,charge:style==='thunder'?3:0,rage:100,ticks:0,kills:0,combo:0,damage:0,taken:0,revives:0,gold:0,xp:0,gearCount:0,dodges:0,seed,claimed:[]}
 }
 if(o.tower){
   const picked=['sun','moon','comet','flame','bell','aegis','lens','sun','vial','crown','flame'].slice(0,o.tower)
   base.tower={best:o.tower,time:0,wins:0,checkpoint:{
     style,seed,picked,completed:o.tower,life:1,mana:1,rage:100,charge:3,stock:{hp:4,mp:3},ticks:0,kills:0,damage:0,taken:0,combo:0,dodges:0,gold:0,xp:0
   }}
 }
 return base
}
export function active(o,frame){
  return o.take.filter(([t,key,len=1])=>frame>=t&&frame<t+len).map(a=>a[1])
}
export function keys(list,o) {
  const classic={U:'ArrowUp',D:'ArrowDown',L:'ArrowLeft',R:'ArrowRight',x:'KeyX',c:'KeyC',z:'Space',a:'KeyA',s:'KeyS',d:'KeyD',f:'KeyF',g:'KeyG',h:'KeyH',n:'KeyN',m:'KeyM',y:'KeyY',o:'KeyO'}
  const couch={U:'KeyW',D:'KeyS',L:'KeyA',R:'KeyD',x:'KeyJ',c:'KeyK',z:'KeyL',a:'KeyQ',s:'KeyE',d:'KeyR',f:'KeyF',g:'KeyU',h:'KeyI'}
  const ally={U:'ArrowUp',D:'ArrowDown',L:'ArrowLeft',R:'ArrowRight',x:'Numpad1',c:'Numpad2',z:'Numpad3',a:'Numpad4',s:'Numpad5',d:'Numpad6',f:'Numpad7',g:'Numpad8',h:'Numpad9'}
  return list.map(key=>key[0]==='!'?key:key[0]==='2'?ally[key[1]]:o.duel||o.trial?couch[key]:classic[key])
}
