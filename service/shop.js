'use strict'
const {DatabaseSync}=require('node:sqlite')
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const seed=require('./menu.json'),pricing=require('./pricing')
const file=process.env.DB_FILE||path.resolve(__dirname,'../database/app.sqlite')
fs.mkdirSync(path.dirname(file),{recursive:true})
function createShop(filename,state){
const db=new DatabaseSync(filename)
db.exec('PRAGMA busy_timeout=4000;CREATE TABLE IF NOT EXISTS menu(id INTEGER PRIMARY KEY, data TEXT NOT NULL);CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY,token TEXT UNIQUE NOT NULL, data TEXT NOT NULL, status INTEGER DEFAULT 0)')
function atomic(fn){
 db.exec('BEGIN IMMEDIATE')
 try{const value=fn();db.exec('COMMIT');return value}catch(err){db.exec('ROLLBACK');throw err}
}
function check(ok,message='请检查填写内容'){
 if(!ok)throw Object.assign(Error(message),{safe:true})
}
const write=db.prepare('INSERT INTO menu(id,data) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data')
if(state){
 const insert=db.prepare('INSERT INTO orders VALUES(?,?,?,?)')
 atomic(()=>{
  for(const r of state.menu)write.run(r.id,r.data)
  for(const r of state.orders)insert.run(r.id,r.token,r.data,r.status)
 })
}
function snapshot(){
 return {menu:db.prepare('SELECT * FROM menu').all(),orders:db.prepare('SELECT * FROM orders').all()}
}
if(!db.prepare('SELECT count(*) AS n FROM menu').get().n)atomic(()=>seed.forEach((item,i)=>write.run(i+1,JSON.stringify({...item,sold:false,revision:1}))))
const menu=()=>db.prepare('SELECT * FROM menu ORDER BY id').all().map(r=>{
 const item=JSON.parse(r.data),sample=seed[r.id-1]
 return {...item,id:r.id,clip:sample?.name===item.name&&sample.price===item.price}
})
function save(data){
 return atomic(()=>{
  const all=menu(),old=all.find(m=>m.id===data.id)
  check(old?old.revision===data.revision:data.id===0&&all.length<100,'菜单已变更或已达上限，请刷新后核对')
  const {name,desc,price,cat,taste,sold,deal}=data
  check([name,desc].every(s=>typeof s==='string'&&s.trim())&&name.length<=20&&desc.length<=60,'请填写菜名和简短配料说明')
  check(!/最|第一|顶级|唯一|绝对|极致|疗效|功效|治病|养胃|补血|降压|减肥|保健|抗癌|祛湿|增强免疫|益气|排毒|美容|养生|助眠|消炎|润肺|降糖|降脂|首屈一指|No\.?1/i.test((name+desc).normalize('NFKC').replace(/\s/g,'')),'请使用客观菜名、食材和口味描述')
  check(!all.some(m=>m.name===name.trim()&&m.id!==data.id),'菜名重复')
  check(['面食','小菜','饮品'].includes(cat)&&['不辣','微辣','香辣'].includes(taste)&&typeof sold==='boolean')
  check(Number.isSafeInteger(price)&&price>=1&&price<=999900&&Number.isSafeInteger(deal)&&deal>=0&&deal<price&&!(cat==='面食'&&deal),'请核对原价和换购价，换购价应低于原价，可填 0 关闭')
  const item={name:name.trim(),desc:desc.trim(),price,cat,taste,sold,deal,pic:old?.pic??-1,portion:old?.cat===cat?old.portion:'1 份',revision:(old?.revision||0)+1}
  write.run(old?.id??null,JSON.stringify(item))
  return menu()
 })
}
const ticket=row=>row?{...JSON.parse(row.data),id:row.id,status:row.status}:null
const find=db.prepare('SELECT * FROM orders WHERE token=?')
const validToken=t=>typeof t==='string'&&/^[a-f0-9]{48}$/.test(t)
function order(body){
 return atomic(()=>{
  const {token,mode,table,note,items,cutlery}=body
  check(validToken(token))
  const existing=ticket(find.get(token))
  if(existing)return existing
  check(['堂食','打包'].includes(mode)&&typeof table==='string'&&/^\d{0,3}$/.test(table)&&typeof note==='string'&&note.length<=80&&typeof cutlery==='boolean','请核对桌号和备注，桌号为 1 到 3 位数字或留空')
  check(Array.isArray(items)&&items.length>0&&items.length<=100&&new Set(items.map(m=>m.id)).size===items.length)
  const all=menu(),lines=items.map(({id,n,price,name,revision})=>{
   const m=all.find(d=>d.id===id)
   check(m&&!m.sold,'所选菜品已售罄，请重新选餐')
   check(m.price===price&&m.name===name&&m.revision===revision,'菜单已变更，请核对后重试')
   check(Number.isInteger(n)&&n>0&&n<=99)
   return {id,n,price,name}
  })
  const subtotal=lines.reduce((s,m)=>s+m.n*m.price,0),promo=pricing(all,lines),fee=mode==='打包'?100:0,total=subtotal-promo+fee
  check(body.total===total,'应付金额已变化，请重新核对')
  const data={time:Date.now(),mode,table:fee?'':table,note:note.trim(),cutlery:!!fee&&cutlery,lines,subtotal,promo,fee,total}
  db.prepare('INSERT INTO orders(token,data) VALUES(?,?)').run(token,JSON.stringify(data))
  return ticket(find.get(token))
 })
}
function history({tokens}){
 check(Array.isArray(tokens)&&tokens.length<=50&&tokens.every(validToken))
 return tokens.map(t=>ticket(find.get(t)))
}
function orders(){return db.prepare('SELECT * FROM orders WHERE status<2 OR id IN (SELECT id FROM orders WHERE status=2 ORDER BY id DESC LIMIT 20) ORDER BY id DESC').all().map(ticket)}
function advance({id,status}){
 check(Number.isInteger(id)&&[0,1].includes(status))
 check(db.prepare('UPDATE orders SET status=status+1 WHERE id=? AND status=?').run(id,status).changes===1,'该单已处理，请刷新')
 return orders()
}
return {snapshot,close:()=>db.close(),menu,save,order,orders,history,advance,check,token:()=>crypto.randomBytes(24).toString('hex')}

}
module.exports={...createShop(file),createShop,file}
