'use strict'
// 内存库验收，避免写入门店数据库或调用外部接口。
process.env.DB_FILE=':memory:'
delete process.env.DEEPSEEK_API_KEY
const assert=require('node:assert/strict')
const shop=require('./shop'),rank=require('./menu-rank')
async function run(){
 const rows=shop.menu()
 assert.equal(rows.length,27)
 const ids=await rank('20元以内不辣的面',shop.menu,'local')
 assert(ids.length&&ids.every(id=>rows.some(m=>m.id===id&&m.taste==='不辣'&&m.price<=2000&&m.cat==='面食')))
 const body={mode:'堂食',table:'8',note:'少盐',cutlery:false,token:shop.token(),items:[{...rows[0],n:1},{...rows[5],n:2}],total:2700}
 const ticket=shop.order(body)
 assert.equal(ticket.total,2700)
 assert.equal(ticket.promo,100)
 assert.equal(shop.order(body).id,ticket.id)
 assert.equal(shop.orders().length,1)
 shop.advance({id:ticket.id,status:0})
 shop.advance({id:ticket.id,status:1})
 assert.equal(shop.history({tokens:[body.token]})[0].status,2)
 const next={...body,token:shop.token()}
 assert.throws(()=>shop.order({...next,total:1}),/金额/)
 assert.throws(()=>shop.order({...next,items:[...next.items,next.items[0]]}))
 assert.throws(()=>shop.save({...rows[0],desc:'功效保证'}),/客观/)
 const changed=shop.save({...rows[0],price:2350})[0]
 assert.throws(()=>shop.order(next),/变更/)
 assert.equal(shop.history({tokens:[body.token]})[0].total,2700)
 shop.save({...changed,sold:true})
 assert.throws(()=>shop.order(next),/售罄/)
 assert(!(await rank('鱼籽炸酱面',shop.menu,'local')).includes(changed.id))
 const take=shop.order({...next,mode:'打包',items:[{...rows[2],n:1}],total:1700})
 assert.equal(take.table,'')
 assert.equal(take.fee,100)
 assert.equal(take.total,1700)
 assert.equal(shop.save({...rows[3],id:0,name:'青菜拌面'}).length,28)
 console.log('通过：菜单筛选、堂食换购、重复提交、状态同步、金额校验、文案拦截、改价、售罄、历史单、打包费、新菜')
}
run().catch(err=>{console.error(err);process.exitCode=1})
