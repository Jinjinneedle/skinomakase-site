/* One conversation surface; original booking and inquiry records remain separate. */
(() => {
'use strict';
const T=key=>window.SKMLanguage?.t(key)||key,assetBase=new URL('.',document.currentScript.src);
const local=(ko,en)=>String(window.SKMLanguage?.locale||'').startsWith('ko')?ko:en;
let current=null;
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;};
function linkedText(node,text){
 const pattern=/https?:\/\/[^\s<>]+/g;let start=0;
 for(const match of text.matchAll(pattern)){
  node.append(document.createTextNode(text.slice(start,match.index)));let href=match[0],tail='';
  while(/[.,!?;)]$/.test(href)){tail=href.slice(-1)+tail;href=href.slice(0,-1);}
  try{const url=new URL(href);if(!['https:','http:'].includes(url.protocol)||url.username||url.password)throw Error();
   const a=el('a',href);a.href=url.href;a.target='_blank';a.rel='noopener noreferrer';node.append(a,document.createTextNode(tail));
  }catch(_){node.append(document.createTextNode(match[0]));}start=match.index+match[0].length;
 }node.append(document.createTextNode(text.slice(start)));
}
function open({bookingId,threadId=null,code='',admin=false,draft='',studio='',peerName='',context=null,bookings=[],onBookingChange=null,onClose=null}){
 current?.close();
 const api=window.SKMBooking,channel=threadId?'thread':'booking',dialog=el('dialog',null,'skm-chat'),head=el('header');
 const brand=el('div',null,'skm-chat-brand'),mark=el('button',null,'skm-terminal-logo'),logo=el('img'),close=el('button',T('close'),'skm-chat-close');
 dialog.setAttribute('aria-label',(peerName||T('chat'))+(code?' #'+code:''));
 logo.src=new URL('logo-transparent.png',assetBase).href;logo.alt='SKINOMAKASE';mark.type=close.type='button';mark.setAttribute('aria-label',T('close'));mark.append(logo);brand.append(mark,close);
 head.append(brand,el('strong',peerName||'SKINOMAKASE','skm-chat-person'));
 const summary=el('div',null,'skm-chat-context');
 if(bookings.length>1){const select=el('select');select.setAttribute('aria-label',local('예약 선택','Select request'));
  for(const b of bookings){const o=el('option',[b.customer_name,b.city,'#'+(b.booking_code||b.label)].filter(Boolean).join(' · '));o.value=b.id;select.append(o);}select.value=bookingId;select.onchange=()=>onBookingChange?.(select.value);summary.append(select);
 }else if(code)summary.append(el('span','#'+code));
 if(context?.city)summary.append(el('span',context.city));
 if(context?.appt_at)summary.append(el('span',new Date(context.appt_at).toLocaleString(window.SKMLanguage?.locale)));
 else if(context?.dates?.length)summary.append(el('span',local('희망 날짜 · ','Requested · ')+context.dates.join(', ')));
 if(summary.childNodes.length)head.append(summary);
 const payment=el('button',local('결제 안내','Payment details'),'skm-payment-entry');payment.type='button';payment.hidden=true;payment.onclick=()=>window.SKMSessionPayment?.open(bookingId);
 const older=el('button',T('older')),list=el('div',null,'skm-chat-list'),form=el('form'),label=el('label'),input=el('textarea'),send=el('button',T('send')),status=el('p',T('loading'),'skm-chat-status'),toolbar=el('div',null,'skm-chat-toolbar');
 older.type='button';older.hidden=true;list.setAttribute('aria-label',T('chatHistory'));list.setAttribute('role','log');list.setAttribute('aria-live','polite');
 input.maxLength=threadId?2000:4000;input.rows=3;input.placeholder=T('placeholder');input.disabled=true;input.setAttribute('aria-label',T('messageLabel'));
 send.type='submit';send.disabled=true;status.setAttribute('role','status');label.append(input);form.append(label,send);dialog.append(head,toolbar,payment,older,list,form,status);document.body.append(dialog);
 const viewport=window.visualViewport,resize=()=>{dialog.classList.toggle('compact',(viewport?.height||innerHeight)<600);dialog.style.setProperty('--chat-viewport',(viewport?.height||innerHeight)+'px');dialog.style.setProperty('--chat-offset',(viewport?.offsetTop||0)+'px');};
 resize();viewport?.addEventListener('resize',resize);viewport?.addEventListener('scroll',resize);
 let stopped=false,loading=false,sending=false,ready=false,key='',pending=null,items=new Map(),timer=null,userId='';
 const active=()=>!stopped&&api.session()?.user?.id===userId;
 const translation=window.SKMTranslation?.mount({container:toolbar,kind:channel,id:threadId||bookingId,changed:()=>render(false)});
 if(studio)toolbar.prepend(window.SKMStudioLink(studio));else if(bookingId)window.SKMStudioInfo?.(bookingId).then(name=>{if(name&&active())toolbar.prepend(window.SKMStudioLink(name));}).catch(()=>{});
 const saved=()=>{try{return JSON.parse(localStorage.getItem(key)||'{}');}catch(_){return {};}};
 const save=()=>{try{localStorage.setItem(key,JSON.stringify({draft:input.value,pending}));}catch(_){}};
 const mine=m=>m.channel==='thread'?m.mine:m.sender_role===(admin?'admin':'customer');
 function render(scroll=false){
  const nearBottom=list.scrollHeight-list.scrollTop-list.clientHeight<70,height=list.scrollHeight,top=list.scrollTop;
  const sorted=[...items.values()].sort((a,b)=>Date.parse(a.created_at)-Date.parse(b.created_at)||(a.sequence||0)-(b.sequence||0)||a.id.localeCompare(b.id));list.replaceChildren();
  if(!sorted.length)list.append(el('p',T('chatEmpty'),'skm-chat-empty'));
  for(const m of sorted){const own=mine(m),card=el('article',null,'skm-chat-message'+(own?' mine':'')),name=el('strong',own?T('me'):admin?(peerName||T('customer')):'SKINOMAKASE'),body=el('p');linkedText(body,m.body);
   const time=el('time',new Date(m.created_at).toLocaleString(window.SKMLanguage?.locale||'en'));time.dateTime=m.created_at;card.append(name,body,time);if(m.channel===channel)translation?.render(body,{...m,mine:own});list.append(card);
  }
  translation?.update(sorted.filter(m=>m.channel===channel).map(m=>({...m,mine:mine(m)})));
  if(scroll||nearBottom)list.scrollTop=list.scrollHeight;else list.scrollTop=top+Math.max(0,list.scrollHeight-height);
 }
 const merge=rows=>{for(const m of rows)items.set(m.id,m);};
 async function read(mode='new'){
  const all=[...items.values()].filter(m=>m.channel==='booking'),cursor=mode==='older'?{before:Math.min(...all.map(m=>m.sequence))}:ready?{after:Math.max(0,...all.map(m=>m.sequence))}:{};
  const [rows,contact]=await Promise.all([bookingId?api.messages(bookingId,cursor):[],threadId?api.community('read',{id:threadId}):null]);if(!active())return false;
  if(contact&&(contact.paused||contact.kind&&contact.kind!=='session')){ready=false;input.disabled=send.disabled=true;throw Error('conversation unavailable');}
  merge(rows.map(m=>({...m,channel:'booking'})));
  if(contact){for(const [id,m]of items)if(m.channel==='thread')items.delete(id);merge(contact.messages.map(m=>({...m,channel:'thread'})));}
  if(rows.length||contact||!ready)render(!ready);
  if(!ready||mode==='older')older.hidden=!bookingId||rows.length<100;
  if(bookingId&&api.sessionPayment&&window.SKMSessionPayment)api.sessionPayment(bookingId).then(p=>{if(active())payment.hidden=!p;}).catch(()=>{});
  if(!document.hidden&&mode!=='older'&&list.scrollHeight-list.scrollTop-list.clientHeight<90){
   const reads=[];
   if(bookingId&&api.markBookingRead)reads.push(api.markBookingRead(bookingId,Math.max(0,...[...items.values()].filter(m=>m.channel==='booking').map(m=>m.sequence))));
   if(contact?.messages?.length&&api.markContactRead)reads.push(api.markContactRead(threadId,contact.messages[contact.messages.length-1].id));
   Promise.all(reads).then(()=>{if(!active())return;window.dispatchEvent(new Event('skm-messages-read'));if(parent!==window)parent.postMessage({skm:'messages-read'},location.origin==='null'?'*':location.origin);}).catch(()=>{});
  }ready=true;return true;
 }
 async function load(mode='new'){
  if(loading||sending||!active())return;loading=true;
  try{if(!await read(mode))return;input.disabled=!!pending;send.disabled=false;status.textContent=pending?T('retryNotice'):'';send.textContent=pending?T('retry'):T('send');}
  catch(e){if(active())status.textContent=e.status===401?T('relogin'):e.status===404?T('chatUnavailable'):T('chatLoadError');}
  finally{loading=false;}
 }
 input.addEventListener('input',save);
 form.onsubmit=async event=>{
  event.preventDefault();if(!ready||sending||!active())return;
  const body=input.value.trim();if(!body){status.textContent=T('writeMessage');return;}
  if(!pending){pending={id:crypto.randomUUID(),body,channel};save();}
  sending=true;send.disabled=input.disabled=true;status.textContent=T('sending');
  try{
   // Legacy retry drafts stay on their original booking channel.
   if((pending.channel||(bookingId?'booking':'thread'))==='thread')await api.community('send',{id:threadId,text:pending.body,client_id:pending.id});
   else await api.sendMessage(bookingId,pending.id,pending.body,admin);
   if(!active()||!await read())return;
   pending=null;input.value='';save();render(true);status.textContent=T('sent');send.textContent=T('send');
  }catch(e){if(active()){send.textContent=T('retry');status.textContent=e.status===401?T('relogin'):T('sendError');}}
  finally{sending=false;if(active()){send.disabled=!ready;input.disabled=!!pending||!ready;}}
 };
 older.onclick=()=>load('older');const onVisible=()=>{if(!document.hidden&&dialog.open)load();};
 function cleanup(){if(stopped)return;stopped=true;translation?.stop();clearInterval(timer);document.removeEventListener('visibilitychange',onVisible);window.removeEventListener('skm-account-changed',accountChanged);viewport?.removeEventListener('resize',resize);viewport?.removeEventListener('scroll',resize);dialog.remove();if(current?.dialog===dialog)current=null;onClose?.();}
 const accountChanged=()=>{if(!active()){dialog.close();cleanup();}};
 const dismiss=()=>{if(dialog.classList.contains('leaving'))return;if(matchMedia('(prefers-reduced-motion: reduce)').matches){dialog.close();return;}dialog.classList.add('leaving');const animation=dialog.animate([{opacity:1},{opacity:0}],{duration:220,easing:'ease-in',fill:'forwards'});animation.finished.then(()=>{if(dialog.open)dialog.close();}).catch(()=>{});};
 mark.onclick=close.onclick=dismiss;dialog.addEventListener('cancel',e=>{e.preventDefault();dismiss();});dialog.addEventListener('close',cleanup);
 current={dialog,close:()=>{dialog.close();cleanup();}};dialog.showModal();window.addEventListener('skm-account-changed',accountChanged);
 (async()=>{try{
  const expected=api.session()?.user?.id,user=await api.currentUser();if(stopped||!expected||user.id!==expected||api.session()?.user?.id!==expected)return;
  userId=user.id;key='skm-chat-v1:'+user.id+':'+(bookingId||'thread:'+threadId)+':'+(admin?'admin':'customer');
  const state=saved();pending=state.pending?.id&&state.pending?.body?state.pending:null;input.value=pending?.body||draft||state.draft||'';
  await load();if(stopped)return;timer=setInterval(()=>{if(!document.hidden&&dialog.open&&!sending)load();},8000);document.addEventListener('visibilitychange',onVisible);
 }catch(_){if(!stopped)status.textContent=T('relogin');}})();
 return current;
}
window.SKMChat={open,close:()=>current?.close()};
})();
