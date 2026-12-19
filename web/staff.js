const kitchen=location.pathname.endsWith('/kitchen')
const row=m=>({...dish(m),yuan:(m.price/100).toFixed(m.price%100?2:0),special:String(m.deal/100),edit:!m.id})
const cents=s=>/^\d{1,4}(\.\d{1,2})?$/.test(s)?Math.round(Number(s)*100):-1
let ctx,latest=0,polling=false,epoch=0
Vue.createApp({
 data:()=>({dark,kitchen,showQR:false,table:'',address:'',filter:kitchen?'待接单':'全部',categories:['全部','面食','小菜','饮品','售罄'],states:['待接单','制作中','已出餐'],menu:[],orders:[],term:'',time:'',sound:false,offline:false,busy:false}),
 computed:{
  shown(){return this.menu.filter(m=>!m.id||((this.filter==='全部'||this.filter===m.cat||this.filter==='售罄'&&m.sold)&&m.name.includes(this.term.trim())))},
  active(){return this.orders.filter(o=>this.states[o.status]===this.filter)}
 },
 methods:{
  flipTheme,money,ticket,
  add(){
   this.term='';this.filter='全部'
   if(!this.menu.some(m=>!m.id))this.menu.unshift(row({id:0,name:'',desc:'',cat:'面食',taste:'不辣',price:0,deal:0,sold:false,pic:-1}))
  },
  async update(d,toggle){
   if(this.busy)return
   this.busy=true;epoch++
   try{
    const body={...d,price:cents(d.yuan),deal:d.cat==='面食'?0:cents(d.special),sold:toggle?!d.sold:d.sold}
    const rows=await api('save',body)
    const saved=rows.find(m=>m.id===d.id)||rows.at(-1)
    Object.assign(d,row(saved))
    this.term=''
    toast(saved.name+(saved.sold?' 已售罄':' 已保存，现价 '+money(saved.price)))
   }catch(e){toast(e.message)}finally{this.busy=false}
  },
  async poll(){
   if(this.busy||polling)return
   polling=true
   const version=epoch
   try{
    if(kitchen){
     const result=await api('orders')
     if(version!==epoch)return
     this.orders=result
     const id=this.orders[0]?.id||0
     if(id>latest){if(this.sound)this.beep();this.filter='待接单';latest=id}
     this.time=new Date().toLocaleTimeString('zh-CN',{hour12:false})
    }else{
     const address=await api('address'),menu=await api('menu')
     if(version!==epoch)return
     this.address=address;this.menu=menu.map(row)
    }
    this.offline=false
   }catch{if(version===epoch)this.offline=true}finally{polling=false}
  },
  async advance(o){
   if(this.busy)return
   this.busy=true;epoch++
   try{this.orders=await api('advance',{id:o.id,status:o.status});toast(ticket(o.id)+(o.status?' 已通知取餐':' 已接单'))
    if(!this.active.length)this.filter=this.states[o.status+1]
   }catch(e){toast(e.message)}finally{this.busy=false}
  },
  toggleSound(){if(!ctx)ctx=new AudioContext();ctx.resume();this.sound=!this.sound;if(this.sound)this.beep()},
  beep(){const osc=ctx.createOscillator(),gain=ctx.createGain();gain.gain.value=.12;osc.connect(gain);gain.connect(ctx.destination);osc.frequency.value=760;osc.start();osc.stop(ctx.currentTime+.22)}
 },
 mounted(){document.title=kitchen?'陶仙居 · 后厨收单':'陶仙居 · 菜单管理';this.poll();setInterval(()=>{if(kitchen||this.offline)this.poll()},900)}
}).mount('#app')
