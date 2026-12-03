/* Private city wall. Access is checked before any feed or image request. */
(() => {
  'use strict';
  const api = window.SKMBooking;
  const $ = id => document.getElementById(id);
  const knownCities = [
    ['1835848','Seoul','서울'],['1850147','Tokyo','도쿄'],['1853909','Osaka','오사카'],
    ['2643743','London','런던'],['2988507','Paris','파리'],['6167865','Toronto','토론토'],
    ['6173331','Vancouver','밴쿠버'],['6077243','Montreal','몬트리올'],
    ['5368361','Los Angeles','로스앤젤레스'],['5128581','New York','뉴욕'],
    ['1819729','Hong Kong','홍콩'],['1880252','Singapore','싱가포르']
  ];
  const copy = {
    skip:['Skip to community','커뮤니티로 건너뛰기'], cities:['Cities','도시'],
    messages:['Messages','메시지'], account:['My account','내 계정'], community:['City community','도시 커뮤니티'],
    sidebarNote:['A small place for the people who have been part of SKINOMAKASE.','SKINOMAKASE와 함께한 사람들을 위한 작은 공간.'],
    privateNote:['City posts stay inside the community. Booking details stay in Messages.','도시의 글은 회원끼리 공유합니다. 개인 예약 이야기는 메시지에서 나눠주세요.'],
    wall:['Wall','게시판'], refresh:['Refresh','새로고침'], loading:['Loading community…','커뮤니티를 불러오는 중…'],
    member:['Member','회원'], locked:['Locked','잠김'], admin:['Artist access','작가 권한'],
    accessNote:['For tattoo clients and glove owners approved for this city.','이 도시에서 승인된 타투 손님과 장갑 구매자를 위한 공간입니다.'],
    lockedTitle:['This city is for its members.','이 도시의 회원 공간입니다.'],
    lockedCopy:['Posts and comments are visible only after the artist confirms a tattoo session or glove purchase in this city.','작가가 이 도시의 타투 작업 또는 장갑 구매를 확인한 뒤 글과 댓글을 볼 수 있습니다.'],
    lockedHelp:['Already a client? Send your city and booking or purchase details in Messages.','이미 손님이신가요? 메시지로 도시와 예약·구매 정보를 알려주세요.'],
    signIn:['Sign in','로그인'], loginTitle:['Sign in to find your cities.','로그인하고 내 도시를 확인하세요.'],
    loginCopy:['Your approved cities will appear here after you sign in.','로그인하면 참여할 수 있는 도시를 확인할 수 있습니다.'],
    unavailableTitle:['Community is not available yet.','아직 커뮤니티에 연결할 수 없습니다.'],
    unavailableCopy:['The community service has not been connected. Please try again later.','커뮤니티 서비스가 아직 연결되지 않았습니다. 잠시 후 다시 시도해주세요.'],
    errorTitle:['Could not load this community.','커뮤니티를 불러오지 못했습니다.'],
    errorCopy:['Please check your connection and try again.','연결 상태를 확인하고 다시 시도해주세요.'],
    retry:['Try again','다시 시도'], changed:['Your account changed. Please try again.','계정이 바뀌었습니다. 다시 시도해주세요.'],
    emptyTitle:['The wall is quiet for now.','아직 올라온 글이 없습니다.'],
    emptyCopy:['Share a thought, a photo, or something happening in your city.','생각이나 사진, 이 도시의 소식을 나눠보세요.'],
    compose:['Write to your city','도시에 글 남기기'], post:['Post','게시'], posting:['Posting…','게시 중…'],
    photo:['Photo · optional','사진 · 선택'], photoHelp:['One JPG, PNG or WebP, up to 5 MB.','JPG, PNG, WebP 한 장 · 최대 5MB'],
    photoBad:['Choose one JPG, PNG or WebP photo under 5 MB.','5MB 이하의 JPG, PNG, WebP 사진 한 장을 선택해주세요.'],
    removePhoto:['Remove photo','사진 삭제'], photoAlt:['Photo shared by','사진을 공유한 사람:'],
    photoPreview:['Selected photo preview','선택한 사진 미리보기'], photoFailed:['Photo could not be loaded. Refresh to try again.','사진을 불러오지 못했습니다. 새로고침해주세요.'],
    addText:['Write something or choose a photo.','내용을 적거나 사진을 선택해주세요.'],
    comment:['Comment','댓글'], comments:['Comments','댓글'], commentLabel:['Write a comment','댓글 쓰기'],
    sending:['Sending…','보내는 중…'], writeComment:['Write a comment first.','댓글 내용을 입력해주세요.'],
    saved:['Posted.','게시했습니다.'], delete:['Delete','삭제'], deleteAsk:['Delete this post or comment?','이 글 또는 댓글을 삭제할까요?'],
    deleted:['Deleted.','삭제했습니다.'], failed:['Could not save. Your text is still here. Please try again.','저장하지 못했습니다. 입력 내용은 그대로 있습니다. 다시 시도해주세요.'],
    denied:['Your access to this city has changed.','이 도시의 참여 권한이 변경되었습니다.'],
    adminTitle:['City membership · artist only','도시 회원 승인 · 작가 전용'],
    adminNote:['Approve only a confirmed tattoo client or glove buyer for this city. A website account alone does not grant access.','이 도시의 타투 손님 또는 장갑 구매 내역을 확인한 뒤 승인해주세요. 사이트 계정만으로는 참여할 수 없습니다.'],
    email:['Customer account email','고객 계정 이메일'], lookup:['Find customer','고객 찾기'], looking:['Searching…','검색 중…'],
    noCustomer:['No account matches this email. Ask the customer which email they used to sign in.','일치하는 계정이 없습니다. 고객이 로그인할 때 사용한 이메일을 확인해주세요.'],
    chooseCustomer:['Choose a customer first.','먼저 고객을 선택해주세요.'], approved:['Approved','승인됨'], revoked:['Revoked','승인 취소'],
    source:['Membership basis','승인 근거'], tattoo:['Tattoo client','타투 손님'], glove:['Glove purchase','장갑 구매'],
    evidence:['Booking / purchase reference','예약·구매 참조'], reason:['Confirmation note','확인 메모'],
    evidenceHelp:['Enter a booking / purchase reference and a note describing what you confirmed.','확인한 예약·구매의 참조와 확인 메모를 모두 입력해주세요.'],
    evidenceRequired:['Add both a booking / purchase reference and a confirmation note.','예약·구매 참조와 확인 메모를 모두 입력해주세요.'],
    approve:['Approve for this city','이 도시 참여 승인'], approving:['Saving approval…','승인 저장 중…'],
    members:['City members','도시 회원'], noMembers:['No memberships recorded for this city.','이 도시에 기록된 회원이 없습니다.'],
    revoke:['Revoke access','참여 승인 취소'], revokeReason:['Reason for revoking access','승인 취소 사유'],
    revokeConfirm:['Confirm revoke','승인 취소 확정'], membersError:['Could not load members. Reopen this panel to try again.','회원 목록을 불러오지 못했습니다. 패널을 닫았다 열어 다시 시도해주세요.'],
    noName:['Member','회원'], maxText:['Keep the post under 4,000 characters.','글은 4,000자 이내로 입력해주세요.'],
    older:['Older posts','이전 글'], recentComments:['Showing the latest 100 comments.','최근 댓글 100개를 표시합니다.']
  };
  const t = key => copy[key]?.[window.SKMLanguage?.code === 'ko' ? 1 : 0] || key;
  const userId = () => api?.session?.()?.user?.id || '';
  const state = {generation:0, user:'', city:new URLSearchParams(location.search).get('city') || '', cities:[], admin:false, phase:'loading', previews:new Set()};
  const stale = () => Object.assign(new Error('stale'), {stale:true});
  const snapshot = () => ({generation:state.generation, user:state.user, city:state.city});
  const current = ticket => ticket.generation === state.generation && ticket.user === userId() && ticket.user === state.user && ticket.city === state.city;
  const el = (tag, text, className) => { const e=document.createElement(tag); if(text !== undefined && text !== null)e.textContent=String(text); if(className)e.className=className; return e; };
  const button = (text, action, className) => { const b=el('button',text,className); b.type='button'; if(action)b.addEventListener('click',action); return b; };
  const field = (text, input) => { const label=el('label',text); label.append(input); return label; };
  const formStatus = () => { const p=el('p','','form-status'); p.setAttribute('role','status'); p.setAttribute('aria-live','polite'); return p; };
  function say(target, text, error=false) { target.textContent=text; target.classList.toggle('error',error); }
  function controls(form, disabled) { form.querySelectorAll('button,input,textarea,select').forEach(e=>{e.disabled=disabled;}); form.setAttribute('aria-busy',String(disabled)); }
  function releasePreviews() { for(const url of state.previews)URL.revokeObjectURL(url); state.previews.clear(); }
  function clearPrivate() { releasePreviews(); $('city-content').replaceChildren(); $('member-admin').replaceChildren(); $('member-admin').hidden=true; }
  function knownName(city) { const row=knownCities.find(x=>x[0]===String(city.city)); return row ? row[window.SKMLanguage?.code === 'ko' ? 2 : 1] : String(city.name || city.city); }
  function selected() { return state.cities.find(c=>c.city===state.city); }
  function allowed() { return state.phase==='ready' && (state.admin || selected()?.allowed===true); }
  function ticketAllowed(ticket) { if(!current(ticket) || !allowed())throw stale(); }
  async function call(action,p,ticket=snapshot()) {
    if(!current(ticket))throw stale();
    if(typeof api?.cityCommunity !== 'function')throw Object.assign(new Error('unavailable'),{status:503,missing:true});
    let data;
    try{data=await api.cityCommunity(action,p);}
    catch(error){if(!current(ticket))throw stale();throw error;}
    if(!current(ticket))throw stale();
    return data;
  }
  function errorKind(error) {
    if(error?.status===401)return 'login';
    if(error?.status===403)return 'locked';
    if(error?.missing || error?.status===404 || /PGRST202|function .*does not exist|schema cache/i.test(String(error?.message || '')))return 'unavailable';
    return 'error';
  }
  function translateShell() {
    document.querySelectorAll('[data-copy]').forEach(node=>{node.textContent=t(node.dataset.copy);});
    $('city-list').setAttribute('aria-label',t('cities'));
    $('city-content').setAttribute('aria-label',t('wall'));
    document.documentElement.lang=window.SKMLanguage?.code || 'en';
  }
  function renderCities() {
    $('city-list').replaceChildren();
    const cities=state.cities.length ? state.cities : knownCities.map(([city,name])=>({city,name,allowed:false}));
    cities.forEach(city=>{
      const b=button('',()=>chooseCity(city.city),'city-choice');
      b.append(el('span',knownName(city)));
      const member=state.phase==='ready' && (state.admin || city.allowed===true);
      if(state.phase==='ready')b.append(el('small',member?'●':'○'));
      b.setAttribute('aria-label',knownName(city)+(state.phase==='ready'?', '+t(member?'member':'locked'):''));
      if(city.city===state.city)b.setAttribute('aria-current','page');
      $('city-list').append(b);
    });
    const city=selected() || cities.find(c=>c.city===state.city);
    $('city-name').textContent=city ? knownName(city) : 'SKINOMAKASE';
    $('city-access').textContent=t('accessNote')+(state.admin?' · '+t('admin'):'');
    document.title=(city ? knownName(city)+' · ' : '')+t('community')+' · SKINOMAKASE';
  }
  function notice(kind) {
    clearPrivate(); $('city-content').setAttribute('aria-busy','false');
    const box=el('div',null,'notice'); box.append(el('h2',t(kind+'Title')),el('p',t(kind+'Copy')));
    if(kind==='locked')box.append(el('p',t('lockedHelp'),'quiet'));
    const actions=el('div',null,'actions');
    if(kind==='login' || kind==='locked') {
      const link=el('a',t(kind==='login'?'signIn':'messages')); link.href=kind==='login'?'login.html?return='+encodeURIComponent('/app/city-community.html'+(state.city?'?city='+state.city:'')):'messages.html';
      if(kind==='login')link.target='_top'; actions.append(link);
    }
    actions.append(button(t('retry'),()=>load())); box.append(actions); $('city-content').append(box);
    if(kind==='locked' || kind==='login') {
      // These are abstract shapes, never blurred copies of another city's private data.
      for(let i=0;i<2;i++){const sample=el('div',null,'locked-sample');sample.setAttribute('aria-hidden','true');for(const name of ['sample-title','sample-line','sample-line','sample-image'])sample.append(el('span',null,name));$('city-content').append(sample);}
    }
  }
  function dateLabel(value) {
    const date=new Date(value); if(!Number.isFinite(date.getTime()))return '';
    return new Intl.DateTimeFormat(window.SKMLanguage?.locale || 'en-US',{month:'short',day:'numeric',year:'numeric',hour:'2-digit',minute:'2-digit'}).format(date);
  }
  async function load() {
    state.generation++; state.user=userId(); state.admin=false; state.cities=[]; state.phase='loading';
    clearPrivate(); translateShell(); renderCities(); $('community-status').textContent=t('loading'); $('city-content').setAttribute('aria-busy','true');
    if(!state.user){state.phase='login';$('community-status').textContent='';notice('login');return;}
    const ticket=snapshot();
    try {
      const data=await call('access',{},ticket);
      if(!data || !Array.isArray(data.cities))throw new Error('Invalid access response');
      state.cities=data.cities.filter(c=>c && typeof c.city==='string').map(c=>({city:c.city,name:String(c.name || c.city),allowed:c.allowed===true,approved:c.approved===true}));
      state.admin=data.admin===true; state.phase='ready';
      if(!state.cities.some(c=>c.city===state.city))state.city=(state.cities.find(c=>c.allowed) || state.cities[0])?.city || '';
      if(!state.city)throw new Error('No cities configured');
      await showCity();
    } catch(error) {
      if(error.stale)return;
      state.phase=errorKind(error); state.admin=false; state.cities=[]; renderCities(); $('community-status').textContent=''; notice(state.phase);
    }
  }
  async function chooseCity(city) {
    if(userId()!==state.user){await load();return;}
    if(state.city===city)return;
    state.city=city;
    if(state.phase!=='ready'){await load();return;}
    await showCity();
  }
  async function showCity() {
    state.generation++; clearPrivate(); renderCities(); $('community-status').textContent='';
    const url=new URL(location.href);url.searchParams.set('city',state.city);history.replaceState(null,'',url);
    if(!allowed()){notice('locked');return;}
    const ticket=snapshot(); $('city-content').setAttribute('aria-busy','true'); $('community-status').textContent=t('loading');
    try {
      const data=await call('feed',{city:ticket.city},ticket);
      if(!data || !Array.isArray(data.posts) || String(data.city)!==ticket.city)throw new Error('Invalid feed response');
      ticketAllowed(ticket);
      $('city-content').setAttribute('aria-busy','false'); $('community-status').textContent='';
      $('city-content').append(composer(ticket));
      if(!data.posts.length){const empty=el('div',null,'empty');empty.append(el('h2',t('emptyTitle')),el('p',t('emptyCopy'),'quiet'));$('city-content').append(empty);}
      data.posts.forEach(post=>$('city-content').append(renderPost(post,ticket)));
      if(data.next)olderPosts(data.next,ticket);
      if(state.admin)renderAdmin(ticket);
    } catch(error) { if(error.stale)return; const kind=errorKind(error); if(kind==='locked')state.phase='locked'; $('community-status').textContent='';notice(kind); }
  }
  function olderPosts(cursor,ticket) {
    if(!cursor.before_at || !cursor.before_id)return;
    const wrap=el('div',null,'older-posts'),status=formStatus(),more=button(t('older'),async()=>{
      more.disabled=true;say(status,t('loading'));
      try{
        ticketAllowed(ticket);const data=await call('feed',{city:ticket.city,before_at:cursor.before_at,before_id:cursor.before_id},ticket);
        if(!Array.isArray(data?.posts) || String(data.city)!==ticket.city)throw new Error('Invalid feed response');
        wrap.remove();data.posts.forEach(post=>$('city-content').append(renderPost(post,ticket)));if(data.next)olderPosts(data.next,ticket);
      }catch(error){failure(error,status,ticket);if(current(ticket))more.disabled=false;}
    });wrap.append(more,status);$('city-content').append(wrap);
  }
  function failure(error,status,ticket) {
    if(error.stale || !current(ticket))return;
    if([401,403].includes(error.status)){state.generation++;state.phase=error.status===401?'login':'locked';state.admin=false;renderCities();$('community-status').textContent=t('denied');notice(state.phase);return;}
    say(status,t(errorKind(error)==='unavailable'?'unavailableCopy':'failed'),true);
  }
  function composer(ticket) {
    const form=el('form',null,'composer'),body=el('textarea'),status=formStatus(); body.id='new-post';body.maxLength=4000;body.rows=3;
    form.append(field(t('compose'),body));
    const tools=el('div',null,'composer-tools'),file=el('input');file.type='file';file.accept='image/jpeg,image/png,image/webp';
    const photoField=field(t('photo'),file),help=el('p',t('photoHelp'),'field-help');help.id='photo-help';file.setAttribute('aria-describedby','photo-help');photoField.append(help);
    const send=button(t('post'),null,'primary');send.type='submit';tools.append(photoField,send);
    const preview=el('div',null,'photo-preview');preview.hidden=true;
    let attachment=null,previewURL='',uploadedPath='',clientId=crypto.randomUUID(),lastPayload='';
    function removePhoto(){attachment=null;uploadedPath='';file.value='';preview.replaceChildren();preview.hidden=true;if(previewURL){URL.revokeObjectURL(previewURL);state.previews.delete(previewURL);previewURL='';}}
    file.addEventListener('change',()=>{
      const chosen=file.files?.[0];removePhoto();
      if(!chosen)return;
      if(!['image/jpeg','image/png','image/webp'].includes(chosen.type) || chosen.size>5*1024*1024 || !chosen.size){say(status,t('photoBad'),true);return;}
      attachment=chosen;previewURL=URL.createObjectURL(chosen);state.previews.add(previewURL);
      const img=el('img');img.src=previewURL;img.alt=t('photoPreview');preview.append(img,button(t('removePhoto'),removePhoto,'text-button'));preview.hidden=false;say(status,'');
    });
    form.append(tools,preview,status);
    form.addEventListener('submit',async event=>{
      event.preventDefault();if(form.getAttribute('aria-busy')==='true')return;
      const text=body.value.trim();if(!text && !attachment){say(status,t('addText'),true);body.focus();return;}
      if(text.length>4000){say(status,t('maxText'),true);return;}
      controls(form,true);send.textContent=t('posting');say(status,'');
      try {
        ticketAllowed(ticket);
        if(attachment && !uploadedPath){
          if(typeof api.cityCommunityUpload!=='function')throw Object.assign(new Error('unavailable'),{missing:true});
          uploadedPath=await api.cityCommunityUpload(ticket.city,attachment);ticketAllowed(ticket);
        }
        const payloadKey=JSON.stringify([text,uploadedPath]);if(lastPayload && payloadKey!==lastPayload)clientId=crypto.randomUUID();lastPayload=payloadKey;
        await call('post',{city:ticket.city,body:text,image_path:uploadedPath || null,client_id:clientId},ticket);
        await showCity();if(ticket.user===userId() && ticket.city===state.city){$('community-status').textContent=t('saved');$('new-post')?.focus();}
      }catch(error){failure(error,status,ticket);}
      finally{if(current(ticket)){controls(form,false);send.textContent=t('post');}}
    });
    return form;
  }
  function header(record,ticket,isComment=false) {
    const head=el('div',null,'post-header'),by=el('div'),name=record.author_name || t('noName');
    by.append(el('h3',name));const time=el('time',dateLabel(record.created_at));if(Number.isFinite(new Date(record.created_at).getTime()))time.dateTime=new Date(record.created_at).toISOString();by.append(time);head.append(by);
    if(record.mine===true || state.admin)head.append(button(t('delete'),async event=>{
      if(!window.confirm(t('deleteAsk')))return;
      const b=event.currentTarget;b.disabled=true;
      try{ticketAllowed(ticket);await call('delete',{city:ticket.city,[isComment?'comment_id':'post_id']:record.id},ticket);await showCity();$('community-status').textContent=t('deleted');}
      catch(error){failure(error,$('community-status'),ticket);if(current(ticket))b.disabled=false;}
    },'text-button danger'));
    return head;
  }
  function renderPost(post,ticket) {
    const article=el('article',null,'post');article.append(header(post,ticket),el('p',post.body || '','post-body'));
    if(post.image_path){const figure=el('figure',null,'post-photo'),caption=el('figcaption',t('loading'));figure.append(caption);article.append(figure);loadImage(post,figure,ticket);}
    const comments=el('section',null,'comments');comments.setAttribute('aria-label',t('comments'));comments.append(el('h3',t('comments')));
    if(post.comments?.length===100)comments.append(el('p',t('recentComments'),'field-help'));
    for(const comment of Array.isArray(post.comments)?post.comments:[]){const row=el('article',null,'comment');row.append(header(comment,ticket,true),el('p',comment.body || '','comment-body'));comments.append(row);}
    comments.append(commentForm(post.id,ticket));article.append(comments);return article;
  }
  async function loadImage(post,figure,ticket) {
    try {
      ticketAllowed(ticket);if(typeof api.cityCommunityImage!=='function')throw new Error('unavailable');
      const value=await api.cityCommunityImage(post.image_path);ticketAllowed(ticket);
      const url=new URL(value,location.href),base=window.SKM_BOOKING?.url;
      if(url.protocol!=='https:' || (base && url.origin!==new URL(base).origin))throw new Error('Invalid image URL');
      const img=el('img');img.alt=t('photoAlt')+' '+(post.author_name || t('noName'));img.loading='lazy';img.referrerPolicy='no-referrer';
      img.addEventListener('error',()=>{if(current(ticket))figure.replaceChildren(el('figcaption',t('photoFailed')));},{once:true});img.src=url.href;figure.replaceChildren(img);
    }catch(error){if(current(ticket))figure.replaceChildren(el('figcaption',t('photoFailed')));}
  }
  function commentForm(postId,ticket) {
    const form=el('form',null,'comment-form'),body=el('textarea'),send=button(t('comment'),null,'primary'),status=formStatus();
    body.id='city-comment-'+postId;body.maxLength=2000;body.rows=1;body.setAttribute('aria-label',t('commentLabel'));send.type='submit';form.append(body,send,status);
    let clientId=crypto.randomUUID(),lastText='';
    form.addEventListener('submit',async event=>{
      event.preventDefault();if(form.getAttribute('aria-busy')==='true')return;
      const text=body.value.trim();if(!text){say(status,t('writeComment'),true);body.focus();return;}
      controls(form,true);send.textContent=t('sending');say(status,'');
      try{ticketAllowed(ticket);if(lastText && lastText!==text)clientId=crypto.randomUUID();lastText=text;await call('comment',{city:ticket.city,post_id:postId,body:text,client_id:clientId},ticket);await showCity();if(ticket.user===userId() && ticket.city===state.city){$('community-status').textContent=t('saved');$('city-comment-'+postId)?.focus();}}
      catch(error){failure(error,status,ticket);}
      finally{if(current(ticket)){controls(form,false);send.textContent=t('comment');}}
    });return form;
  }
  function renderAdmin(ticket) {
    const panel=$('member-admin');panel.hidden=false;
    const details=el('details'),summary=el('summary',t('adminTitle')),note=el('p',t('adminNote'),'admin-note'),list=el('div');
    details.append(summary,note,approvalForm(ticket),el('h3',t('members')),list);panel.append(details);
    details.addEventListener('toggle',()=>{if(details.open)loadMembers(list,ticket);});
  }
  async function loadMembers(list,ticket) {
    list.replaceChildren(el('p',t('loading'),'quiet'));
    try {
      ticketAllowed(ticket);if(!state.admin)throw stale();const data=await call('members',{city:ticket.city},ticket),members=Array.isArray(data)?data:data?.members;
      if(!Array.isArray(members))throw new Error('Invalid members response');list.replaceChildren();
      if(!members.length)list.append(el('p',t('noMembers'),'quiet'));
      for(const member of members){
        const row=el('div',null,'member');row.append(el('strong',member.name || member.email || t('noName')),el('p',member.email || ''),el('p',t(member.status==='approved'?'approved':'revoked')+' · '+t(member.source==='glove'?'glove':'tattoo')));
        if(member.evidence_ref)row.append(el('p',t('evidence')+': '+member.evidence_ref));if(member.reason)row.append(el('p',member.reason,'quiet'));
        if(member.status==='approved'){
          const details=el('details'),form=el('form',null,'admin-form'),reason=el('input'),status=formStatus(),send=button(t('revokeConfirm'),null,'danger');
          reason.required=true;reason.maxLength=1000;send.type='submit';details.append(el('summary',t('revoke')));form.append(field(t('revokeReason'),reason),send,status);details.append(form);row.append(details);
          form.addEventListener('submit',async event=>{event.preventDefault();if(form.getAttribute('aria-busy')==='true')return;const text=reason.value.trim();if(!text){reason.focus();return;}controls(form,true);
            try{ticketAllowed(ticket);await call('revoke',{city:ticket.city,user_id:member.user_id,reason:text},ticket);await loadMembers(list,ticket);}
            catch(error){failure(error,status,ticket);}finally{if(current(ticket))controls(form,false);}
          });
        }list.append(row);
      }
    }catch(error){if(current(ticket))list.replaceChildren(el('p',t('membersError'),'form-status error'));}
  }
  function approvalForm(ticket) {
    const wrap=el('div'),lookup=el('form',null,'admin-form'),email=el('input'),find=button(t('lookup'),null,'primary'),lookupStatus=formStatus(),results=el('div');
    email.type='email';email.required=true;email.autocomplete='off';email.maxLength=254;find.type='submit';const line=el('div',null,'lookup-row');line.append(field(t('email'),email),find);lookup.append(line,lookupStatus);wrap.append(lookup,results);
    let lookupSequence=0;
    email.addEventListener('input',()=>{lookupSequence++;results.replaceChildren();lookupStatus.textContent='';});
    lookup.addEventListener('submit',async event=>{
      event.preventDefault();if(lookup.getAttribute('aria-busy')==='true')return;const query=email.value.trim();if(!query)return;
      const sequence=++lookupSequence;results.replaceChildren();say(lookupStatus,t('looking'));controls(lookup,true);
      try {
        ticketAllowed(ticket);const data=await call('lookup',{city:ticket.city,email:query},ticket);if(sequence!==lookupSequence)return;
        if(!Array.isArray(data?.candidates))throw new Error('Invalid lookup response');say(lookupStatus,data.candidates.length?'':t('noCustomer'));
        if(data.candidates.length)results.append(approvalDetails(data.candidates,ticket));
      }catch(error){failure(error,lookupStatus,ticket);}finally{if(current(ticket)){controls(lookup,false);}}
    });return wrap;
  }
  function approvalDetails(candidates,ticket) {
    const form=el('form',null,'admin-form'),status=formStatus();let user='';
    for(const candidate of candidates){
      const label=el('label',null,'candidate'),radio=el('input'),text=el('span',candidate.name || t('noName'));radio.type='radio';radio.name='membership-candidate';radio.value=String(candidate.user_id);radio.required=true;
      text.append(el('small',candidate.email || ''),el('small',candidate.approved?t('approved'):''));label.append(radio,text);form.append(label);radio.addEventListener('change',()=>{user=candidate.user_id;});
    }
    const source=el('select');for(const value of ['tattoo','glove']){const option=el('option',t(value));option.value=value;source.append(option);}
    const reference=el('input'),reason=el('textarea');reference.maxLength=240;reference.required=true;reason.maxLength=1000;reason.required=true;reason.rows=2;
    const send=button(t('approve'),null,'primary');send.type='submit';form.append(field(t('source'),source),field(t('evidence'),reference),field(t('reason'),reason),el('p',t('evidenceHelp'),'field-help'),send,status);
    form.addEventListener('submit',async event=>{
      event.preventDefault();if(form.getAttribute('aria-busy')==='true')return;
      if(!user){say(status,t('chooseCustomer'),true);return;}if(!reference.value.trim() || !reason.value.trim()){say(status,t('evidenceRequired'),true);reference.focus();return;}
      controls(form,true);send.textContent=t('approving');
      try{ticketAllowed(ticket);await call('approve',{city:ticket.city,user_id:user,source:source.value,evidence_ref:reference.value.trim(),reason:reason.value.trim()},ticket);await showCity();const details=$('member-admin').querySelector('details');if(details)details.open=true;$('community-status').textContent=t('approved');}
      catch(error){failure(error,status,ticket);}finally{if(current(ticket)){controls(form,false);send.textContent=t('approve');}}
    });return form;
  }
  $('refresh').addEventListener('click',()=>load());
  const accountChanged=()=>load();
  window.addEventListener('skm-account-changed',accountChanged);
  window.addEventListener('storage',event=>{if(!event.key || event.key==='skm-customer-session-v1')accountChanged();});
  window.addEventListener('focus',()=>{if(userId()!==state.user)accountChanged();});
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible' && userId()!==state.user)accountChanged();});
  window.addEventListener('skm-language',()=>load());
  window.addEventListener('pagehide',()=>{state.generation++;clearPrivate();});
  window.addEventListener('pageshow',event=>{if(event.persisted)load();});
  try{if(window.parent!==window)window.parent.addEventListener('skm-account-changed',accountChanged);}catch(_){}
  load();
})();
