/* A notification is only a pointer. Resolve it for the signed-in user before navigation. */
(() => {
 'use strict';
 const key='skm-notification-booking-v1',uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
 const query=new URLSearchParams(location.search),isNotification=location.pathname.endsWith('/notification.html');
 let pending,type;
 try{
  if(query.has('booking')&&query.has('thread'))return;
  type=query.has('thread')?'thread':'booking';const value=query.get(type);
  if(uuid.test(value||'')){pending=value;sessionStorage.setItem(key,JSON.stringify({id:pending,type,at:Date.now()}));}
  else if(isNotification){const stored=JSON.parse(sessionStorage.getItem(key)||'null');if(stored&&Number.isFinite(stored.at)&&Date.now()-stored.at>=0&&Date.now()-stored.at<3600000&&uuid.test(stored.id)&&['booking','thread'].includes(stored.type)){pending=stored.id;type=stored.type;}}
 }catch{}
 if(!pending)return;
 const go=async()=>{
  const api=window.SKMBooking,user=api.session()?.user?.id;
  if(!user){const destination='/app/notification.html?'+type+'='+encodeURIComponent(pending);location.replace(window.SKMAuthReturn?.loginURL(destination)||'login.html?next=account');return;}
  try{
   const result=await(type==='thread'?api.notificationThread(pending):api.notificationBooking(pending));
   if(api.session()?.user?.id!==user)return;
   if(!result||!uuid.test(result.id||''))throw Error('not available');
   sessionStorage.removeItem(key);
   location.replace('messages.html?'+type+'='+encodeURIComponent(result.id));
  }catch{
   if(api.session()?.user?.id!==user)return;
   sessionStorage.removeItem(key);const status=document.getElementById('notification-status')||document.getElementById('status');
   if(status)status.textContent=String(window.SKMLanguage?.locale||'').startsWith('ko')?'이 계정에서 열 수 없는 대화예요. 마이페이지에서 계정을 확인해주세요.':'This conversation is not available to this account. Check your account and try again.';
  }
 };
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go,{once:true});else go();
})();
