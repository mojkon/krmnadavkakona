/* Appka Môj kôň uložená v telefóne: otvorí sa hneď aj bez signálu, novú verziu si stiahne na pozadí. Ukazuje aj upozornenia na správy. */
const APP='mk-app-1',CDN='mk-cdn-1',SUBORY=['./','manifest.json','icon-180.png','icon-192.png'];
const SERVER='https://script.google.com/macros/s/AKfycbztdmp5wEHBL8HjJfITmlm_A6mXIdjUVQC0XErIoyMqo1NcPtPyo5WPhBibrcvPZKD2ww/exec';
self.addEventListener('install',e=>e.waitUntil(caches.open(APP).then(c=>Promise.all(SUBORY.map(u=>c.add(new Request(u,{cache:'reload'}))))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('mk-')&&x!==APP&&x!==CDN).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
async function obnov(){
  const c=await caches.open(APP),stara=await c.match('./'),r=await fetch(new Request('./',{cache:'no-cache'}));
  if(!r.ok||!/text\/html/.test(r.headers.get('content-type')||''))return;
  const nova=await r.clone().text();if(!nova.includes('id="app"')||!nova.trimEnd().endsWith('</html>'))return;
  if(stara&&await stara.text()===nova)return;
  await c.put('./',r);
  if(stara)for(const k of await self.clients.matchAll({type:'window'}))k.postMessage({mk:'nova'});
}
self.addEventListener('fetch',e=>{
  const q=e.request,u=new URL(q.url);if(q.method!=='GET')return;
  if(u.origin===location.origin){
    if(q.mode==='navigate'){
      e.respondWith(caches.open(APP).then(c=>c.match('./')).then(r=>r||fetch(q)));
      /* stránke dáme chvíľu, aby počúvala, kým jej povieme o novej verzii */
      e.waitUntil(new Promise(f=>setTimeout(f,2500)).then(obnov).catch(()=>{}));
    }else e.respondWith(caches.open(APP).then(c=>c.match(q)).then(r=>r||fetch(q)));
    return;
  }
  /* písma a textúry majú v adrese číslo verzie, nemenia sa */
  if(u.hostname==='cdn.jsdelivr.net'&&u.pathname.includes('@'))e.respondWith(caches.open(CDN).then(async c=>{
    const m=await c.match(q.url);if(m)return m;
    const r=await fetch(q.url,{credentials:'omit'});if(r.ok)c.put(q.url,r.clone()).catch(()=>{});return r;
  }));
});
/* ===== upozornenia: príde len signál, obsah si vypýtame od servera pod prihlásením uloženým v telefóne ===== */
const prihlasenie=()=>new Promise(ok=>{const r=indexedDB.open('mojkon',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onerror=()=>ok(null);r.onsuccess=()=>{const d=r.result;try{const g=d.transaction('kv').objectStore('kv').get('stav');g.onsuccess=()=>{d.close();ok(g.result&&g.result.t||null)};g.onerror=()=>{d.close();ok(null)}}catch(x){d.close();ok(null)}}});
async function coJeNove(){
  const t=await prihlasenie();if(!t)return{};
  const c=new AbortController(),h=setTimeout(()=>c.abort(),9000);
  try{const o=await(await fetch(SERVER,{method:'POST',body:JSON.stringify({f:'api',a:[t,'pushinfo',{}]}),credentials:'omit',signal:c.signal})).json();return o.v||{}}catch(x){return{}}finally{clearTimeout(h)}
}
self.addEventListener('push',e=>e.waitUntil((async()=>{
  const okna=await self.clients.matchAll({type:'window',includeUncontrolled:true}),ios=/iPhone|iPad/.test(navigator.userAgent);
  for(const k of okna)k.postMessage({mk:'novinka'});
  /* keď má človek appku práve otvorenú, netreba ho rušiť. iPhone však vyžaduje ukázať upozornenie vždy. */
  if(!ios&&okna.some(k=>k.visibilityState==='visible'))return;
  const n=await coJeNove();
  await self.registration.showNotification(n.t||'Môj kôň',{body:n.x||'Máš novú správu.',icon:'icon-192.png',lang:'sk',tag:n.g?'chat-'+n.g:n.t?'ziadost':'novinka',renotify:true,data:{g:n.g||'',z:n.t&&!n.g?1:0}});
})()));
self.addEventListener('notificationclick',e=>{
  e.notification.close();const d=e.notification.data||{};
  e.waitUntil((async()=>{
    const okna=await self.clients.matchAll({type:'window',includeUncontrolled:true}),k=okna[0];
    if(k){k.postMessage({mk:'otvor',g:d.g,z:d.z});try{await k.focus();return}catch(x){}}
    await self.clients.openWindow('./?'+(d.g?'chat='+encodeURIComponent(d.g):d.z?'ziadost=1':'chat='));
  })());
});
self.addEventListener('pushsubscriptionchange',e=>e.waitUntil(Promise.all([self.clients.matchAll({type:'window'})]).then(([L])=>L.forEach(k=>k.postMessage({mk:'pushznova'})))));
