import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
const port=Number(process.env.PORT||4173)
createServer(async(req,res)=>{
  const path=req.url.split('?')[0]
  const home=path==='/'||path==='/preview.html'
  if(!home&&!/^\/profile\/cards\/[\w-]+\.svg$/.test(path)) return res.writeHead(404).end()
  try {
    const bytes=await readFile(new URL('..'+(home?'/preview.html':path),import.meta.url))
    res.writeHead(200,{'Content-Type':home?'text/html; charset=utf-8':'image/svg+xml','Cache-Control':'no-store'}).end(bytes)
  } catch {res.writeHead(404).end()}
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port))
