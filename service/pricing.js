// 同一份规则用于结算预览和服务端复算，金额均按分。
function pricing(menu,lines){
 const included=menu.filter(m=>!m.sold&&lines.some(l=>l.id===m.id&&l.n>0))
 if(!included.some(m=>m.cat==='面食'))return 0
 return included.reduce((s,m)=>s+(m.deal?m.price-m.deal:0),0)
}
if(typeof module!=='undefined')module.exports=pricing
