(function(root){
 'use strict';
 const stamp=row=>Date.parse(row.updated_at)||0;
 function conversations(rows){
  const groups=new Map();
  for(const row of Array.isArray(rows)?rows:[]){
   if(!row?.id||!['booking','thread'].includes(row.kind))continue;
   const session=row.kind==='booking'||row.thread_kind==='session';
   const thread=row.thread_id||(row.kind==='thread'?row.id:null);
   const key=session&&thread?'session:'+thread:row.kind+':'+row.id;
   let g=groups.get(key);
   if(!g){g={key,entries:[],threadId:session?thread:null,session,admin:false,unread:0,readCounts:new Map()};groups.set(key,g);}
   g.entries.push(row);g.admin=g.admin||!!row.admin;
   if(row.booking_unread!=null&&row.thread_unread!=null){
    // A linked thread appears in each booking projection. Count its messages once.
    if(row.booking_id)g.readCounts.set('booking:'+row.booking_id,Number(row.booking_unread)||0);
    if(thread)g.readCounts.set('thread:'+thread,Number(row.thread_unread)||0);
   }else g.unread+=Number(row.unread)||0;
  }
  return [...groups.values()].map(g=>{
   g.entries.sort((a,b)=>stamp(b)-stamp(a));
   const latest=g.entries[0],books=g.entries.filter(r=>r.kind==='booking');
   g.unread+=[...g.readCounts.values()].reduce((total,count)=>total+count,0);delete g.readCounts;
   const names=[...new Set(g.entries.map(r=>r.customer_name).filter(Boolean))];
   g.name=g.session&&!g.admin?'SKINOMAKASE':names.length?names.slice(0,2).join(' · ')+(names.length>2?' +'+(names.length-2):''):latest.label||'SKINOMAKASE';
   g.bookings=books;g.preview=latest.preview||'';g.updated_at=latest.updated_at;
   g.cities=[...new Set(g.entries.map(r=>r.city).filter(Boolean))];
   g.needsReply=g.admin&&(latest.last_mine===false||(!g.preview&&books.some(r=>r.status==='new')));
   return g;
  }).sort((a,b)=>stamp(b)-stamp(a)||a.key.localeCompare(b.key));
 }
 function find(rows,type,id){return conversations(rows).find(g=>g.entries.some(r=>type==='booking'?(r.kind==='booking'&&r.id===id):r.id===id||r.thread_id===id));}
 const api={conversations,find};if(typeof module==='object'&&module.exports)module.exports=api;root.SKMMessageModel=api;
})(typeof window==='object'?window:globalThis);
