const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const script=fs.readFileSync(path.join(__dirname,'../app/city-community.js'),'utf8');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};};
// A deliberately small DOM double: HTML parsing is forbidden, making unsafe text rendering fail.
class Node {
  constructor(tag='div'){this.tagName=tag;this.children=[];this.attrs={};this.listeners={};this.dataset={};this.className='';this.value='';this.hidden=false;this.disabled=false;this._text='';this.classList={toggle:(name,on)=>{const a=this.className.split(' ').filter(x=>x && x!==name);if(on)a.push(name);this.className=a.join(' ');}};}
  set innerHTML(value){throw Error('HTML rendering is not allowed');}
  set textContent(value){this._text=String(value);this.children=[];}
  get textContent(){return this._text+this.children.map(x=>x.textContent).join('');}
  append(...nodes){for(const node of nodes){node.parent=this;this.children.push(node);}}
  replaceChildren(...nodes){this._text='';this.children=[];this.append(...nodes);}
  remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);}
  setAttribute(key,value){this.attrs[key]=String(value);}
  getAttribute(key){return this.attrs[key] ?? null;}
  addEventListener(name,fn){(this.listeners[name]??=[]).push(fn);}
  async fire(name){await Promise.all((this.listeners[name] || []).map(fn=>fn({currentTarget:this,target:this,preventDefault(){}})));await tick();}
  querySelectorAll(selector){const rules=selector.split(',');return this.walk().filter(n=>rules.some(rule=>rule==='[data-copy]'?n.dataset.copy:rule.startsWith('#')?n.id===rule.slice(1):rule.startsWith('.')?n.className.split(' ').includes(rule.slice(1)):n.tagName===rule));}
  querySelector(selector){return this.querySelectorAll(selector)[0] || null;}
  walk(){return this.children.flatMap(n=>[n,...n.walk()]);}
  focus(){this.focused=true;}
}
function harness(options={}){
  let uid=options.user===undefined?'alice':options.user,uuid=0;
  const root=new Node('body'),ids={};for(const id of ['city-list','city-name','city-access','city-content','member-admin','community-status','refresh']){const node=new Node(id==='refresh'?'button':'div');node.id=id;ids[id]=node;root.append(node);}
  const listeners={},calls=[],images=[];
  const document={documentElement:{},visibilityState:'visible',createElement:tag=>new Node(tag),getElementById:id=>root.walk().find(n=>n.id===id),querySelectorAll:s=>root.querySelectorAll(s),addEventListener:(n,f)=>{(listeners[n]??=[]).push(f);}};
  const access=options.access || {admin:false,cities:[{city:'1880252',name:'Singapore',allowed:true},{city:'1850147',name:'Tokyo',allowed:false}]};
  const api={session:()=>uid?{user:{id:uid}}:null,cityCommunity:async(action,p)=>{calls.push({action,p});if(options.rpc)return options.rpc(action,p);if(action==='access')return access;if(action==='feed')return {city:p.city,posts:options.posts || []};return {id:'written'};},cityCommunityImage:async p=>{images.push(p);return options.image?options.image(p):'https://store.test/private.jpg';},cityCommunityUpload:options.upload || (async()=> '1880252/alice/photo.jpg')};
  if(options.missing)delete api.cityCommunity;
  const window={SKMBooking:api,SKM_BOOKING:{url:'https://store.test'},SKMLanguage:{code:options.language || 'en',locale:'en-US'},addEventListener:(n,f)=>{(listeners[n]??=[]).push(f);},confirm:()=>true};window.parent=window;
  const location={href:'https://skinomakase.test/app/city-community.html?city=1880252',search:'?city=1880252'};
  const BrowserURL=class extends URL {};BrowserURL.createObjectURL=()=> 'blob:preview';BrowserURL.revokeObjectURL=()=>{};
  const context={window,document,location,history:{replaceState(_a,_b,url){location.href=String(url);}},URL:BrowserURL,URLSearchParams,Intl,Date,crypto:{randomUUID:()=>`request-${++uuid}`}};
  vm.runInNewContext(script,context);
  return {root,ids,calls,images,api,window,async ready(){await tick();await tick();},async emit(name){await Promise.all((listeners[name] || []).map(f=>f({})));await tick();},setUser(id){uid=id;},find(text){return root.walk().find(n=>n.tagName==='button' && n.textContent===text);}};
}
test('signed-out and missing-backend states make no feed request',async()=>{
  const h=harness({user:''});await h.ready();assert.equal(h.calls.length,0);assert.match(h.ids['city-content'].textContent,/Sign in/);
  const missing=harness({missing:true});await missing.ready();assert.match(missing.ids['city-content'].textContent,/not available yet/);
});
test('a locked city never requests posts or images and has abstract placeholders only',async()=>{
  const h=harness({access:{admin:false,cities:[{city:'1880252',name:'Singapore',allowed:false}]}});await h.ready();
  assert.deepEqual(h.calls.map(x=>x.action),['access']);assert.equal(h.images.length,0);assert.match(h.ids['city-content'].textContent,/only after the artist/);assert.equal(h.root.querySelectorAll('.locked-sample').length,2);assert.equal(h.root.querySelectorAll('form').length,0);
});
test('an approved member gets literal text, comments, and no admin panel',async()=>{
  const attack='<img src=x onerror=alert(1)>',h=harness({posts:[{id:'post',body:attack,author_name:attack,mine:false,created_at:'2026-12-03',comments:[{id:'c',body:'Comment text',author_name:'B'}]}]});await h.ready();
  assert.match(h.ids['city-content'].textContent,/<img src=x onerror=alert\(1\)>/);assert.match(h.ids['city-content'].textContent,/Comment text/);assert.equal(h.root.querySelectorAll('img').length,0);assert.equal(h.ids['member-admin'].hidden,true);assert.equal(h.find('Delete'),undefined);
});
test('switching cities discards a late private response and never requests the locked feed',async()=>{
  const pending=deferred();const h=harness({rpc:async(action,p)=>action==='access'?{admin:false,cities:[{city:'1880252',name:'Singapore',allowed:true},{city:'1850147',name:'Tokyo',allowed:false}]}:pending.promise});await tick();
  const tokyo=h.ids['city-list'].children.find(n=>n.textContent.startsWith('Tokyo'));await tokyo.fire('click');pending.resolve({city:'1880252',posts:[{id:'x',body:'PRIVATE LATE TEXT'}]});await h.ready();
  assert.doesNotMatch(h.root.textContent,/PRIVATE LATE TEXT/);assert.deepEqual(h.calls.filter(x=>x.action==='feed').map(x=>x.p.city),['1880252']);assert.match(h.ids['city-name'].textContent,/Tokyo/);
});
test('account changes immediately clear private content and discard pending image URLs',async()=>{
  const pending=deferred(),h=harness({posts:[{id:'p',body:'PRIVATE',image_path:'private/path',comments:[]}],image:()=>pending.promise});await h.ready();assert.match(h.root.textContent,/PRIVATE/);
  h.setUser('');await h.emit('skm-account-changed');pending.resolve('https://store.test/secret.jpg');await h.ready();
  assert.doesNotMatch(h.root.textContent,/PRIVATE/);assert.equal(h.root.querySelectorAll('img').length,0);assert.match(h.root.textContent,/Sign in/);
});
test('a late rejection from the previous city cannot replace the new city wall',async()=>{
  const pending=deferred(),h=harness({rpc:async(action,p)=>action==='access'?{admin:false,cities:[{city:'1880252',name:'Singapore',allowed:true},{city:'1850147',name:'Tokyo',allowed:true}]}:p.city==='1880252'?pending.promise:{city:p.city,posts:[{id:'tokyo',body:'Tokyo wall',comments:[]}]}});await tick();
  await h.ids['city-list'].children.find(n=>n.textContent.startsWith('Tokyo')).fire('click');pending.reject(Object.assign(new Error('denied'),{status:403}));await h.ready();assert.match(h.root.textContent,/Tokyo wall/);assert.doesNotMatch(h.root.textContent,/This city is for its members/);
});
test('a city switch during the access request starts a fresh access request instead of hanging',async()=>{
  const pending=deferred();let reads=0;const access={admin:false,cities:[{city:'1880252',name:'Singapore',allowed:true},{city:'1850147',name:'Tokyo',allowed:false}]};
  const h=harness({rpc:async(action,p)=>action==='access'?(++reads===1?pending.promise:access):{city:p.city,posts:[]}});await tick();
  const tokyo=h.ids['city-list'].children.find(n=>n.textContent.startsWith('Tokyo'));await tokyo.fire('click');pending.resolve(access);await h.ready();
  assert.equal(reads,2);assert.match(h.ids['city-name'].textContent,/Tokyo/);assert.match(h.root.textContent,/This city is for its members/);
});
test('403 feed errors clear content and do not expose a composer',async()=>{
  const h=harness({rpc:async action=>{if(action==='access')return {admin:false,cities:[{city:'1880252',allowed:true}]};throw Object.assign(new Error('denied'),{status:403});}});await h.ready();
  assert.equal(h.root.querySelectorAll('form').length,0);assert.match(h.root.textContent,/This city is for its members/);
});
test('failed post retries reuse the key; editing the text creates a new key',async()=>{
  const h=harness({rpc:async(action,p)=>{if(action==='access')return {admin:false,cities:[{city:'1880252',allowed:true}]};if(action==='feed')return {city:p.city,posts:[]};throw Error('network');}});await h.ready();
  const form=h.root.querySelector('.composer'),body=form.querySelector('textarea');body.value='First';await form.fire('submit');await form.fire('submit');body.value='Changed';await form.fire('submit');
  const sent=h.calls.filter(x=>x.action==='post');assert.equal(sent.length,3);assert.equal(sent[0].p.client_id,sent[1].p.client_id);assert.notEqual(sent[1].p.client_id,sent[2].p.client_id);assert.equal(body.value,'Changed');assert.match(form.textContent,/Your text is still here/);
});
test('an account change during photo upload prevents posting the uploaded path',async()=>{
  const pending=deferred(),h=harness({upload:()=>pending.promise});await h.ready();const form=h.root.querySelector('.composer'),file=form.querySelector('input');file.files=[{type:'image/jpeg',size:100}];await file.fire('change');
  const submit=form.fire('submit');await tick();h.setUser('bob');await h.emit('skm-account-changed');pending.resolve('1880252/alice/photo.jpg');await submit;
  assert.equal(h.calls.filter(x=>x.action==='post').length,0);assert.equal(h.root.querySelectorAll('.photo-preview').filter(x=>!x.hidden).length,0);
});
test('image URL validation refuses unexpected origins',async()=>{
  const h=harness({posts:[{id:'p',body:'',image_path:'path',comments:[]}],image:async()=> 'https://evil.test/tracker'});await h.ready();assert.equal(h.root.querySelectorAll('img').length,0);assert.match(h.root.textContent,/Photo could not be loaded/);
});
test('admin lookup uses exact email and approval sends selected identity with both evidence fields',async()=>{
  const h=harness({rpc:async(action,p)=>{if(action==='access')return {admin:true,cities:[{city:'1880252',allowed:true}]};if(action==='feed')return {city:p.city,posts:[]};if(action==='lookup')return {candidates:[{user_id:'bob',name:'Bob',email:'bob@example.test'}]};if(action==='members')return [];return {ok:true};}});await h.ready();
  assert.equal(h.ids['member-admin'].hidden,false);const lookup=h.ids['member-admin'].querySelector('form');lookup.querySelector('input').value='bob@example.test';await lookup.fire('submit');
  const radio=h.root.querySelectorAll('input').find(n=>n.type==='radio');await radio.fire('change');const form=radio.parent.parent,inputs=form.querySelectorAll('input');inputs.find(n=>n.type!=='radio').value='booking-123';form.querySelector('textarea').value='Completed tattoo confirmed';await form.fire('submit');
  const request=h.calls.find(x=>x.action==='approve');assert.equal(request.p.user_id,'bob');assert.equal(request.p.evidence_ref,'booking-123');assert.equal(request.p.reason,'Completed tattoo confirmed');assert.equal(h.calls.find(x=>x.action==='lookup').p.email,'bob@example.test');
});
test('older posts use the server cursor without refetching a different city',async()=>{
  const h=harness({rpc:async(action,p)=>{if(action==='access')return {admin:false,cities:[{city:'1880252',allowed:true}]};return {city:p.city,posts:[{id:p.before_id?'old':'new',body:p.before_id?'Older content':'New content',comments:[]}],next:p.before_id?null:{before_at:'2026-12-03',before_id:'new'}};}});await h.ready();await h.find('Older posts').fire('click');assert.match(h.root.textContent,/Older content/);assert.equal(h.calls.at(-1).p.before_id,'new');assert.equal(h.calls.at(-1).p.city,'1880252');
});
