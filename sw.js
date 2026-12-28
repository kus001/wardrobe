// Keeps the app working with no signal: fresh files when online, saved copies when not.
const CACHE = 'wardrobe-7eb9b92633', FILES = ["./", "app.js", "art.js", "clothes/ae-0116-6672-272.webp", "clothes/hm-1228206-charcoal.webp", "clothes/hollister-320-5116-00191-brown.webp", "clothes/hollister-322-4819-00395-178.webp", "clothes/hollister-323-5418-00773-100.webp", "clothes/hollister-323-5458-00856-101.webp", "clothes/hollister-323-5458-00856-909.webp", "clothes/hollister-323-5815-00939-500.webp", "clothes/hollister-323-6147-00928-130.webp", "clothes/hollister-324-6365-00662-178.webp", "clothes/hollister-330-6018-00353-420.webp", "clothes/hollister-331-5079-00167-280-clean.webp", "clothes/hollister-331-5940-00279-278.webp", "clothes/hollister-334-6022-00236-380.webp", "clothes/hollister-334-6024-00232-111.webp", "clothes/jordan-ib8052-100.webp", "clothes/jordan-iq5649-200.webp", "clothes/newbalance-u20003oz.webp", "clothes/newbalance-u20109uz.webp", "clothes/nike-fn3886-323.webp", "clothes/nike-ih1228-001.webp", "clothes/superdry-everest-green-hooded.webp", "clothes/superdry-everest-orange.webp", "clothes.json", "glass.js", "icon-180.png", "icon-512.png", "index.html", "local.js", "manifest.json", "outfits.js", "week.js"];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, {cache:'reload'})))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('wardrobe-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || !(u.origin === location.origin || /^fonts\.(googleapis|gstatic)\.com$/.test(u.host))) return;
  const keep = async r => { if (r.ok || r.type === 'opaque') { const copy = r.clone(); (await caches.open(CACHE)).put(e.request, copy); } return r; };
  const still = u.pathname.includes('/clothes/') || u.origin !== location.origin;
  e.respondWith((async () => {
    const saved = await caches.match(e.request, {ignoreSearch:e.request.mode === 'navigate'});
    if (still && saved) return saved;
    try { return await keep(await fetch(e.request)); } catch (err) { if (saved) return saved; throw err; }
  })());
});
