import {SaxesParser} from 'saxes'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const md=fs.readFileSync('README.md','utf8')
const paths=[...md.matchAll(/(?:src|srcset)="([^"]+.svg)"/g)].map(m=>m[1])
assert.equal(new Set(paths).size,32)
assert.equal((md.match(/<img [^>]+alt="[^"]+"/g)||[]).length,16)
for(const path of paths){
  const svg=fs.readFileSync(path,'utf8')
  const parser=new SaxesParser({xmlns:true})
  parser.on('opentag',node=>{
    assert(!['script','image','foreignObject','a'].includes(node.local))
    if(node.local==='svg') assert.equal(node.uri,'http://www.w3.org/2000/svg')
  })
  parser.write(svg).close()
  assert.match(svg,/data:font\/woff2;base64,d09GM/)
  assert.match(svg,/prefers-reduced-motion:no-preference/)
  assert(!/NaN|undefined|Infinity/.test(svg))
}
console.log('Validated '+paths.length+' SVG files and README references')
