import {SaxesParser} from 'saxes'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const md=fs.readFileSync('README.md','utf8')
const paths=[...md.matchAll(/(?:src|srcset)="([^"]+.svg)"/g)].map(m=>m[1])
// README always loads the self-animated SVG. Still copies are for preview Stop only.
assert.doesNotMatch(md,/prefers-reduced-motion|-still\.svg/)
assert.equal(new Set(paths).size,38)
const animations=paths.filter(path=>!path.includes('/badge-'))
assert.equal(animations.length,36)
paths.push(...animations.map(path=>path.replace('.svg','-still.svg')))
assert.equal((md.match(/<img [^>]+alt="[^"]+"/g)||[]).length,20)
for(const path of paths){
  const svg=fs.readFileSync(path,'utf8')
  const parser=new SaxesParser({xmlns:true})
  parser.on('opentag',node=>{
    assert(!['script','image','foreignObject','a'].includes(node.local))
    if(node.local==='svg') assert.equal(node.uri,'http://www.w3.org/2000/svg')
  })
  parser.write(svg).close()
  assert.match(svg,/data:font\/woff2;base64,d09GM/)
  if(path.endsWith('-still.svg')||path.includes('/badge-'))assert.doesNotMatch(svg,/@keyframes|animation:/)
  else {
    assert.match(svg,/@keyframes/)
    assert.match(svg,/animation:[^;}]*infinite/)
    assert.doesNotMatch(svg,/prefers-reduced-motion/)
  }
  assert(!/NaN|undefined|Infinity/.test(svg))
}
console.log('Validated '+paths.length+' SVG files and README references')
for(const theme of ['light','dark']){
  const svg=id=>fs.readFileSync('profile/cards/'+id+'-'+theme+'.svg','utf8')
  for(const id of ['welcome','goodbye'])assert.match(svg(id),/@keyframes type0/)
  if(svg('streak').includes('id="journey"'))assert.match(svg('streak'),/@keyframes hunt/)
}
