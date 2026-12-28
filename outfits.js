// The outfit picker. Pure functions: pieces and conditions in, ranked outfits out.
// An outfit is scored on five things: does each piece suit the day, do the colours work, does the shape work,
// do the graphics get along, and does it look like something this person actually wears.
// Off the clock (everyday, school, going out, at home) it follows streetwear rules; see streetScore.
const OCCASIONS = {everyday:['Everyday',1.9], school:['School',1.9], work:['Work',2.8], out:['Going out',2.5], event:['Dressy event',4], workout:['Workout',1], home:['Staying in',1.2]};
const TEMPS = {hot:['Hot','over 25°C',1], mild:['Mild','18 to 25°C',1.8], cool:['Cool','8 to 18°C',3.5], cold:['Cold','1 to 8°C',5.6], freezing:['Freezing','0°C or below',6]};
const winter = ctx => ctx.temp === 'cold' || ctx.temp === 'freezing';
const ORDER = ['layer','top','full','bottom','shoes','extra'];
const slotOf = it => TYPES[it.type][1];
const hueOf = it => COLORS[it.color][2];
const street = ctx => ['everyday','school','out','home'].includes(ctx.occ);
const lower = s => s.charAt(0).toLowerCase() + s.slice(1);
const pull = it => it.type === 'hoodie' || it.type === 'sweater';               // covers whatever is under it
const canLayer = it => slotOf(it) === 'layer' || pull(it) || it.type === 'shirt';  // these also go over a tee
const canBase = it => ['tshirt','tank'].includes(it.type);                      // these also go under something

/* ---------- colour: OKLab, so "how light" and "how strong" match what the eye sees ---------- */
function lab(r, g, b) {
  const f = c => (c /= 255) <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; r = f(r); g = f(g); b = f(b);
  const l = Math.cbrt(.4122214708*r + .5363325363*g + .0514459929*b), m = Math.cbrt(.2119034982*r + .6806995451*g + .1073969566*b), s = Math.cbrt(.0883024619*r + .2817188376*g + .6299787005*b);
  return {L:.2104542553*l + .793617785*m - .0040720468*s, a:1.9779984951*l - 2.428592205*m + .4505937099*s, b:.0259040371*l + .7827717662*m - .808675766*s};
}
const chroma = c => Math.hypot(c.a, c.b), hue = c => (Math.atan2(c.b, c.a) * 180 / Math.PI + 360) % 360;
const NAMED = Object.fromEntries(Object.entries(COLORS).map(([k, c]) => [k, lab(...[1, 3, 5].map(i => parseInt(c[1].slice(i, i + 2), 16)))]));
// ctx.tone gives the colour measured from the photo, and the strongest colour in its graphic if there is one.
const toneOf = (it, ctx) => ctx.tone?.(it)?.main || NAMED[it.color];
const accentOf = (it, ctx) => it.pattern === 'plain' ? null : ctx.tone?.(it)?.accent || null;
// Shoes are saved under one colour, but the photo may show a second, brighter one. That one can clash too.
const popOf = (it, ctx) => slotOf(it) === 'shoes' ? ctx.tone?.(it)?.accent || null : null;
const strong = (it, ctx) => hueOf(it) !== null && (it.color === 'multi' || chroma(toneOf(it, ctx)) > .05);
const apart = (x, y) => Math.min(Math.abs(x - y), 360 - Math.abs(x - y));

function pairScore(a, b, ctx) {
  const A = toneOf(a, ctx), B = toneOf(b, ctx), sa = strong(a, ctx), sb = strong(b, ctx), dL = Math.abs(A.L - B.L);
  if (a.color === 'multi' || b.color === 'multi') return sa && sb ? -.6 : .2;
  if (sa && sb) { const d = apart(hue(A), hue(B)); return d < 14 ? .25 : d <= 55 ? .45 : d >= 145 ? .3 : -.7; }
  if (sa || sb) return .4 + Math.min(dL, .3) * .4;
  const k = [a.color, b.color].sort().join();
  if (k === 'denim,denim') return dL > .18 ? .05 : -.7;
  if (k === 'black,navy' || k === 'black,brown') return street(ctx) ? .3 : -.15;
  if (Math.min(A.L, B.L) < .38 && dL < .14) return .38;                         // dark on dark reads as one look
  return dL < .05 ? .22 : dL < .13 ? -.05 : dL < .4 ? .5 : .42;                 // nearly matching looks like a mistake
}
// Short, plain names for the verdict: "the burgundy top", "the shoes".
const noun = p => ({top:pull(p) ? lower(TYPES[p.type][0]) : 'top', layer:lower(TYPES[p.type][0]), shoes:'shoes', bottom:['jeans','shorts','skirt'].includes(p.type) ? lower(TYPES[p.type][0]) : 'pants'})[slotOf(p)] || lower(TYPES[p.type][0]);
const called = p => `the ${/camo/i.test(p.name) ? 'camo' : lower(COLORS[p.color][0])} ${noun(p)}`;
const loudName = p => p.pattern === 'plain' || /camo/i.test(p.name) ? called(p) : `the ${p.pattern === 'print' ? 'graphic' : 'patterned'} ${noun(p)}`;
const hueName = c => { const h = hue(c); return h < 15 || h >= 345 ? 'pink' : h < 40 ? 'red' : h < 75 ? 'orange' : h < 115 ? 'yellow' : h < 170 ? 'green' : h < 220 ? 'teal' : h < 285 ? 'blue' : 'purple'; };
const PAIR_W = {'top+bottom':2.2, 'layer+top':1.3, 'layer+bottom':1.3, 'bottom+shoes':1.3, 'full+shoes':1.5, 'layer+full':1.5};
function colourScore(o, ctx, note) {
  const ks = ORDER.filter(k => o[k]); let s = 0, n = 0;
  for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) { const w = PAIR_W[ks[i] + '+' + ks[j]] || .6; s += pairScore(o[ks[i]], o[ks[j]], ctx) * w; n += w; }
  if (note) for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) {
    const a = o[ks[i]], b = o[ks[j]], v = pairScore(a, b, ctx), lost = (.4 - v) * (PAIR_W[ks[i] + '+' + ks[j]] || .6) / n * 4; if (v >= 0) continue;
    note(lost, strong(a, ctx) && strong(b, ctx) ? `${called(a)} clashes with ${called(b)}` : a.color === 'denim' && b.color === 'denim' ? 'the two denims nearly match, which looks like a mistake' : `${called(a)} and ${called(b)} are too close in shade`);
  }
  s = n ? s / n * 4 : 0;
  if (new Set(ks.map(k => o[k]).filter(p => strong(p, ctx)).map(p => p.color)).size > 2) { s -= 1.2; note?.(1.2, 'there are too many strong colours at once'); }
  if (echo(o, ctx)) s += .7;
  return s;
}
// A piece that repeats a colour from the graphic ties the outfit together.
function echo(o, ctx) {
  const ps = ORDER.map(k => o[k]).filter(Boolean);
  for (const p of ps) { const c = accentOf(p, ctx); if (!c) continue; const q = ps.find(q => q !== p && strong(q, ctx) && q.color !== 'multi' && apart(hue(c), hue(toneOf(q, ctx))) < 25); if (q) return [p, q]; }
  return null;
}

/* ---------- shape and graphics ---------- */
const ROOM = {slim:0, regular:1, relaxed:2, baggy:3};
const SHAPE = [                                                                // [upper][lower], by room
  [-.2, .3, .6, .9],       // slim top: any pants with room in them
  [ .3, .3, .6, .7],       // regular
  [ .5, .4, .6, .75],      // relaxed
  [ .7, .3, .5, .55],      // oversized: slim pants balance it, baggy ones make it a full streetwear shape
];
const STREET_SHAPE = [                                                         // volume wins: roomy up top over wide pants
  [-.6, -.1, .4, .35],     // slim top
  [-.3, .1, .55, .7],      // regular
  [ .1, .3, .75, 1],       // relaxed
  [ .3, .3, .8, .95],      // oversized
];
const FORMAL_ROOM = {work:1, event:1};
// Shoes with a big sole, told by name. They need a wide hem to sit under: slim pants stop above them and make them look huge.
const CHUNKY = /\b(chunky|platform|abzorb|2010|2002r|9060|1906\w?|530|740|trunner|air max 9[5-8]|vapormax|yeezy (500|700)|triple s|foam runner)\b/i;
const chunky = it => it?.type === 'sneakers' && CHUNKY.test(`${it.name} ${it.notes || ''}`);
function shapeScore(o, ctx, note) {
  const up = o.layer && !o.full ? o.layer : o.top; let s = 0;
  if (up && o.bottom) {
    const v = (street(ctx) ? STREET_SHAPE : SHAPE)[ROOM[up.fit]][ROOM[o.bottom.fit]]; s += v * 1.6;
    if (v < .35) note?.((.7 - v) * 1.6, `the ${noun(up)} and ${noun(o.bottom)} don’t balance each other’s shape`);
  }
  if (has(FORMAL_ROOM, ctx.occ)) for (const p of [up, o.bottom]) if (p && p.fit === 'baggy') { s -= .9; note?.(.9, `${called(p)} ${noun(p) === 'top' ? 'is' : 'are'} too baggy for this`); }
  if (o.bottom?.fit === 'slim' && chunky(o.shoes)) { s -= 2; note?.(2.2, `the shoes are too chunky for slim ${noun(o.bottom)}`); }
  if (o.layer && o.top && ROOM[o.top.fit] > ROOM[o.layer.fit] + 1) { s -= .8; note?.(.8, `the top is too big to fit under the ${noun(o.layer)}`); }       // too much fabric to fit under it
  return s;
}
// Loud: a graphic, a pattern, or a jacket in a really bright colour.
const bright = (p, ctx) => slotOf(p) === 'layer' && strong(p, ctx) && chroma(toneOf(p, ctx)) > .14;
// Jackets get zipped and hoodies pulled on, so the piece underneath is only seen once the outer one comes off.
// That makes two fits, and each has to work: the one with it on, and the one left when it's off.
const shut = o => !!o.layer && !!o.top && !['cardigan','blazer','shirt'].includes(o.layer.type);
const outer = o => { const {layer, ...rest} = o; return {...rest, top:layer}; };
const inner = o => { const {layer, ...rest} = o; return rest; };
function streetScore(o, ctx, note) {
  const ps = ORDER.map(k => o[k]).filter(Boolean), up = o.layer || o.top || o.full, shoe = o.shoes, L = p => toneOf(p, ctx).L;
  const loud = ps.filter(p => p !== shoe && (p.pattern !== 'plain' || bright(p, ctx)));
  let s = loud.length === 1 ? 1 : loud.length ? -1.7 * (loud.length - 1) : 0;  // one statement piece, the rest keeps quiet
  if (loud.length > 1) note?.(1.7 * loud.length, `${loudName(loud[0])} and ${loudName(loud[1])} fight for attention`);
  const hued = p => hueOf(p) !== null && chroma(toneOf(p, ctx)) > .04;         // faded colours act like neutrals
  if (o.layer && o.top && hued(o.layer) && hued(o.top) && apart(hue(toneOf(o.layer, ctx)), hue(toneOf(o.top, ctx))) > 25) { s -= 2.2; note?.(2.2, `${called(o.layer)} clashes with ${called(o.top)}`); }   // a coloured jacket wants something neutral under it
  const pop = shoe && popOf(shoe, ctx);
  if (pop) {                                                                    // two-colour shoes are the statement, so what's above stays neutral
    const worn = ps.filter(p => p !== shoe);
    const foe = worn.find(p => hued(p) && apart(hue(toneOf(p, ctx)), hue(pop)) > 25); if (foe) { s -= 2.2; note?.(2.3, `the ${hueName(pop)} in the shoes clashes with ${called(foe)}`); }
    if (!loud.length) s += .9;
    else if (!loud.some(p => { const c = accentOf(p, ctx); return c && apart(hue(c), hue(pop)) < 25; })) { s -= 1.6; note?.(1.6, `the loud shoes and ${loudName(loud[0])} fight for attention`); }
  }
  if (shoe && o.bottom) {
    if (shoe.type === 'sneakers' && ROOM[o.bottom.fit] >= 2) s += .3;           // chunky shoe under a wide hem
    if (['dressshoes','heels'].includes(shoe.type)) { s -= 2; note?.(2, 'the shoes are too dressy for the rest'); }
    const tie = shoeTie(o, ctx);
    if (tie) s += .8; else if (!pop && L(shoe) < .42 && L(o.bottom) > .62 && L(up) > .62) { s -= .8; note?.(1.6, 'the dark shoes look random under such a light fit'); }   // a dark block under an all-light fit
    const earthy = [up, o.bottom].every(p => ['brown','tan','olive','burgundy','cream','orange'].includes(p.color));
    if (earthy && shoe.color === 'grey') { s -= .7; note?.(.8, 'the grey shoes look cold next to those warm colours'); } else if (earthy && ['brown','tan'].includes(shoe.color)) s += .3;
  }
  if (o.layer && slotOf(o.layer) === 'layer' && o.top) s += o.top.pattern === 'print' && !bright(o.layer, ctx) ? .4 : 0;   // a graphic showing through an open layer
  return s;
}
// Shoes that pick up the top (same darkness, or same colour) make a fit look planned.
function shoeTie(o, ctx) {
  const up = o.layer || o.top, a = up && toneOf(up, ctx), b = o.shoes && toneOf(o.shoes, ctx); if (!a || !b) return '';
  if (strong(up, ctx) && strong(o.shoes, ctx)) return apart(hue(a), hue(b)) < 25 ? 'colour' : '';
  if (strong(up, ctx) || strong(o.shoes, ctx)) return '';
  const deep = p => ['black','grey','navy'].includes(p.color);
  return a.L < .45 && b.L < .45 ? (deep(up) && deep(o.shoes) ? 'dark' : '') : a.L > .75 && b.L > .7 ? 'light' : '';
}
function graphicScore(o, ctx, note) {
  if (street(ctx)) return streetScore(o, ctx, note);
  const ps = ORDER.map(k => o[k]).filter(Boolean), busy = ps.filter(p => p.pattern !== 'plain');
  let s = busy.length === 1 ? .7 : busy.length ? -1.5 * (busy.length - 1) : 0;  // one piece gets to be loud
  if (busy.length > 1) note?.(1.5 * busy.length, `${loudName(busy[0])} and ${loudName(busy[1])} fight for attention`);
  if (['work','event'].includes(ctx.occ) && busy.some(p => p.pattern === 'print')) { s -= 1.2; note?.(1.9, 'a graphic is too casual for this'); }
  return s;
}
function levelScore(o, note) {                                                       // sweats with dress shoes, and the like
  const d = ORDER.filter(k => o[k] && k !== 'extra').map(k => o[k].dress), gap = Math.max(...d) - Math.min(...d);
  if (gap > 1) note?.((gap - 1) * 1.5, 'some of it is dressy and some of it is casual');
  return gap > 1 ? -(gap - 1) * 1.5 : 0;
}

/* ---------- taste: what gets worn, saved or turned down ---------- */
const traits = o => {
  const t = [], ks = ORDER.filter(k => o[k] && k !== 'extra');
  for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) {
    const a = o[ks[i]], b = o[ks[j]];
    t.push(['p:' + [a.id, b.id].sort().join('+'), 1], [`c:${a.color}+${b.color}`, .6], [`t:${a.type}+${b.type}`, .4], [`f:${ks[i]}.${a.fit}+${ks[j]}.${b.fit}`, .4]);
  }
  return t;
};
// Turns a pile of pieces back into an outfit.
function assemble(ps) {
  const o = {}, rest = [];
  for (const p of ps) { const s = slotOf(p); if (!o[s]) o[s] = p; else rest.push(p); }
  for (const p of rest) if (slotOf(p) === 'top' && !o.layer) { if (canLayer(p) && canBase(o.top)) o.layer = p; else if (canLayer(o.top) && canBase(p)) { o.layer = o.top; o.top = p; } }
  if (o.full) { delete o.top; delete o.bottom; }
  return o;
}
function learn(signals) {                                                      // [{pieces, w}] in, a lookup of leanings out
  const sum = new Map();
  for (const {pieces, w} of signals) for (const [t, k] of traits(assemble(pieces))) { const e = sum.get(t) || {s:0, n:0, k}; e.s += w; e.n++; sum.set(t, e); }
  return new Map([...sum].map(([t, e]) => [t, e.s / (e.n + 2) * e.k]));          // the +2 keeps one day from deciding everything
}
function tasteScore(o, ctx) {
  if (!ctx.taste?.size) return 0;
  let s = 0; for (const [t] of traits(o)) s += ctx.taste.get(t) || 0;
  return Math.max(-3, Math.min(1.8, s));
}

/* ---------- each piece on its own ---------- */
function pieceScore(it, ctx) {
  const target = OCCASIONS[ctx.occ][1], slot = slotOf(it), k = slot === 'extra' ? .5 : 1, easy = ['everyday','school','out'].includes(ctx.occ);
  let s = -Math.pow(Math.max(0, Math.abs(it.dress - target) - (easy ? .5 : 0)), 1.5) * 1.2 * k;
  if (it.fav) s += .35;
  if (it.more) s += 1.6;                                                       // "Suggest more": ahead of others like it
  if (it.less) s -= 3;                                                         // "Suggest less": only when little else works
  // No top twice in a week. Pants can go again, and nobody rests their shoes.
  const d = ctx.days(it), upper = slot === 'top' || slot === 'full', tired = slot === 'bottom' ? [.8, .25] : [0, 0];
  s += upper && d < 7 ? -4 : d < 2 ? -tired[0] : d < 5 ? -tired[1] : Math.min(d, 40) / 40 * .6;
  if (ctx.skip?.has(it.id)) s -= 4;                                            // already in the week's plan
  const T = winter(ctx) ? 'cold' : ctx.temp, bare = ['shorts','sandals','tank'].includes(it.type), legs = ['skirt','dress'].includes(it.type);
  if (bare) s += {hot:.7, mild:.1, cool:-3.4, cold:-6}[T];
  if (it.type === 'shorts' && target >= 2.7) s -= 1.5;
  if (legs) s += {hot:.4, mild:.3, cool:-.2, cold:-1.2}[T];
  if (slot === 'bottom') s += {hot:-.7, mild:-.15, cool:.1, cold:.5}[T] * (it.warmth - 1);
  if (it.type === 'boots') s += {hot:-1.6, mild:-.3, cool:.3, cold:.7}[T];
  if (['beanie','scarf'].includes(it.type)) s += {hot:-6, mild:-3, cool:-.2, cold:1.6}[T];
  if (it.type === 'cap') s += {hot:.6, mild:.2, cool:-.1, cold:-1.5}[T] - (target > 2.6 ? 1 : 0);
  if (ctx.occ === 'workout') s += ['tshirt','tank','hoodie','sweatpants','leggings','shorts','sneakers'].includes(it.type) ? 1.2 : slot === 'extra' ? -3 : -2;
  if (ctx.occ === 'home') { if (['tshirt','hoodie','sweater','sweatpants','leggings'].includes(it.type)) s += .8; if (slot === 'extra') s -= 4; }
  if (ctx.occ === 'out' && it.type === 'sweatpants') s -= .3;
  if (ctx.occ === 'event' && ['sneakers','cap'].includes(it.type)) s -= 1;
  if (slot === 'shoes' && /suede/i.test(it.notes || '')) s -= ctx.rain ? 2.5 : ctx.temp === 'freezing' ? .6 : 0;   // rain, slush and salt ruin suede
  if (ctx.rain) { if (slot === 'shoes' || slot === 'layer') s += it.rain ? 1.2 : -.3; if (it.type === 'sandals') s -= 1.5; if (slot === 'layer' && /\bhood/i.test(it.name)) s += .6; }
  return s;
}

/* ---------- whole outfits ---------- */
// Indoors the weather matters less, so never aim for a coat.
const warmTarget = ctx => ctx.occ === 'home' ? Math.min(TEMPS[ctx.temp][2], 2.6) : TEMPS[ctx.temp][2];
// Nobody walks around Ontario in January in just a crewneck.
const needsJacket = (o, ctx) => winter(ctx) && !['home','workout'].includes(ctx.occ) && !(o.layer && slotOf(o.layer) === 'layer');
const upperWarmth = o => (o.top || o.full).warmth + (o.layer ? o.layer.warmth : 0);
// How good it looks, whatever the weather or the laundry.
const viewScore = (o, ctx, note) => colourScore(o, ctx, note) + shapeScore(o, ctx, note) + graphicScore(o, ctx, note) + levelScore(o, note);
function styleScore(o, ctx, note) {
  if (!shut(o)) return viewScore(o, ctx, note);
  const a = viewScore(outer(o), ctx, note), b = viewScore(inner(o), ctx, note && ((w, t) => note(w * .99, `with the ${noun(o.layer)} off, ${t}`)));
  let s = Math.min(a, b) * .6 + Math.max(a, b) * .4;
  if (ROOM[o.top.fit] > ROOM[o.layer.fit] + 1) { s -= .8; note?.(.8, `the top is too big to fit under the ${noun(o.layer)}`); }
  return s;
}
function lookScore(o, ctx) {
  let s = 0; for (const k of ORDER) if (o[k]) s += ctx.ps.get(o[k].id);
  if (needsJacket(o, ctx)) s -= ctx.temp === 'freezing' ? 4 : 2;
  return s + styleScore(o, ctx) + tasteScore(o, ctx) - Math.abs(upperWarmth(o) - warmTarget(ctx)) * .9;
}
const goesOver = (l, o) => o.full ? slotOf(l) === 'layer' : slotOf(l) === 'layer' || (l.id !== o.top.id && canBase(o.top));
// Everything clean, scored once for these conditions. Locked pieces are always allowed.
const held = (ctx, it) => Object.values(ctx.lock || {}).some(x => x.id === it.id);
function pool(items, ctx) {
  const by = {top:[], bottom:[], full:[], layer:[], shoes:[], extra:[]};
  ctx.ps = new Map(items.map(it => [it.id, pieceScore(it, ctx)]));
  for (const it of items) if (!it.wash || held(ctx, it)) { by[slotOf(it)].push(it); if (slotOf(it) !== 'layer' && canLayer(it)) by.layer.push(it); }
  for (const k in by) by[k] = by[k].sort((x, y) => ctx.ps.get(y.id) - ctx.ps.get(x.id)).slice(0, 30);
  for (const [s, it] of Object.entries(ctx.lock || {})) { by[s] = [it]; if (s === 'full') by.top = by.bottom = []; if (s === 'top' || s === 'bottom') by.full = []; }
  return by;
}
const keyOf = o => ORDER.map(k => o[k] ? o[k].id : '').join('|');
const coreOf = o => o.full ? o.full.id : [o.top.id, o.bottom.id].sort().join('+');
function suggest(items, ctx, n = 3, seen = new Set(), beside = []) {   // beside: outfits already on screen, to differ from
  const by = pool(items, ctx), lock = ctx.lock || {}, all = [], bases = by.full.map(full => ({full}));
  for (const top of by.top) for (const bottom of by.bottom) bases.push({top, bottom});
  const wide = bases.length > 200 ? 1 : 4;                                      // how many layers to try over each one
  const finish = (o, skip = '') => {                                           // adds the best layer, shoes and accessory
    for (const slot of ['layer','shoes','extra']) {
      if (slot === skip) continue;
      if (ctx.occ === 'home' && slot !== 'extra' && !lock[slot] && !(slot === 'layer' && winter(ctx))) continue;   // no shoes at home
      if (slot === 'layer' && o.full && o.full.type === 'suit' && !lock.layer && !winter(ctx)) continue;
      let best = null, bs = lock[slot] || (slot === 'shoes' && by.shoes.length) ? -Infinity : lookScore(o, ctx) + (slot === 'extra' ? .3 : 0);
      for (const it of by[slot]) { if (slot === 'layer' && !goesOver(it, o)) continue; const s = lookScore({...o, [slot]:it}, ctx); if (s > bs) { bs = s; best = it; } }
      if (best) o = {...o, [slot]:best};
    }
    return o;
  };
  for (const base of bases) {
    if (ctx.no?.has(coreOf(base)) && !(lock.top && lock.bottom)) continue;       // turned down before
    if (lock.layer && !goesOver(lock.layer, base)) continue;
    // With each layer that could go on top, and without one, so no single jacket takes over.
    const fits = [finish(base)], first = fits[0].layer;
    if (first && !lock.layer) {
      fits.push(finish(base, 'layer'));
      if (wide > 1) by.layer.filter(l => l !== first && goesOver(l, base)).map(l => ({...base, layer:l})).sort((a, b) => lookScore(b, ctx) - lookScore(a, ctx)).slice(0, wide - 1).forEach(o => fits.push(finish(o, 'layer')));
    }
    for (const o of fits) all.push({o, s:lookScore(o, ctx), level:rate(o, ctx).level});
  }
  // Only fits that pass the verdict, as long as there are any. When they have run out, the good ones come round again.
  const top = Math.max(...all.map(c => c.level)); all.splice(0, all.length, ...all.filter(c => c.level === top));
  // Best first, then make each next one clearly different from the ones already picked.
  const out = [], used = new Map(), ids = o => ORDER.filter(k => o[k]);
  for (const o of beside) for (const k of ids(o)) used.set(o[k].id, (used.get(o[k].id) || 0) + 1);
  while (out.length < n && all.length) {
    let bi = -1, bs = -Infinity;
    all.forEach((c, i) => {
      if (seen.has(keyOf(c.o))) return;
      let s = c.s;
      for (const k of ids(c.o)) s -= (used.get(c.o[k].id) || 0) * (k === 'layer' && c.o[k].more ? 1 : {top:2, bottom:1.4, full:2.5, layer:1.6}[k] || .4);
      if (s > bs) { bs = s; bi = i; }
    });
    if (bi < 0) break;
    const [c] = all.splice(bi, 1);
    seen.add(keyOf(c.o)); out.push(c.o);
    for (const k of ids(c.o)) used.set(c.o[k].id, (used.get(c.o[k].id) || 0) + 1);
  }
  return out;
}
// What the arrows step through for one row: every clean piece that can go there, plus "nothing" where a fit works without it.
function choices(items, o, slot) {
  const l = items.filter(it => (!it.wash || o[slot]?.id === it.id) && (slot === 'layer' ? canLayer(it) && ((!o.top && !o.full) || goesOver(it, o)) : slotOf(it) === slot && (slot !== 'top' || it.id !== o.layer?.id)));
  l.sort((x, y) => x.added - y.added || (x.id < y.id ? -1 : 1));
  return ['layer','shoes','extra'].includes(slot) ? [null, ...l] : l;
}
/* ---------- the verdict on the fit in front of you ---------- */
const VERDICTS = ['This is ass', 'Not really', 'This works'];
const GYM = ['tshirt','tank','hoodie','sweatpants','leggings','shorts','sneakers','cap','bag'];
function grade(o, ctx, note) {                                                 // the same scoring as the suggestions, without the weather
  let s = styleScore(o, ctx, note);
  if (!street(ctx)) {                                                         // fewer bonuses to earn here, but the pieces have to suit the place
    s += 1;
    const ps = ORDER.filter(k => o[k] && k !== 'extra').map(k => o[k]), off = OCCASIONS[ctx.occ][1] - Math.min(...ps.map(p => p.dress)), gym = ps.find(p => !GYM.includes(p.type));
    if (ctx.occ === 'workout') { if (gym) { s -= 2.5; note?.(4, `you can’t really work out in the ${noun(gym)}`); } }
    else if (off > 1) { s -= (off - .9) * 1.5; note?.(off * 1.5, `it’s too casual for ${ctx.occ === 'event' ? 'a dressy event' : 'this'}`); }
  }
  return s + (o.shoes ? 0 : .9);                                              // not marked down for shoes nobody picked yet
}
// A real clash or two pieces fighting is never "This works", however good the rest is.
function rate(o, ctx) {
  const bad = [], s = grade(o, ctx, (w, t) => bad.push([w, t]));
  return {s, bad, level:s >= 2.5 && !bad.some(b => b[0] >= 1.6) ? 2 : s >= .4 ? 1 : 0};
}
// What's wrong, worst first, and the one swap that would sort it out (never a piece being kept).
function verdict(o, ctx, items) {
  const {bad, level} = rate(o, ctx), out = {level, title:VERDICTS[level], why:'', more:'', fix:''};
  if (level === 2) return out;
  const say = [...new Set(bad.sort((a, b) => b[0] - a[0]).map(b => b[1]))].map(t => t.charAt(0).toUpperCase() + t.slice(1) + '.');
  out.why = say[0] || 'Nothing clashes, but nothing stands out either.'; out.more = say[1] || '';
  let best = null, bs = -Infinity;
  for (const k of ORDER) if (o[k] && k !== 'extra' && !ctx.lock?.[k]) for (const it of choices(items, o, k)) {
    if (!it || it.less || it.id === o[k].id) continue;
    const n = {...o, [k]:it}; if (n.layer && !goesOver(n.layer, n)) continue;
    const g = rate(n, ctx), s = g.s + (k === 'shoes' ? .5 : 0); if (g.level === 2 && s > bs) { bs = s; best = it; }       // shoes are the easiest thing to change
  }
  if (best) out.fix = `Try the ${best.name}.`;
  return out;
}
/* ---------- why it works, in words ---------- */
// told counts what the cards before this one already said, so each card leads with something new.
function warned(o, ctx) {
  const warn = [], gap = upperWarmth(o) - warmTarget(ctx);
  if (needsJacket(o, ctx)) warn.push(['cold', [ctx.temp === 'freezing' ? 'It’s freezing, so put a jacket over this.' : 'Put a jacket over this one.']]);
  else if (gap < -1.4) warn.push(['cold', ['It could feel chilly, so add a warmer layer if you have one.', 'Bring a jacket for this one.', 'This one needs a jacket too.']]);
  else if (gap > 1.4) warn.push(['warm', ['It could feel warm, so you may want to lose a layer.', 'This one could run warm.']]);
  if (ctx.rain && ctx.occ !== 'home' && ![o.shoes, o.layer].some(p => p && p.rain)) warn.push(['rain', winter(ctx) ? ['It might snow, and none of this is waterproof.'] : ['Nothing here is marked rainproof, so bring an umbrella.', 'Not rainproof either.']]);
  return warn;
}
const warnings = (o, ctx) => warned(o, ctx).map(w => w[1][0]);
const RANK = ['stack','shoes','echo','loud','shape','plain','colour','tone','taste'];
function reasons(full, ctx, told = {}) {
  const o = shut(full) ? outer(full) : full, ps = ORDER.map(k => o[k]).filter(Boolean), say = [], up = o.layer && !o.full ? o.layer : o.top, lo = o.bottom;
  const add = (kind, ...ways) => say.push([kind, ways]);
  const warn = warned(full, ctx);
  const loud = ps.filter(p => p.pattern !== 'plain'), e = echo(o, ctx), cols = ps.filter(p => strong(p, ctx)), L = p => toneOf(p, ctx).L;
  if (tasteScore(full, ctx) > .5) add('taste', 'It’s close to outfits you’ve worn or saved.', 'You’ve gone for mixes like this before.');
  if (e) add('echo', `The ${lower(COLORS[e[1].color][0])} picks up a colour from the ${e[0].name}.`);
  else if (loud.length === 1 && ps.length > 1) { const w = loud[0].pattern === 'print' ? 'graphic' : 'pattern'; add('loud', `One ${w}, and everything else stays plain so it stands out.`, `The ${loud[0].name} does the talking here.`, `The rest is quiet, so the ${w} gets the attention.`); }
  else if (!loud.length && street(ctx) && o.shoes && popOf(o.shoes, ctx)) add('loud', 'The shoes are the loud part, so everything above stays plain.');
  else if (!loud.length && ps.length > 1) add('plain', 'No graphics, so it’s the cleanest option.', 'All plain, so it’s easy to wear anywhere.');
  if (street(ctx) && o.shoes && lo) {
    const t = shoeTie(o, ctx), n = up && lower(TYPES[up.type][0]);
    if (t) add('shoes', t === 'dark' ? 'Dark shoes match the dark top, so it looks planned.' : t === 'light' ? 'Light shoes pick up the light top.' : `The shoes match the ${n}.`);
    if (shut(full) && full.top.type === 'hoodie') add('stack', 'Hoodie under the jacket is a classic streetwear layer.');
  }
  if (up && lo) {
    const A = ROOM[up.fit], B = ROOM[lo.fit], leg = lo.type === 'jeans' ? 'jeans' : 'pants';
    if (B === 3 && A < 3) add('shape', street(ctx) && A === 2 ? `Boxy top over baggy ${leg}, the classic streetwear shape.` : `The top is closer to the body, which balances the baggy ${leg}.`, `Wide ${leg} with a neater top keeps the shape clean.`, `All the volume is in the ${leg}, so your shape doesn’t get lost.`);
    else if (B === 3) add('shape', 'Baggy on baggy gives it a full streetwear shape.', 'Loose top and bottom, so it hangs the same all the way down.');
    else if (A === 3) add('shape', 'The oversized top balances the narrower leg.');
    if (!cols.length) {
      const x = L(up), y = L(lo), d = Math.abs(x - y);
      if (x < .42 && y < .42) add('tone', 'All dark, so it reads as one clean look.');
      else if (d >= .13) add('tone', ...(x > y ? ['Light on top and darker below gives it clear contrast.', 'The lighter top lifts it.'] : ['Dark on top and lighter below gives it clear contrast.', 'The darker top anchors it.']));
      else add('tone', 'The tones sit close together, so it stays low-key.');
    }
  }
  if (cols.length === 1 && !e) add('colour', `${COLORS[cols[0].color][0]} is the only strong colour, and the neutrals let it stand out.`, `The ${lower(COLORS[cols[0].color][0])} is the one pop of colour.`);
  const mix = [...keyOf(full)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 997, 0);   // the same fit always reads the same, different fits don't
  const line = ([kind, ways]) => { const n = told[kind] || 0; told[kind] = n + 1; return ways[(n + mix) % ways.length]; };
  if (street(ctx)) say.sort((a, b) => RANK.indexOf(a[0]) - RANK.indexOf(b[0]));
  const off = shut(full) ? [['off', [`Take the ${noun(full.layer)} off and the ${full.top.name} works too.`, `The ${full.top.name} still goes when the ${noun(full.layer)} comes off.`]]] : [];
  return [...say.sort((a, b) => (told[a[0]] || 0) - (told[b[0]] || 0)).slice(0, off.length ? 1 : 2), ...off, ...warn].map(line);
}
