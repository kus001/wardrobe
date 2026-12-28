// Runs the wardrobe outside Claude: everything is saved in this browser (IndexedDB).
// clothes.json holds the starting clothes. New ones added to it later show up too,
// without touching anything changed or removed on this device.
if (!window.claude) (() => {
  const COLLS = ['items', 'looks', 'wears', 'votes', 'plan'], cache = {}, subs = [], urls = new Map();
  const done = q => new Promise((ok, no) => { q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
  const finish = t => new Promise((ok, no) => { t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error); });
  let idb;
  const write = async fn => { const t = idb.transaction(['docs', 'photos', 'meta'], 'readwrite'); const end = finish(t); fn(n => t.objectStore(n)); await end; };
  const emit = c => subs.filter(s => s.c === c).forEach(s => s.f({docs:[...cache[c]].map(([id, d]) => ({id, data:() => d})), metadata:{fromCache:false}}));
  const addPhoto = (id, blob) => { if (urls.has(id)) URL.revokeObjectURL(urls.get(id)); urls.set(id, URL.createObjectURL(blob)); };
  window.wardrobePhoto = id => urls.get(id) || 'clothes/' + encodeURIComponent(id);

  async function open() {
    const q = indexedDB.open('wardrobe', 1);
    q.onupgradeneeded = () => ['docs', 'photos', 'meta'].forEach(n => q.result.createObjectStore(n));
    idb = await done(q);
    const read = async n => { const s = idb.transaction(n).objectStore(n), [k, v] = await Promise.all([done(s.getAllKeys()), done(s.getAll())]); return k.map((x, i) => [x, v[i]]); };
    for (const c of COLLS) cache[c] = new Map();
    for (const [k, v] of await read('docs')) { const i = k.indexOf('/'); cache[k.slice(0, i)]?.set(k.slice(i + 1), v); }
    // Stored as bytes, because some versions of Safari lose saved Blobs.
    for (const [k, v] of await read('photos')) addPhoto(k, new Blob([v.data], {type:v.type}));
    const seen = new Set(await done(idb.transaction('meta').objectStore('meta').get('seeded')) || []);
    const seed = await fetch('clothes.json', {cache:'no-cache'}).then(r => r.ok ? r.json() : {}).catch(() => ({}));
    const fresh = Object.entries(seed).filter(([id]) => !seen.has(id));
    if (fresh.length) {
      await write(s => { for (const [id, d] of fresh) { seen.add(id); if (!cache.items.has(id)) { cache.items.set(id, d); s('docs').put(d, 'items/' + id); } } s('meta').put([...seen], 'seeded'); });
    }
    navigator.storage?.persist?.().catch(() => {});
  }
  const ready = open();
  const fail = e => { throw {code:e?.name === 'QuotaExceededError' ? 'quota_exceeded' : 'failed'}; };
  const db = {collection:c => ({
    doc:id => ({
      set:async d => { await write(s => s('docs').put(d, `${c}/${id}`)).catch(fail); cache[c].set(id, d); emit(c); },
      delete:async () => { await write(s => s('docs').delete(`${c}/${id}`)).catch(fail); cache[c].delete(id); emit(c); },
    }),
    onSnapshot:f => { subs.push({c, f}); queueMicrotask(() => emit(c)); },
  })};
  const assets = {
    upload:async blob => { const id = 'p-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8), data = await blob.arrayBuffer(); await write(s => s('photos').put({data, type:blob.type}, id)).catch(fail); addPhoto(id, blob); return {id}; },
    delete:async id => { if (!urls.has(id)) return; await write(s => s('photos').delete(id)); URL.revokeObjectURL(urls.get(id)); urls.delete(id); },
  };
  window.claude = {use:async n => { if (n !== 'db' && n !== 'assets') return null; await ready; return n === 'db' ? db : assets; }};

  /* ---------- live weather for Toronto, kept for 3 hours and used offline ---------- */
  window.wardrobeWeather = async () => {
    let kept = null; try { kept = JSON.parse(localStorage.getItem('wardrobe-weather')); } catch {}
    if (kept && Date.now() - kept.at < 3 * 36e5) return kept.days;
    try {
      const r = await fetch('https://api.open-meteo.com/v1/forecast?latitude=43.65&longitude=-79.38&timezone=America%2FToronto&forecast_days=8&daily=temperature_2m_max,temperature_2m_min,apparent_temperature_max,apparent_temperature_min,precipitation_probability_max,snowfall_sum');
      if (!r.ok) throw 0;
      const d = (await r.json()).daily, days = {};
      d.time.forEach((k, i) => {
        const [hi, lo, feelHi, feelLo] = ['temperature_2m_max', 'temperature_2m_min', 'apparent_temperature_max', 'apparent_temperature_min'].map(n => d[n][i]);
        if ([hi, lo, feelHi, feelLo].every(Number.isFinite)) days[k] = {hi, lo, feelHi, feelLo, wet:d.precipitation_probability_max[i] >= 50 ? d.snowfall_sum[i] > 0 ? 'snow' : 'rain' : '', live:true};
      });
      try { localStorage.setItem('wardrobe-weather', JSON.stringify({at:Date.now(), days})); } catch {}
      return days;
    } catch { return kept?.days || null; }
  };

  /* ---------- backup and restore ---------- */
  const say = t => { document.getElementById('backupMsg').textContent = t; };
  const toB64 = buf => { const b = new Uint8Array(buf); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); };
  async function backup() {
    await ready;
    const st = idb.transaction(['photos', 'meta']), ph = st.objectStore('photos');
    const [k, v, seeded] = await Promise.all([done(ph.getAllKeys()), done(ph.getAll()), done(st.objectStore('meta').get('seeded'))]);
    const out = {wardrobe:1, seeded, docs:Object.fromEntries(COLLS.map(c => [c, Object.fromEntries(cache[c])])), photos:Object.fromEntries(k.map((id, i) => [id, {type:v[i].type, data:toB64(v[i].data)}]))};
    const d = new Date(), name = `wardrobe-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`;
    const file = new File([JSON.stringify(out)], name, {type:'application/json'});
    if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({files:[file]})) { try { await navigator.share({files:[file]}); say('Backup made.'); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); say('Backup saved to your downloads.');
  }
  async function restore(file) {
    let b; try { b = JSON.parse(await file.text()); } catch {}
    if (b?.wardrobe !== 1 || !b.docs?.items) return say('That file isn’t a wardrobe backup.');
    try {
      await ready;
      const photos = Object.entries(b.photos || {}).map(([id, p]) => [id, {type:/^image\/(jpeg|png|webp|gif)$/.test(p.type) ? p.type : 'image/jpeg', data:Uint8Array.from(atob(p.data), c => c.charCodeAt(0)).buffer}]);
      await write(s => {
        s('docs').clear(); s('photos').clear();
        for (const c of COLLS) for (const [id, d] of Object.entries(b.docs[c] || {})) s('docs').put(d, `${c}/${id}`);
        for (const [id, p] of photos) s('photos').put(p, id);
        s('meta').put(Array.isArray(b.seeded) ? b.seeded : [], 'seeded');
      });
      location.reload();
    } catch { say('That backup couldn’t be restored, so nothing was changed.'); }
  }
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelector('#v-looks > .w').insertAdjacentHTML('beforeend', `<div class="backup"><h2>Backup</h2><p class="muted">Your clothes are saved on this device only. A backup file moves them to another one.</p><div class="row"><button class="btn" id="backup">Make a backup</button><button class="btn" id="restore">Restore</button></div><p id="backupMsg" role="status"></p><input type="file" id="restoreFile" accept=".json,application/json" hidden></div>`);
    const $ = i => document.getElementById(i); let sure = 0;
    $('backup').onclick = () => backup().catch(() => say('That backup didn’t work. Try again.'));
    $('restore').onclick = () => { if (Date.now() - sure > 8000) { sure = Date.now(); say('This replaces everything on this device. Press Restore again to pick the file.'); } else { sure = 0; $('restoreFile').click(); } };
    $('restoreFile').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) restore(f); };
  });
  if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
})();
