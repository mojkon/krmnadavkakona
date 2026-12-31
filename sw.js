/* Appka Môj kôň uložená v telefóne: otvorí sa hneď aj bez signálu, novú verziu si stiahne na pozadí. Údaje o koňoch cez tento súbor nejdú. */
const APP='mk-app-1',CDN='mk-cdn-1',SUBORY=['./','manifest.json','icon-180.png','icon-192.png'];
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
