// Clothing types, colours, and the drawings used when a piece has no photo.
const TYPES = {
  // key: [label, slot, default warmth 1-3, default dressiness 1-4]
  tshirt:['T-shirt','top',1,2], tank:['Tank top','top',1,1], polo:['Polo','top',1,2], shirt:['Shirt','top',1,3], blouse:['Blouse','top',1,3],
  sweater:['Sweater','top',3,2], hoodie:['Hoodie','top',3,1],
  jeans:['Jeans','bottom',2,2], trousers:['Trousers','bottom',2,3], sweatpants:['Sweatpants','bottom',2,1], leggings:['Leggings','bottom',2,1], shorts:['Shorts','bottom',1,2], skirt:['Skirt','bottom',1,3],
  dress:['Dress','full',1,3], jumpsuit:['Jumpsuit','full',2,3], suit:['Suit','full',2,4],
  cardigan:['Cardigan','layer',2,2], jacket:['Jacket','layer',2,2], blazer:['Blazer','layer',2,3], coat:['Coat','layer',3,3],
  sneakers:['Sneakers','shoes',1,2], boots:['Boots','shoes',3,2], dressshoes:['Dress shoes','shoes',2,4], heels:['Heels','shoes',1,4], sandals:['Sandals','shoes',1,2],
  bag:['Bag','extra',1,2], cap:['Cap or hat','extra',1,1], beanie:['Beanie','extra',3,2], scarf:['Scarf','extra',3,2], belt:['Belt','extra',1,3], jewellery:['Watch or jewellery','extra',1,3], accessory:['Other accessory','extra',1,2],
};
const SLOTS = {top:'Tops', bottom:'Bottoms', full:'Dresses and suits', layer:'Jackets', shoes:'Shoes', extra:'Accessories'};
// key: [label, hex, hue on the colour wheel or null for neutrals]
const COLORS = {
  black:['Black','#26272c',null], white:['White','#fbfbf8',null], grey:['Grey','#9a9da3',null], cream:['Cream','#f0e5cd',null], tan:['Tan','#c9a57a',null], brown:['Brown','#74492f',null], navy:['Navy','#26365f',null], denim:['Denim','#54779f',null],
  blue:['Blue','#2f6fd0',215], lightblue:['Light blue','#a5cbee',208], teal:['Teal','#1f8f8c',178], green:['Green','#3a8a4c',132], olive:['Olive','#74743c',62], yellow:['Yellow','#f0c537',48], orange:['Orange','#e8792b',24], red:['Red','#cc2a33',357], burgundy:['Burgundy','#74203a',345], pink:['Pink','#f0a5bb',343], purple:['Purple','#7c55b0',268], multi:['Multicolour','#d98b6a',-1],
};
const DRESS = ['', 'Sporty or lounge', 'Casual', 'Smart casual', 'Formal'];
const WARM = ['', 'Light', 'Medium', 'Warm'];
const FITS = {slim:'Slim', regular:'Regular', relaxed:'Relaxed', baggy:'Baggy or oversized'};
// A shop's own name usually says how a piece fits, so read it from there until someone sets it.
const guessFit = (type, text) => /\b(baggy|oversized?|wide[- ]leg|parachute|balloon)\b/i.test(text) ? 'baggy' : /\b(relaxed|loose|boxy|straight|dad|mom)\b/i.test(text) ? 'relaxed'
  : /\b(slim|skinny|fitted|muscle|compression|baby tee)\b/i.test(text) ? 'slim' : type === 'leggings' ? 'slim' : ['sweatpants','hoodie'].includes(type) ? 'relaxed' : 'regular';
const PATTERNS = {plain:'Plain', stripes:'Stripes', checks:'Checks', print:'Print or graphic'};

let artN = 0;
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
function art(type, color, pattern) {
  const c = has(COLORS, color) ? COLORS[color][1] : '#9a9da3', id = 'a' + (++artN);
  const dark = ['black','navy','brown','burgundy'].includes(color);
  const ln = dark ? 'rgb(255 255 255/.38)' : 'rgb(20 28 51/.42)', d = `fill="none" stroke="${ln}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"`;
  const sleeves = h => `M72 28Q100 46 128 28L156 40Q170 47 174 68L190 186L164 192L149 104L152 ${h}Q100 ${h+8} 48 ${h}L51 104L36 192L10 186L26 68Q30 47 44 40Z`;
  const tee = 'M70 32Q100 58 130 32L170 52L191 104L160 118L150 98L152 208Q100 217 48 208L50 98L40 118L9 104L30 52Z';
  const collar = `<path d="M72 28L100 62L128 28L138 44L112 78L100 62L88 78L62 44Z" fill="${c}"/><path d="M72 28L62 44L88 78L100 62L112 78L138 44L128 28" ${d}/>`;
  const btn = (y, h) => { let s = `<path d="M100 ${y}V${h}" ${d}/>`; for (let i = y + 14; i < h - 8; i += 26) s += `<circle cx="106" cy="${i}" r="2.6" fill="${ln}"/>`; return s; };
  const lapel = h => `<path d="M72 28L100 118L128 28L142 46L128 74L134 80L100 124L66 80L72 74L58 46Z" fill="${c}"/><path d="M72 28L58 46L72 74L66 80L100 124L134 80L128 74L142 46L128 28M100 124V${h}M62 160H84M116 160H138" ${d}/><circle cx="107" cy="138" r="3.4" fill="${ln}"/>`;
  const pants = 'M58 18H142Q152 90 160 226H116L100 88L84 226H40Q48 90 58 18Z';
  const cuff = `<path d="M13 174L38 180M187 174L162 180M49 200Q100 208 151 200" ${d}/>`;
  const pair = (p, extra='') => ({p:`${p}`, extra, pair:true});
  const S = {
    tshirt:{p:tee, x:`<path d="M66 36Q100 66 134 36" ${d}/>`},
    tank:{p:'M66 28H80Q84 74 100 76Q116 74 120 28H134Q134 84 152 98V208Q100 217 48 208V98Q66 84 66 28Z', x:''},
    polo:{p:tee, x:collar + btn(72, 112)},
    shirt:{p:sleeves(206), x:collar + btn(72, 208)},
    blouse:{p:'M74 30Q100 58 126 30L158 44Q180 66 188 150Q186 166 164 164L150 104L158 206Q100 220 42 206L50 104L36 164Q14 166 12 150Q20 66 42 44Z', x:`<path d="M74 30L100 92L126 30M100 92V132M15 150Q26 156 36 152M185 150Q174 156 164 152" ${d}/>`},
    sweater:{p:sleeves(210), x:`<path d="M68 32Q100 60 132 32" ${d}/>` + cuff},
    hoodie:{p:sleeves(210), x:`<path d="M64 34Q58 8 100 6Q142 8 136 34Q124 66 100 70Q76 66 64 34Z" fill="${c}"/><path d="M64 34Q58 8 100 6Q142 8 136 34Q124 66 100 70Q76 66 64 34ZM80 34Q100 14 120 34Q114 54 100 58Q86 54 80 34M90 70V104M110 70V104M68 192L76 150H124L132 192" ${d}/>` + cuff},
    jeans:{p:pants, x:`<path d="M56 34H144M100 34V88M100 34Q116 62 100 74M62 40Q66 58 54 62M138 40Q134 58 146 62M42 216H84M116 216H158" ${d}/>`},
    trousers:{p:pants, x:`<path d="M56 32H144M100 32V88M76 40L64 222M124 40L136 222" ${d}/>`},
    sweatpants:{p:'M58 18H142Q160 90 152 212L148 226H120L116 212L100 92L84 212L80 226H52L48 212Q40 90 58 18Z', x:`<path d="M56 34H144M94 34V62M106 34V62M48 210H85M115 210H152" ${d}/>`},
    leggings:{p:'M66 18H134Q146 80 130 226H108L100 90L92 226H70Q54 80 66 18Z', x:`<path d="M64 38H136" ${d}/>`},
    shorts:{p:'M54 50H146L166 166H110L100 108L90 166H34Z', x:`<path d="M52 66H148M100 66V108M94 68V86M106 68V86M36 154H92M108 154H164" ${d}/>`},
    skirt:{p:'M66 40H134L172 186Q100 206 28 186Z', x:`<path d="M63 54H137M84 60L66 194M100 60V199M116 60L134 194" ${d}/>`},
    dress:{p:'M72 14H82Q86 46 100 48Q114 46 118 14H128Q130 50 142 62L132 104L170 214Q100 234 30 214L68 104L58 62Q70 50 72 14Z', x:`<path d="M68 104Q100 112 132 104M84 118L66 220M116 118L134 220" ${d}/>`},
    jumpsuit:{p:'M68 14H80Q86 44 100 46Q114 44 120 14H132Q132 44 144 56L136 98Q152 150 156 228H114L100 134L86 228H44Q48 150 64 98L56 56Q68 44 68 14Z', x:`<path d="M64 98H136M100 98V134M100 46V98" ${d}/>`},
    suit:{p:'M76 12Q100 24 124 12L148 22Q158 28 160 42L170 118L150 122L142 72L144 130L148 230H112L100 140L88 230H52L56 130L58 72L50 122L30 118L40 42Q42 28 52 22Z', x:`<path d="M76 12L100 72L124 12Q100 24 76 12Z" fill="#fbfbf8"/><path d="M100 26L106 34L102 62L100 68L98 62L94 34Z" fill="#c81e2b"/><path d="M76 12L66 36L100 78L134 36L124 12M100 78V132M56 130H144" ${d}/>`},
    cardigan:{p:sleeves(208), x:`<path d="M72 28L100 110L128 28L122 24L100 34L78 24Z" fill="rgb(20 28 51/.3)"/>` + btn(110, 210) + cuff},
    jacket:{p:sleeves(192), x:collar + `<path d="M100 66V196M60 118H88V142H60ZM112 118H140V142H112ZM49 180Q100 188 151 180" ${d}/>`},
    blazer:{p:sleeves(206), x:lapel(208)},
    coat:{p:'M72 18Q100 34 128 18L156 30Q170 37 173 58L186 170L162 175L150 98L162 226Q100 236 38 226L50 98L38 175L14 170L27 58Q30 37 44 30Z', x:lapel(230)},
    sneakers:pair('M12 46Q30 52 44 30L60 26L92 54Q128 56 134 74V88H10Q6 62 12 46Z', `<path d="M10 80H134V90Q134 94 128 94H14Q9 94 10 80Z" fill="#fbfbf8" stroke="rgb(20 28 51/.42)" stroke-width="1.5"/><path d="M56 40L68 32M66 48L78 40M76 56L88 48M14 62Q30 66 40 80" ${d}/>`),
    boots:pair('M22 2H68V52Q88 58 112 64Q126 70 126 90H18Q20 44 22 2Z', `<path d="M16 86H128V96H70L66 92H48V98H16Z" fill="#33251d"/><path d="M22 14H68M50 26H68M52 38H68M54 50H70" ${d}/>`),
    dressshoes:pair('M14 44Q34 54 56 36Q86 62 114 66Q134 70 134 86H12Q8 60 14 44Z', `<path d="M10 84H136V91H46V96H10Z" fill="#2a211d"/><path d="M54 48L64 42M62 54L72 48M88 60Q86 74 92 84" ${d}/>`),
    heels:pair('M12 22Q34 34 58 60Q84 74 118 78Q134 82 132 92H84Q56 88 30 62L24 96H16Q18 54 12 22Z', `<path d="M58 60Q74 82 118 78" ${d}/>`),
    sandals:pair('M10 76H136V90Q74 98 10 90ZM20 76Q14 44 26 30L38 32Q34 52 52 76ZM78 76Q86 44 104 44Q122 48 128 76H112Q104 56 94 76Z', ''),
    bag:{p:'M34 92H166L178 214Q100 226 22 214Z', x:`<path d="M62 92Q62 26 100 26Q138 26 138 92" fill="none" stroke="${c}" stroke-width="10"/><path d="M34 112H166M100 112V134M92 134H108V148H92Z" ${d}/>`},
    cap:{p:'M36 134Q34 58 100 56Q164 58 162 126Q196 134 194 158Q150 138 100 146Q58 150 36 134Z', x:`<path d="M100 56Q82 92 84 146M100 56Q128 90 128 142M162 126Q100 118 36 134" ${d}/><circle cx="100" cy="55" r="5" fill="${c}" stroke="${ln}"/>`},
    beanie:{p:'M44 150Q40 58 100 56Q160 58 156 150L160 184Q100 196 40 184Z', x:`<circle cx="100" cy="46" r="17" fill="${c}" stroke="${ln}" stroke-width="2.5"/><path d="M44 148Q100 160 156 148M62 156V184M81 158V187M100 160V188M119 158V187M138 156V184M76 66Q66 100 68 146M124 66Q134 100 132 146" ${d}/>`},
    scarf:{p:'M60 34Q100 16 140 34Q152 60 130 78L144 218H104L100 92L78 190H42L70 78Q48 60 60 34Z', x:`<path d="M66 48Q100 74 134 48M74 78Q100 90 126 78M46 174L80 180M106 202H142M112 218V228M122 218V228M132 218V228M50 190V200M60 190V200M70 190V200" ${d}/>`},
    belt:{p:'M100 58A66 62 0 1 1 99 58ZM100 82A44 40 0 1 0 101 82Z', x:`<rect x="82" y="166" width="36" height="32" rx="4" fill="none" stroke="#c9a34f" stroke-width="6"/>`},
    jewellery:{p:'M82 20H118L122 80H78ZM78 160H122L118 224H82Z', x:`<circle cx="100" cy="120" r="44" fill="#c9a34f"/><circle cx="100" cy="120" r="35" fill="#fbfbf8"/><path d="M100 96V120L116 130" fill="none" stroke="#131c33" stroke-width="4" stroke-linecap="round"/>`},
    accessory:{p:'M100 24L160 76V206Q160 216 150 216H50Q40 216 40 206V76Z', x:`<circle cx="100" cy="66" r="10" fill="var(--tile)"/><path d="M66 120H134M66 146H134M66 172H110" ${d}/>`},
  };
  const s = has(S, type) ? S[type] : S.accessory;
  const fills = {
    stripes:`<path d="${Array.from({length:14},(_, i) => `M0 ${8+i*18}H200`).join('')}" stroke="${ln}" stroke-width="7"/>`,
    checks:`<path d="${Array.from({length:10},(_, i) => `M0 ${12+i*26}H200M${8+i*26} 0V240`).join('')}" stroke="${ln}" stroke-width="7" opacity=".6"/>`,
    print:Array.from({length:42},(_, i) => `<circle cx="${(i%6)*36+(Math.floor(i/6)%2?22:6)}" cy="${Math.floor(i/6)*36+10}" r="6.5" fill="${ln}"/>`).join(''),
  };
  const multi = color === 'multi' ? '<path d="M0 0H70V240H0Z" fill="#3f86c6"/><path d="M130 0H200V240H130Z" fill="#edc04a"/>' : '';
  const body = `<path d="${s.p}" fill="${c}" fill-rule="evenodd"/><g clip-path="url(#${id})">${multi}${has(fills, pattern) ? fills[pattern] : ''}<path d="M${s.pair?96:132} 0H200V240H${s.pair?112:122}Z" fill="rgb(16 22 44/.1)"/></g><path d="${s.p}" fill="none" stroke="${ln}" stroke-width="1.6" stroke-linejoin="round"/>${s.pair ? s.extra : s.x}`;
  const clip = `<clipPath id="${id}"><path d="${s.p}" clip-rule="evenodd"/></clipPath>`;
  return `<svg viewBox="0 0 200 240" aria-hidden="true">${clip}${s.pair ? `<g transform="translate(48 34)">${body}</g><g transform="translate(10 118)">${body}</g>` : body}</svg>`;
}
