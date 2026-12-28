// The drag glass from my focus timer, ported number for number: same maps, same filters, same spring, same landing.
// Nothing is glass until you grab it: press and drag along a menu and it lifts off, bends what crosses its rim,
// and lands on the choice you let go over.
const Glass = (() => {
  const bars = [], reduce = matchMedia('(prefers-reduced-motion: reduce)');
  // Only Chromium draws SVG filters behind an element; elsewhere the glass stays plain and clear.
  const canBend = /Chrome\/|Chromium\/|Edg\//.test(navigator.userAgent);
  const TALL = 63, REACH = 18;                         // the timer's glass: how tall it is, how far it goes past a word

  const canvas = (W, H, draw) => { const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const x2 = cv.getContext('2d'), im = x2.createImageData(W, H); draw(im.data); x2.putImageData(im, 0, 0); return cv.toDataURL(); };
  // Distance to the outline of a rounded box, negative inside.
  const outline = (w, h, r, p) => (x, y) => { const qx = Math.abs(x - w / 2) - (w / 2 - r), qy = Math.abs(y - h / 2) - (h / 2 - r);
    return Math.pow(Math.pow(Math.max(qx, 0), p) + Math.pow(Math.max(qy, 0), p), 1 / p) + Math.min(Math.max(qx, qy), 0) - r; };
  // How far, in pixels, each point near the rim looks: just inside it a little outward, and right at it folded back
  // inward, which smears and mirrors whatever is close. Letters stretch into the ends; top and bottom get a slim fold.
  const rimAt = (sdf, x, y) => {
    const dist = Math.max(0, -sdf(x, y)); if (dist >= 22) return [0, 0, 0];
    const nx = sdf(x + .5, y) - sdf(x - .5, y), ny = sdf(x, y + .5) - sdf(x, y - .5), nl = Math.hypot(nx, ny) || 1, side = (nx / nl) ** 6;
    const fold = side * 12.5 * Math.pow(Math.max(0, 1 - dist / 13), 1.35) + (1 - side) * 6 * Math.pow(Math.max(0, 1 - dist / 7), 1.4);
    const lip = (1 - side) * (dist < 20 ? 4 * Math.pow(Math.sin(Math.PI * dist / 20), 2) : 0), m = lip - fold;
    return [nx / nl * m, ny / nl * m, Math.max(0, Math.min(1, (18 - dist) / 3))];
  };
  function dragMap() {
    const w = 116, h = 66, S = 3, W = w * S, sdf = outline(w, h, 33, 2.3);
    return canvas(W, h * S, d => { for (let j = 0; j < h * S; j++) for (let i = 0; i < W; i++) {
      const [x, y, rim] = rimAt(sdf, (i + .5) / S, (j + .5) / S), o = (j * W + i) * 4;
      d[o] = 128 + x / 17 * 127; d[o + 1] = 128 + y / 17 * 127; d[o + 2] = 255 * rim; d[o + 3] = 255;
    } });
  }
  // The small capsule the glass turns into as it lands.
  function landMap() {
    const W = 240, H = 96, sdf = outline(W, H, 48, 2);
    return canvas(W, H, d => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const dist = sdf(x + .5, y + .5), i = (y * W + x) * 4; let ox = 0, oy = 0;
      if (dist < 0) {
        const nx = sdf(x + 1.5, y + .5) - sdf(x - .5, y + .5), ny = sdf(x + .5, y + 1.5) - sdf(x + .5, y - .5), nl = Math.hypot(nx, ny) || 1;
        const m = Math.max(0, Math.min(1, 1 + dist / (H * .42))) ** 3;
        ox = nx / nl * m - (x - W / 2) / (W / 2) * .12; oy = ny / nl * m - (y - H / 2) / (H / 2) * .12;
      }
      d[i] = 128 + ox * 127; d[i + 1] = 128 + oy * 127; d[i + 2] = 128; d[i + 3] = 255;
    } });
  }
  // Red, green and blue bend by slightly different amounts, so colour shows only where something crosses the rim.
  const only = ['1 0 0 0 0  0 0 0 0 0  0 0 0 0 0', '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0', '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0'];
  const shift = (k, out) => `<feDisplacementMap in="SourceGraphic" in2="map" scale="${k}" xChannelSelector="R" yChannelSelector="G"${out ? ` result="${out}"` : ''}/>`;
  const split = (k, blur) => [k * .875, k, k * 1.125].map((s, i) => `${shift(s)}<feColorMatrix values="${only[i]}  0 0 0 1 0" result="${'rgb'[i]}"/>`).join('')
    + `<feBlend in="r" in2="g" mode="screen" result="rg"/><feBlend in="rg" in2="b" mode="screen"/><feGaussianBlur stdDeviation="${blur}" result="bent"/>`
    + '<feColorMatrix in="map" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 1 0 0" result="rim"/><feComposite in="bent" in2="rim" operator="in"/>';
  function filters() {
    const box = 'x="0" y="0" width="1" height="1"', whole = `${box} primitiveUnits="objectBoundingBox" color-interpolation-filters="sRGB"`;
    const image = (src, at) => `<feImage href="${src}" ${at} preserveAspectRatio="none" result="map"/>`;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', 0); svg.setAttribute('height', 0); svg.setAttribute('aria-hidden', 'true'); svg.style.position = 'absolute';
    svg.innerHTML = `<filter id="glass" ${whole}>${image(dragMap(), box)}${split(.36, .0045)}<feBlend in2="SourceGraphic"/></filter>`
      + `<filter id="glass-land" ${whole}>${image(landMap(), box)}${shift(.32)}</filter>`;
    document.body.append(svg); document.documentElement.classList.add('bends');
  }
  if (canBend) (window.requestIdleCallback || (f => setTimeout(f, 300)))(filters, {timeout:1500});

  // el: the bar. It holds one .opts element with the choices. on: selector for the chosen one. key: its identity.
  // solo: a bar that is itself the button, so its own click already does the work. Its choice is a filled shape, not an underline.
  function bar(el, on, key, pick, solo) {
    const tall = solo ? 42 : TALL, reach = solo ? 4 : REACH;   // the switch is small, so its glass is a small circle
    const opts = el.querySelector('.opts'), g = document.createElement('span');
    g.className = 'lens'; g.setAttribute('aria-hidden', 'true');
    g.innerHTML = '<span class="fill"></span><span class="in"></span><span class="bend"></span><span class="edge"></span><span class="film"></span><span class="film two"></span>';
    el.append(g); el.classList.add('glassy');
    const inner = g.querySelector('.in');
    let holdT = 0, raf = 0, landT = 0, pos = 0, vel = 0, wide = 0, swell = 0, target = 0, drag = null, freed = 0, rest = null, last = 0;
    const all = () => [...opts.children], act = () => { const x = opts.querySelector(on); return x && all().find(o => o.contains(x)); };
    const mid = o => o.offsetLeft + o.offsetWidth / 2;
    const near = p => all().reduce((a, b) => Math.abs(mid(b) - p) < Math.abs(mid(a) - p) ? b : a);
    // a word's own width plus 4px each side, as in the timer, whatever padding the button has
    const word = o => { if (solo) return o.offsetWidth; const r = document.createRange(); r.selectNodeContents(o); return r.getBoundingClientRect().width + 8; };
    const widthAt = p => { const o = all(); if (p <= mid(o[0])) return word(o[0]);
      for (let i = 1; i < o.length; i++) { const a = mid(o[i - 1]), b = mid(o[i]); if (p <= b) { const w = word(o[i - 1]); return w + (word(o[i]) - w) * (p - a) / (b - a); } }
      return word(o.at(-1)); };
    // A copy of the words rides inside the glass, a touch bigger; the real ones are hidden underneath it.
    function copy() {
      inner.innerHTML = ''; const chosen = act();
      for (const o of all()) {
        const c = document.createElement('span'), cs = getComputedStyle(all().find(x => x !== chosen) || o);
        c.innerHTML = o.innerHTML; c.className = 'ghost';
        for (const k of ['fontSize','fontWeight','lineHeight']) c.style[k] = cs[k];
        Object.assign(c.style, {left:o.offsetLeft + 'px', top:o.offsetTop + 'px', width:o.offsetWidth + 'px', height:o.offsetHeight + 'px'});
        inner.append(c);
      }
    }
    // Puts the glass over a box (in the bar's own pixels), with the point (cx, cy) of the bar in its middle.
    function shape(l, t, w, h, cx, cy, zoom, sx, sy) {
      Object.assign(g.style, {left:l + 'px', top:t + 'px', width:w + 'px', height:h + 'px', transform:`scale(${sx},${sy})`});
      const a = zoom / sx, b = zoom / sy;
      inner.style.transform = `translate(${w / 2 - (cx + opts.scrollLeft) * a}px,${h / 2 - cy * b}px) scale(${a},${b})`;
    }
    const unmask = () => all().forEach(o => (o.style.webkitMaskImage = o.style.maskImage = ''));
    function place(p, sx, sy) {
      const o = near(p), box = el.getBoundingClientRect(), cy = o.offsetTop + o.offsetHeight / 2, y = box.top + el.clientTop + cy;
      const h = Math.min(tall, 2 * Math.min(y, innerHeight - y) - 4), w = wide + reach * 2;   // never cut off by the edge of the screen
      let c = p - opts.scrollLeft;
      if (opts.scrollWidth > opts.clientWidth + 1) { const over = Math.max(0, c + w / 2 + 6 - el.clientWidth), under = Math.max(0, w / 2 + 6 - c), was = opts.scrollLeft;
        if (over || under) { opts.scrollLeft += over - under; c -= opts.scrollLeft - was; } }
      shape(c - w / 2, cy - h / 2, w, h, c, cy, 1.1, sx, sy);
      const half = w / 2 * sx - 1;
      for (const b of all()) { const l = p - half - b.offsetLeft, r = p + half - b.offsetLeft;
        b.style.webkitMaskImage = b.style.maskImage = l > b.offsetWidth || r < 0 ? '' : `linear-gradient(90deg,#000 ${l}px,transparent ${l}px,transparent ${r}px,#000 ${r}px)`; }
    }
    function step(t) {                                 // a spring, stepped at a steady 60 per second whatever the screen
      let n = last ? Math.min(4, Math.max(1, Math.round((t - last) / 16.7))) : 1;
      if (last && t - last < 12) { raf = requestAnimationFrame(step); return; }
      last = t;
      while (n--) { vel = (vel + (target - pos) * .3) * .42; pos += vel; swell += (1 - swell) * .26; wide += (widthAt(pos) - wide) * .2; }
      const lean = Math.min(.02, Math.abs(vel) * .001);  // speed only leans it a touch wider
      place(pos, .9 + swell * .1 + lean, .82 + swell * .18 - lean * .5);
      const off = Math.abs(target - pos);
      if (freed && (performance.now() - freed > 240 && off < 3 || off < .8 && Math.abs(vel) < .25)) return land();
      raf = requestAnimationFrame(step);
    }
    function lift(from) {
      clearTimeout(landT); cancelAnimationFrame(raf); el.classList.remove('ink-land','fit-land'); copy();
      pos = from; vel = swell = last = freed = 0; wide = widthAt(from); place(pos, .9, .82); void g.offsetWidth; el.classList.add('jelly');
      raf = requestAnimationFrame(step);
    }
    // An underline: the glass shrinks to a small capsule sitting on it, then melts away.
    // A filled shape: it shrinks to that exact shape, and the fill grows inside it from the middle.
    function land() {
      cancelAnimationFrame(raf); const o = near(target); target = mid(o); wide = word(o); swell = 1; place(target, 1, 1); void g.offsetWidth;
      const c = target - opts.scrollLeft, cy = o.offsetTop + o.offsetHeight / 2;
      if (!solo) unmask(); else for (const b of all()) if (b !== o) b.style.webkitMaskImage = b.style.maskImage = '';
      g.classList.toggle('night', getComputedStyle(document.body).color === 'rgb(255, 255, 255)');
      el.classList.add(solo ? 'fit-land' : 'ink-land');
      if (solo) shape(c - o.offsetWidth / 2, o.offsetTop, o.offsetWidth, o.offsetHeight, c, cy, 1, 1, 1);
      else { const w = wide - 6; Object.assign(g.style, {left:c - w / 2 + 'px', top:cy + 9.5 + 'px', width:w + 'px', height:'9px'}); }   // the underline sits 14px below the middle of the word
      landT = setTimeout(() => { el.classList.remove('jelly','ink-land','fit-land'); unmask(); }, solo ? 480 : 560);
    }
    const release = o => { target = mid(o); freed = performance.now(); if (reduce.matches) { pos = target; vel = 0; } };
    const landing = () => el.classList.contains('ink-land') || el.classList.contains('fit-land');
    // Called after every render. Slides the glass over when the choice changed.
    function sync() {
      const a = act(); if (!a || !a.offsetWidth) { rest = null; return; }
      const k = key(a), was = rest; rest = {k, at:mid(a)};
      if (drag?.moved || landing() && near(target) === a) return;
      if (el.classList.contains('jelly') && !landing()) { copy(); release(a); return; }
      if (!was || was.k === k || reduce.matches || document.hidden) return;
      lift(was.at); release(a);
    }
    el.addEventListener('dragstart', e => e.preventDefault());
    el.addEventListener('pointerdown', e => { if (e.button > 0 || drag) return;
      // It lifts off whatever is under the finger, after a short hold or as soon as it moves.
      const o = near(e.clientX - el.getBoundingClientRect().left - el.clientLeft + opts.scrollLeft);
      drag = {id:e.pointerId, from:e.clientX, c0:mid(o), s0:opts.scrollLeft, moved:false, far:false};
      clearTimeout(holdT); if (!reduce.matches) holdT = setTimeout(() => { if (drag && !drag.moved) grab(); }, 130);
    });
    function grab() { drag.moved = true; target = drag.c0; lift(drag.c0); }
    el.addEventListener('contextmenu', e => { if (drag?.moved) e.preventDefault(); });
    el.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id) return;
      const d = e.clientX - drag.from; if (!drag.far && Math.abs(d) < 4) return;
      if (!drag.far) { drag.far = true; el.setPointerCapture(e.pointerId); if (!drag.moved) grab(); }
      const o = all(), lo = mid(o[0]), hi = mid(o.at(-1)); let t = drag.c0 + d + opts.scrollLeft - drag.s0;
      if (t < lo) t = lo - Math.sqrt(lo - t) * 1.3; else if (t > hi) t = hi + Math.sqrt(t - hi) * 1.3;   // past the ends it resists like stretched rubber
      target = t; if (reduce.matches) { pos = t; vel = 0; }
    });
    const end = e => {
      if (!drag || e.pointerId !== drag.id) return;
      const {moved, far} = drag; drag = null; clearTimeout(holdT); if (!moved) return;
      if (!far) return release(e.type === 'pointercancel' && act() || near(target));   // held in place: the click that follows does the rest
      el.addEventListener('click', stop, {capture:true}); setTimeout(() => el.removeEventListener('click', stop, {capture:true}), 0);
      const to = near(target), same = to === act(); release(to);
      if (!same) setTimeout(() => pick(to), 0);
    };
    const stop = e => { e.preventDefault(); e.stopPropagation(); };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    bars.push(sync);
  }
  return {bar, sync:() => bars.forEach(f => f())};
})();
