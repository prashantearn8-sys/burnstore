import worker from '../worker/index.js'
import assert from 'node:assert/strict'
const records=new Map()
const env={STORE_ADMIN_EMAIL:'owner@localhost',BUCKET:{
 async get(k){return records.get(k)},
 async put(k,v,{onlyIf}){const prev=records.get(k);if(prev?prev.etag!==onlyIf.etagMatches:!onlyIf.etagDoesNotMatch)return null
 records.set(k,{etag:crypto.randomUUID(),json:async()=>JSON.parse(v)});return true}
}}
async function call(path,body,user='customer',expected=200){
 const headers={'content-type':'application/json','oai-authenticated-user-id':user,'oai-authenticated-user-email':user+'@localhost'}
 const r=await worker.fetch(new Request('https://example.com/api/'+path,{headers,method:body?'POST':'GET',body:JSON.stringify(body)}),env)
 const v=await r.json()
 assert.equal(r.status,expected,JSON.stringify(v))
 return v
}
const data={payment:'cod',name:'Example Buyer',email:'demo@example.com',state:'Maharashtra',address:'12 Sample Street',city:'Mumbai',phone:'9000000000',pin:'400001',items:[{id:0,size:'XXL',qty:2,price:2}],requestId:crypto.randomUUID()}
const order=await call('checkout',data)
assert.equal((await call('orders'))[0].total,1998)
assert.equal((await call('checkout',data)).id,order.id)
assert.equal((await call('store')).stock[0].XXL,1)
await call('checkout',{...data,requestId:crypto.randomUUID()},'customer',409)
await call('checkout',{...data,items:[{id:1,size:'XXL',qty:1}]},'customer',400)
assert.deepEqual(await call('orders',undefined,'user2'),[])
await call('orders?manage',undefined,'user2',403)
await call('orders',undefined,'',401)
await call('manage',{id:order.id,status:'Packed'},'customer',403)
await call('manage',{id:order.id,status:'Delivered'},'owner',409)
for(const status of ['Packed','Shipped','Delivered'])await call('manage',{id:order.id,status},'owner')
assert.equal((await call('orders'))[0].paid,true)
const notebook=await call('checkout',{...data,items:[{id:1,size:'One size',qty:1}],payment:'online',requestId:crypto.randomUUID()})
assert.equal((await call('orders'))[0].total,418)
await call('manage',{id:notebook.id,status:'Cancelled'},'owner')
assert.equal((await call('store')).stock[1]['One size'],35)
for(const path of ['/','/style.css','/app.js','/images/hero.webp','/images/grit.png','/images/logo.webp','/anton.ttf','/sound.js',...Array.from({length:8},(_,i)=>'/images/p'+i+'.webp')]){
 const res=await worker.fetch(new Request('https://example.com'+path),env)
 assert.equal(res.status,200);assert.ok((await res.arrayBuffer()).byteLength>500)
}
console.log('Store assets, pricing, permissions, stock, duplicate prevention, demo payments, order lifecycle and cancellation passed.')
