/* A small, explicit navigation layer over the existing world. No 3D state is changed. */
(() => {
 'use strict';
 const root=document.getElementById('skm-earth-preview'),nav=document.getElementById('skm-customer-navigation');
 const ko=()=>window.SKMLanguage?.code==='ko';
 const words={messages:['Messages','메시지'],bookings:['My bookings','내 예약'],community:['City community','도시 커뮤니티']};
 function paint(){
  document.querySelectorAll('[data-customer-nav]').forEach(a=>{const text=words[a.dataset.customerNav];if(text)a.textContent=text[ko()?1:0];});
  if(!root||!nav)return;
  const picker=root.querySelector('.earth-city-picker select'),link=nav.querySelector('[data-customer-nav=community]');
  const city=picker?.value;
  link.href='app/city-community.html'+(/^\d{7}$/.test(city||'')?'?city='+encodeURIComponent(city):'');
  // Mirrors the existing logo badge; it does not issue another inbox request.
  const dot=root.querySelector('.skm-unread-dot'),message=nav.querySelector('[data-customer-nav=messages]');
  message.classList.toggle('has-unread',!!dot&&!dot.hidden);
 }
 window.addEventListener('skm-language',paint);
 if(root&&nav){
  // The selected city label changes whenever the globe or CITIES menu selects a city.
  const title=root.querySelector('.earth-city-title h2');if(title)new MutationObserver(paint).observe(title,{subtree:true,childList:true,characterData:true});
  root.addEventListener('change',paint);
  const brand=root.querySelector('.earth-brand');if(brand)new MutationObserver(paint).observe(brand,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden']});
 }
 paint();
})();
