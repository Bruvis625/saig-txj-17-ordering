const trial=document.querySelector('meta[name=trial]')?.content
const guestView=trial==='guest'
const guestCode=guestView&&/^[a-f0-9]{48}$/.test(location.hash.slice(1))?location.hash.slice(1):'invalid'
const trialHeaders=!trial?{}:guestView?{'X-Demo-Guest':guestCode}:{'X-Demo-Version':trial}
const storageKey=trial?'txj17-trial-'+(guestView?guestCode:trial)+'-':'txj17-'
if(trial)addEventListener('DOMContentLoaded',()=>{
 document.querySelector('#resetTrial')?.addEventListener('click',async()=>{
  if(!confirm('恢复初始菜单并清空本体验门店的订单？原桌码将失效。'))return
  try{
   await api('reset',{})
   for(const k of Object.keys(localStorage))if(k.startsWith(storageKey))localStorage.removeItem(k)
   location.replace('./')
  }catch(e){alert(e.message)}
 })
})
const read=k=>JSON.parse(localStorage.getItem(storageKey+k)||'null')
const save=(k,v)=>localStorage.setItem(storageKey+k,JSON.stringify(v))
const dark=read('dark')??matchMedia('(prefers-color-scheme: dark)').matches
document.documentElement.classList.toggle('dark',dark)
function flipTheme(){
 this.dark=!this.dark
 document.documentElement.classList.toggle('dark',this.dark)
 save('dark',this.dark)
}
const money=n=>'¥'+(n/100).toFixed(n%100?2:0)
const ticket=id=>'A'+String(id).padStart(3,'0')
let timer
function toast(msg){
 const el=document.querySelector('#toast')
 el.hidden=false;el.textContent=msg;clearTimeout(timer);timer=setTimeout(()=>el.hidden=true,3100)
}
let trialEnded=false
async function api(route,body){
 if(trialEnded)throw Error('体验已结束')
 const ctrl=new AbortController(),t=setTimeout(()=>ctrl.abort(),10000)
 try{
  const r=await fetch('./'+route,{method:body?'POST':'GET',headers:{...trialHeaders,'Content-Type':'application/json','X-TXJ-Client':'web'},body:body?JSON.stringify(body):undefined,signal:ctrl.signal,cache:'no-store'})
  const data=await r.json()
  if(trial&&!r.ok&&/^体验已失效|^门店已重置/.test(data.error)){
   trialEnded=true
   document.body.innerHTML='<div class="trialBar"><strong>体验已结束</strong>'+(guestView?'请重新扫描桌码':'<a href="./">重新进入</a>')+'</div>'
  }
  if(!r.ok)throw Object.assign(Error(data.error),{rejected:r.status===400})
  return data
 }catch(e){throw e.rejected?e:Error('暂时无法连接，请稍后重试')}finally{clearTimeout(t)}
}
function dish(m){
 const i=m.pic-16
 return {...m,priceText:money(m.price),dealText:money(m.deal),picURL:'./art/'+(i>=0?'season':m.pic<0?15:m.pic)+'.jpg',picStyle:i<0?'':'width:400%;height:300%;left:-'+i%4*100+'%;top:-'+Math.floor(i/4)*100+'%'}
}
