const read=k=>JSON.parse(localStorage.getItem('txj17-'+k)||'null')
const save=(k,v)=>localStorage.setItem('txj17-'+k,JSON.stringify(v))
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
async function api(route,body){
 const ctrl=new AbortController(),t=setTimeout(()=>ctrl.abort(),10000)
 try{
  const r=await fetch('./'+route,{method:body?'POST':'GET',headers:{'Content-Type':'application/json','X-TXJ-Client':'web'},body:body?JSON.stringify(body):undefined,signal:ctrl.signal,cache:'no-store'})
  const data=await r.json()
  if(!r.ok)throw Object.assign(Error(data.error),{rejected:r.status===400})
  return data
 }catch(e){throw e.rejected?e:Error('暂时无法连接，请稍后重试')}finally{clearTimeout(t)}
}
function dish(m){
 const i=m.pic-16
 return {...m,priceText:money(m.price),dealText:money(m.deal),picURL:'./art/'+(i>=0?'season':m.pic<0?15:m.pic)+'.jpg',picStyle:i<0?'':'width:400%;height:300%;left:-'+i%4*100+'%;top:-'+Math.floor(i/4)*100+'%'}
}
