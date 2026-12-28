// The week: what the weather is like in Ontario on a given day, and a fit for each day with nothing repeated.

/* ---------- weather ---------- */
// Average high and low for each month at Toronto Pearson, 1991 to 2020 (Environment Canada), read between mid-months.
const NORMAL_HI = [-1.2, -.3, 5, 12, 19.2, 24.5, 27.4, 26.3, 22.3, 14.6, 7.9, 1.9], NORMAL_LO = [-8.9, -8.5, -3.8, 1.9, 8.2, 13.9, 16.6, 15.8, 11.6, 5.3, .2, -5];
function usualWeather(date) {
  const m = date.getMonth(), t = (date.getDate() - 15) / 30.4, n = (m + (t < 0 ? 11 : 1)) % 12, k = Math.abs(t), mix = a => a[m] + (a[n] - a[m]) * k;
  return {hi:mix(NORMAL_HI), lo:mix(NORMAL_LO), wet:'', live:false};
}
// People are mostly out in the warmer part of the day, so lean on the high.
const bandOf = w => { const t = (w.feelHi ?? w.hi) * .85 + (w.feelLo ?? w.lo) * .15; return t > 25 ? 'hot' : t > 18 ? 'mild' : t > 8 ? 'cool' : t >= 1 ? 'cold' : 'freezing'; };

/* ---------- planning ---------- */
const uppers = o => [o.top, o.full, o.layer].filter(p => p && slotOf(p) !== 'layer').map(p => p.id);
const DAY = 864e5, dayNo = k => { const [y, m, d] = k.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / DAY); };
// Every fit that passes the verdict for one kind of weather, best first. Repeats are the planner's job, so what was worn doesn't count here.
function weekFits(items, base, temp, rain) {
  const ctx = {...base, temp, rain, lock:{}, days:() => 30}, by = pool(items, ctx), out = [];
  const bases = by.full.map(full => ({full})); for (const top of by.top) for (const bottom of by.bottom) bases.push({top, bottom});
  const deep = bases.length <= 200, jackets = by.layer.filter(l => slotOf(l) === 'layer').slice(0, deep ? 6 : 2), shoes = by.shoes.slice(0, deep ? 12 : 4);
  for (const b of bases) {
    if (ctx.no?.has(coreOf(b))) continue;
    for (const layer of ['hot','mild'].includes(temp) ? [null] : winter(ctx) && jackets.length ? jackets : [null, ...jackets]) for (const s of shoes.length ? shoes : [null]) {
      const o = {...b}; if (layer) o.layer = layer; if (s) o.shoes = s;
      out.push({o, s:lookScore(o, ctx), level:rate(o, ctx).level});
    }
  }
  const top = Math.max(...out.map(c => c.level));
  return out.filter(c => c.level === top).sort((a, b) => b.s - a.s).slice(0, 500);
}
// What it costs to wear fit o this many days away from fit p. Tops are the rule, the rest is variety.
function repeatCost(o, p, gap) {
  let c = 0; const mine = uppers(o);
  if (gap < 7 && uppers(p).some(id => mine.includes(id))) c += 60 - gap;
  if (o.bottom && o.bottom.id === p.bottom?.id) c += [0, 9, 4, 1.5][gap] || (gap < 7 ? .6 : 0);
  if (o.shoes && o.shoes.id === p.shoes?.id) c += [0, 3, .9][gap] || (gap < 7 ? .25 : 0);
  // Jackets take turns. One set to "Suggest more" gets most days, with a day off now and then.
  if (o.layer && o.layer.id === p.layer?.id) c += gap === 1 && !o.layer.more ? 1.2 : gap < 7 ? (o.layer.more ? .32 : .15) : 0;
  if (gap === 1 && o.top && p.top && o.top.color === p.top.color) c += .5;
  if (o.top && o.top.id === p.top?.id && o.bottom?.id === p.bottom?.id && gap < 14) c += 3;
  return c;
}
// Fills the given days. known holds the fits on other days, worn or planned.
// skip(day, fit) rules fits out, and cache lets several plans share the scoring.
function planWeek(keys, items, base, weatherOf, known, skip = () => false, cache = new Map()) {
  const near = [...known].map(([k, o]) => [dayNo(k), o]);
  let states = [{s:0, picks:[]}];
  for (const key of keys) {
    const n = dayNo(key), w = weatherOf(key), id = w.temp + !!w.rain; if (!cache.has(id)) cache.set(id, weekFits(items, base, w.temp, !!w.rain));
    const around = near.map(([d, o]) => [Math.abs(d - n), o]).filter(x => x[0] && x[0] < 14);
    const fits = cache.get(id).filter(c => !skip(key, c.o)).map(c => ({o:c.o, s:c.s - around.reduce((t, [g, o]) => t + repeatCost(c.o, o, g), 0)})).sort((a, b) => b.s - a.s);
    if (!fits.length) { for (const st of states) st.picks.push(null); continue; }
    // Keep the best way to have used each set of tops, so an early pick can't use up what a later day needs.
    const best = new Map();
    for (const st of states) for (const c of fits) {
      let s = st.s + c.s; st.picks.forEach((p, i) => { if (p) s -= repeatCost(c.o, p, n - dayNo(keys[i])); });
      const used = [...st.picks.flatMap(p => p ? uppers(p) : []), ...uppers(c.o)].sort().join() + '|' + (c.o.bottom?.id || ''), old = best.get(used);
      if (!old || s > old.s) best.set(used, {s, st, o:c.o});
    }
    states = [...best.values()].sort((a, b) => b.s - a.s).slice(0, 90).map(b => ({s:b.s, picks:[...b.st.picks, b.o]}));
  }
  return new Map(keys.map((k, i) => [k, states[0].picks[i]]).filter(x => x[1]));
}
// The other day this one repeats a top from, if any.
function repeats(key, o, known) {
  const mine = uppers(o); let hit = null;
  for (const [k, p] of known) { const g = Math.abs(dayNo(k) - dayNo(key)); if (g && g < 7 && uppers(p).some(id => mine.includes(id)) && (!hit || g < hit.gap)) hit = {day:k, gap:g}; }
  return hit;
}
