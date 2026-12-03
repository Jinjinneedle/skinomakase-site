/* Only known first-party screens can be restored after sign-in. */
(function(root,factory){
 const model=factory();
 if(typeof module==='object'&&module.exports)module.exports=model;
 if(root?.document){let storage;try{storage=root.sessionStorage;}catch{}root.SKMAuthReturn=model.create(storage,root.location.origin);}
})(typeof window!=='undefined'?window:null,function(){
 'use strict';
 const key='skm-auth-return-v1',ttl=30*60*1000;
 const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
 const cities=new Set(['1835848','1850147','1853909','2643743','2988507','6167865','6173331','6077243','5368361','5128581','1819729','1880252']);
 function normalize(value,origin){
  if(typeof value!=='string'||value.length>1500||/[\\\x00-\x20]/.test(value))return null;
  let url;try{url=new URL(value,origin+'/');}catch{return null;}
  if(!/^https?:$/.test(url.protocol)||url.origin!==origin||url.username||url.password)return null;
  const p=url.pathname,q=url.searchParams,out=new URLSearchParams();let hash='';
  if(p==='/app/messages.html'||p==='/app/notification.html'){
   const type=q.has('booking')?'booking':q.has('thread')?'thread':null;
   if(q.has('booking')&&q.has('thread'))return null;
   if(type){if(q.getAll(type).length!==1||!uuid.test(q.get(type)))return null;out.set(type,q.get(type));}
   else if(p==='/app/notification.html')return null;
  }else if(p==='/app/city-community.html'){
   if(q.has('city')){if(q.getAll('city').length!==1||!cities.has(q.get('city')))return null;out.set('city',q.get('city'));}
  }else if(p==='/app/community.html'){
   const view=q.get('view')||'inbox';
   if(view==='inbox')return '/app/messages.html';
   if(!['thread','profile','venues'].includes(view))return null;out.set('view',view);
   if(view==='thread'){
    if(q.has('id')){if(!uuid.test(q.get('id')))return null;out.set('id',q.get('id'));}
    else if(q.get('kind')==='session')return '/app/messages.html';
    else if(['glove','venue'].includes(q.get('kind'))&&uuid.test(q.get('subject')||'')){out.set('kind',q.get('kind'));out.set('subject',q.get('subject'));}
    else return null;
   }
   if(view==='venues'&&q.has('city')){if(!cities.has(q.get('city')))return null;out.set('city',q.get('city'));}
  }else if(p==='/app/account.html'){
   // The account screen owns its own tabs; no external target is carried through.
  }else if(p==='/app/admin.html'){
   if(q.get('from')==='account')out.set('from','account');
  }else if(p==='/world.html'){if(url.hash==='#bodymap')hash='#bodymap';}
  else return null;
  return p+(out.size?'?'+out.toString():'')+hash;
 }
 function create(storage,origin,now=Date.now){
  const clear=()=>{try{storage?.removeItem(key);}catch{}};
  const remember=value=>{const path=normalize(value,origin);if(!path){clear();return null;}try{storage?.setItem(key,JSON.stringify({path,at:now()}));}catch{}return path;};
  const peek=()=>{try{const v=JSON.parse(storage?.getItem(key)||'null');if(!v||!Number.isFinite(v.at)||now()-v.at<0||now()-v.at>ttl)return null;return normalize(v.path,origin);}catch{return null;}};
  const consume=()=>{const path=peek();clear();return path;};
  const loginURL=value=>{const path=remember(value),next=path?.startsWith('/app/admin.html')?'admin':path?.startsWith('/world.html')?'home':'account';return '/app/login.html?next='+next+(path?'&return='+encodeURIComponent(path):'');};
  return {normalize:value=>normalize(value,origin),remember,peek,consume,clear,loginURL};
 }
 return {normalize,create};
});
