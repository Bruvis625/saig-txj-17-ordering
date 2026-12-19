const value=e=>e.currentTarget.dataset.v
const table=new URLSearchParams(location.search).get('table')||''
let audio=null,seq=0
Vue.createApp({
 data:()=>({dark,mode:'堂食',table:/^\d{1,3}$/.test(table)?table:'',tab:read('pending')?'订单':'点餐',tabs:['点餐','订单'],ready:false,offline:false,open:true,menu:[],cat:'全部',cats:['全部','面食','小菜','饮品'],quick:'默认',quickList:['默认','不辣','20元内','低价优先','仅在售'],keyword:'',ranked:null,label:'',finding:false,speaking:false,remarks:['少盐','不要葱','面煮软','酱另放'],note:'',cutlery:true,cart:read('cart')||{},sheet:'',itemDetail:null,orders:[],pending:read('pending'),busy:false}),
 computed:{
  mainDish(){return this.menu.find(m=>!m.sold)||{name:'陶仙居',desc:'鱼籽炸酱面',picURL:'./art/15.jpg'}},
  items(){return this.menu.map(m=>({...m,n:this.cart[m.id]||0}))},
  lines(){return this.items.filter(m=>m.n&&!m.sold)},
  count(){return this.lines.reduce((s,m)=>s+m.n,0)},
  sum(){return this.lines.reduce((s,m)=>s+m.price*m.n,0)},
  subtotal(){return money(this.sum)},
  promo(){return pricing(this.menu,this.lines)},
  promoText(){return money(this.promo)},
  fee(){return this.mode==='打包'?100:0},
  due(){return this.sum-this.promo+this.fee},
  total(){return money(this.due)},
  offers(){return this.lines.some(m=>m.cat==='面食')?this.items.filter(m=>m.deal&&!m.sold):[]},
  shown(){return this.items.filter(m=>(this.cat==='全部'||m.cat===this.cat)&&(!this.ranked||(!m.sold&&this.ranked.includes(m.id)))&&(this.quick!=='不辣'||m.taste==='不辣')&&(this.quick!=='20元内'||m.price<=2000)&&(this.quick!=='仅在售'||!m.sold)).sort((a,b)=>this.quick==='低价优先'?a.price-b.price:this.ranked?this.ranked.indexOf(a.id)-this.ranked.indexOf(b.id):0)},
  answer(){if(!(this.ranked||this.speaking))return ''
   const dishes=this.shown.filter(m=>!m.sold).slice(0,3).map(m=>m.name+' '+m.priceText).join('、')
   return (this.speaking?'正在朗读':this.label)+(dishes?'　'+dishes:'')}
 },
 methods:{
  flipTheme,
  async refresh(){
   const data=(await api('menu')).map(dish)
   if(this.busy)return
   this.ready=true
   if(JSON.stringify(data)===JSON.stringify(this.menu))return
   let changed=false
   for(const id in this.cart){
    const m=data.find(m=>m.id===+id)
    if(!m||m.sold){delete this.cart[id];changed=true}
    else if(this.menu.length&&this.menu.find(a=>a.id===+id)?.revision!==m.revision)changed=true
   }
   this.stop();this.menu=data;save('cart',this.cart)
   if(this.sheet==='菜品详情'||changed)this.close()
   if(changed)toast('菜单有变化，请重新核对购物车')
   if(this.ranked||this.finding)this.search()
   return changed
  },
  async sync(){
   if(this.busy||this.syncing)return
   this.syncing=true
   try{await(this.tab==='点餐'?this.refresh():this.history());this.offline=false}catch{this.offline=true}finally{this.syncing=false}
  },
  switchTab(e){this.close();this.tab=value(e);this.sync();scrollTo(0,0)},
  category(e){this.cat=value(e);this.stop();scrollTo(0,0)},
  quickPick(e){this.stop();this.quick=value(e)},
  clearFind(){this.stop();this.keyword='';this.ranked=null;this.cat='全部';this.quick='默认';this.finding=false;seq++},
  findDish(e){this.clearFind();this.keyword=e.target.value},
  async search(){
   const q=this.keyword.trim();if(!q)return this.clearFind()
   this.stop();const n=++seq;this.finding=true
   try{const {ids,label}=await api('menu/recommend',{q});if(seq===n){this.ranked=ids;this.label=label}}
   catch(e){toast(e.message)}finally{if(seq===n)this.finding=false}
  },
  speak(){
   if(this.speaking)return this.stop()
   const list=this.shown.filter(m=>!m.sold).slice(0,3)
   if(!list.length)return toast('没有符合条件的在售菜品')
   this.speaking=true
   const fail=()=>{this.stop();toast('无法播放，请查看推荐菜品与价格')}
   if(list.every(m=>m.clip)){
    const a=audio=new Audio()
    const play=()=>{if(audio!==a)return;if(!list.length)return this.stop();a.src='./voice/'+list.shift().id+'.wav';a.play().catch(()=>{if(audio===a)fail()})}
    a.onended=play;play()
   }else if(window.speechSynthesis){
    const msg=new SpeechSynthesisUtterance(list.map(m=>m.name+'，'+m.price/100+'元').join('。'))
    msg.lang='zh-CN';msg.onend=()=>this.speaking=false;msg.onerror=()=>{if(this.speaking)fail()};speechSynthesis.speak(msg)
   }else fail()
  },
  stop(){this.speaking=false;audio?.pause();audio=null;window.speechSynthesis?.cancel()},
  details(e){this.itemDetail=this.items.find(m=>m.id===+value(e));this.sheet='菜品详情'},
  addDetail(){this.adjust(this.itemDetail.id,1);this.close()},
  add(e){this.adjust(+value(e),1)},minus(e){this.adjust(+value(e),-1)},
  adjust(id,delta){
   if(this.busy||this.pending)return toast('请先在订单页确认上次提交')
   this.cart[id]=Math.max(0,Math.min(99,(this.cart[id]||0)+delta))
   if(!this.cart[id])delete this.cart[id]
   save('cart',this.cart);if(!this.count)this.close()
  },
  setMode(e){this.mode=value(e)},utensils(){this.cutlery=!this.cutlery},
  edit(e){this[e.target.dataset.k]=e.target.value},
  remark(e){const s=new Set(this.note.split('、').filter(Boolean)),v=value(e);if(s.has(v))s.delete(v);else s.add(v);this.note=[...s].join('、').slice(0,80)},
  close(){this.sheet='';this.stop()},
  async checkout(){this.stop();try{if(this.count&&!await this.refresh()&&this.count)this.sheet='确认订单'}catch(e){toast(e.message)}},
  async place(){
   if(this.busy||!this.count||this.pending)return
   if(!this.fee&&!/^\d{0,3}$/.test(this.table))return toast('请填写数字桌号，或留空自取')
   this.busy=true
   try{
    const body={mode:this.mode,table:this.fee?'':this.table,cutlery:this.cutlery,note:this.note.trim(),items:this.lines.map(({id,n,price,name,revision})=>({id,n,price,name,revision})),total:this.due}
    body.token=await api('mini/token',{})
    this.pending=body;save('pending',body)
   }catch(e){toast(e.message);return}finally{this.busy=false}
   await this.retry()
  },
  async retry(){
   if(this.busy||!this.pending)return
   this.busy=true
   try{
    const order=await api('order',this.pending),key=this.pending.token
    save('tickets',[key,...(read('tickets')||[]).filter(k=>k!==key)].slice(0,50))
    this.pending=null;save('pending',null);this.cart={};save('cart',{});this.note='';this.mode='堂食';this.cutlery=true
    this.close();this.tab='订单';scrollTo(0,0);await this.history()
   }catch(e){
    this.close()
    if(e.rejected){this.pending=null;save('pending',null)}else this.tab='订单'
    toast(e.message)
   }finally{this.busy=false;this.sync()}
  },
  async history(){
   const tokens=read('tickets')||[]
   if(!tokens.length)return
   const list=await api('history',{tokens})
   this.orders=list.map((m,i)=>m&&({...m,token:tokens[i],ticket:ticket(m.id),when:new Date(m.time).toLocaleString('zh-CN'),description:m.lines.map(x=>x.name+' × '+x.n).join('、')+(m.fee?' · 含打包费 ¥1':'')+(m.promo?' · 已优惠 '+money(m.promo):''),amount:money(m.total),state:['已送后厨','制作中','请取餐'][m.status]})).filter(Boolean)
  },
  async repeat(e){
   const o=this.orders.find(m=>m.token===value(e))
   try{await this.refresh();this.cart={};for(const m of o.lines)if(this.menu.some(d=>d.id===m.id&&!d.sold&&m.name===d.name))this.cart[m.id]=m.n
    save('cart',this.cart);this.clearFind();this.tab='点餐';scrollTo(0,0);toast('已按现价加入在售菜品，请核对')
   }catch(err){toast(err.message)}
  }
 },
 mounted(){this.sync();setInterval(()=>this.sync(),1100);document.addEventListener('visibilitychange',()=>document.hidden?this.stop():this.sync())}
}).mount('#app')
