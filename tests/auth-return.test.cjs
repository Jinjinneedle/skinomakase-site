const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {normalize,create}=require('../app/auth-return.js');
const origin='https://www.skinomakase.com',id='11111111-1111-4111-8111-111111111111';
const store=()=>{const values=new Map();return {getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};};
test('only internal screens and one valid conversation pointer can survive sign-in',()=>{
 for(const url of ['https://evil.test/app/messages.html','//evil.test/app/messages.html','javascript:alert(1)','/app/login.html','/app/messages.html?booking=bad',`/app/messages.html?booking=${id}&thread=${id}`,`/app/messages.html?booking=${id}&booking=${id}`,'/app/messages.html\\@evil.test','/app/messages.html\n','/app/%2fmessages.html'])assert.equal(normalize(url,origin),null,url);
 assert.equal(normalize(`${origin}/app/messages.html?thread=${id}&redirect=https://evil.test#x`,origin),`/app/messages.html?thread=${id}`);
 assert.equal(normalize(`/app/messages.html?booking=${id}`,origin),`/app/messages.html?booking=${id}`);
 assert.equal(normalize('/app/city-community.html?city=1880252',origin),'/app/city-community.html?city=1880252');
 assert.equal(normalize('/app/city-community.html?city=9999999',origin),null);
 assert.equal(normalize('/app/community.html',origin),'/app/messages.html');
 assert.equal(normalize(`/app/community.html?view=thread&id=${id}`,origin),`/app/community.html?view=thread&id=${id}`);
});
test('return addresses expire, are revalidated, and are consumed only once',()=>{
 const storage=store();let clock=1000;const policy=create(storage,origin,()=>clock);
 const url=policy.loginURL(`/app/messages.html?booking=${id}`);assert.ok(url.includes('return='));assert.equal(policy.consume(),`/app/messages.html?booking=${id}`);assert.equal(policy.consume(),null);
 policy.remember('/app/account.html');clock+=31*60*1000;assert.equal(policy.consume(),null);
 storage.setItem('skm-auth-return-v1',JSON.stringify({at:clock,path:'https://evil.test'}));assert.equal(policy.consume(),null);
 storage.setItem('skm-auth-return-v1',JSON.stringify({at:clock+100,path:'/app/account.html'}));assert.equal(policy.consume(),null);
});
async function notification({user='a',type='booking',result={id},error=false,stale=false,pathName='/app/notification.html',stored=false}={}){
 const storage=store(),redirects=[],calls=[],status={textContent:''};let uid=user;
 if(stored)storage.setItem('skm-notification-booking-v1',JSON.stringify({at:Date.now(),id,type}));
 const api={session:()=>uid?{user:{id:uid}}:null,notificationBooking:async value=>{calls.push(value);if(stale)uid='b';if(error)throw Error('denied');return result;},notificationThread:async value=>{calls.push(value);if(stale)uid='b';if(error)throw Error('denied');return result;}};
 const window={SKMBooking:api,SKMAuthReturn:create(storage,origin),SKMLanguage:{locale:'en-US'}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../app/notification-route.js'),'utf8'),{window,sessionStorage:storage,URLSearchParams,Date,location:{pathname:pathName,search:stored?'':`?${type}=${id}`,replace:url=>redirects.push(url)},document:{readyState:'complete',getElementById:()=>status}});
 await new Promise(resolve=>setImmediate(resolve));return {redirects,calls,status};
}
test('notification routes validate with the server before opening the unified message screen',async()=>{
 for(const type of ['booking','thread']){const h=await notification({type});assert.deepEqual(h.calls,[id]);assert.deepEqual(h.redirects,[`messages.html?${type}=${id}`]);}
 const denied=await notification({error:true});assert.equal(denied.redirects.length,0);assert.match(denied.status.textContent,/not available/);
 const changed=await notification({stale:true});assert.equal(changed.redirects.length,0);
});
test('signed-out notification pointers survive login without being treated as authorization',async()=>{
 const h=await notification({user:''});assert.equal(h.calls.length,0);const link=new URL(h.redirects[0],origin);assert.equal(link.pathname,'/app/login.html');assert.equal(link.searchParams.get('return'),`/app/notification.html?booking=${id}`);
 const unrelated=await notification({stored:true,pathName:'/app/account.html'});assert.equal(unrelated.calls.length,0);assert.equal(unrelated.redirects.length,0);
});
test('OAuth callback restores a conversation before onboarding can replace the destination',async()=>{
 const storage=store(),policy=create(storage,origin),redirects=[];policy.remember(`/app/messages.html?thread=${id}`);
 const api={session:()=>({user:{id:'a'}}),finishSignIn:async()=> 'account',verifiedAppUser:async()=>true};
 const window={SKMBooking:api,SKMAuthReturn:policy};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../app/auth-callback.js'),'utf8'),{window,SKMBooking:api,sessionStorage:storage,localStorage:store(),location:{href:origin+'/app/auth-callback.html',replace:v=>redirects.push(v)},URL,navigator:{language:'en'},document:{getElementById:()=>({})}});
 await new Promise(resolve=>setImmediate(resolve));assert.deepEqual(redirects,[`/app/messages.html?thread=${id}`]);assert.equal(policy.peek(),null);
});
test('city page uses its own access gate without launching the generic login gate',()=>{
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../app/auth-gate.js'),'utf8'),{location:{pathname:'/app/city-community.html'}});
});
async function oldCommunity(search,kind){
 class Node{
  constructor(tag){this.tag=tag;this.children=[];this.text='';this.classList={remove(){},add(){}};this.attrs={};}
  set textContent(v){this.text=String(v);this.children=[];}get textContent(){return this.text+this.children.map(n=>n.textContent).join('');}
  append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=nodes;this.text='';}setAttribute(k,v){this.attrs[k]=v;}addEventListener(){}remove(){}
 }
 const nodes=Object.fromEntries(['content','status','heading','inbox','profile'].map(k=>[k,new Node('div')])),redirects=[],calls=[];
 const api={session:()=>({user:{id:'a'}}),community:async(action,p)=>{calls.push(action);return {kind,label:'SKINOMAKASE SESSION',paused:false,blocked_by_me:false,messages:[{id:'m',body:'Private text',mine:false}]};}};
 const window={SKMBooking:api,SKMLanguage:{code:'en',t:k=>k},SKMGloveText:k=>k,addEventListener(){}};window.parent=window;
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../app/community.js'),'utf8'),{window,parent:window,URLSearchParams,URL,Date,Intl,location:{search,origin,replace:v=>redirects.push(v)},document:{hidden:true,body:new Node('body'),querySelector:s=>nodes[s.slice(1)]||null,createElement:t=>new Node(t)},clearInterval(){},setInterval(){return 1;},crypto:{randomUUID:()=>id}});
 await new Promise(resolve=>setImmediate(resolve));return {nodes,redirects,calls};
}
test('legacy Inbox redirects without fetching a separate inbox',async()=>{
 const h=await oldCommunity('','session');assert.deepEqual(h.redirects,['messages.html']);assert.equal(h.calls.length,0);
});
test('legacy studio thread is read for its kind, then opens the unified conversation',async()=>{
 const h=await oldCommunity(`?view=thread&id=${id}`,'session');assert.deepEqual(h.calls,['read']);assert.deepEqual(h.redirects,[`messages.html?thread=${id}`]);assert.equal(h.nodes.content.textContent,'');
});
test('peer threads retain report and block controls even when their label resembles the studio',async()=>{
 for(const kind of ['glove','venue']){const h=await oldCommunity(`?view=thread&id=${id}`,kind);assert.equal(h.redirects.length,0);assert.match(h.nodes.content.textContent,/Report message/);assert.match(h.nodes.content.textContent,/Block user/);assert.match(h.nodes.content.textContent,/Private text/);}
});
