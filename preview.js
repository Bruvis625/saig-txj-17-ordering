'use strict'
const http=require('node:http'),fs=require('node:fs'),path=require('node:path')
const shop=require('./service/shop'),rank=require('./service/menu-rank'),match=require('./service/recommend')
const qr=require('./vendor/qr/qrcode'),{check}=shop
const port=Number(process.env.PORT||33910),host=process.env.BIND_HOST||'127.0.0.1'
const publicURL=new URL(process.env.PUBLIC_URL||'http://127.0.0.1:'+port+'/')
const root=path.join(__dirname,'web')
function qrCode(url){
 const {modules}=qr.create(url),size=modules.size+8
 let d=''
 for(let r=0;r<modules.size;r++)for(let c=0;c<modules.size;c++)if(modules.get(r,c))d+='M'+(c+4)+' '+(r+4)+'h1v1h-1z'
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+size+' '+size+'" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="white"/><path d="'+d+'"/></svg>'
}
async function recommend({q},ip){
 check(typeof q==='string'&&q.length>0&&q.length<=100)
 const ids=await rank(q,shop.menu,ip)
 const rule=match(q,shop.menu())
 return {ids,label:/过敏|不耐受/.test(q)?'配料记录有限，请向店员确认过敏原。':ids.length?rule.label:'没有匹配的在售菜品，请换个预算或口味。'}
}
const customer={'GET /menu':shop.menu,'POST /menu/recommend':recommend,'POST /mini/token':shop.token,'POST /order':shop.order,'POST /history':shop.history}
const staff={'GET /menu':shop.menu,'POST /save':shop.save,'GET /address':()=>publicURL.href}
const kitchen={'GET /orders':shop.orders,'POST /advance':shop.advance}
const types={'.js':'text/javascript','.css':'text/css','.html':'text/html','.jpg':'image/jpeg','.wav':'audio/wav'}
function start(offset,api,home){
 const local=offset>0,bind=local?'127.0.0.1':host,p=port+offset
 http.createServer(async(req,res)=>{
  const send=(status,data,mime='application/json')=>{
   res.writeHead(status,{'Content-Type':mime+'; charset=utf-8','Cache-Control':mime.startsWith('image/jpeg')||mime==='audio/wav'?'public, max-age=86400':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'})
   res.end(mime==='application/json'?JSON.stringify(data):data)
  }
  try{
   if(local&&(!['localhost:'+p,'127.0.0.1:'+p].includes(req.headers.host)||(req.headers.origin&&req.headers.origin!=='http://'+req.headers.host)))return send(403,{error:'仅限本机访问'})
   const url=new URL(req.url,'http://localhost'),route=url.pathname
   if(req.method==='GET'){
    if(route==='/health')return send(200,{ok:true})
    if(offset===2&&route==='/qr.svg'){
     const link=new URL(publicURL),table=url.searchParams.get('table')
     if(table&&/^\d{1,3}$/.test(table))link.searchParams.set('table',table)
     return send(200,qrCode(link.href),'image/svg+xml')
    }
    let file
    if(home&&(route==='/'||route===home))file=offset?'staff.html':'index.html'
    if(/^\/(common\.js|vue\.js|art\/(\d{1,2}|season)\.jpg)$/.test(route))file=route.slice(1)
    if(!offset&&/^\/(menu\.(js|css)|voice\/\d{1,2}\.wav)$/.test(route))file=route.slice(1)
    if(offset>=2&&/^\/staff\.(js|css)$/.test(route))file=route.slice(1)
    if(!offset&&route==='/pricing.js')file='../service/pricing.js'
    if(file&&fs.existsSync(path.join(root,file)))return send(200,fs.readFileSync(path.join(root,file)),types[path.extname(file)])
   }
   const action=api[req.method+' '+route]
   if(!action)return send(404,{error:'页面不存在'})
   let body={}
   if(req.method==='POST'){
    check(req.headers['x-txj-client']==='web'&&req.headers['content-type']?.startsWith('application/json'))
    const chunks=[];let bytes=0
    for await(const chunk of req){bytes+=chunk.length;check(bytes<=32768);chunks.push(chunk)}
    try{body=JSON.parse(Buffer.concat(chunks).toString())}catch{check(false)}
    check(body&&typeof body==='object')
   }
   send(200,await action(body,req.socket.remoteAddress))
  }catch(e){send(e.safe?400:500,{error:e.safe?e.message:'服务繁忙，请稍后重试'})}
 }).listen(p,bind,()=>console.log('http://'+bind+':'+p+(home||'/health')))
}
start(0,customer,'/')
start(1,customer)
start(2,staff,'/admin')
start(3,kitchen,'/kitchen')
