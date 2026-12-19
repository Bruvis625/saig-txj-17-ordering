'use strict'
const fs=require('node:fs'),path=require('node:path'),http=require('node:http')
const {DatabaseSync}=require('node:sqlite')
const n=Number('17'),name='扫码点单与后厨',here=__dirname
process.chdir(here)
fs.mkdirSync('logs',{recursive:true})
const file='logs/run-'+new Date().toISOString().replace(/[:.]/g,'-')+'.txt'
const stamp=()=>new Date().toLocaleString('sv-SE',{timeZone:'Asia/Shanghai'})
for(const stream of [process.stdout,process.stderr]){
 const write=stream.write.bind(stream)
 stream.write=(chunk,...args)=>{fs.appendFileSync(file,chunk);return write(chunk,...args)}
}
const log=(...args)=>console.log(stamp(),...args)
log('陶仙居  /  第 '+n+' 题  /  '+name)
log('> node start.cjs')
log('Node.js '+process.version+'   '+process.platform+' / '+process.arch)
if(Number(process.versions.node.split('.')[0])<24)throw Error('请安装 Node.js 24 或更高版本')
const env=n===17?'DB_FILE':'DB_PATH'
const target=process.env[env]||path.join(here,'database','runtime.sqlite')
if(!fs.existsSync(target))fs.copyFileSync('database/app.sqlite',target,fs.constants.COPYFILE_EXCL)
process.env[env]=target
const db=new DatabaseSync(target,{readOnly:true})
if(db.prepare('PRAGMA quick_check').get().quick_check!=='ok')throw Error('SQLite 自检未通过')
log('SQLite 数据库  '+path.basename(target)+'  /  完整性检查通过')
log('数据表  '+db.prepare("select name from sqlite_master where type='table' and name not like 'sqlite_%'").all().map(x=>x.name).join(', '))
db.close()
log('前端目录  '+(n===17?'web':'frontend')+'     后端目录  '+(n===17?'service':'backend'))
log('运行日志  '+file)
const emit=http.Server.prototype.emit
http.Server.prototype.emit=function(event,...args){
 if(event==='request'){
  const [req,res]=args
  const route=req.url.split('?')[0]
  res.once('finish',()=>{if(route==='/'||req.method!=='GET'||route==='/api/state'||route==='/menu'||route==='/orders')log(req.method,route.replace(/[^a-zA-Z0-9/_.-]/g,'').slice(0,64),res.statusCode)})
 }
 return emit.call(this,event,...args)
}
log('载入服务  '+(n===17?'preview.js':'backend/server.cjs'))
require(n===17?'./preview.js':'./backend/server.cjs')
