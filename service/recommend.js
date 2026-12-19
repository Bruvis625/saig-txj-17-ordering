const pricing=require('./pricing')
const money=n=>'¥'+(n/100).toFixed(n%100?2:0)
function matchDishes(raw,items,limit=12){
 const digit=c=>'零一二三四五六七八九'.indexOf(c)
 let q=raw.replace(/\s/g,'').replace(/杂酱/g,'炸酱').replace(/不想吃辣的|辣的不要|不能碰辣|别有辣味|一点辣都不能吃/g,'不辣').replace(/不想来|别来|别加|排除|忌口|不能碰/g,'不要').replace(/两/g,'二').replace(/不吃葱(?:和|、)?蒜/g,'不吃葱不吃蒜').replace(/不吃牛羊肉/g,'不吃牛肉不吃羊肉').replace(/不吃牛肉和猪肉/g,'不吃牛肉不吃猪肉').replace(/[零一二三四五六七八九十]+(?=块|元|以内|以下|到|至|左右|$)/g,n=>{
  if(!n.includes('十'))return [...n].map(digit).join('')
  const [a,b]=n.split('十')
  return (a?digit(a):1)*10+(b?digit(b):0)
 }).replace(/西红柿/g,'番茄').replace(/干拌|干面/g,'拌面').replace(/饮料|解渴|喝点什么/g,'饮品')
 const range=q.match(/(\d+(?:\.\d+)?)(?:块|元)?(?:到|至|[-~～])(\d+(?:\.\d+)?)/)
 const amount=q.match(/(\d+(?:\.\d+)?)(?:块|元|以内|以下|左右|以上|预算)/)||q.match(/(?:预算|不超过|最多|只有|上限|低于|不到|至少)\D{0,3}(\d+(?:\.\d+)?)/)
 const cents=n=>Math.round(Number(n)*100)
 let low=0,high=Infinity
 if(range){low=cents(range[1]);high=cents(range[2])}
 else if(amount){
  const price=cents(amount[1])
  if(/至少|以上|不低于/.test(q))low=price
  else if(/左右|上下/.test(q)){low=price-300;high=price+300}
  else high=price-(/低于|不到|少于/.test(q)?1:0)
 }
 const tags=[],avoid=[],want=[]
 const portions=q.match(/([二三四五六七八九十]|\d+)(?:碗|人|位|份|个?人)/)
 const people=portions?Number(portions[1])||'零一二三四五六七八九十'.indexOf(portions[1]):1
 if(people>10||people<1)return {list:[],label:'请咨询店员确认人数和份量'}
 const noDrink=/不(?:想要|想喝|喝|要|带|加)饮品/.test(q)
 const noSide=/不(?:吃|要|带|加)(?:小菜|配菜)/.test(q)
 q=q.replace(/不(?:想要|想喝|喝|要|带|加)饮品|不(?:吃|要|带|加)(?:小菜|配菜)/g,'')
 if(people>1)tags.push(people+' 人份，合计按每人一份计算')
 const gentle=/吃不了辣|吃不得辣|不(?:能|想|太能|爱|喜欢)?吃辣|不要辣|不能有辣|不想要辣|不希望辣|小朋友|儿童|长辈|不要辣|别放辣|不放辣|不能辣|不辣|免辣|无辣|怕辣|忌辣|清淡|小孩|孩子|老人|宝宝|不加辣|不带辣/.test(q)
 const mild=!gentle&&/微辣|少放辣|少辣|不想吃太辣|不太能吃辣|一点辣|有点辣|别太辣|不要太辣|不太辣/.test(q)
 const spicy=!gentle&&!mild&&/辣|重口|过瘾/.test(q)
 const cheap=/便宜|实惠|省钱|划算|性价比|经济|最低价|最少|低价/.test(q)
 const negative='(?:不想吃|不能吃|不爱吃|不喜欢|不吃|不喝|不要|不加|不放|去掉|别放|忌|除了|不含|不带|不想要)'
 const ingredients=['烤肠','鸡排','豆干','豆腐','鸡肉','海带','荷包蛋','绿茶','橙汁','矿泉水','冰粉','雪菜','鸡丝','羊肉','鱼籽','炸酱','香菇','猪肉','牛肉','鸡蛋','花生','黄瓜','木耳','卤蛋','番茄','葱','蒜','豆浆','酸梅','柠檬','红茶','红油','酸辣','青菜','蛋','肉','鱼']
 const denyList=new RegExp(negative+'((?:'+ingredients.join('|')+')(?:[、和及跟或与，,](?:'+ingredients.join('|')+'))+)','g')
 q=q.replace(denyList,(_,ks)=>{avoid.push(...ks.split(/[、和及跟或与，,]/));return ''})
 for(const k of ingredients){
  const deny=new RegExp(negative+'(?:含有|带有|有|带|加)?'+k+'|'+k+'(?:过敏|不要|不吃)')
  if(deny.test(q)){avoid.push(k);q=q.replace(deny,'')}
 }
 if(/吃素|素食|素的|素面|素菜/.test(q))avoid.push('肉','鱼','炸酱','鸡排','鸡丝','牛腩','烤肠')
 if(avoid.includes('肉'))avoid.push('鸡排','鸡丝','牛腩','烤肠')
 if(avoid.includes('肉')||avoid.includes('猪肉'))avoid.push('炸酱','肉酱')
 if(/过敏|不耐受/.test(raw))return {list:[],label:'菜单未列出全部配料和交叉接触情况。请先向店员确认过敏原。'}
 const noNoodle=/不(?:想吃|吃|要)面/.test(q)
 q=q.replace(/不(?:想吃|吃|要)面食?/g,'')
 const drink=!/喝汤|喝点汤/.test(q)&&/饮品|喝|豆浆|酸梅|柠檬|红茶|绿茶|橙汁|矿泉水|口渴|解解渴|无糖/.test(q)
 const side=/小菜|配菜|凉菜|下酒|烤肠|鸡排|豆干|海带|荷包蛋|冰粉|卤蛋|拍黄瓜|酱牛肉|木耳|花生米/.test(q)
 const noodle=!noNoodle&&(people>1&&!drink&&!side||/面|主食|主餐|吃饱|填饱|一碗|1碗/.test(q))
 const combo=!noNoodle&&!(noDrink&&!side)&&(/套餐|搭配|组合|配一套|配1套/.test(q)||noodle&&(drink||side))
 const cats=combo?['面食',...(side?['小菜']:[]),...(drink||!side?['饮品']:[])]:drink?['饮品']:side?['小菜']:noNoodle?['小菜','饮品']:noodle||!q||gentle||avoid.length||/招牌|推荐|随便|吃什么|吃啥|好吃|初次|必点|特色|都行|不知道|纠结|饿|清淡|辣|省钱|吃素/.test(q)?['面食']:[]
 const text=m=>m.name+' '+m.desc+(m.name.includes('鱼籽炸酱')?' 鱼籽 肉酱':'')
 const exact=items.find(m=>q.includes(m.name))
 if(exact&&!combo)cats.splice(0,cats.length,exact.cat)
 const keys=ingredients.filter(k=>q.includes(k)&&!ingredients.some(x=>x!==k&&x.includes(k)&&q.includes(x)))
 if(!exact&&!/不要汤面|不吃汤面/.test(q)&&/汤面|带汤|有汤|喝点?汤|热乎|热汤|暖和/.test(q)){
  if(!drink||/喝汤/.test(q))cats.splice(0,cats.length,'面食')
  want.push(/汤|红烧牛肉面|酸辣牛肉面/)
 }
 if(!exact&&/拌面|不要汤|不带汤|没汤|无汤/.test(q))want.push(/拌面|炸酱面|肉酱面/)
 if(/酸口|酸的|酸甜|酸一点/.test(q))want.push(/番茄|酸|柠檬/)
 if(!/不.{0,3}冰/.test(q)&&/凉快|冰的|冰凉/.test(q))want.push(/冰|凉|冷/)
 let pool=items.filter(m=>!m.sold&&!(noDrink&&m.cat==='饮品')&&!(noSide&&m.cat==='小菜')&&(!cats.length||cats.includes(m.cat))&&!avoid.some(k=>text(m).includes(k)))
 if(/无糖|不甜|不喝甜|不要甜|不含糖|不加糖/.test(q))pool=pool.filter(m=>m.cat!=='饮品'||/无糖|矿泉水|纯净水/.test(text(m)))
 if(/不要冰|不冰|常温|不喝冷|不能喝凉|不想喝冰/.test(q))pool=pool.filter(m=>m.cat!=='饮品'||!/冰|凉|冷/.test(text(m)))
 if(gentle){tags.push('不辣');pool=pool.filter(m=>m.taste==='不辣')}
 if(mild||spicy){
  tags.push(mild?'微辣':'辣味')
  pool=pool.filter(m=>combo&&m.cat!=='面食'||(mild?m.taste==='微辣':/重辣|特辣|越辣|香辣/.test(q)?m.taste==='香辣':m.taste!=='不辣'))
 }
 if(avoid.length)tags.push('按已列食材筛选，忌口请向店员确认')
 if(cheap)pool.sort((a,b)=>a.price-b.price)
 const fits=p=>p*people>=low&&p*people<=high
 const matches=group=>keys.every(k=>group.some(m=>text(m).includes(k)))&&want.every(re=>group.some(m=>re.test(text(m))))&&(!exact||group.includes(exact))
 let list=[],label=''
 if(combo){
  let best=Infinity
  function pick(group,total){
   if(total>high+group.reduce((a,m)=>a+(m.deal?m.price-m.deal:0),0))return
   if(group.length===cats.length){
    const due=total*people-pricing(group,group.map(m=>({id:m.id,n:people})))
    if(due>=low&&due<=high&&due<best&&matches(group)){list=group;best=due}
    return
   }
   for(const m of pool)if(m.cat===cats[group.length])pick([...group,m],total+m.price)
  }
  pick([],0)
  if(list.length)label='建议各点 '+people+' 份，合计 '+money(best)+'（单独下单，未含打包费）'
 }else{
  list=pool.filter(m=>fits(m.price)&&matches([m]))
  if(/最便宜|最低价|最省钱/.test(q)&&list.length)list=list.filter(m=>m.price===list[0].price)
  if(/招牌|特色|初次|头一次|必点/.test(q))list.sort((a,b)=>Number(b.name.includes('鱼籽炸酱面'))-Number(a.name.includes('鱼籽炸酱面')))
  if(/随便|帮我选|不知道|纠结|都行|招牌|必点/.test(q))list=list.slice(0,1)
  label=!q?'可以先看看这几碗面':cheap?'按价格从低到高推荐':'符合条件的在售菜品'
 }
 if(!list.length)label='没有匹配的在售菜品，试试调整预算或口味'
 return {people,combo,list:list.slice(0,q?limit:3),label:[label,...tags].join(' · ')}
}
module.exports=matchDishes
