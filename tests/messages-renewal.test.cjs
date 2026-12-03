const {test}=require('node:test');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const model=require('../app/message-model.js');
const source=name=>fs.readFileSync(path.join(__dirname,'../app',name),'utf8');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};};
const plain=value=>JSON.parse(JSON.stringify(value));
const storage=(initial={})=>{const map=new Map(Object.entries(initial));return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k),key:i=>[...map.keys()][i],get length(){return map.size;},map};};
class Events {
  constructor(){this.listeners={};}
  addEventListener(name,fn){(this.listeners[name]??=[]).push(fn);}
  removeEventListener(name,fn){this.listeners[name]=(this.listeners[name]||[]).filter(x=>x!==fn);}
  dispatchEvent(event){for(const fn of this.listeners[event.type]||[])fn(event);return true;}
  async fire(type){const event={type,target:this,currentTarget:this,preventDefault(){}};if(this['on'+type])await this['on'+type](event);for(const fn of this.listeners[type]||[])await fn(event);await tick();}
}
// A minimal DOM that executes the real interaction handlers and refuses HTML parsing.
class Node extends Events {
  constructor(tag='div'){
    super();this.tagName=tag;this.children=[];this.attrs={};this.dataset={};this.className='';this._text='';this.value='';this.hidden=false;this.disabled=false;
    this.scrollTop=0;this.scrollHeight=200;this.clientHeight=400;this.style={setProperty(){}};
    this.classList={contains:n=>this.className.split(' ').includes(n),add:n=>{if(!this.classList.contains(n))this.className+=' '+n;},remove:n=>{this.className=this.className.split(' ').filter(x=>x!==n).join(' ');},toggle:(n,on)=>on?this.classList.add(n):this.classList.remove(n)};
  }
  set innerHTML(_){throw Error('Unsafe HTML parsing');}
  set textContent(value){this._text=String(value);this.children=[];}
  get textContent(){return this._text+this.children.map(n=>n.textContent).join('');}
  get childNodes(){return this.children;}
  append(...nodes){for(let node of nodes){if(typeof node==='string'){const text=new Node('#text');text.textContent=node;node=text;}node.parent=this;this.children.push(node);}}
  prepend(...nodes){for(const node of [...nodes].reverse()){node.parent=this;this.children.unshift(node);}}
  replaceChildren(...nodes){this.children=[];this._text='';this.append(...nodes);}
  remove(){if(this.parent)this.parent.children=this.parent.children.filter(n=>n!==this);}
  setAttribute(name,value){this.attrs[name]=String(value);}
  getAttribute(name){return this.attrs[name]??null;}
  walk(){return this.children.flatMap(n=>[n,...n.walk()]);}
  querySelectorAll(selector){return this.walk().filter(n=>selector.split(',').some(s=>s.startsWith('#')?n.id===s.slice(1):s.startsWith('.')?n.className.split(' ').includes(s.slice(1)):s==='[data-filter]'?n.dataset.filter!==undefined:n.tagName===s));}
  querySelector(selector){return this.querySelectorAll(selector)[0]||null;}
  showModal(){this.open=true;}
  close(){this.open=false;this.dispatchEvent({type:'close'});}
  animate(){return {finished:Promise.resolve()};}
  focus(){}
}
function domHarness(options={}){
  let uid=options.user===undefined?'alice':options.user,request=0;
  const body=new Node('body'),document=new Events(),window=new Events(),calls=[],timers=new Map(),locals=storage(options.saved);
  document.body=body;document.currentScript={src:'https://skinomakase.test/app/chat.js'};document.hidden=false;
  document.createElement=t=>new Node(t);document.createTextNode=t=>{const n=new Node('#text');n.textContent=t;return n;};
  document.querySelector=s=>body.querySelector(s);document.querySelectorAll=s=>body.querySelectorAll(s);
  const ids={};
  if(options.inbox){
    for(const id of ['message-list','message-status','message-search','message-hint','new-message','message-refresh']){const n=new Node(id==='message-search'?'input':id==='new-message'||id==='message-refresh'?'button':'div');n.id=id;ids[id]=n;body.append(n);}
    const heading=new Node('h1');heading.className='message-heading';body.append(heading);
    for(const f of ['all','reply','unread']){const n=new Node('button');n.dataset.filter=f;body.append(n);}
  }
  const bookingRows=[...(options.bookingRows||[])],threadRows=[...(options.threadRows||[])];
  const api={
    session:()=>uid?{user:{id:uid}}:null,
    currentUser:async()=>options.currentUser?options.currentUser():{id:uid},
    messages:async(id,cursor)=>{calls.push({action:'messages',id,cursor});return options.messages?options.messages(id,cursor):bookingRows;},
    community:async(action,p)=>{
      calls.push({action:'community:'+action,p});if(options.community)return options.community(action,p);
      if(action==='read')return {kind:'session',paused:false,messages:threadRows};
      if(action==='send'){threadRows.push({id:p.client_id,body:p.text,mine:true,created_at:'2026-12-03T10:30:00Z'});return true;}
    },
    sendMessage:async(id,key,text,admin)=>{calls.push({action:'sendMessage',id,key,text,admin});if(options.sendMessage)return options.sendMessage(id,key,text,admin);bookingRows.push({id:key,body:text,sender_role:admin?'admin':'customer',sequence:100,created_at:'2026-12-03T10:30:00Z'});return bookingRows.at(-1);},
    markBookingRead:async(id,sequence)=>{calls.push({action:'markBookingRead',id,sequence});},
    markContactRead:async(id,message)=>{calls.push({action:'markContactRead',id,message});},
    messageInbox:async()=>{calls.push({action:'messageInbox',user:uid});return options.messageInbox?options.messageInbox():options.rows||[];},
    desk:async()=>{calls.push({action:'desk',user:uid});return options.desk?options.desk():'thread-new';}
  };
  window.SKMBooking=api;window.SKMLanguage={code:'en',locale:'en-US',t:key=>key};window.parent=window;
  const navigations=[],location={href:'https://skinomakase.test/app/messages.html'+(options.search||''),search:options.search||'',origin:'https://skinomakase.test',assign:url=>navigations.push(url)};
  const context={window,document,location,parent:window,localStorage:locals,URL,URLSearchParams,Date,Intl,Event,innerHeight:800,crypto:{randomUUID:()=>`request-${++request}`},matchMedia:()=>({matches:true}),setInterval:fn=>{const id=timers.size+1;timers.set(id,fn);return id;},clearInterval:id=>timers.delete(id)};
  vm.createContext(context);vm.runInContext(source('chat.js'),context);
  if(options.inbox){vm.runInContext(source('message-model.js'),context);vm.runInContext(source('messages.js'),context);}
  return {body,document,window,api,calls,ids,locals,navigations,timers,open:p=>window.SKMChat.open(p),setUser:id=>{uid=id;},async emit(type){await window.fire(type);},async ready(){await tick();await tick();},dialog:()=>body.querySelector('dialog'),history:()=>body.querySelector('.skm-chat-list'),async submit(text){const form=body.querySelector('dialog').querySelector('form');if(text!==undefined)form.querySelector('textarea').value=text;await form.fire('submit');},async poll(){for(const fn of [...timers.values()])fn();await tick();await tick();}};
}

const linkedRows=()=>[
 {kind:'booking',id:'booking-1',thread_id:'session-1',booking_code:'CODE1',label:'CODE1',customer_name:'Alice',city:'Singapore',updated_at:'2026-12-01T00:00:00Z',unread:2,admin:true,status:'scheduled',preview:'booking context',last_mine:true},
 {kind:'booking',id:'booking-2',thread_id:'session-1',booking_code:'CODE2',label:'CODE2',customer_name:'Alice',city:'Tokyo',updated_at:'2026-12-02T00:00:00Z',unread:0,admin:true,status:'new',preview:'other request',last_mine:true},
 {kind:'thread',id:'session-1',thread_id:'session-1',thread_kind:'session',customer_name:'Alice',label:'SKINOMAKASE SESSION',updated_at:'2026-12-03T00:00:00Z',unread:1,admin:true,preview:'customer latest',last_mine:false},
 {kind:'thread',id:'peer-1',thread_kind:'glove',label:'Glove owner',customer_name:'Bob',updated_at:'2026-12-02T12:00:00Z',unread:0,admin:false}
];
test('model groups only explicitly linked session records and retains every booking context',()=>{
  const groups=model.conversations(linkedRows());assert.equal(groups.length,2);
  const g=groups[0];assert.equal(g.threadId,'session-1');assert.equal(g.bookings.length,2);assert.equal(g.name,'Alice');assert.equal(g.unread,3);assert.equal(g.needsReply,true);assert.equal(g.preview,'customer latest');
  assert.deepEqual(g.cities,['Tokyo','Singapore']);assert.equal(groups[1].session,false);assert.equal(groups[1].threadId,null);
  assert.equal(model.find(linkedRows(),'booking','booking-1').threadId,'session-1');assert.equal(model.find(linkedRows(),'thread','not-returned'),undefined);
});
test('model never merges people by name or fabricates a link in legacy rows',()=>{
  const rows=[{kind:'booking',id:'a',customer_name:'Same',updated_at:'bad'},{kind:'booking',id:'b',customer_name:'Same',updated_at:'bad'},{kind:'thread',id:'s',thread_kind:'session',customer_name:'Same'},{kind:'other',id:'private-unknown',customer_name:'secret'}];
  const groups=model.conversations(rows);assert.equal(groups.length,3);assert.ok(groups.every(g=>!g.entries.some(r=>r.id==='private-unknown')));
  assert.equal(groups.find(g=>g.entries[0].id==='s').name,'SKINOMAKASE');assert.equal(model.conversations(null).length,0);
});
test('linked unread counts include each booking and shared inquiry exactly once',()=>{
 const common={thread_id:'shared',thread_kind:'session',thread_unread:3,admin:true};
 const one=[{...common,kind:'booking',id:'a',booking_id:'a',booking_unread:2,unread:5},{...common,kind:'thread',id:'shared',booking_id:'a',booking_unread:2,unread:5}];
 assert.equal(model.conversations(one)[0].unread,5);
 const several=[one[0],{...common,kind:'booking',id:'b',booking_id:'b',booking_unread:4,unread:7},{...common,kind:'thread',id:'shared',booking_id:null,booking_unread:0,unread:3}];
 assert.equal(model.conversations(several)[0].unread,9);
});

test('combined chat orders booking and inquiry history by time and safely renders literal HTML and links',async()=>{
  const h=domHarness({bookingRows:[{id:'b2',sequence:2,body:'second booking',sender_role:'admin',created_at:'2026-12-03T10:02:00Z'},{id:'b1',sequence:1,body:'first booking',sender_role:'customer',created_at:'2026-12-03T10:00:00Z'}],threadRows:[{id:'t1',body:'<img src=x onerror=alert(1)> https://safe.test/path. javascript:alert(1) https://user:pass@private.test/',mine:false,created_at:'2026-12-03T10:01:00Z'}]});
  h.open({bookingId:'b',threadId:'t'});await h.ready();
  const cards=h.history().querySelectorAll('article');assert.equal(cards.length,3);
  assert.equal(cards[0].querySelector('p').textContent,'first booking');assert.match(cards[1].querySelector('p').textContent,/<img src=x/);assert.equal(cards[2].querySelector('p').textContent,'second booking');
  assert.equal(h.history().querySelectorAll('img').length,0);const links=h.history().querySelectorAll('a');assert.equal(links.length,1);assert.equal(links[0].href,'https://safe.test/path');assert.equal(links[0].rel,'noopener noreferrer');
  assert.ok(h.calls.some(c=>c.action==='markBookingRead'&&c.sequence===2));assert.ok(h.calls.some(c=>c.action==='markContactRead'&&c.message==='t1'));
});
test('new messages use the canonical inquiry thread and failed sends retain an idempotent key',async()=>{
  let failures=1;const h=domHarness({community:async(action,p)=>{if(action==='read')return {kind:'session',messages:[]};if(failures--)throw Error('temporary');return true;}});
  h.open({bookingId:'b',threadId:'t'});await h.ready();await h.submit('New inquiry');await h.submit();
  const sent=h.calls.filter(c=>c.action==='community:send');assert.equal(sent.length,2);assert.equal(sent[0].p.id,'t');assert.equal(sent[0].p.client_id,sent[1].p.client_id);assert.equal(sent[0].p.text,'New inquiry');assert.equal(h.calls.filter(c=>c.action==='sendMessage').length,0);
  assert.equal(h.dialog().querySelector('textarea').value,'');
});
test('legacy pending retries retain the original booking channel even after thread linking',async()=>{
  const key='skm-chat-v1:alice:b:customer',h=domHarness({saved:{[key]:JSON.stringify({draft:'old',pending:{id:'legacy-id',body:'Pending legacy body'}})}});
  h.open({bookingId:'b',threadId:'t'});await h.ready();assert.equal(h.dialog().querySelector('textarea').value,'Pending legacy body');await h.submit();
  const sent=h.calls.filter(c=>c.action==='sendMessage');assert.equal(sent.length,1);assert.equal(sent[0].id,'b');assert.equal(sent[0].key,'legacy-id');assert.equal(sent[0].text,'Pending legacy body');assert.equal(h.calls.filter(c=>c.action==='community:send').length,0);
});
test('a successful send followed by a failed reload keeps its retry key without duplicating the request',async()=>{
  let reads=0;const h=domHarness({community:async action=>{if(action==='read'){if(++reads===2)throw Error('read failed');return {kind:'session',messages:[]};}return true;}});
  h.open({threadId:'t'});await h.ready();await h.submit('Sent once');await h.submit();
  const sends=h.calls.filter(c=>c.action==='community:send');assert.equal(sends.length,2);assert.equal(sends[0].p.client_id,sends[1].p.client_id);
});
test('account changes close a visible chat and a late read cannot restore private messages',async()=>{
  const later=deferred();let count=0;const h=domHarness({messages:async()=>++count===1?[{id:'old',body:'PRIVATE ALICE',sequence:1,sender_role:'customer',created_at:'2026-12-03'}]:later.promise});
  h.open({bookingId:'b'});await h.ready();assert.match(h.body.textContent,/PRIVATE ALICE/);const pending=h.poll();await tick();h.setUser('bob');await h.emit('skm-account-changed');later.resolve([{id:'late',body:'LATE PRIVATE',sequence:2,created_at:'2026-12-04'}]);await pending;await h.ready();
  assert.equal(h.dialog(),null);assert.doesNotMatch(h.body.textContent,/PRIVATE/);assert.equal(h.timers.size,0);
});
test('sign-out while user verification is pending closes the chat and prevents history fetches',async()=>{
  const pending=deferred(),h=domHarness({currentUser:()=>pending.promise});h.open({bookingId:'b',threadId:'t'});
  h.setUser(null);await h.emit('skm-account-changed');pending.resolve({id:'alice'});await h.ready();
  assert.equal(h.dialog(),null);assert.equal(h.calls.filter(c=>c.action==='messages'||c.action==='community:read').length,0);
});
test('an account change before submit blocks every send, and an in-flight send cannot clear the old draft',async()=>{
  const pending=deferred(),key='skm-chat-v1:alice:b:customer',h=domHarness({sendMessage:()=>pending.promise});h.open({bookingId:'b'});await h.ready();
  const form=h.dialog().querySelector('form');const send=h.submit('Keep old draft');await tick();h.setUser('bob');await h.emit('skm-account-changed');pending.resolve({id:'sent'});await send;
  assert.equal(h.dialog(),null);assert.equal(JSON.parse(h.locals.getItem(key)).pending.body,'Keep old draft');const count=h.calls.filter(c=>c.action==='sendMessage').length;await form.fire('submit');assert.equal(h.calls.filter(c=>c.action==='sendMessage').length,count);
});
test('paused or unexpected contact channels disable sending rather than reuse the booking composer',async()=>{
  for(const contact of [{kind:'session',paused:true,messages:[]},{kind:'glove',messages:[]}]){
    const h=domHarness({community:async()=>contact});h.open({bookingId:'b',threadId:'t'});await h.ready();await h.submit('Must not send');
    assert.equal(h.dialog().querySelector('textarea').disabled,true);assert.equal(h.calls.filter(c=>c.action==='sendMessage'||c.action==='community:send').length,0);
  }
});

test('inbox booking choice opens the chosen context while keeping its canonical thread',async()=>{
  const h=domHarness({inbox:true,rows:linkedRows(),search:'?booking=booking-1'});await h.ready();
  assert.ok(h.calls.some(c=>c.action==='messages'&&c.id==='booking-1'));let select=h.dialog().querySelector('select');assert.equal(select.value,'booking-1');assert.equal(select.children.length,2);
  select.value='booking-2';await select.fire('change');await h.ready();assert.equal(h.body.querySelectorAll('dialog').length,1);assert.ok(h.calls.some(c=>c.action==='messages'&&c.id==='booking-2'));
  await h.submit('same person');assert.equal(h.calls.filter(c=>c.action==='community:send').at(-1).p.id,'session-1');
});
test('peer inquiries remain separate routes and missing deep-link IDs never trigger a read',async()=>{
  const h=domHarness({inbox:true,rows:linkedRows(),search:'?thread=not-returned'});await h.ready();assert.equal(h.dialog(),null);assert.match(h.ids['message-status'].textContent,/not available/);
  const peer=h.ids['message-list'].children.find(n=>n.textContent.includes('Bob'));await peer.fire('click');assert.deepEqual(h.navigations,['community.html?view=thread&id=peer-1']);assert.equal(h.calls.filter(c=>c.action==='messages').length,0);
});
test('inbox identity change clears old rows and suppresses a late result from the prior user',async()=>{
  const pending=deferred();let count=0;const h=domHarness({inbox:true,messageInbox:()=>++count===1?pending.promise:Promise.resolve([{kind:'thread',id:'bob-thread',thread_kind:'session',customer_name:'Bob',label:'Bob only',updated_at:'2026-12-03'}])});
  h.setUser('bob');await h.emit('skm-account-changed');pending.resolve(linkedRows());await h.ready();
  assert.doesNotMatch(h.ids['message-list'].textContent,/Alice|CODE1|Singapore/);assert.equal(h.ids['message-list'].children.length,1);
});
test('inbox renders names and previews as text and filters by reply state',async()=>{
  const rows=linkedRows();rows[2].customer_name='<script>name</script>';rows[2].preview='<img onerror=alert(1)>';
  const h=domHarness({inbox:true,rows});await h.ready();assert.match(h.ids['message-list'].textContent,/<img onerror/);assert.equal(h.ids['message-list'].querySelectorAll('img').length,0);
  await h.body.querySelectorAll('[data-filter]').find(n=>n.dataset.filter==='reply').fire('click');assert.equal(h.ids['message-list'].children.length,1);
});

function backendHarness(handler){
  const store=storage(),sessionFor=id=>({access_token:'dummy-access-'+id,refresh_token:'dummy-refresh-'+id,expires_at:Date.now()+3600000,user:{id,email:id+'@example.test'}});
  store.setItem('skm-customer-session-v1',JSON.stringify(sessionFor('alice')));
  const window=new Events();window.parent=window;window.navigator={};
  const document={currentScript:{src:'https://skinomakase.test/app/skm-backend.js'},createElement:tag=>new Node(tag),head:new Node('head')};
  const calls=[],respond=(value,status=200)=>({ok:status>=200&&status<300,status,text:async()=>JSON.stringify(value)});
  const fetch=async(url,options)=>{const call={path:new URL(url).pathname,query:new URL(url).search,url,options,body:typeof options?.body==='string'?JSON.parse(options.body):options?.body};calls.push(call);return handler?handler(call,respond):respond(true);};
  vm.runInNewContext(source('skm-backend.js'),{window,document,localStorage:store,sessionStorage:storage(),fetch,URL,URLSearchParams,Date,Event,AbortController,AbortSignal,setTimeout,clearTimeout,crypto:require('node:crypto').webcrypto,TextEncoder,Uint8Array,location:{href:'https://skinomakase.test/app/messages.html',protocol:'https:',hostname:'skinomakase.test',pathname:'/app/messages.html',search:''},history:{replaceState(){}},btoa});
  return {api:window.SKMBooking,window,calls,respond,store,setUser(id){if(id)store.setItem('skm-customer-session-v1',JSON.stringify(sessionFor(id)));else store.removeItem('skm-customer-session-v1');}};
}
test('backend prefers inbox v2 and does not downgrade on an authorization error',async()=>{
  for(const status of [200,403]){
    const h=backendHarness((call,res)=>call.path.endsWith('skm_verified_app_user')?res(true):res(status===200?linkedRows():{message:'denied'},status));
    if(status===200)assert.equal((await h.api.messageInbox()).length,4);else await assert.rejects(h.api.messageInbox(),e=>e.status===403);
    assert.equal(h.calls.filter(c=>c.path.endsWith('/skm_message_inbox')).length,0);
  }
});
test('backend 404 fallback enriches old rows without guessing booking-to-inquiry associations',async()=>{
  const h=backendHarness((call,res)=>{
    if(call.path.endsWith('skm_verified_app_user'))return res(true);
    if(call.path.endsWith('skm_message_inbox_v2'))return res({message:'missing'},404);
    if(call.path.endsWith('/skm_message_inbox'))return res([{kind:'booking',id:'b',label:'OLD',unread:0},{kind:'thread',id:'t',label:'SKINOMAKASE SESSION'}]);
    if(call.path.endsWith('skm_is_admin'))return res(false);
    if(call.path.endsWith('skm_my_bookings'))return res([{id:'b',name:'Private person',city:'Tokyo',dates:['2026-12-05'],status:'new'}]);
    if(call.path.endsWith('skm_community'))return res([{id:'t',kind:'session',peer:'Studio'}]);
    throw Error('unexpected endpoint '+call.path);
  });
  const rows=await h.api.messageInbox();assert.equal(rows[0].city,'Tokyo');assert.equal(rows[0].customer_name,'SKINOMAKASE');assert.equal(rows[0].thread_id,undefined);assert.equal(rows[1].thread_kind,'session');assert.equal(model.conversations(plain(rows)).length,2);
});
test('backend never sends after an account switch during identity verification',async()=>{
  const gate=deferred(),h=backendHarness((call,res)=>call.path.endsWith('skm_verified_app_user')?gate.promise:res({ok:true}));
  const sending=h.api.sendMessage('b','request','private text');await tick();h.setUser('bob');gate.resolve(h.respond(true));
  await assert.rejects(sending,e=>e.status===401);assert.equal(h.calls.filter(c=>c.path.endsWith('skm_send_message')).length,0);
});
test('backend never retries a rejected old-account message using the new account token',async()=>{
  const pending=deferred(),h=backendHarness((call,res)=>call.path.endsWith('skm_verified_app_user')?res(true):pending.promise);
  const sending=h.api.sendMessage('b','retry-key','private text');await tick();h.setUser('bob');pending.resolve(h.respond({message:'expired'},401));
  await assert.rejects(sending,e=>e.status===401);assert.equal(h.calls.filter(c=>c.path.endsWith('skm_send_message')).length,1);assert.ok(h.calls.every(c=>c.options.headers.Authorization!=='Bearer dummy-access-bob'));
});
test('backend retries a same-account 401 with the same message key after refreshing',async()=>{
  let sends=0;const h=backendHarness((call,res)=>{
    if(call.path.endsWith('skm_verified_app_user'))return res(true);
    if(call.path.endsWith('/token'))return res({access_token:'new-dummy-access',refresh_token:'new-dummy-refresh',expires_in:3600,user:{id:'alice'}});
    if(call.path.endsWith('skm_send_message'))return ++sends===1?res({message:'expired'},401):res({id:'sent'});
    throw Error('unexpected '+call.path);
  });
  assert.equal((await h.api.sendMessage('b','stable-key','same body')).id,'sent');
  const sent=h.calls.filter(c=>c.path.endsWith('skm_send_message'));assert.equal(sent.length,2);assert.deepEqual(sent[0].body,sent[1].body);assert.equal(sent[1].options.headers.Authorization,'Bearer new-dummy-access');
});
test('backend signed images use the private bucket, a short lifetime and the Supabase origin',async()=>{
  let signed='/object/sign/skm-community-media/path?token=dummy';const h=backendHarness((call,res)=>call.path.endsWith('skm_verified_app_user')?res(true):res({signedURL:signed}));
  const url=await h.api.cityCommunityImage('1880252/alice/photo.jpg');assert.match(url,/^https:\/\/qltzjfzpucyophocyesk\.supabase\.co\/storage\/v1\/object\/sign\/skm-community-media\//);
  const sign=h.calls.find(c=>c.path.includes('/object/sign/'));assert.equal(sign.body.expiresIn,900);assert.match(sign.path,/skm-community-media\/1880252\/alice\/photo\.jpg$/);
  signed='https://untrusted.test/image';await assert.rejects(h.api.cityCommunityImage('path'),/Invalid image URL/);
});
test('backend upload account checks block late uploads and validate file type and size before storage writes',async()=>{
  const gate=deferred(),h=backendHarness((call,res)=>call.path.endsWith('/user')?gate.promise:res(true));
  const uploading=h.api.cityCommunityUpload('1880252',{type:'image/jpeg',size:100});await tick();h.setUser('bob');gate.resolve(h.respond({id:'alice'}));
  await assert.rejects(uploading,e=>e.status===401);assert.equal(h.calls.filter(c=>c.path.includes('/storage/')).length,0);
  const valid=backendHarness((call,res)=>call.path.endsWith('/user')?res({id:'alice'}):res(true));
  for(const file of [{type:'image/svg+xml',size:100},{type:'image/png',size:0},{type:'image/webp',size:5242881}])await assert.rejects(valid.api.cityCommunityUpload('1880252',file),/invalid image/);
  assert.equal(valid.calls.filter(c=>c.path.includes('/storage/')).length,0);
});
