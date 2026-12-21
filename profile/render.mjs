import fs from 'node:fs'
import {createHash} from 'node:crypto'
import sharp from 'sharp'
import subset from 'subset-font'
import * as icons from 'simple-icons'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const read = path => JSON.parse(fs.readFileSync(path))
const cfg = read('config.json')
const font = fs.readFileSync('JetBrainsMono-Bold.ttf')
const range = (n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const random = i => Math.abs(Math.sin(i*78.233+1)*43758.5453)%1
const esc = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const dateOf = d => new Date(d+'T00:00:00Z')
const day = 86400000
function sampleData(){
  const days = Array.from({length:365},(_,i)=>({
    date:new Date(Date.UTC(2025,0,1)+day*i).toISOString().slice(0,10),
    contributionCount:Math.max(0,Math.floor(random(i)*12)-4)
  }))
  const languages = Object.fromEntries(['Dart','JavaScript','Python','HTML','CSS','PHP'].map((k,i)=>[k,{size:[33,25,17,12,8,5][i]}]))
  return {commits:412,prs:26,issues:12,stars:70,repos:35,languages,calendar:{
    totalContributions:days.reduce((s,d)=>s+d.contributionCount,0),weeks:[{contributionDays:days}]}}
}
const cache = fs.existsSync('data/github.json') && read('data/github.json')
const sample = cache.username!==cfg.username
// A fresh clone may contain published cards but no ignored GraphQL cache.
const previous=sample && fs.existsSync('../README.md') ? fs.readFileSync('../README.md','utf8') : ''
const published=new Map()
if(previous.includes('href="https://github.com/'+cfg.username+'"')){
  for(const [,id,alt] of previous.matchAll(/src="profile\/cards\/(stats|languages|streak)-light\.svg" width="[^"]+" alt="([^"]+)"/g)){
    if(!alt.includes('Sample data') && ['light','dark'].every(t=>fs.existsSync('cards/'+id+'-'+t+'.svg')))
      published.set(id,alt.replaceAll('&amp;','&'))
  }
}
const data = sample?sampleData():cache
const days = data.calendar.weeks.flatMap(w=>w.contributionDays)
let current=[], best=[]
for (const d of days) {
  if (d.contributionCount) current.push(d)
  else if(d!==days.at(-1)) current=[]
  if(current.length>best.length) best=current.slice()
}
const fmt = list=>list.length?list[0].date+' – '+list.at(-1).date:'No active days'
const sorted=Object.entries(data.languages).sort((a,b)=>b[1].size-a[1].size)
const sum=arr=>arr.reduce((s,[,v])=>s+v.size,0)
const total=sum(sorted)
const langs=sorted.slice(0,6)
if(sorted.length>6) langs.splice(5,1,['Other',{size:sum(sorted.slice(5))}])
// Largest remainder allocation keeps the 100 cells and legend in agreement.
const shares=langs.map(([,v])=>total?v.size*100/total:0)
const counts=shares.map(Math.floor)
shares.map((x,i)=>[i,x-counts[i]]).sort((a,b)=>b[1]-a[1])
  .slice(0,100-counts.reduce((a,b)=>a+b,0)).forEach(([i])=>counts[i]++)
const cells=counts.flatMap((n,i)=>Array(n).fill(i))
const gridSize=cfg.portraitGrid
const photo=sharp(cfg.photo)
const {width,height}=await photo.metadata()
const [cx,cy,scale]=cfg.crop
const size=Math.floor(Math.min(width,height)*scale)
const pixels=await photo.extract({left:Math.floor(cx*width),top:Math.floor(cy*height),width:size,height:size})
  .resize(gridSize,gridSize).greyscale().raw().toBuffer()
const levels=[43,87,124,150,174,204]
const glyphs='ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 '.split('').map((letter,i)=>[letter,
  ['0e11111f111111','1e11111e11111e','0f10101010100f','1e11111111111e','1f10101e10101f','1f10101e101010','0f10101711110f','1111111f111111','1f04040404041f','0702020212120c','11121418141211','1010101010101f','111b1515111111','11191513111111','0e11111111110e','1e11111e101010','0e11111115120d','1e11111e141211','0f10100e01011e','1f040404040404','1111111111110e','11111111110a04','11111115151b11','11110a040a1111','11110a04040404','1f01020408101f','0e11131519110e','040c040404040e','0e11010204081f','1e01010e01011e','02060a121f0202','1f10101e01011e','0e10101e11110e','1f010204080808','0e11110e11110e','0e11110f01010e','00000000000000'][i].match(/../g).map(v=>parseInt(v,16))])
const alphabet=Object.fromEntries(glyphs)
const logos=Object.values(icons).filter(v=>v.slug)
function logo(name,x,y,n,color){
  const slug=({Java:'openjdk','C++':'cplusplus',Email:'gmail'})[name]??name.toLowerCase().replaceAll(' ','')
  const icon=logos.find(v=>v.slug===slug)
  const line=name==='LinkedIn'?'M4 9v12M4 4v1M10 21V9m0 6c0-8 10-8 10 0v6':'M9 6l-6 6 6 6m6-12 6 6-6 6'
  return `<g transform="translate(${x} ${y}) scale(${n/24})">${icon?`<path fill="${color}" d="${icon.path}"/>`:`<path d="${line}" fill="none" stroke="${color}" stroke-width="3"/>`}</g>`
}
const cards=[]
const animation=(type,i)=>` class="${type}" style="animation-delay:${i.toFixed(3)}s"`
const wrap=(body,i=0,type='pop')=>`<g${animation(type,i)}>${body}</g>`
const rect=(x,y,w,h,color,r=4,attrs='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${color}"${attrs}/>`
const sq=(x,y,n,color,i,type='pop')=>rect(x,y,n,n,color,Math.min(4,n*.19),i==null?'':animation(type,i))
const css=`
text{font-family:JB,monospace;font-weight:700}
@media all{
.pop,.flip,.drop,.shine,.trace,.branch{transform-box:fill-box;transform-origin:center;animation:pop 12s infinite both}
.snake{animation:snake 12s linear infinite}
.flip{animation-name:flip}.drop{animation-name:drop}.shine{animation-name:shine}
.trace{animation-name:trace}.branch{animation-name:branch;transform-origin:top}
}
@keyframes snake{0%,100%{opacity:0}2%,9%{opacity:1}16%{opacity:0}}
@keyframes pop{0%,87%,100%{opacity:0;transform:scale(.15)}3%{transform:scale(1.08)}5%,83%{opacity:1;transform:scale(1)}}
@keyframes flip{0%,87%,100%{opacity:0;transform:rotateY(90deg)}5%,83%{opacity:1;transform:rotateY(0)}}
@keyframes drop{0%,87%,100%{opacity:0;transform:translateY(-36px)}4%,83%{opacity:1;transform:translateY(0)}}
@keyframes shine{0%,86%,100%{opacity:0}3%,20%,30%,82%{opacity:1;filter:brightness(1)}25%{filter:brightness(1.7) drop-shadow(0 0 5px #65ceff)}}
@keyframes trace{0%,75%,100%{opacity:0}3%,70%{opacity:1}}
@keyframes branch{0%,87%,100%{transform:scaleY(0)}10%,83%{transform:scaleY(1)}}`
fs.mkdirSync('cards',{recursive:true})
for(const dark of [false,true]){
  const [bg,border,ink,muted,accent,...q]=(dark?
    '081522 1D354D EDF7FF A2BBD1 38BDF8 12263A 123D60 155B8C 168BD2 67D4FF':
    'EFF8FF CFE5F5 102A43 45647D 0077B6 E0EDF6 BAE2FA 75C6F2 168BD2 075985').split(' ').map(v=>'#'+v)
  const palette=[accent,'#8874E8','#16B69C','#F3AF45','#EC748B',muted]
  let letters=''
  function text(x,y,value,n=24,color=ink,anchor='start',max=Infinity){
    letters+=value
    return `<text x="${x}" y="${y}" font-size="${Math.min(n,max/(String(value).length*.602))}" fill="${color}" text-anchor="${anchor}">${esc(value)}</text>`
  }
  function title(value,w=1280,stats=false){
    return range(4,i=>sq(34+i%2*13,29+Math.floor(i/2)*13,10,q[i+1],i*.08))+
      text(72,51,value,27)+(stats&&sample?text(w-30,49,'Sample data',18,muted,'end'):'')
  }
  // Each phrase is clipped one monospace cell at a time. The first stays visible without CSS.
  function typing(lines,sign,size){
    const cycle=lines.length===3?13.5:11
    const slot=100/lines.length
    const hand=sign==='wave'
      ? ['00101000','10101010','10101010','11111110','01111101','01111111','00111110','00011100']
      : ['01000100','01000100','00101000','00101000','00111110','01111110','00111110','00011100']
    const icon=hand.map((row,y)=>[...row].map((v,x)=>v==='1'?sq(x*5,y*5,4.5,'#F4B740'):'').join('')).join('')
    return range(7,i=>sq(42+i*20,44,13,q[1+i%4],i*.11))+range(7,i=>sq(1104+i*20,44,13,q[1+(6-i)%4],i*.11))+
      lines.map((line,i)=>{
        const n=line.length, w=n*size*.6, x=640-w/2-(i?0:26)
        const delay=cycle*i/lines.length
        const anim=(key,timing='linear')=>`animation:${key}${i} ${cycle}s ${timing} ${delay}s infinite both`
        return `<style data-motion="1">
        @keyframes line${i}{0%,${slot-1}%{opacity:1}${slot}%,100%{opacity:0}}
        @keyframes type${i}{0%{width:0px}${slot*.62}%,100%{width:${w+1}px}}
        @keyframes caret${i}{0%{transform:translateX(0)}${slot*.62}%,100%{transform:translateX(${w}px)}}
        @keyframes wave${i}{0%,${slot*.61}%{opacity:0;transform:rotate(-16deg)}${slot*.69}%,${slot*.86}%{opacity:1;transform:rotate(15deg)}${slot*.78}%,100%{opacity:1;transform:rotate(-10deg)}}
        @keyframes blink{0%,100%{opacity:1}50%{opacity:0}}
        </style>
        <clipPath id="reveal${i}"><rect x="${x}" y="0" width="${w+1}" height="100" style="${anim('type','steps('+n+',end)')}"/></clipPath>
        <g opacity="${i?0:1}" style="${anim('line')};animation-fill-mode:forwards">
        <g clip-path="url(#reveal${i})">${text(x,62,line,size,accent)}</g>
        <g style="${anim('caret','steps('+n+',end)')}"><rect x="${x+3}" y="31" width="4" height="39" opacity="0" fill="${accent}" style="animation:blink .82s steps(1) infinite"/></g>
        ${i?'':`<g transform="translate(${x+w+17} 29)"><g style="transform-origin:20px 36px;${anim('wave')}">${icon}</g></g>`}
        </g>`
      }).join('')
  }
  // Follow occupied calendar cells in chronological columns, alternating vertical direction.
  function hunt(svg){
    const food=new Map()
    for(const [,sx,sy,color] of svg.matchAll(/<rect x="(\d+)" y="(\d+)" width="12" height="12" rx="[^"]+" fill="(#[0-9A-Fa-f]+)" class="pop"/g)){
      const x=+sx,y=+sy
      if(y<114||y>204||color===q[0])continue
      if(!food.has(x))food.set(x,[])
      food.get(x).push(y)
    }
    if(!food.size)return ''
    const route=[[36,159]]
    let x=36,y=159
    function walk(tx,ty){
      while(x!==tx||y!==ty){
        if(x!==tx)x+=15*Math.sign(tx-x)
        else y+=15*Math.sign(ty-y)
        route.push([x,y])
      }
    }
    for(const [col,ys] of food){
      const low=Math.min(...ys),high=Math.max(...ys)
      const [first,last]=Math.abs(y-low)<Math.abs(y-high)?[low,high]:[high,low]
      if(col-x>15)walk(col-15,first)
      walk(col,y)
      walk(col,first)
      walk(col,last)
    }
    const length=route.length
    const time=i=>(14+i*72/length).toFixed(3)
    const frames=route.map(([x,y],i)=>time(i)+'%{transform:translate('+x+'px,'+y+'px)}').join('')
    const eaten=new Set()
    const cover=route.map(([x,y],i)=>{
      const key=x+','+y
      if(!food.get(x)?.includes(y)||eaten.has(key))return ''
      eaten.add(key)
      return `<rect x="${x}" y="${y}" width="12" height="12" rx="2" fill="${q[0]}" opacity="0" style="animation:bite 12s linear ${(time(i)*.12).toFixed(3)}s infinite"/>`
    }).join('')
    const green=dark?'#50E3B7':'#008966'
    const body=range(8,i=>{
      const j=7-i
      return `<g opacity="0" style="animation:hunt 12s steps(1) ${(j*8.64/length).toFixed(3)}s infinite"><g opacity="${1-j*.094}">`+
        (j?sq(0,0,12,green):sq(-2,-2,16,green)+sq(7,0,3,bg)+sq(7,9,3,bg))+'</g></g>'
    })
    return `<g id="journey"><style data-motion="1">
      @keyframes hunt{0%,13.99%,86%,100%{opacity:0}14%,85.99%{opacity:1}${frames}}
      @keyframes bite{0%,6%{opacity:1}12%,100%{opacity:0}}
      </style>${cover}${body}</g>`
  }

  function save(id,svg){
    const path='cards/'+id+'-'+(dark?'dark':'light')
    svg=svg.replace(/[ \t]+$/gm,'').replace('@media(prefers-reduced-motion:no-preference)','@media all')
    if(id==='streak'){
      svg=svg.replace(/<g id="journey">[\s\S]*<\/g><\/svg>/,'</svg>')
      svg=svg.replace('</svg>',()=>hunt(svg)+'</svg>')
    }
    fs.writeFileSync(path+'.svg',svg)
    const still=svg.replace(/<style data-motion="1">[\s\S]*?<\/style>/g,'')
      .replace(/@media all[\s\S]*?<\/style>/,'</style>')
      .replace(/ style="[^"]*animation[^"]*"/g,'')
      .replace(/<g id="journey">[\s\S]*<\/g><\/svg>/,'</svg>')
    fs.writeFileSync(path+'-still.svg',still)
  }
  async function card(id,w,h,body,alt,url){
    if(published.has(id)){
      save(id,fs.readFileSync('cards/'+id+'-'+(dark?'dark':'light')+'.svg','utf8'))
      if(!dark) cards.push({id,alt:published.get(id),width:w===630?49:100})
      letters=''
      return
    }
    const bytes=await subset(font,[...new Set(letters)].join(''),{targetFormat:'woff2'})
    letters=''
    const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<style>@font-face{font-family:JB;font-weight:700;src:url(data:font/woff2;base64,${bytes.toString('base64')}) format('woff2')}${css}</style>
${rect(1,1,w-2,h-2,bg,22,` stroke="${border}" stroke-width="2"`)}
${body}</svg>\n`
    save(id,svg)
    if(!dark) cards.push({id,alt,url,width:w===1280?100:w===630?49:23})
  }
  const shades=(dark?'144369 196491 168AC3 30ABE2 61CBF8 9FE3FF D7F5FF':'063451 075985 0077B6 2399D2 67BEEB 9CDAFA D3EDFD').split(' ').map(s=>'#'+s)
  const pitch=360/gridSize
  // Cells on a diagonal share the same delay. Animate each wave once.
  const bands=Array.from({length:2*gridSize-1},()=>shades.map(()=>''))
  const side=+(pitch*.6).toFixed(3)
  pixels.forEach((v,i)=>{
    const x=i%gridSize,y=Math.floor(i/gridSize)
    const shade=levels.filter(limit=>v>=limit).length
    bands[x+y][shade]+='M'+(31+x*pitch)+' '+(31+y*pitch)+'h'+side+'v'+side+'h-'+side+'Z'
  })
  const portrait='<style data-motion="1">.ripple{animation:ripple 12s infinite both}@keyframes ripple{0%,87%,100%{opacity:0;transform:translate(-2px,-2px)}3%{transform:translate(.5px,.5px)}5%,83%{opacity:1;transform:translate(0,0)}}</style><g stroke-linejoin="round" stroke-width="'+(pitch*4/15)+'">'+bands.map((band,i)=>
    wrap(band.map((d,j)=>d?'<path fill="'+shades[j]+'" stroke="'+shades[j]+'" d="'+d+'"/>':'').join(''),i*.68/gridSize,'ripple')
  ).join('')+'</g>'
  function nameBadge(){
    const outline=range(24,i=>{
      const a=Math.PI*i/12, r=i%2?14:16.5
      return (i?'L':'M')+(r*Math.cos(a)).toFixed(2)+' '+(r*Math.sin(a)).toFixed(2)
    })
    return `<g transform="translate(1215 48)"><style data-motion="1">@keyframes tick{0%,7%,96%,100%{stroke-dashoffset:1}13%,90%{stroke-dashoffset:0}}</style>
      <path d="${outline}Z" fill="#1689EE" stroke="#1689EE" stroke-linejoin="round" stroke-width="2"/>
      <path d="M-7 0l5 5 9-10" fill="none" stroke="white" stroke-linecap="round" stroke-linejoin="round" stroke-width="3.6" pathLength="1" stroke-dasharray="1" style="animation:tick 12s ease infinite"/>
    </g>`
  }
  function projectIcon(key,index){
    const icons={
      wallet:['#087E72','M5 13l23-6v6M34 19v-2q0-4-4-4H9q-4 0-4 4v13q0 4 4 4h21q4 0 4-4v-2M36 20H26a4 4 0 0 0 0 8h10zM27 24h.5'],
      code:['#306AE2','M12 13l-8 8 8 8M28 13l8 8-8 8M24 7l-8 28'],
      link:['#BD5310','M17 13l4-4a8 8 0 0 1 11 11l-5 5a8 8 0 0 1-11 0M23 27l-4 4A8 8 0 0 1 8 20l5-5a8 8 0 0 1 11 0'],
      album:['#8050CA','M6 12v19q0 4 4 4h20M12 6h23v23H12zM12 25l8-8 7 7 4-4 4 4M28 12a2 2 0 1 0 .01 0']
    }
    const [color,path]=icons[key]??icons.code
    return `<g transform="translate(29 19)"><style data-motion="1">@keyframes drawLogo{0%,94%,100%{stroke-dashoffset:1}9%,85%{stroke-dashoffset:0}}</style>
      ${rect(0,0,46,46,color,12)}
      <path transform="translate(3 3)" d="${path}" fill="none" stroke="white" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.9" pathLength="1" stroke-dasharray="1" style="animation:drawLogo 12s ease ${index*.14}s infinite both"/>
    </g>`
  }
  function projectPrompt(){
    const cmd='ls ./projects/'
    const x=1010, step=14, distance=cmd.length*step
    return `<style data-motion="1">
      @keyframes revealCmd{0%,95%,100%{width:0}18%,86%{width:${distance}px}}
      @keyframes moveCaret{0%,95%,100%{transform:translateX(0)}18%,86%{transform:translateX(${distance}px)}}
      @keyframes flashCaret{50%{opacity:0}}
      </style>
      ${rect(946,15,300,52,q[0],10)}${text(971,49,'$',24,accent)}
      <clipPath id="command"><rect x="${x}" y="15" width="${distance}" height="52" style="animation:revealCmd 12s steps(${cmd.length}) infinite"/></clipPath>
      <g clip-path="url(#command)">${text(x,49,'ls',23,ink)}${text(x+3*step,49,cmd.slice(3),23,accent)}</g>
      <g style="animation:moveCaret 12s steps(${cmd.length}) infinite"><rect x="${x+2}" y="29" width="10" height="24" fill="${accent}" style="animation:flashCaret 1.1s steps(1) infinite"/></g>`
  }

  const name=cfg.name.toUpperCase().slice(0,8)
  const grid=range(49*11,i=>{
    const x=i%49,y=Math.floor(i/49),col=x-1
    const lit=col>=0&&col%6<5&&((alphabet[name[Math.floor(col/6)]]?.[y-2]||0)&(16>>(col%6)))
    return sq(450+x*16,83+y*16,13,q[Math.floor(random(i)**5*2.25)])+
      (lit?sq(450+x*16,83+y*16,13,accent,x*.028,'shine'):'')
  })
  await card('header',1280,420,portrait+grid+
    text(450,57,cfg.tagline,22,accent)+text(1187,57,cfg.fullName,24,ink,'end')+nameBadge()+
    text(450,319,cfg.role,33,ink,'start',780)+sq(452,353,15,accent,.5)+text(482,369,cfg.location,24,muted),
    cfg.fullName+' · '+cfg.role+' · '+cfg.location)
  await card('welcome',1280,102,typing(cfg.welcome,'wave',40),cfg.welcome.join(' · '))
  await card('goodbye',1280,102,typing(cfg.goodbye,'peace',32),cfg.goodbye.join(' · '))
  await card('about',1280,322,title('git log --graph')+text(1240,50,'@'+cfg.username,21,muted,'end')+
    wrap(rect(53,102,4,165,accent),0,'branch')+
    cfg.about.map(([msg,date],i)=>{
      const y=109+i*55
      const hash=createHash('sha256').update(msg).digest('hex').slice(0,7)
      return wrap(sq(44,y-17,22,bg)+sq(47,y-14,16,i?accent:q[4])+
        text(88,y,hash,23,accent)+(i?'':text(213,y,'(HEAD -> main)',22,accent))+
        text(i?213:420,y,msg,24,ink,'start',i?830:630)+text(1238,y,date,22,muted,'end'),.33*i)
    }).join(''),'About · '+cfg.about.map(a=>a.join(' — ')).join(' / '))
  await card('stack',1280,98+Math.ceil(cfg.stack.length/8)*152,title('Tech stack')+text(1240,50,'Languages / Frameworks / Tools',20,muted,'end')+
    cfg.stack.map((name,i)=>{
      const x=39+i%8*152,y=78+Math.floor(i/8)*152
      return wrap(rect(x,y,137,137,q[0],13)+logo(name,x+44,y+23,49,accent)+
        text(x+69,y+111,name,20,ink,'middle',126),i*.085,'flip')
    }).join(''),cfg.stack.join(', '))
  const metrics=[['Commits',data.commits],['PRs',data.prs],['Issues',data.issues],['Stars',data.stars],['Repos',data.repos]]
  const label=sample?'Sample data · ':''
  const max=Math.log1p(Math.max(1,...metrics.map(m=>m[1])))
  await card('stats',630,376,title('GitHub stats',630,true)+metrics.map(([key,val],i)=>{
    const x=83+i*116,n=Math.ceil(10*Math.log1p(val)/max)
    return range(n*3,j=>sq(x-28+j%3*20,293-Math.floor(j/3)*20,17,q[2+Math.floor(j/12)],j*.045+i*.07,'drop'))+
      text(x,294-n*20,val,26,ink,'middle',110)+text(x,347,key,20,muted,'middle')
  }).join(''),label+metrics.map(a=>a.join(' ')).join(', '))
  await card('languages',630,376,title('Languages',630,true)+
    range(100,i=>sq(35+i%10*26,86+Math.floor(i/10)*26,22,palette[cells[i]]??q[0],i*.015))+
    (total?langs.map(([key],i)=>{
      const y=119+i*40
      return sq(328,y-15,16,palette[i],i*.1)+text(357,y,key,21,ink,'start',178)+text(596,y,counts[i]+'%',21,muted,'end')
    }).join(''):text(325,208,'No language data',21,muted)),label+'Languages · '+langs.map(([k],i)=>k+' '+counts[i]+'%').join(', '))
  const offset=dateOf(days[0].date).getUTCDay()
  let months='',highlight=''
  const graph=days.map((d,i)=>{
    const index=i+offset,col=Math.floor(index/7),x=36+col*15,y=114+index%7*15
    const level=['NONE','FIRST_QUARTILE','SECOND_QUARTILE','THIRD_QUARTILE','FOURTH_QUARTILE'].indexOf(d.contributionLevel)
    if(d.date.endsWith('-01')&&col<51) months+=text(x,98,dateOf(d.date).toLocaleString('en-US',{month:'short',timeZone:'UTC'}),16,muted)
    const k=best.indexOf(d)
    if(k>=0) highlight+=sq(x,y,12,dark?'#cff5ff':'#043451',1.5+k/best.length*1.6,'trace')
    return sq(x,y,12,q[level<0?Math.min(4,d.contributionCount):level],i*.0035)
  }).join('')
  const rows=[['Contributions',data.calendar.totalContributions,days],['Current streak',current.length,current],['Longest streak',best.length,best]]
  await card('streak',1280,293,title('Contribution calendar',866,true)+months+graph+highlight+
    text(36,260,'Less',17,muted)+range(5,i=>sq(89+i*20,247,14,q[i]))+text(197,260,'More',17,muted)+
    sq(604,247,14,dark?'#cff5ff':'#043451')+text(632,260,'Longest streak',17,muted)+
    rect(867,29,2,235,border)+rows.map(([key,num,list],i)=>{
      const y=56+i*83
      return text(902,y,key,21,ink)+text(1245,y,num+(i?'d':''),27,accent,'end')+text(902,y+29,fmt(list),18,muted)
    }).join(''),label+rows.map(([key,num,list])=>key+' '+num+' '+fmt(list)).join(', '))
  await card('projects',1280,82,title('Selected projects')+projectPrompt(),'Selected projects')
  for(const [i,p] of cfg.projects.entries()){
    let lines=['']
    for(const word of p.description.split(' ')){
      if((lines.at(-1)+' '+word).length>40) lines.push('')
      lines[lines.length-1]=(lines.at(-1)+' '+word).trim()
    }
    let pos=62+p.language.length*13
    await card('project-'+i,630,234,projectIcon(p.icon,i)+text(90,52,p.name,27,ink,'start',455)+
      text(598,54,'↗',32,accent,'end')+
      lines.map((line,j)=>text(33,104+j*30,line,22,muted,'start',564)).join('')+
      sq(34,183,15,({Dart:'#00B4AB',HTML:'#E34C26',JavaScript:'#E6B800'})[p.language]??accent,.2)+text(60,198,p.language,20)+
      p.tags.map((tag,j)=>{
        const x=pos+18,w=tag.length*11+24
        pos=x+w
        return wrap(rect(x,172,w,36,q[0],6)+text(x+w/2,196,tag,18,accent,'middle'),.3+j*.2)
      }).join(''),p.name+' · '+p.description,p.url)
  }
  for(const [name,url] of Object.entries(cfg.links)){
    const x=(296-49-name.length*15)/2
    await card('link-'+name,296,94,wrap(logo(name,x,30,34,accent)+text(x+50,56,name,25),.2,'flip'),name,url)
  }
  await card('footer',1280,104,text(35,60,'$ git push origin main',23)+
    range(32,i=>sq(368+i*17,45,13,q[2+Math.floor(i/12)],i*.052))+
    wrap(text(1242,60,'Everything up-to-date',22,accent,'end'),1.9),'git push origin main · Everything up-to-date')
}
const js = [
  'const duyVinh = {',
  '  name: '+JSON.stringify(cfg.fullName)+',',
  '  location: '+JSON.stringify(cfg.country)+',',
  '',
  ...['interests','mindset'].flatMap(key=>['  '+key+': [',...cfg[key].map(s=>'    '+JSON.stringify(s)+','),'  ],','']),
  '  openTo: '+JSON.stringify(cfg.openTo).replaceAll('","','", "')+',',
  '  motto: '+JSON.stringify(cfg.motto)+',',
  '};'
].join('\n')
// Compact two-tone badges share a high-contrast palette across themes.
const badges=[]
for(const [name,url] of Object.entries(cfg.social)){
  const github=name==='GitHub'
  const label=name.toUpperCase()
  const value=github?cfg.username.toUpperCase():new URL(url).hostname.toUpperCase()
  const split=40+label.length*8
  const width=split+24+value.length*8
  const bytes=await subset(font,label+value,{targetFormat:'woff2'})
  const icon=github?logo('GitHub',10,7,16,'white'):
    '<path d="M15 10l-5 5 5 5m6-10 5 5-5 5m-1-12-4 14" stroke="white" stroke-width="2" fill="none"/>'
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="30" viewBox="0 0 ${width} 30">
<style>@font-face{font-family:JB;src:url(data:font/woff2;base64,${bytes.toString('base64')}) format('woff2');font-weight:700}text{font:700 12px JB,monospace;letter-spacing:.8px;fill:white}</style>
<rect width="${width}" height="30" fill="${github?'#101828':'#0E7490'}"/><rect width="${split}" height="30" fill="#555"/>
${icon}<text x="32" y="19.5">${esc(label)}</text><text x="${split+12}" y="19.5">${esc(value)}</text></svg>\n`
  const path='profile/cards/badge-'+name.toLowerCase()+'.svg'
  fs.writeFileSync('../'+path,svg)
  badges.push(`<a href="${esc(url)}"><img src="${path}" alt="${esc(name+' · '+value)}"></a>`)
}
const byId=id=>cards.find(c=>c.id===id)
function html(mode){
  function row(...ids){
    return '<p align="center">\n'+ids.map(id=>{
      const {width,alt,url}=byId(id)
      const path='profile/cards/'+id+'-'
      const img=`<img src="${path}${mode||'light'}.svg" width="${width}%" alt="${esc(alt)}">`
      const body=mode?img:`<picture><source media="(prefers-color-scheme: dark)" srcset="${path}dark.svg">${img}</picture>`
      return url?`<a href="${esc(url)}">${body}</a>`:body
    }).join('\n')+'\n</p>'
  }
  return [
    row('header'),row('welcome'),
    `<p align="center">${esc(cfg.bio)}</p>\n\n<p align="center">${badges.join(' ')}</p>`,
    row('projects'),row('project-0','project-1'),row('project-2','project-3'),
    mode?'<h2>About me</h2><pre><code>'+esc(js)+'</code></pre>':'## About me\n\n```javascript\n'+js+'\n```',
    row('about'),row('stack'),row('stats','languages'),
    mode?'<h2>Contribution Journey</h2>':'## Contribution Journey',row('streak'),
    `<p align="center"><strong>${esc(cfg.contact)}</strong><br>${esc(cfg.invitation)}</p>`,
    row(...Object.keys(cfg.links).map(k=>'link-'+k)),row('footer'),row('goodbye')
  ].join('\n\n')
}
fs.writeFileSync('../README.md',html()+'\n')
const preview=fs.readFileSync('preview.template.html','utf8')
  .replace('{{name}}',esc(cfg.fullName)).replace('{{user}}',esc(cfg.username))
  .replace('{{light}}',()=>html('light')).replace('{{dark}}',()=>html('dark'))
fs.writeFileSync('../preview.html',preview)
console.log(cards.length*4+badges.length+' SVGs · '+(published.size?'Reused published GitHub cards':sample?'Sample data':'GitHub data'))
