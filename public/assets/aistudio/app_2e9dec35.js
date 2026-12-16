import {products,categories,shipping} from './catalog.js'
import {toggle} from './sound.js'
const $=q=>document.querySelector(q),panel=$('#panel'),dialog=$('dialog'),toast=$('#toast')
const money=n=>'₹'+n.toLocaleString('en-IN')
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const icon=id=>`<svg aria-hidden="true"><use href="#${id}"/></svg>`
const pic=id=>`<img src="/images/p${id}.webp" alt="${products[id].color} ${products[id].name}">`
const btn=(act,text,cls='link',args='')=>`<button type="button" class="${cls}" data-act="${act}" ${args}>${text}</button>`
const read=k=>JSON.parse(localStorage.getItem('burn'+k)||'[]')
let bag=read('bag'),saved=read('saved'),cat=0,store={stock:products.map(p=>p.variants)},current,choice,screen,timeout,checking=false
let checkoutId
function notify(text){
 clearTimeout(timeout)
 ;(dialog.open?panel:document.body).append(toast)
 toast.textContent=text;timeout=setTimeout(()=>toast.textContent='',4100)
}
async function api(path,body){
 const r=await fetch('/api/'+path,body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})
 const data=await r.json()
 if(!r.ok)throw Error(data.error||'Please try again.')
 return data
}
function sync(){
 localStorage.setItem('burnbag',JSON.stringify(bag));localStorage.setItem('burnsaved',JSON.stringify(saved))
 $('#count').textContent=bag.reduce((s,b)=>s+b.qty,0)
 $('#saved').hidden=!saved.length
 document.querySelectorAll('[data-act="save"]').forEach(el=>el.setAttribute('aria-pressed',saved.includes(+el.dataset.id)))
}
function open(title,html,key){
 screen=key
 panel.innerHTML=`<div class="top between"><h2 id="title">${title}</h2>${btn('close',icon('close'),'icon','aria-label="Close"')}</div>`+html
 if(!dialog.open)dialog.showModal()
 dialog.scrollTop=0
}
const tape=['Desi Hip-Hop','Limited Drops','Free shipping on ₹999+','Made in India','No restocks']
$('#ticker').innerHTML=Array.from({length:2},(_,i)=>`<div class="tape" aria-hidden="${!!i}">${tape.map(t=>icon('star')+t).join('')}</div>`).join('')
const fav=id=>btn('save',icon('heart'),'icon fav',`data-id="${id}" aria-label="Save ${products[id].name}" aria-pressed="${saved.includes(id)}"`)
function render(){
 $('#filters').innerHTML=categories.map((c,i)=>`<button data-cat="${i}" aria-pressed="${cat===i}">${c}</button>`).join('')
 $('#grid').innerHTML=products.filter(p=>!cat||p.cat===cat).map(p=>`<article class="card">
 <button class="cardMain" data-act="product" data-id="${p.id}">
 <span class="photo">${pic(p.id)}${Object.values(store.stock[p.id]).some(Boolean)?'<span class="quick icon">'+icon('plus')+'</span>':'<span class="sold">SOLD OUT</span>'}</span>
 <span class="cardTitle">${p.name}</span><span class="price">${money(p.price)}</span></button>${fav(p.id)}</article>`).join('')
}
async function refresh(){
 store=await api('store')
 $('#manage').hidden=!store.admin
 render()
}
function product(id){
 const p=products[id],shirt=p.cat===1
 current=p;choice=shirt?null:'One size'
 open('Drop 001',`<div class="photo">${pic(id)}${fav(id)}</div><h3>${p.name}</h3><div class="price">${money(p.price)}<small>${p.color}</small></div>
 <p>${p.desc}</p>
 ${shirt?`<div class="between"><strong>Select size</strong>${btn('guide','Size guide')}</div>
 <div id="guide" hidden><table><tr><th>Size</th><th>S</th><th>M</th><th>L</th><th>XL</th><th>XXL</th></tr>
 <tr><td>Chest (in)</td><td>40</td><td>42</td><td>44</td><td>46</td><td>48</td></tr>
 <tr><td>Length (in)</td><td>27</td><td>28</td><td>29</td><td>30</td><td>31</td></tr></table><p class="muted">Garment measurements. Compare with your favourite tee.</p></div>
 <div class="actions">${Object.keys(p.variants).map(s=>btn('size',s,'size',`aria-pressed="false" ${!store.stock[id][s]?'disabled':''}`)).join('')}</div>`:''}
 <p id="stock" class="muted"></p>
 ${btn('add','Add to bag '+icon('bag'),'cta')}
 <p class="muted">Free shipping on orders of ₹999 or more.</p>`,'product')
 setStock()
}
function setStock(){
 const n=choice?store.stock[current.id][choice]:Object.values(store.stock[current.id]).reduce((a,b)=>a+b,0)
 $('#stock').textContent=n?n+' left in this drop':'Sold out'
 $('[data-act=add]').disabled=!n
}
function add(){
 if(!choice)return notify('Choose your size first.')
 const id=current.id,item=bag.find(x=>x.id===id&&x.size===choice)
 if((item?.qty||0)>=Math.min(10,store.stock[id][choice]))return notify('You’ve reached the available quantity.')
 if(item)item.qty++
 else bag.push({id,size:choice,qty:1})
 checkoutId=null;sync();showBag()
}
const empty=text=>`<p>${text}</p><button class="cta" data-cat="0">Shop the drop</button>`
const list=arr=>arr.map(p=>`<div class="row">${pic(p.id)}<button style="text-align:left" class="grow" data-act="product" data-id="${p.id}"><strong>${p.name}</strong>${money(p.price)}</button>${screen==='wishlist'?btn('save',icon('close'),'icon',`data-id="${p.id}" aria-label="Remove from wishlist"`):''}</div>`).join('')
function wishlist(){
 screen='wishlist';open('Wishlist',saved.length?list(saved.map(id=>products[id])):empty('Tap the heart on a piece to save it here.'),'wishlist')
}
function search(){
 open('Search','<input id="query" aria-label="Search products" placeholder="Try tees, notebooks or caps…" type="search"><div id="results"></div>','search')
 const q=$('#query')
 q.focus()
 q.oninput=()=>{
 const words=q.value.toLowerCase().trim().split(/\s+/)
 const result=products.filter(p=>words.every(w=>[p.name,p.desc,p.color,categories[p.cat]].join(' ').toLowerCase().replaceAll('-','').includes(w.replaceAll('-','').replace(/s$/,''))))
 $('#results').innerHTML=list(result)||'<p>No matches. Try a different search.</p>'
 }
 q.oninput()
}
function summary(){
 const sub=bag.reduce((s,l)=>s+l.qty*products[l.id].price,0),fee=shipping(sub)
 return `<div class="summary"><div class="between">Subtotal <span>${money(sub)}</span></div><div class="between">Shipping <span>${fee?money(fee):'Free'}</span></div><div class="between total">Total <span>${money(sub+fee)}</span></div></div>`
}
function showBag(){
 const rows=bag.map(({id,size,qty},i)=>`<div class="row">${pic(id)}<div class="grow"><strong>${products[id].name}</strong>
 <small>${esc(size)} · ${money(products[id].price*qty)}</small><div class="between"><div class="step">
 ${btn('less','−','',`aria-label="Decrease quantity" data-id="${i}"`)}${qty}${btn('more','+','',`aria-label="Increase quantity" data-id="${i}" ${qty>=Math.min(10,store.stock[id][size])?'disabled':''}`)}
 </div>${btn('remove','Remove','link',`data-id="${i}"`)}</div>${qty>store.stock[id][size]?'<p>Only '+store.stock[id][size]+' available</p>':''}</div></div>`).join('')
 open('Your bag',(bag.length?rows+summary()+btn('checkout','Checkout','cta')+'<p>'+btn('close','Continue shopping')+'</p>':empty('Your bag is empty.'))+'<p>'+btn('orders','My orders')+'</p>','bag')
}
function checkout(){
 if(store.signedIn===false)return open('Sign in','<a href="/signin-with-chatgpt?return_to=/" target="_top">Sign in with ChatGPT to order</a>')
 if(!store.mode)return notify('Order service unavailable. Refresh to retry.')
 const demo=store.mode==='demo'
 checkoutId??=crypto.randomUUID()
 const field=(key,title,val,extra='')=>`<label>${title}<input name="${key}" required maxlength="90" value="${demo?val:''}" ${extra}></label>`
 open('Checkout',`${btn('bag','Edit bag')}<form id="checkout">
 ${demo?'<p class="notice"><b>Demo checkout</b><br>Use the sample details. No payment or shipment will be made.</p>':store.mode==='test'?'<p>Test payments only</p>':''}
 <h3>Delivery in India</h3>${field('name','Full name','Demo Customer','minlength="2"')}${field('email','Email','demo@example.com','type="email"')}
 ${field('phone','Mobile number','9000000000','type="tel" pattern="[6-9][0-9]{9}" placeholder="10 digits"')}
 ${field('address','Street address','12 Sample Street','minlength="5"')}
 <div class="line">${field('city','City','Mumbai')}${field('state','State','Maharashtra')}</div>
 ${field('pin','PIN code','400001','inputmode="numeric" pattern="[1-9][0-9]{5}"')}
 <h3>Payment</h3>
 ${demo||store.online?'<label><input type="radio" checked name="payment" value="online"> UPI or card '+(demo?'(simulated)':'via Razorpay')+'</label>':''}
 <label><input type="radio" name="payment" value="cod" ${!demo&&!store.online?'checked':''}> Cash on delivery</label>
 ${summary()}<button class="cta" type="submit">${demo?'Place demo order':'Place order'}</button></form>`,'checkout')
 $('#checkout').onsubmit=async e=>{
  e.preventDefault()
  if(checking)return
  checking=true;const button=e.target.querySelector('[type=submit]');button.disabled=true
  try{
   const order=await api('checkout',{...Object.fromEntries(new FormData(e.target)),items:bag,requestId:checkoutId})
   bag=[];sync();checkoutId=null
   if(order.payUrl){location.assign(order.payUrl);return}
   open('Order received',`<h3>${order.id}</h3><p>${demo?'Demo order saved. No payment or shipment will be made.':'You can track your order here.'}</p>${btn('orders','My orders','cta')}${store.admin?btn('manage','Manage orders','cta'):''}`,'success')
  }catch(e){notify(e.message)}finally{checking=false;button.disabled=false;refresh().catch(()=>{})}
 }
}
const next={Confirmed:'Packed',Packed:'Shipped',Shipped:'Delivered'}
async function orders(manage=false){
 const all=await api('orders'+(manage?'?manage':''))
 const html=all.map(o=>{
 const c=o.customer
 const advance=s=>btn('update',s==='Cancelled'?'Cancel order':'Mark '+s.toLowerCase(),s==='Cancelled'?'plain':'mini',`data-order="${o.id}" data-status="${s}"`)
 return `<div class="order"><div class="between"><b>${o.id}</b><b>${o.status}</b></div>
 <small>${new Date(o.created).toLocaleDateString('en-IN',{dateStyle:'medium'})} · ${o.paid?'Paid':o.method==='cod'?'COD':'Unpaid'} · ${money(o.total)}</small>
 ${o.items.map(l=>`<div class="row">${pic(l.id)}<div><strong>${products[l.id].name}</strong>${esc(l.size)} × ${l.qty}</div></div>`).join('')}
 <p>${[c.name,c.address,c.city,c.state,c.pin].map(esc).join(', ')}<br>${esc(c.phone)} · ${esc(c.email)}</p>
 ${o.status==='Awaiting payment'?`<div class="actions">${!manage&&o.payUrl?`<a class="mini" href="${esc(o.payUrl)}">Pay now</a>`:''}${btn('verify','Check payment','plain',`data-order="${o.id}"`)}</div>`:''}
 ${manage&&next[o.status]?`<div class="actions">${advance(next[o.status])}${o.status!=='Shipped'&&(!o.paid||store.mode==='demo')?advance('Cancelled'):''}</div>`:''}
 </div>`
 }).join('')
 open(manage?'Manage orders':'My orders',(store.mode==='demo'?'<div class="notice">Demo orders only. Nothing will be shipped.</div>':'')+(html||empty('No orders yet.')),'orders')
 panel.dataset.manage=String(manage)
}
const story=()=>open('Our story',`<img src="/images/hero.webp" alt="Burnstore campaign"><h3>From the page to the pit</h3><p>A verse often starts on the back page of a notebook. A few months later, a room full of strangers knows every word.</p><p>Burnstore makes things for both ends of that journey. A spiral book that lies flat on a studio desk. A loose tee for the front row. A tote for digging through records.</p><p>Each drop is a short run for the Desi Hip-Hop community. When the last piece goes, the next design takes its place.</p><button class="cta" data-cat="0">Shop the drop</button>`)
const actions={
 close:()=>dialog.close(),product,search,wishlist,bag:showBag,checkout,add,story,orders:()=>orders(),manage:()=>orders(true),
 shipping:()=>open('Shipping & returns','<h3>India delivery</h3><p>Standard shipping is ₹69, or free when you spend ₹999 or more. Check packing and delivery progress in My orders.</p><h3>Returns</h3><p>Review the garment measurements before ordering. Size exchanges depend on availability.</p>'+(store.mode==='demo'?'<p class="notice">This shop is in demo mode. Shipping and returns are simulated.</p>':'')+btn('orders','My orders')),
 menu:()=>open('Menu','<div class="menu">'+$('nav').innerHTML+btn('orders','My orders')+(store.admin?btn('manage','Manage orders'):'')+'</div>'),
 guide:()=>$('#guide').hidden=!$('#guide').hidden,
 save:id=>{saved=saved.includes(id)?saved.filter(x=>x!==id):[...saved,id];sync();if(dialog.open&&screen==='wishlist')wishlist()},
 size:(_,b)=>{choice=b.textContent;document.querySelectorAll('.size').forEach(el=>el.setAttribute('aria-pressed',el===b));setStock()},
 sound:async()=>{const on=await toggle();$('#sound').setAttribute('aria-pressed',on);$('#soundText').textContent=on?'Sound on':'Sound off'},
 update:async(_,b)=>{
  const {status,order:id}=b.dataset
  if(status==='Cancelled'&&b.textContent!=='Confirm cancellation'){b.textContent='Confirm cancellation';return}
  await api('manage',{id,status});await orders(true);await refresh()
 },
 verify:async(_,b)=>{const result=await api('verify',{id:b.dataset.order});await orders(panel.dataset.manage==='true');notify(result.status)}
}
document.addEventListener('click',async e=>{
 if(e.target===dialog){if(e.clientX<dialog.getBoundingClientRect().left)dialog.close();return}
 const b=e.target.closest('button')
 if(!b||checking)return
 const {act,cat:filter,id}=b.dataset
 if(filter!=null){
  cat=+filter;dialog.close();render()
  if(!b.closest('#filters'))$('#drop').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
  return
 }
 if(['more','less','remove'].includes(act)){
  const l=bag[id]
  if(act==='remove'||(act==='less'&&l.qty===1))bag.splice(+id,1)
  else l.qty+=act==='more'?1:-1
  checkoutId=null;sync();showBag();return
 }
 if(!actions[act])return
 try{await actions[act](+id,b)}catch(err){notify(err.message)}
})
render();sync()
refresh().then(async()=>{
 const id=new URL(location.href).searchParams.get('payment')
 if(id){history.replaceState(null,'','/');await api('verify',{id});await orders()}
}).catch(err=>notify(err.message))
