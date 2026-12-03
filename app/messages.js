(() => {
 'use strict';
 const api=window.SKMBooking,model=window.SKMMessageModel,list=document.querySelector('#message-list'),status=document.querySelector('#message-status');
 const query=new URLSearchParams(location.search);let loading=false,rows=[],filter='all',opened=false,revision=0;
 const ko=()=>window.SKMLanguage?.code==='ko',copy=(a,b)=>ko()?a:b;
 const make=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
 function open(group,booking){
  const chosen=group.bookings.find(r=>r.id===booking)||group.bookings[0];
  if(!group.session){location.assign('community.html?view=thread&id='+encodeURIComponent(group.entries[0].id));return;}
  window.SKMChat.open({bookingId:chosen?.id,threadId:group.threadId,code:chosen?.booking_code||chosen?.label||'',admin:group.admin,peerName:group.name,
   context:chosen,bookings:group.bookings,studio:chosen?.studio,onClose:refresh,onBookingChange:id=>open(group,id)});
 }
 function paint(){
  const groups=model.conversations(rows),search=document.querySelector('#message-search').value.trim().toLowerCase();list.replaceChildren();
  document.querySelector('.message-heading').textContent=copy('메시지','Messages');
  document.querySelector('#message-hint').textContent=copy('예약과 문의를 한곳에서 이어가세요.','Your bookings and inquiries, together.');
  document.querySelector('#new-message').textContent=copy('+ 새 문의','+ New inquiry');
  document.querySelector('#message-search').placeholder=copy('이름 · 도시 · 메시지 검색','Search name, city or message');
  const counts={all:groups.length,reply:groups.filter(g=>g.needsReply).length,unread:groups.filter(g=>g.unread).length};
  document.querySelectorAll('[data-filter]').forEach(b=>{const f=b.dataset.filter;b.textContent=({all:copy('전체','All'),reply:copy('내 답장 필요','Needs my reply'),unread:copy('안 읽음','Unread')})[f]+' '+counts[f];b.setAttribute('aria-pressed',String(filter===f));b.hidden=f==='reply'&&!groups.some(g=>g.admin);});
  const shown=groups.filter(g=>(filter!=='reply'||g.needsReply)&&(filter!=='unread'||g.unread)&&(!search||[g.name,g.preview,...g.cities,...g.bookings.map(b=>b.label)].join(' ').toLowerCase().includes(search)));
  for(const g of shown){
   const b=make('button',null,'message-row');b.type='button';
   const heading=make('span',null,'message-row-heading');heading.append(make('strong',g.name));
   if(g.unread){const badge=make('span',g.unread,'message-count');badge.setAttribute('aria-label',copy('안 읽은 메시지 ','Unread messages ')+g.unread);heading.append(badge);}
   b.append(heading,make('span',g.cities.join(' · ')||copy(g.session?'타투 상담':'개별 문의',g.session?'Tattoo consultation':'Direct inquiry'),'message-meta'));
   b.append(make('span',g.preview||copy('예약 내용과 대화 보기','View request and conversation'),'message-preview'));
   const meta=make('span',null,'message-row-footer');
   meta.append(make('span',g.needsReply?copy('내 답장 필요','Needs my reply'):g.unread?copy('새 메시지','New message'):copy('대화 보기','Open conversation')));
   if(g.bookings.length)meta.append(make('span',copy('예약 ','Requests ')+g.bookings.length));
   if(Date.parse(g.updated_at))meta.append(make('time',new Date(g.updated_at).toLocaleString(window.SKMLanguage?.locale,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})));
   b.append(meta);b.onclick=()=>open(g);list.append(b);
  }
  status.textContent=shown.length?'':search||filter!=='all'?copy('해당하는 대화가 없어요.','No matching conversations.'):copy('아직 메시지가 없어요. 새 문의를 보내면 이곳에서 답장을 확인할 수 있어요.','No messages yet. Start an inquiry and find the reply here.');
  document.querySelector('#new-message').hidden=groups.some(g=>g.admin);
 }
 async function refresh(){
  if(loading||document.hidden)return;loading=true;const uid=api.session()?.user?.id,run=++revision;
  try{
   const result=await api.messageInbox();if(uid!==api.session()?.user?.id||run!==revision)return;rows=result;paint();
   if(!opened){const type=query.has('thread')?'thread':'booking',id=query.get(type);if(id){opened=true;const group=model.find(rows,type,id);if(group)open(group,type==='booking'?id:null);else status.textContent=copy('이 계정에서 열 수 없는 대화예요.','This conversation is not available to this account.');}}
  }catch(e){if(uid!==api.session()?.user?.id||run!==revision)return;status.textContent=e.status===401?copy('다시 로그인해 주세요.','Please sign in again.'):copy('메시지를 불러오지 못했어요. 다시 시도해 주세요.','Could not load messages. Please try again.');}
  finally{if(run===revision)loading=false;}
 }
 document.querySelector('#new-message').onclick=async()=>{const button=document.querySelector('#new-message'),uid=api.session()?.user?.id;button.disabled=true;try{const id=await api.desk('session');if(uid!==api.session()?.user?.id)return;location.assign('messages.html?thread='+encodeURIComponent(id));}catch(e){status.textContent=copy('문의를 열지 못했어요. 다시 시도해 주세요.','Could not start the inquiry. Please try again.');}finally{button.disabled=false;}};
 document.querySelector('#message-search').addEventListener('input',paint);document.querySelector('#message-refresh').onclick=refresh;
 document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{filter=b.dataset.filter;paint();});
 window.addEventListener('skm-account-changed',()=>{++revision;rows=[];list.replaceChildren();window.SKMChat?.close();opened=false;loading=false;refresh();});
 document.addEventListener('visibilitychange',refresh);window.addEventListener('skm-language',paint);
 const timer=setInterval(refresh,12000);window.addEventListener('pagehide',()=>clearInterval(timer));refresh();
})();
