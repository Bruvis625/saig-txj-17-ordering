'use strict'
const {DatabaseSync}=require('node:sqlite')
const crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path')
const {file,createShop,check}=require('./shop')
const random=()=>crypto.randomBytes(24).toString('hex')
const hash=s=>crypto.createHash('sha256').update(s).digest('hex')
const ttl=86400000
module.exports=function({publicURL,qrCode,root,rank}){
 const db=new DatabaseSync(file===':memory:'?file:file+'.demo.sqlite')
 db.exec('CREATE TABLE IF NOT EXISTS rooms(owner TEXT PRIMARY KEY, guest TEXT UNIQUE, version TEXT, expires INTEGER, state TEXT)')
 const clean=()=>db.prepare('DELETE FROM rooms WHERE expires<=?').run(Date.now())
 clean()
 setInterval(clean,600000).unref()
 function find(req,guest){
  const cookie=req.headers.cookie?.match(/(?:^|;\s*)txj17=([a-f0-9]{48})(?:;|$)/)?.[1]
  const token=guest===undefined?cookie:guest
  if(!token||!/^[a-f0-9]{48}$/.test(token))return
  return db.prepare('SELECT * FROM rooms WHERE '+(guest===undefined?'owner':'guest')+'=? AND expires>?').get(guest===undefined?hash(token):token,Date.now())
 }
 const read=f=>fs.readFileSync(path.join(root,f+'.html'),'utf8')
 const style='<style>'+fs.readFileSync(path.join(root,'demo.css'),'utf8')+'</style>'
 function html(f,bar,version){
  return read(f).replace('<head>','<head><meta name="trial" content="'+version+'">').replace('</head>',style+'</head>').replace('<body>','<body><div class="trialBar">'+bar+'</div>')
 }
 function entry(){
  return read('index').replace('</head>',style+'</head>').replace('<body>','<body><div class="trialBar"><strong>第 17 题</strong><a class="startTrial" href="./demo/">体验顾客、商家与后厨 →</a></div>')
 }
 const address=r=>new URL('demo/guest',publicURL).href+'#'+r.guest
 function page(req,res,url,route,send){
  const roles={'/':'顾客','/admin':'商家','/kitchen':'后厨'}
  if(!roles[route]&&route!=='/guest'&&route!=='/qr.svg')return false
  res.setHeader('X-Frame-Options','DENY')
  if(route==='/guest'){
   send(200,html('index','<strong>模拟门店 · 扫码点餐</strong><span>无需付款</span>','guest'),'text/html')
   return true
  }
  let r=find(req)
  if(route==='/qr.svg'){
   if(!r){send(403,{});return true}
   const link=new URL(address(r)),table=url.searchParams.get('table')
   if(/^\d{1,3}$/.test(table))link.searchParams.set('table',table)
   send(200,qrCode(link.href),'image/svg+xml')
   return true
  }
  if(!r){
   clean()
   if(db.prepare('SELECT count(*) n FROM rooms').get().n>=1500){send(503,'体验门店已满，请稍后再试','text/plain');return true}
   const key=random()
   r={version:random()}
   db.prepare('INSERT INTO rooms VALUES(?,?,?,?,NULL)').run(hash(key),random(),r.version,Date.now()+ttl)
   res.setHeader('Set-Cookie','txj17='+key+'; Path=/demo/; HttpOnly; SameSite=Lax; Max-Age=86400'+(publicURL.protocol==='https:'?'; Secure':''))
  }
  const tabs=Object.entries(roles).map(([k,v])=>'<a href=".'+k+'"'+(route===k?' aria-current="page"':'')+'>'+v+'</a>').join('')
  send(200,html(route==='/'?'index':'staff','<strong>模拟门店</strong>'+tabs+'<button id="resetTrial">重置</button>',r.version),'text/html')
  return true
 }
 function run(req,route,body){
  const guest=req.headers['x-demo-guest'],r=find(req,guest)
  check(r,'体验已失效，请重新进入或扫码')
  if(guest===undefined)check(req.headers['x-demo-version']===r.version,'门店已重置，请刷新')
  const key=req.method+' '+route
  if(guest!==undefined)check(['GET /menu','POST /menu/recommend','POST /mini/token','POST /order','POST /history'].includes(key),'桌码仅供点餐')
  if(key==='POST /reset'){
   db.prepare('UPDATE rooms SET guest=?,version=?,state=NULL WHERE owner=?').run(random(),random(),r.owner)
   return true
  }
  if(key==='GET /address')return address(r)
  const state=JSON.parse(r.state)
  const shop=createShop(':memory:',state)
  try{
   if(key==='POST /menu/recommend'){
    check(typeof body.q==='string'&&body.q.length>0&&body.q.length<=100)
    const menu=shop.menu()
    return rank(body.q,()=>menu,req.socket.remoteAddress)
     .then(ids=>({ids:find(req,guest)?.state===r.state?ids:[]}))
   }
   const action={'GET /menu':shop.menu,'GET /orders':shop.orders,'POST /history':shop.history,'POST /mini/token':shop.token,'POST /save':shop.save,'POST /order':shop.order,'POST /advance':shop.advance}[key]
   check(action,'无此操作')
   const result=action(body)
   if([shop.save,shop.order,shop.advance].includes(action)){
    const next=shop.snapshot()
    check(next.orders.length<=100,'体验订单已满，请重置门店')
    const json=JSON.stringify(next)
    check(Buffer.byteLength(json)<=262144,'体验数据已满，请重置门店')
    db.prepare('UPDATE rooms SET state=? WHERE owner=? AND version=?').run(json,r.owner,r.version)
   }
   return result
  }finally{shop.close()}
 }
 return {page,run,entry}
}
