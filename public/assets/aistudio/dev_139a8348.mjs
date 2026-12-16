import http from 'node:http'
import fs from 'node:fs'
import './assemble.mjs'
import {Readable} from 'node:stream'
const worker=(await import('../worker/index.js')).default
const keyfile=key=>'.state/'+encodeURIComponent(key)
fs.mkdirSync('.state',{recursive:true})
const bucket={
 async get(key){let f=keyfile(key);if(!fs.existsSync(f))return null
 const body=fs.readFileSync(f,'utf8');return {json:async()=>JSON.parse(body),etag:String(fs.statSync(f).mtimeMs)}},
 async put(key,body,opt){let obj=await this.get(key)
 if(obj?obj.etag!==opt.onlyIf.etagMatches:!opt.onlyIf.etagDoesNotMatch)return null
 fs.writeFileSync(keyfile(key),body);return true}
}
http.createServer(async(req,res)=>{
 try{
 const headers={...req.headers,'oai-authenticated-user-id':'preview','oai-authenticated-user-email':'owner@localhost'}
 const request=new Request('http://'+req.headers.host+req.url,{method:req.method,headers,body:req.method==='POST'?Readable.toWeb(req):undefined,duplex:'half'})
 let r=await worker.fetch(request,{BUCKET:bucket,STORE_ADMIN_EMAIL:'owner@localhost'})
 res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()))
 }catch(e){console.error(e);res.writeHead(500);res.end()}
}).listen(Number(process.argv[process.argv.indexOf('--port')+1])||4173,'0.0.0.0',()=>console.log('Burnstore preview running'))
