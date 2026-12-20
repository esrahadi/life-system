/* Routine Reminder — 🥗 Food: your nutritionist. Log food by grams or barcode, see calories, macros, vitamins & minerals,
   keep recipes (paste them in, scale ×2/×3, turn them into a grocery list), plan your meals and get daily tips. */
'use strict';

/* ---------- nutrients ---------- */
// [key, label, unit, daily value for adult women 19–50 (NIH), 'goal' or 'limit']
const NUT = [
  ['kcal', 'Calories', 'kcal'], ['p', 'Protein', 'g'], ['f', 'Fat', 'g'], ['sf', 'Saturated fat', 'g'], ['c', 'Carbs', 'g'],
  ['fib', 'Fibre', 'g', 25, 'goal'], ['sug', 'Sugars', 'g'], ['na', 'Sodium', 'mg', 2300, 'limit'], ['k', 'Potassium', 'mg', 2600, 'goal'],
  ['ca', 'Calcium', 'mg', 1000, 'goal'], ['fe', 'Iron', 'mg', 18, 'goal'], ['mg', 'Magnesium', 'mg', 310, 'goal'], ['zn', 'Zinc', 'mg', 8, 'goal'],
  ['va', 'Vitamin A', 'µg', 700, 'goal'], ['vc', 'Vitamin C', 'mg', 75, 'goal'], ['vd', 'Vitamin D', 'µg', 15, 'goal'], ['ve', 'Vitamin E', 'mg', 15, 'goal'],
  ['vk', 'Vitamin K', 'µg', 90, 'goal'], ['b12', 'Vitamin B12', 'µg', 2.4, 'goal'], ['fol', 'Folate', 'µg', 400, 'goal'], ['b6', 'Vitamin B6', 'mg', 1.3, 'goal']
];
const NUTK = NUT.map(x => x[0]);
const NUTI = Object.fromEntries(NUT.map(x => [x[0], x]));
const MICRO_SHOW = ['fe', 'b12', 'ca', 'vd', 'vc', 'fol', 'mg', 'zn', 'k', 'va', 'fib', 'na'];
const MEALS = [['b', 'Breakfast', '☀️'], ['l', 'Lunch', '🍽️'], ['d', 'Dinner', '🌙'], ['s', 'Snacks', '🍎'], ['x', 'Drinks', '🥤']];
const MEALN = Object.fromEntries(MEALS.map(m => [m[0], m[1]]));
// the group a recipe is kept in (Breakfast, Lunch, Dinner, Snacks, Drinks). It is only for sorting:
// any recipe can still be planned or logged at any meal — breakfast for dinner is fine.
const recipeCat = r => (r && MEALN[r.meal]) ? r.meal : 'none';
const CAT_TITLE = { b: '☀️ Breakfast', l: '🍽️ Lunch', d: '🌙 Dinner', s: '🍎 Snacks', x: '🥤 Drinks — smoothies & shots', none: '🍲 Not sorted yet' };
// recipes in groups, the groups in `first` on top, empty groups left out
function groupRecipes(L, first) {
  const top = first || [], order = top.concat(MEALS.map(m => m[0]).concat('none').filter(c => !top.includes(c)));
  return order.map(c => [c, L.filter(r => recipeCat(r) === c)]).filter(g => g[1].length);
}
// logging a recipe: drinks and snacks keep their own place, meals go to whichever meal it is now
const logMealOf = r => recipeCat(r) === 'x' || recipeCat(r) === 's' ? r.meal : null;
const AISLES = [['fv', 'Fruit & veg'], ['meat', 'Meat & fish'], ['dairy', 'Dairy & eggs'], ['bread', 'Bread & grains'], ['nuts', 'Nuts & seeds'], ['pantry', 'Pantry'], ['drinks', 'Drinks'], ['other', 'Other things to buy']];
const CAT_AISLE = { Fruit: 'fv', Vegetables: 'fv', 'Meat & fish': 'meat', 'Dairy & eggs': 'dairy', 'Bread & grains': 'bread', 'Nuts & seeds': 'nuts', Legumes: 'pantry', 'Oils & fats': 'pantry', Spices: 'pantry', Sweets: 'pantry', Drinks: 'drinks', Other: 'other' };

const Nut = {
  zero: () => Object.fromEntries(NUTK.map(k => [k, 0])),
  scale(n100, g) { const o = {}; for (const k of NUTK) o[k] = (+(n100 && n100[k]) || 0) * g / 100; return o; },
  add(a, b, f) { f = f == null ? 1 : f; for (const k of NUTK) a[k] = (a[k] || 0) + (+(b && b[k]) || 0) * f; return a; },
  fmt(k, v) {
    v = +v || 0;
    const u = (NUTI[k] || [])[2];
    if (k === 'kcal' || u === 'mg' && v >= 10) return Math.round(v).toLocaleString('en');
    if (u === 'g') return v >= 10 ? Math.round(v) + '' : (Math.round(v * 10) / 10) + '';
    return v >= 10 ? Math.round(v) + '' : (Math.round(v * 10) / 10) + '';
  },
  label: (k, v) => Nut.fmt(k, v) + ' ' + (NUTI[k][2])
};

/* ---------- my settings & lists ---------- */
const FoodCfg = {
  get() { return Object.assign({ kcal: 1230, split: [35, 30, 35], fdcKey: '' }, Docs.get('food-settings', {})); },
  targets() { const c = FoodCfg.get(); return { kcal: c.kcal, p: c.kcal * c.split[0] / 100 / 4, f: c.kcal * c.split[1] / 100 / 9, c: c.kcal * c.split[2] / 100 / 4 }; }
};

/* from your sheet — both lists can be edited in 📅 Routine */
const AVOID_DEFAULT = [
  { id: 'sugar', t: 'No sugar, no sweets' }, { id: 'soda', t: 'No sodas' }, { id: 'dairy', t: 'No dairy (cow milk & Greek yogurt are OK)' },
  { id: 'prawn', t: 'No prawns' }, { id: 'social', t: 'No scrolling social media' }
];
const EAT_DEFAULT = ['avocados', 'sweet potatoes', 'blueberries', 'kiwis', 'cow milk', 'red meat', 'chicken', 'steak', 'greek yogurt', 'sourdough', 'ground beef', 'potatoes', 'spinach', 'beetroot', 'pumpkin seeds', 'dates', 'papaya', 'kale', 'watermelon', 'almonds', 'cashews', 'pine nuts', 'macadamia nuts', 'hemp seeds', 'chia seeds', 'lentils', 'salmon', 'edamame', 'dark chocolate', 'almond butter', 'moringa tea', 'fruits', 'veges'];
const AVOID_RULES = {
  sugar: { re: /\bsugar(ed|s)?\b|\bsweets?\b|sweetened|candy|candies|\bcake|cookie|biscuit|brownie|donut|doughnut|dessert|ice ?cream|chocolate|syrup|\bjam\b|nutella|pastry|croissant|kunafa|knafeh|baklava|halwa|honey|caramel|marshmallow|gummy|lollipop/i, tags: ['sweets'] },
  soda: { re: /\bsodas?\b|\bcola\b|coke|pepsi|sprite|7.?up|fanta|mountain dew|soft drink|fizzy|energy drink|red ?bull/i, tags: ['soda'] },
  dairy: { re: /chees|\bcream|creamer|\bbutter\b|ghee|labneh|laban|kefir|custard|\byogh?urt|whey|\bcurd|paneer|ricotta|mozzarella|cheddar|feta|halloumi|milkshake|milk ?shake|condensed milk|evaporated milk|milk powder|\bmilk\b/i, tags: ['dairy'] },
  prawn: { re: /prawn|shrimp/i, tags: ['prawn'] }
};
const stemW = w => w.replace(/ies$/, 'y').replace(/oes$/, 'o').replace(/s$/, '');
const toks = s => String(s || '').toLowerCase().replace(/[^a-z0-9\u0600-\u06ff ]+/g, ' ').split(/\s+/).filter(Boolean).map(stemW);
// is this food on your "what to eat" list?
function isMine(f) {
  if (!f) return false;
  const eat = (Docs.get('routine', {}) || {}).eat || EAT_DEFAULT, ft = new Set(toks(f.name + ' ' + (f.alias || '')));
  for (const e of eat) {
    const et = toks(e); if (!et.length) continue;
    if (et.length === 1 && /^(fruit|frui)$/.test(et[0])) { if (f.cat === 'Fruit') return true; continue; }
    if (et.length === 1 && /^(vege|veg|veggie|vegetable)$/.test(et[0])) { if (f.cat === 'Vegetables') return true; continue; }
    if (et.every(t => ft.has(t))) return true;
  }
  return false;
}
function avoidHits(name, tags) {
  const mine = isMine({ name, cat: '' });
  const list = Docs.get('routine', {}).avoid || AVOID_DEFAULT, out = [];
  const n = String(name || ''), t = tags || [];
  for (const a of list) {
    const r = AVOID_RULES[a.id];
    if (r) {
      if (!(r.re.test(n) || r.tags.some(x => t.includes(x)))) continue;
      if (mine) continue; // on your "what to eat" list (dark chocolate, dates…)
      if (a.id === 'dairy') {
        // allowed: cow milk and Greek yogurt; not dairy: plant milks and nut butters
        if (/\bgreek\b/i.test(n) && /yogh?urt/i.test(n) && !/chees|cream|ice/i.test(n)) continue;
        if (/almond|cashew|peanut|oat|soy|coconut|rice|hazelnut|nut butter|cocoa butter|shea/i.test(n)) continue;
        if (/\bmilk\b/i.test(n) && !/chees|cream|butter|yogh?urt|chocolate|condensed|evaporated|powder|shake/i.test(n)) continue;
      }
      out.push(a.t);
    } else if (a.custom) {
      const words = String(a.t).toLowerCase().replace(/^(no|avoid|don'?t eat|stop)\s+/, '').split(/[^a-z\u0600-\u06ff]+/).filter(w => w.length >= 4);
      if (words.some(w => n.toLowerCase().includes(w.replace(/s$/, '')))) out.push(a.t);
    }
  }
  return out;
}

/* ---------- foods: built in (USDA), your own, and found online ---------- */
const Foods = (() => {
  const custom = () => Object.values(Docs.get('foods', {})).filter(Boolean);
  const all = () => custom().concat(typeof FOODS !== 'undefined' ? FOODS : []);
  const byId = id => all().find(f => f.id === id) || null;
  const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9\u0600-\u06ff% ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const stem = w => w.replace(/(ies)$/, 'y').replace(/(oes)$/, 'o').replace(/(s)$/, '');
  function score(f, q, qt) {
    const name = norm(f.name + ' ' + (f.alias || '')), nt = name.split(' ').map(stem);
    let s = 0;
    if (norm(f.name).startsWith(q)) s += 6;
    if (nt[0] === qt[0]) s += 2;
    for (const t of qt) { if (nt.includes(t)) s += 3; else if (nt.some(x => x.startsWith(t) && t.length >= 3)) s += 1.5; else return 0; }
    if (isMine(f)) s += 1;
    if (f.src && /^Custom|^Open Food/.test(f.src)) s += 0.5;
    return s;
  }
  function search(q) {
    q = norm(q); if (!q) return [];
    const qt = q.split(' ').filter(Boolean).map(stem);
    const res = all().map(f => [f, score(f, q, qt)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 25).map(x => x[0]);
    if (res.length) return res;
    // nothing found: maybe a typing slip ("qinua" → quinoa, "avocadoe" → avocado)
    const fixed = typo(qt);
    return fixed ? all().map(f => [f, score(f, fixed.join(' '), fixed)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 25).map(x => x[0]) : [];
  }
  // edit distance, counting a swap of two letters as one slip
  function dist(a, b) {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i].concat(Array(b.length).fill(0)));
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[a.length][b.length];
  }
  // each word that isn't a food word is swapped for the closest food word — only for words of 5+ letters,
  // starting with the same letter, at most 2 slips away (1 if the last letters differ too)
  function typo(qt) {
    const vocab = new Set(); for (const f of all()) for (const w of norm(f.name + ' ' + (f.alias || '')).split(' ')) if (w.length >= 4) vocab.add(stem(w));
    let changed = false;
    const out = qt.map(t => {
      if (vocab.has(t) || t.length < 5 || /\d/.test(t)) return t;
      let best = null, bd = 9;
      for (const w of vocab) {
        if (w[0] !== t[0] || Math.abs(w.length - t.length) > 2) continue;
        const d = dist(t, w), max = w.slice(-1) === t.slice(-1) ? 2 : 1;
        if (d <= max && d < bd) { bd = d; best = w; }
      }
      if (best) { changed = true; return best; }
      return t;
    });
    return changed ? out : null;
  }
  function save(f) { Docs.patch('foods', { [f.id]: f }); return f; }
  // USDA FoodData Central (needs a free key for regular use; DEMO_KEY allows a few lookups an hour)
  const USDA_N = { kcal: '208', p: '203', f: '204', sf: '606', c: '205', fib: '291', sug: '269', na: '307', k: '306', ca: '301', fe: '303', mg: '304', zn: '309', va: '320', vc: '401', vd: '328', ve: '323', vk: '430', b12: '418', fol: '435', b6: '415' };
  async function usda(q) {
    const key = FoodCfg.get().fdcKey || 'DEMO_KEY';
    const r = await fetch('https://api.nal.usda.gov/fdc/v1/foods/search?api_key=' + encodeURIComponent(key), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query: q, dataType: ['SR Legacy', 'Foundation'], pageSize: 15 }) });
    if (r.status === 429) throw new Error('usda-limit');
    if (!r.ok) throw new Error('USDA ' + r.status);
    const j = await r.json();
    return (j.foods || []).map(f => {
      const n = {};
      for (const [k, num] of Object.entries(USDA_N)) { const x = (f.foodNutrients || []).find(v => v.nutrientNumber === num); n[k] = x ? x.value : 0; }
      if (!n.kcal) { const x = (f.foodNutrients || []).find(v => v.nutrientNumber === '958' || v.nutrientNumber === '957'); if (x) n.kcal = x.value; }
      if (!n.fol) { const x = (f.foodNutrients || []).find(v => v.nutrientNumber === '417'); if (x) n.fol = x.value; }
      const nm = String(f.description || '').replace(/\s+/g, ' ');
      return { id: 'usda:' + f.fdcId, name: nm.charAt(0) + nm.slice(1).toLowerCase(), cat: 'Other', n, u: {}, src: 'USDA ' + f.dataType + ' #' + f.fdcId };
    });
  }
  // Open Food Facts (packaged foods, barcodes) — free, no key
  function offFood(p) {
    const m = p.nutriments || {}, g = k => +m[k + '_100g'] || 0;
    const n = {
      kcal: m['energy-kcal_100g'] != null ? +m['energy-kcal_100g'] : (+m.energy_100g || 0) / 4.184, p: g('proteins'), f: g('fat'), sf: g('saturated-fat'), c: g('carbohydrates'),
      fib: g('fiber'), sug: g('sugars'), na: m.sodium_100g != null ? g('sodium') * 1000 : g('salt') * 400, k: g('potassium') * 1000, ca: g('calcium') * 1000, fe: g('iron') * 1000,
      mg: g('magnesium') * 1000, zn: g('zinc') * 1000, va: g('vitamin-a') * 1e6, vc: g('vitamin-c') * 1000, vd: g('vitamin-d') * 1e6, ve: g('vitamin-e') * 1000, vk: g('vitamin-k') * 1e6,
      b12: g('vitamin-b12') * 1e6, fol: g('folates') * 1e6 || g('vitamin-b9') * 1e6, b6: g('vitamin-b6') * 1000
    };
    const cats = (p.categories_tags || []).concat(p.allergens_tags || []).join(' ');
    const tags = [];
    if (/en:milk\b|en:dairies|en:cheeses|en:yogurts/.test(cats)) tags.push('dairy');
    if (/en:sodas|en:carbonated-drinks|en:colas/.test(cats)) tags.push('soda');
    if (/en:sweets|en:confectioneries|en:sugary-snacks|en:chocolates|en:biscuits|en:cakes|en:candies/.test(cats)) tags.push('sweets');
    if (/en:shrimps|en:prawns|en:crustaceans/.test(cats)) tags.push('prawn');
    const name = [p.product_name || p.generic_name || 'Product ' + p.code, p.brands ? '(' + String(p.brands).split(',')[0].trim() + ')' : ''].join(' ').trim();
    const sq = +p.serving_quantity || 0;
    return { id: 'off:' + p.code, code: p.code, name, cat: 'Other', n, u: sq > 0 && sq < 2000 ? { serving: sq } : {}, servingLabel: p.serving_size || '', tags, src: 'Open Food Facts ' + p.code, img: p.image_front_small_url || '' };
  }
  const OFF_FIELDS = 'code,product_name,generic_name,brands,nutriments,serving_quantity,serving_size,categories_tags,allergens_tags,image_front_small_url';
  async function off(q) {
    const r = await fetch('https://world.openfoodfacts.org/cgi/search.pl?search_terms=' + encodeURIComponent(q) + '&search_simple=1&action=process&json=1&page_size=20&fields=' + OFF_FIELDS);
    if (!r.ok) throw new Error('Open Food Facts ' + r.status);
    const j = await r.json();
    return (j.products || []).filter(p => p.nutriments && (p.nutriments['energy-kcal_100g'] != null || p.nutriments.energy_100g != null)).map(offFood);
  }
  async function barcode(code) {
    const mine = custom().find(f => f.code === code); if (mine) return mine;
    const r = await fetch('https://world.openfoodfacts.org/api/v2/product/' + encodeURIComponent(code) + '.json?fields=' + OFF_FIELDS);
    if (r.status === 404) return null;
    if (!r.ok) throw new Error('Open Food Facts ' + r.status);
    const j = await r.json();
    if (!j || j.status === 0 || !j.product) return null;
    const p = Object.assign({ code }, j.product), m = p.nutriments || {};
    if (m['energy-kcal_100g'] == null && m.energy_100g == null) return { missing: true, name: p.product_name || '', code };
    return offFood(p);
  }
  return { all, byId, search, save, usda, off, barcode, custom, norm };
})();

/* ---------- units: grams for "1 avocado", "1 tbsp", "1 cup" … ---------- */
function unitChips(f) {
  const u = f.u || {}, out = [];
  if (u.serving) out.push(['1 serving', u.serving]);
  if (u.piece) { out.push(['1 ' + ((u.pn || [])[0] || 'piece'), u.piece]); if (u.piece >= 60) out.push(['½ ' + ((u.pn || [])[0] || 'piece'), Math.round(u.piece / 2)]); }
  for (const [k, l] of [['slice', '1 slice'], ['cup', '1 cup'], ['tbsp', '1 tbsp'], ['tsp', '1 tsp'], ['clove', '1 clove'], ['handful', '1 handful']]) if (u[k]) out.push([l, u[k]]);
  out.push(['100 g', 100]);
  return out;
}
const plural = (f, n) => { const pn = (f.u || {}).pn; return pn ? (n === 1 ? pn[0] : pn[1]) : (n === 1 ? 'piece' : 'pieces'); };
function approxCount(f, g) {
  const u = f.u || {};
  if (!u.piece || !g) return '';
  const n = g / u.piece, r = n < 3 ? Math.round(n * 2) / 2 : Math.round(n);
  return r > 0 ? '≈ ' + (r % 1 ? (Math.floor(r) ? Math.floor(r) + '½' : '½') : r) + ' ' + plural(f, r > 1 ? 2 : 1) : '';
}

/* ---------- recipe ingredient lines → food + grams ---------- */
const Ingr = (() => {
  const FR = { '½': 0.5, '⅓': 1 / 3, '⅔': 2 / 3, '¼': 0.25, '¾': 0.75, '⅛': 0.125, '⅙': 1 / 6, '⅕': 0.2 };
  const UNIT_RE = '(kg|kilos?|kilograms?|g|gr|grams?|mg|ml|millilit(?:er|re)s?|l|lit(?:er|re)s?|tsp|teaspoons?|tbsp|tbs|tablespoons?|cups?|oz|ounces?|lbs?|pounds?|slices?|cloves?|pieces?|pcs?|whole|cans?|tins?|pinch(?:es)?|large pinch|handfuls?|scoops?|sprays?|small|medium|large|bunch(?:es)?|sprigs?|leaves|stalks?|fillets?|breasts?|thighs?)';
  function qty(s) {
    s = s.trim();
    let m = s.match(/^(\d+)\s+(\d+)\/(\d+)/); if (m) return [+m[1] + m[2] / m[3], s.slice(m[0].length)];
    m = s.match(/^(\d+)\s*([½⅓⅔¼¾⅛⅙⅕])/); if (m) return [+m[1] + FR[m[2]], s.slice(m[0].length)];
    m = s.match(/^([½⅓⅔¼¾⅛⅙⅕])/); if (m) return [FR[m[1]], s.slice(m[0].length)];
    m = s.match(/^(\d+)\/(\d+)/); if (m) return [m[1] / m[2], s.slice(m[0].length)];
    m = s.match(/^(\d+(?:[.,]\d+)?)(?:\s*(?:-|–|to)\s*\d+(?:[.,]\d+)?)?/); if (m) return [parseFloat(m[1].replace(',', '.')), s.slice(m[0].length)];
    m = s.match(/^(a|an|one)\b/i); if (m) return [1, s.slice(m[0].length)];
    m = s.match(/^(two)\b/i); if (m) return [2, s.slice(m[0].length)];
    m = s.match(/^(half)\b/i); if (m) return [0.5, s.slice(m[0].length)];
    return [null, s];
  }
  const PQ = '(?:\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d+(?:[.,]\\d+)?|[½⅓⅔¼¾⅛])\\s*(?:tbsp|tbs|tablespoons?|tsp|teaspoons?|cups?|g|grams?|ml|oz)\\b\\.?';
  const PLUS = new RegExp('^(' + PQ + ')\\s*\\+\\s*(' + PQ + ')\\s+(.+)$', 'i');
  function parse(line) {
    let s = String(line).replace(/^[\s•\-–*·]+|^\d+[.)]\s+/g, '').trim();
    if (!s) return null;
    const raw = s;
    // "1/4 cup + 2 tbsp oat flour" → both amounts added together
    const pl = PLUS.exec(s);
    if (pl) { const a = parse(pl[1] + ' ' + pl[3]), b = parse(pl[2] + ' ' + pl[3]); if (a && b && a.fid && a.fid === b.fid && a.g != null && b.g != null) return Object.assign(a, { text: raw, g: Math.round((a.g + b.g) * 10) / 10 }); }
    const juice = /^(?:the\s+)?juice\s+(?:of|from)\s+/i.exec(s);
    if (juice) s = s.slice(juice[0].length);
    let [q, rest] = qty(s);
    let unit = null;
    // the amount at the end instead: "Liquid egg white 99grams", "Oats – 40 g"
    if (q == null) { const tm = rest.match(/[\s,:–-]+(\d+(?:[.,]\d+)?)\s*(kg|g|gr|grams?|ml)\.?\s*$/i); if (tm) { q = parseFloat(tm[1].replace(',', '.')); unit = tm[2].toLowerCase(); rest = rest.slice(0, tm.index); } }
    const um = unit ? null : rest.match(new RegExp('^\\s*' + UNIT_RE + '\\b\\.?\\s*(of\\s+)?', 'i'));
    if (um) { unit = um[1].toLowerCase(); rest = rest.slice(um[0].length); }
    // "pinch of salt" without number
    if (q == null) { const pm = rest.match(/^(a\s+)?(large\s+)?(pinch|handful|splash|dash)\s+(of\s+)?/i); if (pm) { q = 1; unit = (pm[2] ? 'large ' : '') + pm[3].toLowerCase(); rest = rest.slice(pm[0].length); } }
    let name = rest.replace(/\(.*?\)/g, ' ').replace(/,.*$/, '').replace(/\b(chopped|diced|sliced|minced|fresh|frozen|raw|cooked|boneless|skinless|peeled|grated|crushed|to taste|optional|ripe|organic|squeezed|juice of)\b/gi, ' ').replace(/\s+/g, ' ').trim();
    if (!unit) { const tu = name.match(/\s(cloves?|slices?|pieces?|fillets?|cups?|tbsp|tsp)$/i); if (tu) { unit = tu[1].toLowerCase(); name = name.slice(0, -tu[0].length).trim(); } }
    if ((juice || /juice of|squeezed/i.test(rest)) && /lemon|lime/i.test(rest)) name = 'lemon juice';
    const food = match(name || rest, /\b(cooked|baked|boiled|roasted|mashed|steamed|grilled|braised)\b/i.test(raw) ? 'cooked' : /\b(raw|dry|uncooked)\b/i.test(raw) ? 'raw' : '', unit);
    let g = food ? grams(food, q, unit) : null;
    const pg = /\((?:about\s*|approx\.?\s*|~\s*)?(\d+(?:[.,]\d+)?)\s*(?:g|grams?|ml)\)|,\s*(\d+(?:[.,]\d+)?)\s*(?:g|grams?)\b/i.exec(raw);
    if (food && pg && !/^(g|gr|gram|grams|kg|ml)$/i.test(unit || '')) g = parseFloat((pg[1] || pg[2]).replace(',', '.'));
    if (food && g == null && food.cat === 'Spices') g = 0.5;
    return { text: raw, q, unit, name, fid: food ? food.id : null, g: g != null ? Math.round(g * 10) / 10 : null };
  }
  function match(name, state, unit) {
    if (!name) return null;
    // a teaspoon or a pinch is a spice, not a whole vegetable ("½ tsp pepper" is black pepper, not a bell pepper)
    const small = /^(tsp|teaspoon|pinch|large pinch|dash)/i.test(unit || '');
    const fits = f => !small || f.cat === 'Spices' || !(f.u && f.u.piece) || !!(f.u.tsp || f.u.tbsp);
    const pick = res => { if (!res.length) return null; if (fits(res[0])) return res[0]; const sp = res.filter(f => f.cat === 'Spices'); return (/^(?:ground |cracked |black )?pepper$/i.test(Foods.norm(name)) && sp.find(f => f.id === 'black_pepper')) || sp[0] || null; };
    const res = Foods.search(name);
    if (res.length && state) { const re = state === 'cooked' ? /\b(cooked|boiled|roasted|baked|mashed)\b/i : /\b(raw|dry)\b/i; const c = res.slice(0, 4).find(f => re.test(f.name) && fits(f)); if (c) return c; }
    if (res.length) return pick(res);
    // "salt and pepper", "pepper to taste" → black pepper (a bell pepper is always called bell, red, green …)
    if (/\bpepper\b/i.test(name) && !/\b(bell|red|green|yellow|orange|sweet|capsicum|chil+i|cayenne|jalape\w*|flakes?)\b/i.test(name) && Foods.byId('black_pepper')) return Foods.byId('black_pepper');
    // try the last two words / last word ("2 tbsp extra virgin olive oil" → olive oil)
    const w = Foods.norm(name).split(' ');
    // a vague last word alone says too little: "hot sauce" isn't soy sauce, "fajita seasoning" isn't dried herbs
    const VAGUE = /^(sauces?|seasonings?|mix(es)?|paste|dressings?|powders?|spices?|stock|broth|marinade|glaze|syrup|blend|rub|topping|filling|base|cream|extract)$/;
    // oat, soy or coconut milk is not cow milk
    if (/\bmilk\b/.test(w.join(' ')) && /\b(almond|oat|oats|soy|soya|coconut|rice|cashew|hazelnut|pea|macadamia|hemp)\b/.test(w.join(' '))) return null;
    for (const k of [2, 1]) if (w.length > k && !(k === 1 && VAGUE.test(w[w.length - 1]))) { const r = pick(Foods.search(w.slice(-k).join(' '))); if (r) return r; }
    return null;
  }
  function grams(f, q, unit) {
    const u = f.u || {}, n = q == null ? null : q;
    const dens = u.ml || 1;
    const per = { g: 1, gr: 1, gram: 1, kg: 1000, kilo: 1000, kilogram: 1000, mg: 0.001, oz: 28.35, ounce: 28.35, lb: 453.6, pound: 453.6 };
    if (unit) {
      const base = unit.replace(/(es|s)$/, '').replace(/^large /, 'large_');
      for (const [k, v] of Object.entries(per)) if (base === k) return (n || 1) * v;
      if (/^(ml|millilit)/.test(unit)) return (n || 1) * dens;
      if (/^(l|lit)/.test(unit) && !/^large/.test(unit)) return (n || 1) * 1000 * dens;
      if (/^(tsp|teaspoon)/.test(unit)) return (n || 1) * (u.tsp || 5 * dens);
      if (/^(tbsp|tbs|tablespoon)/.test(unit)) return (n || 1) * (u.tbsp || 15 * dens);
      if (/^cup/.test(unit)) return (n || 1) * (u.cup || 240 * dens);
      if (/^slice/.test(unit)) return (n || 1) * (u.slice || 30);
      if (/^clove/.test(unit)) return (n || 1) * (u.clove || 3);
      if (/^large pinch/.test(unit)) return (n || 1) * 0.7;
      if (/^(pinch|dash)/.test(unit)) return (n || 1) * 0.35;
      if (/^splash/.test(unit)) return (n || 1) * 10;
      if (/^handful/.test(unit)) return (n || 1) * (u.handful || 30);
      if (/^scoop/.test(unit)) return (n || 1) * 30;
      if (/^spray/.test(unit)) return (n || 1) * (u.spray || 0.25);
      if (/^(can|tin)/.test(unit)) return (n || 1) * (u.can || 400);
      if (/^small/.test(unit)) return (n || 1) * (u.piece ? u.piece * 0.7 : 70);
      if (/^large$/.test(unit)) return (n || 1) * (u.piece ? u.piece * 1.3 : 130);
      if (/^(medium|piece|pc|whole|fillet|breast|thigh)/.test(unit)) return (n || 1) * (u.piece || 100);
      if (/^(bunch)/.test(unit)) return (n || 1) * 100;
      if (/^(sprig|lea|stalk)/.test(unit)) return (n || 1) * (u.piece || 5);
    }
    if (n == null) return null;
    if (u.piece) return n * u.piece;
    return n >= 15 ? n : null; // a bare number like "200 chicken" is grams; "2 salmon" is unclear
  }
  return { parse, grams };
})();

/* ---------- the day's log ---------- */
const Log = {
  path: day => 'food:' + day.slice(0, 7),
  entries(day) { const d = (Docs.get(Log.path(day), {}) || {})[day] || {}; return Object.entries(d).filter(([, e]) => e).map(([id, e]) => Object.assign({ id }, e)).sort((a, b) => (a.t || 0) - (b.t || 0)); },
  add(day, e) { const id = 'e' + uid(); Docs.patch(Log.path(day), { [day]: { [id]: Object.assign({ t: Date.now() }, e) } }); return id; },
  update(day, id, e) { Docs.patch(Log.path(day), { [day]: { [id]: e } }); },
  remove(day, id) { Docs.patch(Log.path(day), { [day]: { [id]: null } }); },
  totals(day, meal) { const t = Nut.zero(); for (const e of Log.entries(day)) if (!meal || e.m === meal) Nut.add(t, e.n); return t; }
};

/* ---------- recipes ---------- */
const Recipes = {
  all() { return Object.entries(Docs.get('recipes', {})).filter(([, r]) => r).map(([id, r]) => Object.assign({ id }, r)); },
  get(id) { const r = (Docs.get('recipes', {}) || {})[id]; return r ? Object.assign({ id }, r) : null; },
  save(r) { const id = r.id || 'r' + uid(); const c = Object.assign({}, r); delete c.id; Docs.patch('recipes', { [id]: c }); return id; },
  remove(id) { Docs.patch('recipes', { [id]: null }); },
  // nutrition of the whole recipe
  // r.stated: calories/macros the recipe itself gives (WeRise, a post, a website), for the whole recipe — used exactly as written
  total(r, ownCount) { const t = Nut.zero(); for (const i of r.ingr || []) { const f = i.fid && Foods.byId(i.fid); const n100 = i.n100 || (f && f.n); if (n100 && i.g) Nut.add(t, Nut.scale(n100, i.g)); } const st = !ownCount && r.stated; if (st && st.kcal > 0) for (const k of ['kcal', 'p', 'c', 'f']) if (st[k] != null && st[k] !== '' && isFinite(st[k])) t[k] = +st[k]; return t; },
  perPortion(r) { const t = Recipes.total(r), s = Math.max(1, +r.serves || 1); for (const k of NUTK) t[k] /= s; return t; }
};

/* ---------- grocery list ---------- */
const Grocery = {
  items() { return Object.entries(Docs.get('grocery', {})).filter(([, x]) => x).map(([id, x]) => Object.assign({ id }, x)); },
  add(item) {
    // merge the same food
    const ex = item.fid && Grocery.items().find(x => x.fid === item.fid && !x.done && (x.trip || 0) === (item.trip || 0));
    if (ex) { const c = Object.assign({}, ex, { g: Math.round((ex.g || 0) + (item.g || 0)), from: [...new Set([].concat(ex.from || [], item.from || []))] }); delete c.id; Docs.patch('grocery', { [ex.id]: c }); return; }
    Docs.patch('grocery', { ['i' + uid()]: item });
  },
  set(id, x) { Docs.patch('grocery', { [id]: x }); },
  remove(id) { Docs.patch('grocery', { [id]: null }); }
};
function addRecipeToGrocery(r, factor) {
  let added = 0; const have = [];
  for (const i of r.ingr || []) {
    const f = i.fid && Foods.byId(i.fid);
    if (!i.g && !f) { Grocery.add({ name: i.text, aisle: 'other', from: [r.name] }); added++; continue; }
    let g = (i.g || 0) * factor;
    const h = f && typeof Stock !== 'undefined' ? Stock.have(f.id) : 0;
    if (h > 0 && g > 0) { if (h >= g) { have.push(f.name); continue; } g -= h; }
    Grocery.add({ fid: f ? f.id : null, name: f ? f.name : i.name || i.text, g: Math.round(g), aisle: f ? (CAT_AISLE[f.cat] || 'other') : 'other', from: [r.name] });
    added++;
  }
  return { added, have };
}

/* ---------- the nutritionist ---------- */
function coachTips(day) {
  const T = Log.totals(day), tg = FoodCfg.targets(), E = Log.entries(day), tips = [];
  const isToday = day === todayKey(), h = isToday ? new Date().getHours() : 24;
  if (!E.length) return isToday ? [['👋', 'Nothing logged yet today. Tap <b>Add food</b>, scan a barcode, or <b>Log my plan</b> for your planned meals.']] : [];
  const left = Math.round(tg.kcal - T.kcal);
  if (T.kcal > tg.kcal + 60) tips.push(['⚖️', `You’re <b>${Math.round(T.kcal - tg.kcal)} kcal over</b> your ${tg.kcal} target today. Tomorrow, a lighter dinner (soup, salad, edamame) brings you back on track.`]);
  else if (h >= 20 && T.kcal < tg.kcal - 400) tips.push(['🍽️', `You’ve had <b>${Math.round(T.kcal)} kcal</b> so far — about ${left} under your target. Eating far too little can leave you hungrier tomorrow and slow your progress.`]);
  const hits = E.map(e => [e, avoidHits(e.nm, e.tags)]).filter(x => x[1].length);
  if (hits.length) tips.push(['⚠️', 'On your avoid list: ' + hits.map(([e, w]) => `<b>${esc(e.nm)}</b> — ${esc(w[0].charAt(0).toLowerCase() + w[0].slice(1))}`).join('; ') + '.']);
  if (h >= 14 && T.p < tg.p * (h >= 19 ? 0.85 : 0.45)) tips.push(['💪', `Protein is <b>${Math.round(T.p)} of ${Math.round(tg.p)} g</b>. Add a palm of chicken, salmon or steak, Greek yogurt, lentils or edamame to your next meal — protein keeps you full and protects muscle while you lose weight.`]);
  if (T.na > 2300) {
    const top = E.slice().sort((a, b) => (b.n.na || 0) - (a.n.na || 0)).slice(0, 2).filter(e => e.n.na > 300);
    tips.push(['🧂', `Sodium is <b>${Nut.fmt('na', T.na)} mg</b> — over the 2,300 mg daily limit${top.length ? '. Most of it is from ' + top.map(e => `<b>${esc(e.nm)}</b> (${Nut.fmt('na', e.n.na)} mg)`).join(' and ') : ''}.`]);
  }
  if (h >= 18 && T.fe < 18 * 0.6) tips.push(['🩸', `Iron is <b>${Nut.fmt('fe', T.fe)} of 18 mg</b>. Red meat, lentils, spinach, pumpkin seeds and edamame help. Have them with vitamin C (kiwi, papaya, lemon) and keep tea, coffee and the baking-soda drinks a couple of hours away.`]);
  if (h >= 18 && T.ca < 1000 * 0.6) tips.push(['🦴', `Calcium is <b>${Nut.fmt('ca', T.ca)} of 1,000 mg</b>. Greek yogurt, milk, chia seeds, kale and almonds are good sources.`]);
  if (h >= 18 && T.b12 < 2.4 * 0.7) tips.push(['🧠', `Vitamin B12 is <b>${Nut.fmt('b12', T.b12)} of 2.4 µg</b> — it comes from fish, meat, Greek yogurt and milk.`]);
  if (h >= 18 && T.fib < 25 * 0.6) tips.push(['🌾', `Fibre is <b>${Nut.fmt('fib', T.fib)} of 25 g</b>. Chia seeds, lentils, berries, avocado and vegetables add more.`]);
  if (!tips.length) tips.push(['✅', `On track: ${Math.round(T.kcal)} of ${tg.kcal} kcal and ${Math.round(T.p)} g protein so far.`]);
  return tips.slice(0, 4);
}

/* ---------- screen ---------- */
const Food = (() => {
  const F = { gview: 'list', sub: 'today', day: null, rcat: 'all' };
  const day = () => F.day || todayKey();
  const pct = (v, t) => Math.max(0, Math.min(100, t ? v / t * 100 : 0));
  function bar(v, t, cls) { return `<div class="nbar ${cls || ''}"><i style="width:${pct(v, t).toFixed(1)}%"></i></div>`; }
  function subTabs() {
    return `<div class="segtabs">${[['today', 'Today'], ['plan', 'Plan'], ['recipes', 'Recipes'], ['grocery', 'Grocery'], ['body', 'Body']].map(([k, l]) => `<button data-a="f-sub" data-s="${k}" class="${F.sub === k ? 'on' : ''}">${l}${k === 'grocery' && Grocery.items().filter(x => !x.done).length ? ' <span class="cnt">' + Grocery.items().filter(x => !x.done).length + '</span>' : ''}</button>`).join('')}</div>`;
  }
  /* ----- today ----- */
  function entryRow(e) {
    const warn = avoidHits(e.nm, e.tags);
    return `<div class="item fe"><div class="body" data-a="f-edit" data-id="${e.id}"><div class="t">${esc(e.nm)}${warn.length ? ' <span class="pill bad">⚠️ avoid</span>' : ''}</div><div class="m">${esc(e.amt || '')}${e.n ? ' · P ' + Nut.fmt('p', e.n.p) + ' · F ' + Nut.fmt('f', e.n.f) + ' · C ' + Nut.fmt('c', e.n.c) : ''}</div></div><div class="kc">${Nut.fmt('kcal', e.n && e.n.kcal)}</div></div>`;
  }
  function todayHTML() {
    const d = day(), T = Log.totals(d), tg = FoodCfg.targets(), E = Log.entries(d);
    const left = tg.kcal - T.kcal;
    const meals = MEALS.map(([k, l, ic]) => {
      const list = E.filter(e => e.m === k), kc = list.reduce((s, e) => s + ((e.n && e.n.kcal) || 0), 0);
      if (!list.length && (k === 'x' || k === 's')) return `<div class="mealhead"><span>${ic} ${l}</span><span class="grow"></span><button class="btn small ghost" data-a="f-add" data-m="${k}">＋ Add</button></div>`;
      return `<div class="mealhead"><span>${ic} ${l}${list.length ? ' · <b>' + Math.round(kc) + '</b> kcal' : ''}</span><span class="grow"></span><button class="btn small ghost" data-a="f-add" data-m="${k}">＋ Add</button></div>${list.length ? '<div class="card">' + list.map(entryRow).join('') + '</div>' : ''}`;
    }).join('');
    const micro = MICRO_SHOW.map(k => { const [, l, u, t, kind] = NUTI[k], v = T[k] || 0, p = t ? Math.round(v / t * 100) : 0; return `<div class="mi ${kind === 'limit' ? (v > t ? 'over' : '') : (p >= 100 ? 'full' : '')}"><div class="mt"><span>${l}</span><b>${Nut.fmt(k, v)}<small> / ${Nut.fmt(k, t)} ${u}</small></b></div>${bar(v, t, kind === 'limit' ? 'limit' : '')}</div>`; }).join('');
    return `${subTabs()}
      <div class="daynav"><button class="icon-btn" data-a="f-day" data-n="-1" aria-label="Previous day">‹</button><b>${esc(niceDay(d))}</b><button class="icon-btn" data-a="f-day" data-n="1" aria-label="Next day" ${d >= todayKey() ? 'disabled' : ''}>›</button></div>
      <div class="card pad kcalcard">
        <div class="kcrow"><div><div class="big">${Math.round(T.kcal)}</div><div class="sub">eaten</div></div><div class="kcmid">${bar(T.kcal, tg.kcal, T.kcal > tg.kcal ? 'over' : 'main')}<div class="sub" style="text-align:center;margin-top:4px">target ${tg.kcal} kcal</div></div><div style="text-align:right"><div class="big ${left < 0 ? 'neg' : ''}">${Math.abs(Math.round(left))}</div><div class="sub">${left < 0 ? 'over' : 'left'}</div></div></div>
        <div class="macros">${[['p', 'Protein', tg.p], ['f', 'Fat', tg.f], ['c', 'Carbs', tg.c]].map(([k, l, t]) => `<div><div class="mt"><span>${l}</span><b>${Math.round(T[k])}<small>/${Math.round(t)} g</small></b></div>${bar(T[k], t, 'm-' + k)}</div>`).join('')}</div>
      </div>
      <div class="row wrap" style="gap:8px;margin:0 0 14px"><button class="btn primary" data-a="f-add" data-m="${guessMeal()}">＋ Add food</button><button class="btn" data-a="f-scan">📷 Scan barcode</button><button class="btn" data-a="f-logplan">🍽 Log my plan</button><button class="btn" data-a="f-daymeal">🥗 Only 1 or 2 meals today?</button></div>
      <div class="card pad coach">${coachTips(d).map(([ic, t]) => `<p><span>${ic}</span><span>${t}</span></p>`).join('')}</div>
      ${meals}
      <div class="sec">Vitamins & minerals <span class="grow"></span><button data-a="f-allnut">All nutrients</button></div>
      <div class="card pad micro">${micro}</div>
      <p class="sub disclaimer">Values are from the USDA food database and Open Food Facts. Daily values are NIH amounts for adult women (19–50).</p>`;
  }
  function guessMeal() { const h = new Date().getHours(); return h < 11 ? 'b' : h < 16 ? 'l' : h < 22 ? 'd' : 's'; }
  /* ----- plan ----- */
  const ROT_A = [0, 2, 4, 6]; // Sun, Tue, Thu, Sat = A days; Mon, Wed, Fri = B days
  const planGet = () => Object.assign({ b: [], l: [], d: [], s: [] }, Docs.get('plan', {}));
  function todaysPlan(k) {
    const P = planGet(), wd = keyDate(k || todayKey()).getDay(), A = ROT_A.includes(wd);
    const pick = (list, alt) => { const L = list.filter(id => Recipes.get(id)); if (!L.length) return null; return alt && L.length > 1 ? L[1] : L[0]; };
    const dIdx = P.d.filter(id => Recipes.get(id)); 
    return { A, b: pick(P.b, !A), l: pick(P.l, !A), d: dIdx.length ? dIdx[wd % dIdx.length] : null, s: P.s.filter(id => Recipes.get(id)) };
  }
  function planHTML() {
    const P = planGet(), tg = FoodCfg.targets(), c = FoodCfg.get();
    const slot = (k, title, hint) => {
      const list = (P[k] || []).map(id => Recipes.get(id)).filter(Boolean);
      return `<div class="sec">${title}<span class="grow"></span><button data-a="f-plan-pick" data-k="${k}">＋ Choose</button></div>
        <div class="card">${list.length ? list.map((r, i) => { const pp = Recipes.perPortion(r); return `<div class="item"><div class="ico">${['b', 'l'].includes(k) ? (i === 0 ? 'A' : i === 1 ? 'B' : i + 1) : '🍲'}</div><div class="body" data-a="f-recipe" data-id="${r.id}"><div class="t">${esc(r.name)}</div><div class="m">${Math.round(pp.kcal)} kcal · ${Math.round(pp.p)} g protein per portion</div></div><button class="icon-btn" data-a="f-plan-rm" data-k="${k}" data-id="${r.id}" aria-label="Remove">×</button></div>`; }).join('') : `<div class="empty">${hint}</div>`}</div>`;
    };
    const tp = todaysPlan(), day = Nut.zero();
    for (const id of [tp.b, tp.l, tp.d].concat(tp.s)) { const r = id && Recipes.get(id); if (r) Nut.add(day, Recipes.perPortion(r)); }
    return `${subTabs()}
      <div class="card pad"><div class="row"><b>Daily target</b><span class="grow"></span><button class="btn small" data-a="f-targets">Change</button></div>
        <div class="tgrow"><span><b>${c.kcal}</b> kcal</span><span>Protein <b>${Math.round(tg.p)} g</b> (${c.split[0]}%)</span><span>Fat <b>${Math.round(tg.f)} g</b> (${c.split[1]}%)</span><span>Carbs <b>${Math.round(tg.c)} g</b> (${c.split[2]}%)</span></div></div>
      <div class="card pad"><b>Today is ${tp.A ? 'an A' : 'a B'} day</b> <span class="sub">— A: Sun, Tue, Thu, Sat · B: Mon, Wed, Fri</span>
        <p class="sub" style="margin:6px 0 0">Planned today: <b>${Math.round(day.kcal)} kcal</b>, ${Math.round(day.p)} g protein ${day.kcal ? (day.kcal > tg.kcal + 50 ? '— a little over your target' : day.kcal < tg.kcal - 150 ? '— room for a snack' : '— on target ✓') : ''}</p></div>
      ${slot('b', '☀️ Breakfast — A & B', 'Choose two breakfasts to alternate.')}
      ${slot('l', '🍽️ Lunch — A & B', 'Choose two lunches to alternate.')}
      ${slot('d', '🌙 Light dinner', 'Choose one or more light dinners (they rotate).')}
      ${slot('s', '🍎 Snacks & drinks (every day)', 'Optional: fruit, nuts, your detox drinks.')}
      <div class="card pad"><b>🥗 Eating only 1 or 2 meals today?</b><p class="sub" style="margin:6px 0 10px">I’ll make one high-protein meal from your foods — or size one of your recipes — for your whole day’s calories, and tell you how much to eat at each meal.</p><button class="btn primary" style="width:100%" data-a="f-daymeal">Plan my 1–2 meal day</button></div>
      <div class="card pad"><b>🗓 Meal prep week</b><p class="sub" style="margin:6px 0 10px">When to shop, when to cook and what to cook first — about an hour each time. Shopping lists for both shops, reminders, and a tip-sheet.</p><button class="btn primary" style="width:100%" data-a="f-prepweek">🗓 Plan my meal prep week</button></div>
      <div class="card pad"><b>🛒 Quick grocery list</b><p class="sub" style="margin:6px 0 10px">Everything for the next few days in one list.</p>
        <div class="row"><label class="sub" for="f-prepdays">Days</label><input class="inp" id="f-prepdays" type="number" min="1" max="14" value="7" style="width:80px"><span class="grow"></span><button class="btn primary" data-a="f-prep">Make grocery list</button></div></div>`;
  }
  /* ----- recipes ----- */
  function recipesHTML() {
    const L = Recipes.all().sort((a, b) => a.name.localeCompare(b.name));
    const n = c => L.filter(r => recipeCat(r) === c).length;
    if (F.rcat !== 'all' && F.rcat !== 'none' && !MEALN[F.rcat] || F.rcat === 'none' && !n('none')) F.rcat = 'all';
    const chips = [['all', 'All', L.length]].concat(MEALS.map(([k, l, ic]) => [k, ic + ' ' + l, n(k)])).concat(n('none') ? [['none', '🍲 Not sorted', n('none')]] : []);
    const row = r => { const pp = Recipes.perPortion(r); return `<div class="item"><div class="ico">${(MEALS.find(m => m[0] === r.meal) || [])[2] || '🍲'}</div><div class="body" data-a="f-recipe" data-id="${r.id}"><div class="t">${esc(r.name)}</div><div class="m">${Math.round(pp.kcal)} kcal · P ${Math.round(pp.p)} · F ${Math.round(pp.f)} · C ${Math.round(pp.c)} g per portion · ${r.serves || 1} portion${(r.serves || 1) > 1 ? 's' : ''}</div></div></div>`; };
    const groups = F.rcat === 'all' ? groupRecipes(L) : [[F.rcat, L.filter(r => recipeCat(r) === F.rcat)]];
    const list = !L.length ? '<div class="card"><div class="empty">No recipes yet.</div></div>'
      : groups.map(([c, xs]) => `<div class="sec">${CAT_TITLE[c]} <span class="n">${xs.length}</span></div>${xs.length ? `<div class="card">${xs.map(row).join('')}</div>` : `<div class="card"><div class="empty">Nothing in ${esc(MEALN[c] || 'here')} yet. Open any recipe and choose <b>${esc(MEALN[c] || '')}</b> under “Keep it in”.</div></div>`}`).join('');
    return `${subTabs()}
      <div class="addrow"><label class="addbig" for="f-rfile"><span>📷</span>From a picture</label><button class="addbig" data-a="f-rlink"><span>🔗</span>From a link</button><button class="addbig" data-a="f-rnew"><span>✏️</span>Type it</button></div>
      <input type="file" id="f-rfile" accept="image/*" multiple class="visually-hidden">
      ${L.length ? `<div class="chips cats" role="tablist" aria-label="Recipe groups">${chips.map(([k, l, c]) => `<button type="button" class="chip ${F.rcat === k ? 'on' : ''}" data-a="f-rcat" data-c="${k}" role="tab" aria-selected="${F.rcat === k}">${l} <span class="ct">${c}</span></button>`).join('')}</div>` : ''}
      ${list}
      <p class="sub disclaimer"><b>Move a recipe to another group:</b> open it and tap a group under “Keep it in”. Groups are only for sorting — you can still plan or log any recipe at any meal, like breakfast for dinner.</p>
      <p class="sub disclaimer"><b>From a picture</b> reads WeRise screenshots, Instagram captions or a photo of a recipe — choose several screenshots if the recipe is longer than one screen. <b>From a link</b> works with Instagram posts and recipe websites.</p>`;
  }
  /* ----- grocery ----- */
  function groceryHTML() {
    const oc = Stock.outCount();
    const toggle = `<div class="segtabs two"><button data-a="f-gview" data-v="list" class="${F.gview !== 'kitchen' ? 'on' : ''}">🛒 Shopping list</button><button data-a="f-gview" data-v="kitchen" class="${F.gview === 'kitchen' ? 'on' : ''}">🏠 My kitchen${oc ? ' <span class="cnt">' + oc + '</span>' : ''}</button></div>`;
    if (F.gview === 'kitchen') return `${subTabs()}${toggle}${Stock.html()}`;
    const L = Grocery.items(), buy = (Routine.doc().buy || []).filter(x => x && !x.done);
    const trips = [...new Set(L.filter(x => x.trip).map(x => x.trip))].sort();
    const blocks = (trips.length > 1 ? trips : [null]).map(tr => { const xs = tr == null ? L : L.filter(x => (x.trip || 1) === tr); const day = (xs.find(x => x.tripDay) || {}).tripDay; return [tr, tr == null ? '' : tr === 1 ? `🛒 ${day || 'Big'} shop` : `🛒 ${day || 'Top-up'} top-up — fresh things for later in the week`, xs]; });
    const groupsOf = xs => AISLES.map(([k, l]) => [k, l, xs.filter(x => (x.aisle || 'other') === k)]).filter(g => g[2].length);
    const groups = groupsOf(L);
    const row = x => { const f = x.fid && Foods.byId(x.fid); const amt = x.g ? (x.g >= 1000 ? (Math.round(x.g / 100) / 10) + ' kg' : Math.round(x.g) + ' g') : (x.qty || ''); return `<div class="item gi ${x.done ? 'isdone' : ''}"><button class="tick" data-a="f-gtick" data-id="${x.id}" aria-label="Got it">${CHECK}</button><div class="body"><div class="t">${esc(x.name)}</div><div class="m">${esc(amt)}${f && x.g ? ' ' + esc(approxCount(f, x.g)) : ''}${x.from && x.from.length ? ' · ' + esc(x.from.slice(0, 2).join(', ')) : ''}</div>${x.fid && Keep.chip(x.fid) ? `<button type="button" class="kchip${Keep.short(x.fid) ? ' warn' : ''}" data-keepguide="1" data-q="${esc(f ? f.name.split(/[ ,(]/)[0] : '')}">${Keep.chip(x.fid)}</button>` : ''}</div><button class="icon-btn" data-a="f-grm" data-id="${x.id}" aria-label="Remove">×</button></div>`; };
    return `${subTabs()}${toggle}
      <p class="sub" style="margin:0 0 10px">Tick things as you buy them — they go into <b>My kitchen</b>.</p>
      <div class="row" style="gap:8px;margin-bottom:10px"><input class="inp" id="f-gadd" placeholder="Add an item, e.g. lemons" autocomplete="off"><button class="btn primary" data-a="f-gaddbtn">Add</button></div>
      <button type="button" class="btn small" data-keepguide="1" style="margin:0 0 14px">🧊 How long food keeps & how to wash it</button>
      ${(() => { const sh = [...new Map(L.filter(x => !x.done && x.fid && Keep.short(x.fid)).map(x => [x.fid, x])).values()]; return sh.length ? `<div class="banner warn" style="margin:0 0 14px"><b>Buy these a little at a time</b>${sh.map(x => esc(Foods.byId(x.fid).name.replace(/\s*\(.*?\)/g, ''))).join(', ')} only ${sh.length === 1 ? 'keeps' : 'keep'} ${[...new Set(sh.map(x => Keep.fmt(Keep.of(x.fid).f)))].join(' / ')} in the fridge — buy enough for the next 2–3 days, not the whole week (or buy frozen).</div>` : ''; })()}
      ${(() => { const mt = [...new Map(L.filter(x => !x.done && x.fid && Keep.rawMeat(x.fid)).map(x => [x.fid, x])).values()]; return mt.length ? `<div class="banner" style="margin:0 0 14px"><b>Cook or freeze within 1–2 days</b>${mt.map(x => esc(Foods.byId(x.fid).name.replace(/\s*\(.*?\)/g, ''))).join(', ')}: put what you won’t cook in the next day or two straight in the freezer, in single portions.</div>` : ''; })()}
      ${groups.length ? blocks.map(([tr, title, xs]) => `${title ? `<div class="tripttl">${title}</div>` : ''}${groupsOf(xs).map(([k, l, ys]) => `<div class="sec">${l}</div><div class="card">${ys.map(row).join('')}</div>`).join('')}`).join('') : '<div class="card"><div class="empty">Your grocery list is empty. Add items above, or tap <b>Make grocery list</b> in Plan.</div></div>'}
      ${buy.length ? `<div class="sec">From your routine — things to buy</div><div class="card">${buy.map(b => `<div class="item"><div class="ico">🛍️</div><div class="body"><div class="t">${esc(b.t)}</div></div></div>`).join('')}</div>` : ''}
      ${L.length ? '<div class="row wrap" style="gap:8px;margin-top:6px"><button class="btn" data-a="f-gcopy">📋 Copy / share list</button><button class="btn" data-a="f-gclear">Clear ticked</button></div>' : ''}`;
  }
  function html() {
    return F.sub === 'plan' ? planHTML() : F.sub === 'recipes' ? recipesHTML() : F.sub === 'grocery' ? groceryHTML() : F.sub === 'body' ? Body.html(subTabs()) : todayHTML();
  }

  /* ---------- add food ---------- */
  const A = { meal: 'b', q: '', online: null, pick: null, entryId: null };
  function openAdd(meal, entry) {
    Object.assign(A, { meal: meal || guessMeal(), q: '', online: null, pick: null, entryId: null, g: 100, port: 1 });
    if (entry) {
      A.entryId = entry.id; A.meal = entry.m;
      if (entry.rid) { A.pick = { recipe: Recipes.get(entry.rid) || { id: entry.rid, name: entry.nm, ingr: [], serves: 1 } }; A.port = entry.port || 1; }
      else A.pick = { food: (entry.f && Foods.byId(entry.f)) || { id: entry.f || 'x', name: entry.nm, n: entry.n100 || Nut.scale(entry.n, 100 / Math.max(1, entry.g || 100)), u: {}, tags: entry.tags } };
      A.g = entry.g || 100;
    }
    openSheet(`<h3>${entry ? 'Edit' : 'Add food'}<span class="grow"></span>${CLOSE}</h3>
      <div class="chips" id="fa-meal"></div>
      <div id="fa-body" style="margin-top:12px"></div>`);
    const box = $('#sheetBox');
    box.onclick = onAddClick;
    box.oninput = e => {
      if (e.target.id === 'fa-q') { A.q = e.target.value; A.online = null; drawResults(); }
      if (e.target.id === 'fa-g') { A.g = Math.max(0, parseFloat(e.target.value) || 0); drawAmountInfo(); }
      if (e.target.id === 'fa-port') { A.port = Math.max(0.25, parseFloat(e.target.value) || 1); drawAmountInfo(); }
    };
    box.onkeydown = e => { if (e.target.id === 'fa-q' && e.key === 'Enter') { e.preventDefault(); searchOnline(); } };
    drawMeal();
    if (A.pick) drawAmount(); else drawSearch();
  }
  function drawMeal() { $('#fa-meal').innerHTML = MEALS.map(([k, l]) => `<button type="button" class="chip ${A.meal === k ? 'on' : ''}" data-meal="${k}">${l}</button>`).join(''); }
  function drawSearch() {
    $('#fa-body').innerHTML = `<input class="inp big" id="fa-q" placeholder="Search food, e.g. chicken breast" autocomplete="off" value="${esc(A.q)}">
      <div class="row wrap" style="gap:8px;margin:10px 0 4px"><button type="button" class="btn small" data-sa="fa-scan">📷 Scan barcode</button><button type="button" class="btn small" data-sa="fa-create">✏️ Create a food</button><button type="button" class="btn small" data-sa="fa-recipes">🍲 My recipes</button></div>
      <div id="fa-res"></div>`;
    drawResults();
    const q = $('#fa-q'); if (q) q.focus();
  }
  function resRow(f, kind) {
    const per = f.recipe ? Recipes.perPortion(f.recipe) : f.n;
    const sub = f.recipe ? Math.round(per.kcal) + ' kcal per portion' : Math.round(per.kcal || 0) + ' kcal / 100 g · P ' + Nut.fmt('p', per.p) + ' g';
    const warn = !f.recipe && avoidHits(f.name, f.tags).length;
    return `<button type="button" class="res" data-${kind}="${esc(f.id)}"><span class="t">${esc(f.recipe ? f.recipe.name : f.name)}${warn ? ' <span class="pill bad">⚠️</span>' : ''}${!f.recipe && isMine(f) ? ' <span class="pill good">your list</span>' : ''}</span><span class="m">${esc(sub)}${f.src && !f.recipe ? ' · ' + esc(f.src.replace(/ #?\d+$/, '').replace(/ \d{6,}$/, '')) : ''}</span></button>`;
  }
  function recentFoods() {
    const seen = new Set(), out = [];
    for (let i = 0; i < 21 && out.length < 12; i++) {
      const d = addDays(todayKey(), -i);
      for (const e of Log.entries(d).reverse()) { const k = e.rid ? 'r:' + e.rid : e.f; if (!k || seen.has(k)) continue; seen.add(k); if (e.rid) { const r = Recipes.get(e.rid); if (r) out.push({ id: r.id, recipe: r }); } else { const f = Foods.byId(e.f); if (f) out.push(f); } }
    }
    return out;
  }
  function drawResults() {
    const el = $('#fa-res'); if (!el) return;
    const q = A.q.trim();
    if (!q) {
      const rec = recentFoods(), mine = Foods.all().filter(isMine).slice(0, 40);
      el.innerHTML = (rec.length ? '<div class="lbl">Recent</div><div class="reslist">' + rec.map(f => resRow(f, f.recipe ? 'rid' : 'fid')).join('') + '</div>' : '') +
        '<div class="lbl">Your “what to eat” list</div><div class="reslist">' + mine.map(f => resRow(f, 'fid')).join('') + '</div>';
      return;
    }
    const local = Foods.search(q), recs = Recipes.all().filter(r => Foods.norm(r.name).includes(Foods.norm(q))).map(r => ({ id: r.id, recipe: r }));
    let h = (recs.length ? '<div class="lbl">Recipes</div><div class="reslist">' + recs.map(f => resRow(f, 'rid')).join('') + '</div>' : '') +
      (local.length ? '<div class="lbl">Foods</div><div class="reslist">' + local.map(f => resRow(f, 'fid')).join('') + '</div>' : (recs.length ? '' : '<p class="sub">No match in your foods.</p>'));
    if (A.online === 'loading') h += '<p class="sub">Searching USDA and Open Food Facts…</p>';
    else if (A.online) {
      const { usda, off, err } = A.online;
      if (usda && usda.length) h += '<div class="lbl">USDA (fresh & cooked foods)</div><div class="reslist">' + usda.map(f => resRow(f, 'oid')).join('') + '</div>';
      if (off && off.length) h += '<div class="lbl">Open Food Facts (packaged foods)</div><div class="reslist">' + off.map(f => resRow(f, 'oid')).join('') + '</div>';
      if (err) h += `<p class="sub">${err}</p>`;
      if (!(usda && usda.length) && !(off && off.length) && !err) h += '<p class="sub">Nothing found online. Try a simpler word, or <b>Create a food</b> from the label.</p>';
    } else h += `<button type="button" class="btn" style="width:100%;margin-top:10px" data-sa="fa-online">🔎 Search online for “${esc(q)}”</button>`;
    el.innerHTML = h;
  }
  async function searchOnline() {
    const q = A.q.trim(); if (q.length < 2) return;
    A.online = 'loading'; drawResults();
    const [u, o] = await Promise.allSettled([Foods.usda(q), Foods.off(q)]);
    if (A.q.trim() !== q) return;
    let err = '';
    if (u.status === 'rejected') err += u.reason && u.reason.message === 'usda-limit' ? 'USDA’s free shared key is busy — add your own free key in Plan → Change (target) to search USDA any time. ' : 'USDA search didn’t work right now. ';
    if (o.status === 'rejected') err += 'Open Food Facts didn’t answer. ';
    A.online = { usda: u.status === 'fulfilled' ? u.value : [], off: o.status === 'fulfilled' ? o.value : [], err: (u.status === 'rejected' && o.status === 'rejected' ? (navigator.onLine === false ? 'You’re offline. ' : '') : '') + err };
    drawResults();
  }
  function drawAmount() {
    const p = A.pick;
    if (p.recipe) {
      $('#fa-body').innerHTML = `<div class="pickname">🍲 ${esc(p.recipe.name)}</div>
        <div class="field"><label for="fa-port">Portions</label><input class="inp big" id="fa-port" type="number" min="0.25" step="0.25" inputmode="decimal" value="${A.port}"></div>
        <div class="chips">${[0.5, 1, 1.5, 2].map(v => `<button type="button" class="chip" data-port="${v}">${v} portion${v > 1 ? 's' : ''}</button>`).join('')}</div>
        <div id="fa-info"></div>
        <div class="row" style="margin-top:12px">${A.entryId ? '<button type="button" class="btn danger" data-sa="fa-del">Delete</button>' : '<button type="button" class="btn ghost" data-sa="fa-back">‹ Back</button>'}<span class="grow"></span><button type="button" class="btn primary" data-sa="fa-save">${A.entryId ? 'Save' : 'Add'}</button></div>`;
    } else {
      const f = p.food, chips = unitChips(f);
      $('#fa-body').innerHTML = `<div class="pickname">${esc(f.name)}</div><div class="sub" style="margin:-4px 0 10px">${esc(f.src || '')}${f.servingLabel ? ' · serving: ' + esc(f.servingLabel) : ''}</div>
        <div class="field"><label for="fa-g">Amount (grams)</label><input class="inp big" id="fa-g" type="number" min="0" step="1" inputmode="decimal" value="${A.g}"></div>
        <div class="chips">${chips.map(([l, g]) => `<button type="button" class="chip" data-g="${g}">${esc(l)}${l === '100 g' ? '' : ' · ' + Math.round(g * 10) / 10 + ' g'}</button>`).join('')}</div>
        <div id="fa-info"></div>
        <div class="row" style="margin-top:12px">${A.entryId ? '<button type="button" class="btn danger" data-sa="fa-del">Delete</button>' : '<button type="button" class="btn ghost" data-sa="fa-back">‹ Back</button>'}<span class="grow"></span><button type="button" class="btn primary" data-sa="fa-save">${A.entryId ? 'Save' : 'Add'}</button></div>`;
    }
    drawAmountInfo();
    const i = $('#fa-g') || $('#fa-port'); if (i) { i.focus(); i.select && i.select(); }
  }
  function pickedNutrients() {
    const p = A.pick;
    if (p.recipe) { const pp = Recipes.perPortion(p.recipe), o = {}; for (const k of NUTK) o[k] = pp[k] * A.port; return o; }
    return Nut.scale(p.food.n, A.g);
  }
  function nutTable(n) {
    const main = ['kcal', 'p', 'f', 'sf', 'c', 'sug', 'fib'].map(k => `<div><span>${NUTI[k][1]}</span><b>${Nut.label(k, n[k])}</b></div>`).join('');
    const micros = ['na', 'k', 'ca', 'fe', 'mg', 'zn', 'va', 'vc', 'vd', 've', 'vk', 'b12', 'fol', 'b6'].filter(k => (n[k] || 0) > 0).map(k => { const t = NUTI[k][3], pc = t ? Math.round(n[k] / t * 100) : 0; return `<div><span>${NUTI[k][1]}</span><b>${Nut.label(k, n[k])}${t ? ' <small>' + pc + '%</small>' : ''}</b></div>`; }).join('');
    return `<div class="ntab">${main}</div>${micros ? '<div class="lbl" style="margin-top:10px">Vitamins & minerals <span class="sub" style="font-weight:500">(% of daily value)</span></div><div class="ntab">' + micros + '</div>' : ''}`;
  }
  function drawAmountInfo() {
    const el = $('#fa-info'); if (!el) return;
    const p = A.pick, n = pickedNutrients();
    const warn = p.recipe ? [] : avoidHits(p.food.name, p.food.tags);
    el.innerHTML = (warn.length ? `<div class="banner warn" style="margin:12px 0 0"><b>⚠️ On your avoid list</b>${esc(warn.join(' · '))}</div>` : '') + `<div class="card pad" style="margin:12px 0 0">${nutTable(n)}</div>`;
  }
  async function onAddClick(e) {
    if (e.target.closest('[data-sa=close]')) return closeSheet();
    const m = e.target.closest('[data-meal]'); if (m) { A.meal = m.dataset.meal; return drawMeal(); }
    const gch = e.target.closest('[data-g]'); if (gch && $('#fa-g')) { A.g = +gch.dataset.g; $('#fa-g').value = A.g; return drawAmountInfo(); }
    const pch = e.target.closest('[data-port]'); if (pch && $('#fa-port')) { A.port = +pch.dataset.port; $('#fa-port').value = A.port; return drawAmountInfo(); }
    const fid = e.target.closest('[data-fid]'); if (fid) { A.pick = { food: Foods.byId(fid.dataset.fid) }; const u = A.pick.food.u || {}; A.g = u.serving || u.piece || 100; return drawAmount(); }
    const rid = e.target.closest('[data-rid]'); if (rid) { A.pick = { recipe: Recipes.get(rid.dataset.rid) }; A.port = 1; return drawAmount(); }
    const oid = e.target.closest('[data-oid]');
    if (oid && A.online) { const f = [].concat(A.online.usda || [], A.online.off || []).find(x => x.id === oid.dataset.oid); if (f) { A.pick = { food: f }; A.g = (f.u && f.u.serving) || 100; return drawAmount(); } }
    const a = e.target.closest('[data-sa]'); if (!a) return;
    const act = a.dataset.sa;
    if (act === 'fa-online') return searchOnline();
    if (act === 'fa-back') { A.pick = null; return drawSearch(); }
    if (act === 'fa-scan') return openScan(A.meal);
    if (act === 'fa-create') return openCreate(A.meal, A.q);
    if (act === 'fa-recipes') {
      // the group that matches this meal comes first; every other recipe is below it, so any recipe can be eaten at any meal
      A.q = ''; const L = Recipes.all().sort((a, b) => a.name.localeCompare(b.name)), top = A.meal === 's' ? ['s', 'x'] : A.meal === 'x' ? ['x', 's'] : [A.meal];
      $('#fa-res').innerHTML = L.length ? groupRecipes(L, top).map(([c, xs]) => `<div class="lbl">${CAT_TITLE[c]}</div><div class="reslist">${xs.map(r => resRow({ id: r.id, recipe: r }, 'rid')).join('')}</div>`).join('') : '<div class="lbl">My recipes</div><p class="sub">No recipes yet.</p>';
      return;
    }
    if (act === 'fa-del') { const d = day(), en = Log.entries(d).find(x => x.id === A.entryId); Log.remove(d, A.entryId); if (en && en.stk) Stock.undoLog(en.stk); closeSheet(); toast('Removed', [{ label: 'Undo', fn: () => { const c = Object.assign({}, en); delete c.id; if (c.stk) { if (c.stk.prep) Stock.takePrepped(c.stk.prep[0], c.stk.prep[1]); for (const [fid, g] of c.stk.used || []) Stock.use(fid, g, 'log restored'); } Docs.patch(Log.path(d), { [d]: { [A.entryId]: c } }); render(); } }]); return; }
    if (act === 'fa-save') {
      const p = A.pick, n = pickedNutrients(), d = day();
      let e2;
      if (p.recipe) e2 = { m: A.meal, nm: p.recipe.name, rid: p.recipe.id, port: A.port, amt: A.port + ' portion' + (A.port === 1 ? '' : 's'), n };
      else {
        const f = p.food;
        if (/^(usda|off):/.test(f.id) && !Foods.custom().some(x => x.id === f.id)) Foods.save(Object.assign({}, f, { saved: Date.now() })); // keep it in your foods
        e2 = { m: A.meal, nm: f.name, f: f.id, g: A.g, amt: Math.round(A.g * 10) / 10 + ' g', n100: f.n, n, tags: f.tags || [] };
      }
      if (A.entryId) { const old = Log.entries(d).find(x => x.id === A.entryId); Log.update(d, A.entryId, Object.assign({ t: old ? old.t : Date.now() }, old && old.stk ? { stk: old.stk } : {}, e2)); }
      let outs = [];
      if (!A.entryId) { const res = Stock.forLog(e2, p.recipe ? Recipes.get(p.recipe.id) : null); if (res.stk) e2.stk = res.stk; outs = res.outs; Log.add(d, e2); }
      closeSheet();
      const w = p.recipe ? [] : avoidHits(e2.nm, e2.tags);
      Stock.alertOut(outs, (A.entryId ? 'Saved' : 'Added to ' + MEALN[A.meal]) + ' · ' + Math.round(n.kcal) + ' kcal' + (w.length ? ' — ⚠️ on your avoid list' : ''));
    }
  }

  /* ---------- barcode ---------- */
  function openScan(meal) {
    openSheet(`<h3>Scan a barcode<span class="grow"></span>${CLOSE}</h3>
      <div class="scanbox"><video id="bc-video" playsinline muted></video><div class="guide"></div></div>
      <p class="sub" id="bc-status" style="text-align:center">Starting the camera…</p>
      <div class="row" style="gap:8px"><input class="inp" id="bc-num" inputmode="numeric" placeholder="Or type the numbers under the barcode" autocomplete="off"><button class="btn" data-sa="bc-go">Look up</button></div>`);
    const box = $('#sheetBox');
    const done = () => { Barcode.close(); };
    box.onclick = e => {
      if (e.target.closest('[data-sa=close]')) { done(); return closeSheet(); }
      if (e.target.closest('[data-sa=bc-go]')) { const v = ($('#bc-num').value || '').replace(/\D/g, ''); if (v.length < 8) return toast('Type all the numbers under the barcode.'); done(); return lookupCode(v, meal); }
    };
    const st = t => { const el = $('#bc-status'); if (el) el.textContent = t; };
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { st('This browser can’t open the camera here — type the numbers instead.'); return; }
    Barcode.scan(code => lookupCode(code, meal), st).catch(err => st(/denied|NotAllowed/i.test(String(err && (err.name || err.message))) ? 'Camera access is blocked. Allow the camera for this app in your phone’s settings, or type the numbers instead.' : 'Couldn’t open the camera — type the numbers instead.'));
  }
  async function lookupCode(code, meal) {
    const el = $('#bc-status'); if (el) el.textContent = 'Found ' + code + ' — looking it up…';
    try {
      const f = await Foods.barcode(code);
      if (!f || f.missing) { toast(f && f.missing ? 'This product has no nutrition info online yet — add it from the label.' : 'Product ' + code + ' isn’t in the database yet — add it from the label.', [], 6000); return openCreate(meal, f && f.name || '', code); }
      openAdd(meal); A.pick = { food: f }; A.g = (f.u && f.u.serving) || 100; drawAmount();
    } catch (e) { toast('Lookup didn’t work (' + errMsg(e) + '). Check your connection and try again.'); }
  }

  /* ---------- create your own food (from a label) ---------- */
  function openCreate(meal, name, code) {
    openSheet(`<h3>Create a food<span class="grow"></span>${CLOSE}</h3>
      <p class="sub" style="margin:0 0 12px">Copy the numbers from the nutrition label — use the <b>per 100 g</b> column.</p>
      <div class="field"><label for="cf-name">Name</label><input class="inp" id="cf-name" value="${esc(name || '')}" autocomplete="off"></div>
      ${code ? `<p class="sub" style="margin:-6px 0 10px">Barcode ${esc(code)}</p>` : ''}
      <div class="grid2">${[['kcal', 'Calories (kcal)'], ['p', 'Protein (g)'], ['f', 'Fat (g)'], ['sf', 'of which saturates (g)'], ['c', 'Carbs (g)'], ['sug', 'of which sugars (g)'], ['fib', 'Fibre (g)'], ['salt', 'Salt (g)']].map(([k, l]) => `<div class="field"><label for="cf-${k}">${l}</label><input class="inp" id="cf-${k}" type="number" step="0.1" inputmode="decimal"></div>`).join('')}</div>
      <div class="field"><label for="cf-serv">One serving / piece (g) — optional</label><input class="inp" id="cf-serv" type="number" step="1" inputmode="decimal"></div>
      <button class="btn primary" style="width:100%" data-sa="cf-save">Save & add</button>`);
    $('#sheetBox').onclick = e => {
      if (e.target.closest('[data-sa=close]')) return closeSheet();
      if (!e.target.closest('[data-sa=cf-save]')) return;
      const v = k => parseFloat(($('#cf-' + k).value || '').replace(',', '.')) || 0, nm = ($('#cf-name').value || '').trim();
      if (!nm) return toast('Give it a name.');
      if (!v('kcal')) return toast('Add the calories per 100 g.');
      const n = Nut.zero(); Object.assign(n, { kcal: v('kcal'), p: v('p'), f: v('f'), sf: v('sf'), c: v('c'), sug: v('sug'), fib: v('fib'), na: v('salt') * 400 });
      const serv = v('serv');
      const f = Foods.save({ id: 'my:' + uid(), name: nm, cat: 'Other', n, u: serv ? { serving: serv } : {}, src: 'Custom', code: code || undefined });
      openAdd(meal); A.pick = { food: f }; A.g = serv || 100; drawAmount();
    };
  }

  /* ---------- recipe view & editor ---------- */
  const R = { scale: 1 };
  function openRecipe(id) {
    const r = Recipes.get(id); if (!r) return;
    R.scale = 1;
    openSheet(`<h3>${esc(r.name)}<span class="grow"></span>${CLOSE}</h3><div id="rv"></div>`);
    const draw = () => {
      const pp = Recipes.perPortion(r), serves = +r.serves || 1, portions = Math.round(serves * R.scale * 100) / 100;
      $('#rv').innerHTML = `${(r.imgs || []).length ? '<div class="thumbs" id="rv-imgs"></div>' : ''}<div class="sub" style="margin:-6px 0 10px">${serves} portion${serves > 1 ? 's' : ''} · per portion: <b>${Math.round(pp.kcal)} kcal</b> · P ${Math.round(pp.p)} g · F ${Math.round(pp.f)} g · C ${Math.round(pp.c)} g${r.stated && r.stated.kcal > 0 ? ' <span class="pill good">from the recipe</span>' : ''}${r.target && r.target.kcal > 0 ? ` <span class="pill">🎯 made for ${r.target.kcal} kcal · P ${r.target.p} g</span>` : ''}</div>
        <div class="lbl" style="margin-top:4px">Keep it in</div><div class="chips">${MEALS.map(([k, l, ic]) => `<button type="button" class="chip ${r.meal === k ? 'on' : ''}" data-rc="${k}" aria-pressed="${r.meal === k}">${ic} ${l}</button>`).join('')}</div>
        <p class="sub" style="margin:6px 0 0">Only for sorting your recipes — you can still eat it at any meal.</p>
        <div class="lbl">Make it — how many portions?</div><div class="chips">${[...new Set([1, 2, 3, 4, 5, 6, 7, serves])].sort((a, b) => a - b).map(x => `<button type="button" class="chip ${Math.abs(portions - x) < 0.01 ? 'on' : ''}" data-x="${x / serves}">${x}${x === serves ? ' (recipe)' : ''}</button>`).join('')}</div><div class="row" style="gap:8px;margin-top:8px"><label class="sub" for="rv-port">Or make</label><input class="inp" id="rv-port" type="number" min="1" step="1" inputmode="numeric" style="width:90px" value="${portions}"><span class="sub">portions</span></div>
        <div class="lbl">Ingredients ${R.scale !== 1 ? '<span class="sub" style="font-weight:500">for ' + portions + ' portions</span>' : ''}</div>
        <div class="card">${(r.ingr || []).map(i => { const f = i.fid && Foods.byId(i.fid), g = (i.g || 0) * R.scale; return `<div class="item"><div class="body"><div class="t">${esc(f ? f.name : (i.name || i.text))}</div><div class="m">${esc(i.text)}</div></div><div class="kc">${g ? Math.round(g * 10) / 10 + ' g' : '—'}${f && g ? '<small>' + esc(approxCount(f, g)) + '</small>' : ''}</div></div>`; }).join('') || '<div class="empty">No ingredients.</div>'}</div>
        ${(r.steps || []).length ? `<div class="lbl">Method</div><ol class="steps">${r.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}
        ${r.notes ? `<p class="sub">${esc(r.notes)}</p>` : ''}
        ${Keep.planHTML(r, portions, true)}
        <div class="card pad" style="margin-top:12px"><div class="lbl" style="margin-top:0">Per portion</div>${nutTable(pp)}</div>
        <div class="row wrap" style="gap:8px;margin-top:12px">
          <button class="btn primary" data-sa="rv-cook">👩‍🍳 Show me how — step by step</button>
          <button class="btn" data-sa="rv-grocery">🛒 Add to grocery list</button>
          <button class="btn" data-sa="rv-log">＋ Log 1 portion</button>
          <a class="btn" href="https://www.youtube.com/results?search_query=${encodeURIComponent(r.name + ' recipe')}" target="_blank" rel="noopener">▶ YouTube</a>
          ${r.src ? `<a class="btn" href="${esc(r.src)}" target="_blank" rel="noopener">${RecipeLink.isIG(r.src) ? '📸 Instagram post' : '🔗 Recipe page'}</a>` : ''}
          <button class="btn" data-sa="rv-fit">🎯 Fit to my target</button>
          <button class="btn" data-sa="rv-edit">✏️ Edit</button></div>
        <p class="sub disclaimer">Want an animated how-to video of this recipe? Send it to Claude in your chat.</p>`;
      if ((r.imgs || []).length) RecipeImg.get(r.imgs).then(im => { const el = $('#rv-imgs'); if (el && im.length) el.innerHTML = im.map((src, k) => `<button type="button" class="thumb md" data-img="${k}"><img src="${src}" alt="Recipe picture ${k + 1}"></button>`).join(''); });
    };
    draw();
    $('#sheetBox').onchange = e => { if (e.target.id === 'rv-port') { const v = parseFloat(e.target.value); if (v > 0) { R.scale = v / (+r.serves || 1); draw(); } } };
    $('#sheetBox').onclick = e => {
      if (e.target.closest('[data-sa=close]')) return closeSheet();
      const x = e.target.closest('[data-x]');
      if (x) { R.scale = +x.dataset.x; return draw(); }
      const im = e.target.closest('[data-img]'); if (im) { RecipeImg.get(r.imgs || []).then(L => { const k = +im.dataset.img; if (L[k]) viewPhoto(L[k], r.name, L.length > 1 ? (k + 1) + ' of ' + L.length : ''); }); return; }
      const rc = e.target.closest('[data-rc]');
      if (rc) { const k = rc.dataset.rc; if (k !== r.meal) { r.meal = k; Docs.patch('recipes', { [r.id]: { meal: k } }); toast('Moved to ' + MEALN[k]); } return draw(); }
      const a = e.target.closest('[data-sa]'); if (!a) return;
      if (a.dataset.sa === 'rv-cook') { closeSheet(); Cook.open(r.id, R.scale); return; }
      if (a.dataset.sa === 'rv-grocery') { const res = addRecipeToGrocery(r, R.scale); toast('Added ' + res.added + ' items to your grocery list' + (res.have.length ? ' — you already have ' + res.have.length + ' (' + res.have.slice(0, 3).map(x => x.replace(/\s*\(.*?\)/g, '')).join(', ') + (res.have.length > 3 ? '…' : '') + ')' : ''), [{ label: 'Open', fn: () => { closeSheet(); F.sub = 'grocery'; render(); } }]); }
      if (a.dataset.sa === 'rv-log') { openAdd(logMealOf(r) || guessMeal()); A.pick = { recipe: r }; A.port = 1; drawAmount(); }
      if (a.dataset.sa === 'rv-edit') openEditor(r.id);
      if (a.dataset.sa === 'rv-fit') openEditor(r.id, null, { fit: true });
    };
  }
  // a first guess at the group for a new recipe — she can change it in the recipe
  const mealGuess = n => /smoothie bowl|a[cç]a[ií] bowl/i.test(n) ? 'b' : /\b(shots?|juices?|smoothies?|shakes?|tea|latte|drinks?|lemonade|detox|tonic)\b/i.test(n) ? 'x' : /\b(oat|porridge|pancake|waffle|chia|granola|muffin|toast|omelet|omelette|egg|breakfast|overnight|yog(h)?urt bowl)/i.test(n) ? 'b' : /\b(snacks?|bites|bars?|balls?|nuts|almonds|dates|popcorn|crackers)\b/i.test(n) ? 's' : 'l';
  function openEditor(id, pre, opt) {
    const r0 = id ? Recipes.get(id) : null;
    const E = { id: r0 ? r0.id : null, name: r0 ? r0.name : '', serves: r0 ? r0.serves || 1 : 2, meal: r0 ? r0.meal || 'l' : 'l', ingr: r0 ? JSON.parse(JSON.stringify(r0.ingr || [])) : [], steps: r0 ? (r0.steps || []).slice() : [], notes: r0 ? r0.notes || '' : '', imgs: [], src: '', img: '', stated: r0 && r0.stated ? Object.assign({}, r0.stated) : null, statedCheck: false, raw: r0 ? r0.raw || '' : '', guess: false, sel: new Set(), hidden: new Set(), textMode: false, stEdit: null, mv: null, smv: null, target: r0 && r0.target && r0.target.kcal > 0 ? Object.assign({}, r0.target) : null };
    const row = l => { const p = Ingr.parse(l); if (!p) return null; const f = p.fid && Foods.byId(p.fid); return { text: p.text, name: p.name, q: p.q, unit: p.unit, fid: p.fid, g: p.g, n100: f ? f.n : null }; };
    if (pre) {
      Object.assign(E, { name: pre.name || '', serves: pre.serves || 2, steps: (pre.steps || []).slice(), notes: pre.notes || '', imgs: (pre.imgs || []).filter(Boolean), src: pre.src || '', img: pre.img || '', raw: pre.raw || '' });
      E.meal = mealGuess(E.name);
      for (const l of pre.lines || []) { const x = row(l); if (x) E.ingr.push(x); }
      const st = pre.stated;
      if (st && st.kcal > 0) {
        // the recipe gives calories per portion but not how many portions: work it out from its own calories
        if (st.per !== 'total' && !pre.serves) { const t0 = Recipes.total({ ingr: E.ingr }, true), miss = E.ingr.filter(i => !i.fid || !i.g).length, n = t0.kcal > 0 && !miss ? Math.round(t0.kcal / st.kcal) : 0; if (n >= 1 && n <= 40) { E.serves = n; E.guess = true; } }
        const mult = st.per === 'total' ? 1 : E.serves || 1;
        E.stated = {}; for (const k of ['kcal', 'p', 'c', 'f']) if (st[k] != null) E.stated[k] = Math.round(st[k] * mult * 10) / 10;
        E.statedCheck = !!st.check;
      }
    }
    const SV_HINT = 'The whole recipe is shared into this many portions. More portions means smaller portions, so each one has fewer calories — the total stays the same.';
    openSheet(`<h3>${r0 ? 'Edit recipe' : pre ? 'Check your recipe' : 'New recipe'}<span class="grow"></span>${CLOSE}</h3>
      ${pre ? `<div class="banner" style="margin:0 0 12px"><b>${pre.from === 'link' ? 'Read from the link' : pre.from === 'picture' ? 'Read from your picture' : 'Read from your text'}</b>Check each ingredient and its grams, and tap <span style="font-weight:700">Choose the food</span> for lines marked <span class="pill bad">?</span>. Something in the wrong place? Every ingredient and step can be <b style="display:inline;margin:0">moved</b> or removed, and lines the app didn’t use are under <b style="display:inline;margin:0">Text from ${pre.from === 'link' ? 'the post' : 'your picture'}</b> — tick them and choose Ingredients or Method.</div>${E.src ? `<p class="sub" style="margin:0 0 10px">Link kept with the recipe: <a href="${esc(E.src)}" target="_blank" rel="noopener">${esc(E.src.replace(/^https?:\/\/(www\.)?/, '').slice(0, 48))}</a></p>` : ''}` : ''}
      <div class="thumbs" id="re-thumbs"></div>
      <div class="field"><label for="re-name">Name</label><input class="inp" id="re-name" value="${esc(E.name)}" placeholder="e.g. Chicken & sweet potato bowl" autocomplete="off"></div>
      <div class="field"><label>Keep it in</label><div class="chips" id="re-meal"></div><p class="sub" style="margin:6px 0 0">Only for sorting — you can still eat it at any meal.</p></div>
      <div class="field"><label for="re-serves">How many portions?</label><input class="inp" id="re-serves" type="number" min="1" inputmode="numeric" value="${E.serves}" style="max-width:140px"></div>
      <p class="sub" id="re-sv-hint" style="margin:-6px 0 14px">${E.guess ? '<b>Worked out from the recipe’s own calories.</b> ' : ''}${SV_HINT}</p>
      <div class="field"><label>Ingredients</label><div id="re-ingr"></div><div id="re-fit"></div></div>
      <div class="field"><label for="re-paste" id="re-paste-l"></label><textarea class="inp" id="re-paste" rows="3"></textarea>
        <div class="row wrap" style="gap:8px;margin-top:8px"><button type="button" class="btn small" data-sa="re-parse">Add to the list ↓</button><label class="btn small" for="re-file">📷 Add from a screenshot</label></div>
        <input type="file" id="re-file" accept="image/*" multiple class="visually-hidden">
        <p class="sub" id="re-st" style="margin:6px 0 0">Recipe on two screens? Add the other screenshot here — ingredients and method are both read.</p></div>
      <div class="field"><div class="row" style="align-items:baseline;margin-bottom:6px"><label for="re-steps" style="margin:0">Method</label><span class="grow"></span><button type="button" class="linkbtn" data-sa="re-stext">Edit as text</button></div>
        <div id="re-method"></div><textarea class="inp" id="re-steps" rows="7" style="display:none" placeholder="One step per line"></textarea></div>
      <div id="re-orig"></div>
      <div class="field"><label for="re-notes">Notes (optional)</label><input class="inp" id="re-notes" value="${esc(E.notes)}" autocomplete="off"></div>
      <div class="card pad stated" id="re-stc">
        <div class="t">Calories from the recipe <span class="sub">· per portion</span></div>
        <p class="sub" style="margin:4px 0 10px">If WeRise, the post or the website gives calories, they’re filled in here and used <b>exactly as written</b>. Leave them empty and the app counts from the ingredients.</p>
        <div class="grid4">${[['kcal', 'Calories', 'kcal'], ['p', 'Protein', 'g'], ['c', 'Carbs', 'g'], ['f', 'Fat', 'g']].map(([k, l, u]) => `<div class="field"><label for="re-s${k}">${l}</label><input class="inp" id="re-s${k}" data-st="${k}" type="number" min="0" step="any" inputmode="decimal" placeholder="${u}"></div>`).join('')}</div>
        <p class="sub" id="re-stw" style="margin:6px 0 0"></p>
      </div>
      <div class="preview" id="re-prev"></div>
      <div class="row wrap" style="margin-top:12px;gap:8px">${r0 ? '<button class="btn danger" data-sa="re-del">Delete</button>' : ''}<span class="grow"></span>${r0 ? '' : '<button class="btn" data-sa="re-save" data-g="1">Save + grocery list</button>'}<button class="btn primary" data-sa="re-save">Save recipe</button></div>`);
    const fmt1 = v => String(Math.round(v * 10) / 10);
    const own = () => !!(E.stated && E.stated.kcal > 0);
    const drawMealChips = () => { $('#re-meal').innerHTML = MEALS.map(([k, l, ic]) => `<button type="button" class="chip ${E.meal === k ? 'on' : ''}" data-rm="${k}" aria-pressed="${E.meal === k}">${ic} ${l}</button>`).join(''); };
    const drawStated = () => {
      const s = Math.max(1, +E.serves || 1);
      for (const k of ['kcal', 'p', 'c', 'f']) { const el = $('#re-s' + k); if (el && document.activeElement !== el) el.value = E.stated && E.stated[k] != null && E.stated[k] !== '' ? fmt1(E.stated[k] / s) : ''; }
      const w = $('#re-stw'); if (w) w.innerHTML = E.statedCheck && own() ? '<span class="pill warn">check</span> One number in the picture was hard to read — compare these with the recipe and fix any that differ.' : own() ? 'Changing the number of portions shares the same total differently.' : '';
    };
    const drawPrev = () => {
      const t = Recipes.total(E), s = Math.max(1, +E.serves || 1), miss = E.ingr.filter(i => !i.fid || !i.g).length, R = v => Math.round(v).toLocaleString('en-US');
      $('#re-prev').innerHTML = E.ingr.length || own() ? `<span>🍲</span><span><b>${R(t.kcal / s)} kcal per portion</b> · P ${R(t.p / s)} · F ${R(t.f / s)} · C ${R(t.c / s)} g${own() ? ' <span class="pill good">from the recipe</span>' : ''}<br><span class="sub">Whole recipe ${R(t.kcal)} kcal ÷ ${s} portion${s > 1 ? 's' : ''} = ${R(t.kcal / s)} kcal each${miss ? ' · ' + miss + ' line' + (miss > 1 ? 's need' : ' needs') + ' a food or grams — or let 🎯 Fit to my target choose the grams' : ''}</span></span>` : '<span>🍲</span><span class="sub">Type or paste the ingredients and tap “Add to the list”. Each line gets matched to a food with its grams — you can fix any of them.</span>';
    };
    const norm = x => String(x || '').toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/[^a-z0-9\u0600-\u06ff]+/g, '');
    const cleanStep = x => String(x || '').replace(/^\s*(?:step\s*\d+\s*[:.)]?|\d{1,2}[.)])\s*/i, '').trim();
    const allLines = () => E.raw ? E.raw.replace(/\r/g, '').split('\n').map(l => RecipeText.clean(l)).filter(l => l && !/^(#\w+\s*)+$/.test(l) && /[a-z\u0600-\u06ff]/i.test(l) && !RecipeText.isJunk(l)) : [];
    const origLines = () => allLines().filter(l => !E.hidden.has(l));
    // already in the recipe: an ingredient, a step, the name, or the calories / time / tab line
    const used = l => {
      const t = l.replace(/^\s*\d{1,2}\s+(?=[A-Za-z])/, ''), n = norm(l), n2 = norm(t); if (n.length < 3) return true;
      if (/^(?:ingredients?|directions?|method|instructions?|steps?|how to make it)\s*[:\-–]?\s*$/i.test(l.replace(/^[^a-z]+/i, '')) || RecipeText.TABS.test(l.replace(/^[^a-z]+/i, '')) || /\bkc|\b(?:kcal|cals?|calories)\b/i.test(l) || l.length < 60 && /\b(?:prep|cook|total)\s*time\b|\bserves\s*\d|\bservings?\b|\bmins?\b|\bminutes\b/i.test(l)) return true;
      const nn = norm(E.name), nl = norm(l.replace(/(^|\s)\S(?=\s|$)/g, ' ')); if (nn && nl.length >= 4 && nn.includes(nl)) return true;
      const have = E.ingr.map(i => norm(i.text)).concat(E.steps.map(norm)).filter(x => x.length >= 3);
      const amtOnly = /^[\s•·\-–*]*[\d½⅓⅔¼¾⅛][\d\s\/.,½⅓⅔¼¾⅛]*\s*[a-z]{0,12}\.?\s*$/i.test(l);   // "45 ml" — joined to the food name above it
      return have.some(h => h === n || h === n2 || h.length >= 6 && (n.includes(h) || n2.includes(h)) || (n.length >= 6 || amtOnly) && h.includes(n) || n2.length >= 6 && h.includes(n2));
    };
    const qtyStart = l => /^[\s•·\-–*]*(?:\d|[½⅓⅔¼¾⅛])/.test(l) && !/^\s*\d{1,2}[.)]\s/.test(l) && !/\bkc|\b(?:kcal|cals?|calories|protein|carbs?|fats?|mins?|minutes|hrs?|hours|serves|servings?|portions?|prep|cook time)\b/i.test(l) && !/^\s*\d{1,2}:\d{2}/.test(l) && !/^\s*\d{1,2}\s+[a-z]+\s+[a-z]+\s+[a-z]+/.test(l);
    const drawOrig = () => {
      const el = $('#re-orig'); if (!el) return;
      const L = origLines(); if (!L.length) { el.innerHTML = ''; return; }
      const st = L.map((l, n) => ({ l, n, u: used(l) })), un = st.filter(x => !x.u), us = st.filter(x => x.u);
      for (const n of [...E.sel]) if (!un.some(x => x.n === n)) E.sel.delete(n);
      const src = E.src && RecipeLink.isIG(E.src) ? 'the post' : E.src ? 'the page' : 'your picture', k = E.sel.size, dis = k ? '' : ' disabled';
      el.innerHTML = `<div class="orig2"><div class="t">📄 Text from ${src}</div>
        ${un.length ? `<p class="sub" style="margin:4px 0 8px">${un.length} line${un.length > 1 ? 's aren’t' : ' isn’t'} in the recipe. Tick the ones you need, then choose where they go — and remove anything you don’t need.</p>
          <div class="olist">${un.map(x => `<label class="oline${qtyStart(x.l) ? ' miss' : ''}"><input type="checkbox" data-ol="${x.n}"${E.sel.has(x.n) ? ' checked' : ''}><span>${esc(x.l)}</span></label>`).join('')}</div>
          <div class="obar"><button type="button" class="btn small primary" data-sa="ol-ingr"${dis}>🥄 Add to ingredients</button><button type="button" class="btn small" data-sa="ol-step"${dis}>📝 Add to method</button><button type="button" class="btn small" data-sa="ol-rm"${dis}>🗑 Remove</button></div>
          <div class="row wrap" style="gap:16px;margin-top:8px"><button type="button" class="linkbtn" data-sa="ol-all">${k && k === un.length ? 'Untick all' : 'Tick all'}</button><button type="button" class="linkbtn" data-sa="ol-clean">Remove all these lines</button></div>`
        : `<p class="sub" style="margin:4px 0 0">Everything from ${src} is in the recipe.</p>`}
        ${us.length ? `<details class="oused"><summary>Lines already in the recipe (${us.length})</summary>${us.map(x => `<div class="oline used"><span>${esc(x.l)}</span><span class="sub">✓</span></div>`).join('')}</details>` : ''}</div>`;
    };
    // numbered buttons for moving a line: tap where it should go
    const moveRow = (len, n, key, act, cancel) => `<div class="mvrow"><span class="sub">${key === 'si' ? 'Move this step to:' : 'Move this ingredient to line:'}</span><div class="chips quick">${Array.from({ length: len }, (_, k) => `<button type="button" class="chip ${k === n ? 'on' : ''}" data-${key}="${n}" data-act="${act}" data-to="${k}" aria-label="${k === n ? 'Line ' + (k + 1) + ' (here now)' : 'Line ' + (k + 1)}">${k + 1}</button>`).join('')}<button type="button" class="linkbtn" data-${key}="${n}" data-act="${cancel}">Cancel</button></div></div>`;
    const drawSteps = () => {
      const el = $('#re-method'), ta = $('#re-steps'), tb = $('[data-sa="re-stext"]'); if (!el) return;
      if (E.textMode) { el.innerHTML = ''; ta.style.display = ''; tb.textContent = 'Done'; return; }
      ta.style.display = 'none'; tb.textContent = 'Edit as text'; ta.value = E.steps.join('\n');
      el.innerHTML = `${E.steps.length ? `<div class="card stlist">${E.steps.map((x, n) => `<div class="item stp"><span class="stn">${n + 1}</span><div class="body">${E.stEdit === n
        ? `<textarea class="inp" data-se="${n}" rows="3" aria-label="Step ${n + 1}">${esc(x)}</textarea><div class="row" style="gap:8px;margin-top:6px"><button type="button" class="btn small primary" data-si="${n}" data-act="sok">OK</button></div>`
        : `<div class="t st-t">${x ? esc(x) : '<span class="sub">(empty)</span>'}</div><div class="row wrap acts"><button type="button" class="linkbtn" data-si="${n}" data-act="sedit">Edit</button>${E.steps.length > 1 ? `<button type="button" class="linkbtn" data-si="${n}" data-act="smv">Move to step</button>` : ''}<button type="button" class="linkbtn" data-si="${n}" data-act="s2i">Move to ingredients</button></div>${E.smv === n ? moveRow(E.steps.length, n, 'si', 'smvto', 'smvx') : ''}`}</div><button type="button" class="icon-btn" data-si="${n}" data-act="srm" aria-label="Remove step">×</button></div>`).join('')}</div>` : '<p class="sub" style="margin:0 0 4px">No steps yet — optional.</p>'}
        <button type="button" class="btn small" data-sa="re-addstep" style="margin-top:8px">＋ Add a step</button>`;
    };
    // method lines → steps; a fragment that finishes the last step is joined to it ("…until soft and" + "caramelised.")
    const addStepLines = lines => {
      const L = lines.map(x => String(x).trim()).filter(Boolean); if (!L.length) return 0;
      L[0] = L[0].replace(/^\d{1,2}\s+(?=[a-z])/, '');
      const R = RecipeText.parse('Method:\n' + L.join('\n'));
      const st = (R.steps.length ? R.steps : L).map(cleanStep).filter(Boolean);
      const last = E.steps.length ? E.steps[E.steps.length - 1].trim() : '';
      if (st.length && last && !/[.!?)]$/.test(last) && /^[a-z(]/.test(st[0])) E.steps[E.steps.length - 1] = last + ' ' + st.shift();
      E.steps.push(...st);
      return L.length;
    };
    const drawIngr = () => {
      $('#re-ingr').innerHTML = `${E.ingr.length ? `<div class="card ingr">${E.ingr.map((i, n) => { const f = i.fid && Foods.byId(i.fid), kc = f && i.g ? Nut.scale(f.n, i.g).kcal : 0; return `<div class="item${E.mv === n ? ' mving' : ''}"><div class="body"><div class="t"><span class="inum">${n + 1}.</span> ${f ? esc(f.name) : '<span class="pill bad">?</span> ' + esc(i.name || i.text)}${f && f.src === 'Custom' && !(f.n && f.n.kcal) ? ' <span class="pill">your own · 0 kcal</span>' : ''}${/\(check the amount\)/.test(i.text) ? ' <span class="pill warn">check amount</span>' : ''}</div>${i.editing ? `<div class="row" style="gap:6px;margin:6px 0"><input class="inp" data-rt="${n}" value="${esc(i.text)}" aria-label="Ingredient line" autocomplete="off"><button type="button" class="btn small primary" data-ri="${n}" data-act="edit-ok">OK</button></div>` : `<div class="m" data-rk="${n}">${esc(i.text)}${kc ? ' · ' + Math.round(kc) + ' kcal' : ''}</div>`}</div><input class="inp gin" type="number" min="0" step="1" inputmode="decimal" data-rg="${n}" value="${i.g != null ? i.g : ''}" placeholder="g" aria-label="grams"><button type="button" class="icon-btn" data-ri="${n}" data-act="rm" aria-label="Remove">×</button><div class="ifoot"><div class="row wrap acts"><button type="button" class="linkbtn" data-ri="${n}" data-act="pick">${f ? 'Change food' : 'Choose the food'}</button>${i.editing ? '' : `<button type="button" class="linkbtn" data-ri="${n}" data-act="edit">Edit</button>${E.ingr.length > 1 ? `<button type="button" class="linkbtn" data-ri="${n}" data-act="mv">Move to line</button>` : ''}<button type="button" class="linkbtn" data-ri="${n}" data-act="i2s">Move to method</button>`}</div>${E.mv === n ? moveRow(E.ingr.length, n, 'ri', 'mvto', 'mvx') : ''}</div></div>`; }).join('')}</div>` : ''}
        <button type="button" class="btn small" data-sa="re-addfood" style="margin-top:8px">＋ Add an ingredient</button>`;
      const lab = $('#re-paste-l'), ta = $('#re-paste'); if (!ta) return;
      if (lab) lab.textContent = E.ingr.length ? 'Or type more ingredients — one per line' : 'Or type / paste ingredients — one per line';
      if (ta) ta.placeholder = E.ingr.length ? 'Type here, e.g. 1 cup mashed sweet potato' : 'Type here, e.g. 1 cup mashed sweet potato';
      drawPrev(); drawOrig(); drawFit();
    };
    // 🎯 choose calories, protein, carbs and fat for one portion — the app shares out the grams
    const drawFit = () => {
      const el = $('#re-fit'); if (!el) return;
      const t = E.target;
      el.innerHTML = E.ingr.length ? `<div class="fitcta"><div class="grow"><b>🎯 Fit to my calories &amp; protein</b><div class="sub">${t ? `Made for <b>${t.kcal} kcal</b> · P ${t.p} · C ${t.c} · F ${t.f} g per portion` : 'Choose calories, protein, carbs and fat for one portion — the app shares out the grams.'}</div></div><button type="button" class="btn small primary" data-sa="re-fit">${t ? 'Change' : 'Set my target'}</button></div>` : '';
    };
    const drawThumbs = () => { const el = $('#re-thumbs'); if (el) el.innerHTML = E.imgs.map(s => `<span class="thumb md"><img src="${s}" alt=""></span>`).join(''); };
    const readTyped = () => { const ta = $('#re-paste'); const lines = (ta.value || '').split(/\n+/).map(x => x.trim()).filter(Boolean); let n = 0; for (const l of lines) { const x = row(l); if (x) { E.ingr.push(x); n++; } } ta.value = ''; return n; };
    drawMealChips(); drawSteps(); drawIngr(); drawThumbs(); drawStated();
    if (opt && opt.fit) setTimeout(() => { const b = $('[data-sa="re-fit"]'); if (b) b.click(); }, 30);
    const box = $('#sheetBox');
    box.onchange = async e => {
      if (e.target.dataset && e.target.dataset.ol != null) { const n = +e.target.dataset.ol; if (e.target.checked) E.sel.add(n); else E.sel.delete(n); return drawOrig(); }
      if (e.target.id !== 're-file' || !e.target.files || !e.target.files.length) return;
      const files = [...e.target.files]; e.target.value = '';
      const st = $('#re-st'), say = t => { if (st) st.textContent = t; };
      say('Reading the picture…');
      try {
        const { text, imgs } = await Import.readFiles(files, m => say(m));
        const R = RecipeText.parse(text);
        if (!E.name.trim() && R.title) { E.name = R.title; $('#re-name').value = R.title; if (!r0) { E.meal = mealGuess(R.title); drawMealChips(); } }
        if (R.serves && !E.ingr.length) { E.serves = R.serves; $('#re-serves').value = R.serves; }
        const have = new Set(E.ingr.map(i => String(i.text).toLowerCase()));
        let ai = 0;
        for (const l of R.ingr) { if (have.has(l.toLowerCase())) continue; const x = row(l); if (!x) continue; E.ingr.push(x); ai++; }
        const seen = new Set(E.steps.map(x => x.trim().toLowerCase()));
        const add = R.steps.filter(x => !seen.has(x.toLowerCase()));
        if (add.length) { E.steps.push(...add); drawSteps(); }
        if (R.stated && R.stated.kcal > 0 && !own()) { const mult = R.stated.per === 'total' ? 1 : (R.serves || E.serves || 1); E.stated = {}; for (const k of ['kcal', 'p', 'c', 'f']) if (R.stated[k] != null) E.stated[k] = Math.round(R.stated[k] * mult * 10) / 10; E.statedCheck = !!R.stated.check; drawStated(); }
        E.raw = (E.raw ? E.raw + '\n' : '') + text;
        E.imgs.push(...imgs.filter(Boolean)); drawThumbs(); drawIngr();
        say(ai || add.length ? `Added ${ai} ingredient${ai === 1 ? '' : 's'} and ${add.length} step${add.length === 1 ? '' : 's'} from the picture. Check them below.` : 'I couldn’t find recipe text in that picture.');
      } catch (x) { say(x && x.message === 'reader-offline' ? 'The picture reader needs the internet the first time — connect and try again.' : 'The picture couldn’t be read: ' + errMsg(x)); }
    };
    box.oninput = e => {
      const t = e.target;
      if (t.id === 're-name') E.name = t.value;
      else if (t.id === 're-serves') { E.serves = Math.max(1, parseInt(t.value, 10) || 1); E.guess = false; const h = $('#re-sv-hint'); if (h) h.textContent = SV_HINT; drawPrev(); drawStated(); }
      else if (t.id === 're-steps') { E.steps = t.value.split('\n'); }
      else if (t.dataset.se != null) { E.steps[+t.dataset.se] = t.value; }
      else if (t.id === 're-notes') E.notes = t.value;
      else if (t.dataset.st) { const k = t.dataset.st, v = parseFloat(t.value), s = Math.max(1, +E.serves || 1); if (!E.stated) E.stated = {}; if (isNaN(v)) delete E.stated[k]; else E.stated[k] = v * s; E.statedCheck = false; drawPrev(); const w = $('#re-stw'); if (w) w.textContent = own() ? 'Changing the number of portions shares the same total differently.' : ''; }
      else if (t.dataset.rg != null) {
        // update this line's calories in place — redrawing the list would move the cursor while typing
        const n = +t.dataset.rg, i = E.ingr[n]; i.g = parseFloat(String(t.value).replace(',', '.')) || 0;
        const f = i.fid && Foods.byId(i.fid), kc = f && i.g ? Nut.scale(f.n, i.g).kcal : 0, m = $(`[data-rk="${n}"]`);
        if (m) m.textContent = i.text + (kc ? ' · ' + Math.round(kc) + ' kcal' : '');
        drawPrev();
      }
    };
    box.onfocusout = e => { if (e.target.id === 're-steps' || e.target.dataset && e.target.dataset.se != null) drawOrig(); if (e.target.dataset && e.target.dataset.st) drawStated(); };
    box.onkeydown = e => { if (e.key === 'Enter' && e.target.dataset && e.target.dataset.rt != null) { e.preventDefault(); const b = $(`[data-ri="${e.target.dataset.rt}"][data-act="edit-ok"]`); if (b) b.click(); } };
    box.onclick = e => {
      if (e.target.closest('[data-sa=close]')) return closeSheet();
      const m = e.target.closest('[data-rm]'); if (m) { E.meal = m.dataset.rm; return drawMealChips(); }
      const si = e.target.closest('[data-si]');
      if (si) {
        const n = +si.dataset.si, act = si.dataset.act;
        if (act === 'srm') { E.steps.splice(n, 1); E.stEdit = null; E.smv = null; drawSteps(); return drawOrig(); }
        if (act === 'sedit') { E.stEdit = n; drawSteps(); const el = $(`[data-se="${n}"]`); if (el) { el.focus(); try { el.setSelectionRange(el.value.length, el.value.length); } catch (_) { } } return; }
        if (act === 'sok') { const el = $(`[data-se="${n}"]`); const v = cleanStep(el ? el.value : E.steps[n]); if (v) E.steps[n] = v; else E.steps.splice(n, 1); E.stEdit = null; drawSteps(); return drawOrig(); }
        if (act === 'sup' && n > 0) { [E.steps[n - 1], E.steps[n]] = [E.steps[n], E.steps[n - 1]]; E.stEdit = null; return drawSteps(); }
        if (act === 'smv') { E.smv = E.smv === n ? null : n; E.stEdit = null; return drawSteps(); }
        if (act === 'smvx') { E.smv = null; return drawSteps(); }
        if (act === 'smvto') { const to = +si.dataset.to; E.smv = null; if (to !== n) { const [x] = E.steps.splice(n, 1); E.steps.splice(to, 0, x); toast('Moved to step ' + (to + 1)); } return drawSteps(); }
        if (act === 's2i') { const txt = E.steps[n]; E.steps.splice(n, 1); const x = row(txt); if (x) E.ingr.push(x); E.stEdit = null; drawSteps(); drawIngr(); toast('Moved to ingredients'); return; }
      }
      const ri = e.target.closest('[data-ri]');
      if (ri) {
        const n = +ri.dataset.ri;
        if (ri.dataset.act === 'mv') { E.mv = E.mv === n ? null : n; E.ingr.forEach(i => delete i.editing); return drawIngr(); }
        if (ri.dataset.act === 'mvx') { E.mv = null; return drawIngr(); }
        if (ri.dataset.act === 'mvto') { const to = +ri.dataset.to; E.mv = null; if (to !== n) { const [x] = E.ingr.splice(n, 1); E.ingr.splice(to, 0, x); toast('Moved to line ' + (to + 1)); } return drawIngr(); }
        E.mv = null;
        if (ri.dataset.act === 'rm') { E.ingr.splice(n, 1); return drawIngr(); }
        if (ri.dataset.act === 'i2s') { const txt = String(E.ingr[n].text || '').replace(/\s*\(check the amount\)/, ''); E.ingr.splice(n, 1); addStepLines([txt]); drawSteps(); drawIngr(); toast('Moved to the method'); return; }
        if (ri.dataset.act === 'edit') { E.ingr.forEach(i => delete i.editing); E.ingr[n].editing = true; drawIngr(); const el = $(`[data-rt="${n}"]`); if (el) { el.focus(); try { el.setSelectionRange(el.value.length, el.value.length); } catch (_) { } } return; }
        if (ri.dataset.act === 'edit-ok') { const el = $(`[data-rt="${n}"]`), txt = el ? el.value.trim() : ''; const x = txt && row(txt); if (x) { if (!x.fid && E.ingr[n].fid) { x.fid = E.ingr[n].fid; x.n100 = E.ingr[n].n100; const f = Foods.byId(x.fid); if (f) x.g = Math.round(Ingr.grams(f, x.q, x.unit) || E.ingr[n].g || 100); } E.ingr[n] = x; } else delete E.ingr[n].editing; return drawIngr(); }
        if (ri.dataset.act === 'pick') { pickFood(E.ingr[n].name || '', f => { E.ingr[n].fid = f.id; E.ingr[n].n100 = f.n; if (!E.ingr[n].g) E.ingr[n].g = Math.round(Ingr.grams(f, E.ingr[n].q, E.ingr[n].unit) || (f.u && f.u.piece) || 100); drawIngr(); const el = $(`[data-rg="${n}"]`); if (el) { el.focus(); el.select(); } }); return; }
      }
      const a = e.target.closest('[data-sa]'); if (!a) return;
      if (a.dataset.sa === 're-parse') { readTyped(); return drawIngr(); }
      if (a.dataset.sa === 're-fit') {
        readTyped();
        if (!E.ingr.length) { drawIngr(); return toast('Add the ingredients first.'); }
        E.ingr.forEach(i => delete i.editing); E.mv = null;
        Fit.open({
          ingr: E.ingr, serves: E.serves, target: E.target, stated: own(), changed: drawIngr,
          onApply: res => {
            const s = Math.max(1, +E.serves || 1), tot = g => { const v = g * s; return v >= 10 ? Math.round(v) : Math.round(v * 10) / 10; };
            const line = (f, g) => fmt1(g) + ' g ' + String(f.name).replace(/\s*\(.*?\)/g, '').replace(/,.*$/, '');
            for (const [idx, g] of res.set) {
              const i = E.ingr[idx], f = i && i.fid && Foods.byId(i.fid); if (!f) continue;
              const ng = tot(g); if (i.g == null || Math.abs(ng - i.g) > Math.max(1, i.g * 0.02)) { i.g = ng; i.text = line(f, ng); }
            }
            for (const idx of res.remove.slice().sort((x, y) => y - x)) E.ingr.splice(idx, 1);
            for (const x of res.add) E.ingr.push({ text: line(x.f, tot(x.g)), name: x.f.name, q: null, unit: null, fid: x.f.id, g: tot(x.g), n100: x.f.n });
            E.target = res.target;
            const had = own(); if (had) { E.stated = null; E.statedCheck = false; drawStated(); }
            drawIngr();
            const T = res.totals;
            toast(`Grams set: ${Math.round(T.kcal)} kcal · P ${Math.round(T.p)} g per portion${had ? ' — calories now counted from the ingredients' : ''}`);
          }
        });
        return;
      }
      if (a.dataset.sa === 're-stext') { if (E.textMode) E.steps = $('#re-steps').value.split(/\n+/).map(cleanStep).filter(Boolean); E.textMode = !E.textMode; E.stEdit = null; drawSteps(); if (E.textMode) $('#re-steps').focus(); else drawOrig(); return; }
      if (a.dataset.sa === 're-addstep') { E.steps.push(''); E.stEdit = E.steps.length - 1; drawSteps(); const el = $(`[data-se="${E.stEdit}"]`); if (el) el.focus(); return; }
      if (/^ol-/.test(a.dataset.sa)) {
        const L = origLines(), un = L.map((l, n) => ({ l, n })).filter(x => !used(x.l)), picked = un.filter(x => E.sel.has(x.n)).map(x => x.l);
        if (a.dataset.sa === 'ol-all') { if (E.sel.size === un.length) E.sel.clear(); else un.forEach(x => E.sel.add(x.n)); return drawOrig(); }
        if (a.dataset.sa === 'ol-clean') { un.forEach(x => E.hidden.add(x.l)); E.sel.clear(); toast('Removed ' + un.length + ' line' + (un.length > 1 ? 's' : '')); return drawOrig(); }
        if (!picked.length) return;
        if (a.dataset.sa === 'ol-rm') { picked.forEach(l => E.hidden.add(l)); E.sel.clear(); return drawOrig(); }
        if (a.dataset.sa === 'ol-ingr') {
          const R = RecipeText.parse('Ingredients:\n' + picked.join('\n')), items = R.ingr.length ? R.ingr : picked;
          let k = 0; for (const l of items) { const x = row(RecipeText.clean(l)); if (x) { E.ingr.push(x); k++; } }
          E.sel.clear(); drawIngr(); toast('Added ' + k + ' ingredient' + (k === 1 ? '' : 's')); return;
        }
        if (a.dataset.sa === 'ol-step') { const before = E.steps.length; addStepLines(picked); E.sel.clear(); drawSteps(); drawOrig(); const k = E.steps.length - before; toast(k > 0 ? 'Added ' + k + ' step' + (k === 1 ? '' : 's') : 'Added to the last step'); return; }
      }
      if (a.dataset.sa === 're-addfood') {
        pickFood('', f => { const g = Math.round((f.u && (f.u.piece || f.u.serving)) || 100); E.ingr.push({ text: f.name, name: f.name, q: null, unit: null, fid: f.id, g, n100: f.n }); drawIngr(); const el = $(`[data-rg="${E.ingr.length - 1}"]`); if (el) { el.focus(); el.select(); } });
        return;
      }
      if (a.dataset.sa === 're-del') { const imgs = (r0 && r0.imgs) || []; Recipes.remove(E.id); if (imgs.length) RecipeImg.remove(imgs); closeSheet(); toast('Recipe deleted'); return; }
      if (a.dataset.sa === 're-save') {
        readTyped();   // anything typed in the box but not added yet
        if (E.textMode) E.steps = $('#re-steps').value.split(/\n+/);
        if (!E.name.trim()) return toast('Give the recipe a name.');
        if (!E.ingr.length) { drawIngr(); return toast('Add at least one ingredient.'); }
        for (const i of E.ingr) { delete i.editing; const f = i.fid && Foods.byId(i.fid); if (f) i.n100 = f.n; }
        const rid = E.id || 'r' + uid(), rec = { id: rid, name: E.name.trim(), serves: E.serves, meal: E.meal, ingr: E.ingr, steps: E.steps.map(cleanStep).filter(Boolean), notes: E.notes.trim() };
        rec.stated = own() ? Object.fromEntries(['kcal', 'p', 'c', 'f'].map(k => [k, E.stated[k] != null && isFinite(E.stated[k]) ? Math.round(E.stated[k] * 10) / 10 : null])) : null;
        rec.raw = E.raw ? origLines().join('\n').slice(0, 8000) || null : null;
        rec.target = E.target || null;
        if (E.src) rec.src = E.src;
        if (E.img && !RecipeLink.isIG(E.src)) rec.img = E.img;
        const old = (r0 && r0.imgs) || [];
        if (E.imgs.length) rec.imgs = old.concat(E.imgs.map((_, k) => 'rimg:' + rid + ':' + (old.length + k)));
        const nid = Recipes.save(rec);
        E.imgs.forEach((d, k) => RecipeImg.save('rimg:' + rid + ':' + (old.length + k), d).catch(() => toast('The picture couldn’t be saved to your account — check your connection.')));
        const r = Recipes.get(nid);
        if (a.dataset.g) { addRecipeToGrocery(r, 1); toast('Saved and added ' + (r.ingr || []).length + ' items to your grocery list', [{ label: 'Open', fn: () => { closeSheet(); F.sub = 'grocery'; render(); } }]); }
        closeSheet(); F.sub = 'recipes'; render(); openRecipe(nid);
      }
    };
  }

  // small search box on top of the current sheet, for choosing a food
  function pickFood(q0, cb) {
    const v = document.createElement('div');
    v.className = 'viewer picker';
    v.innerHTML = `<div class="vbox"><div class="row"><b>Choose the food</b><span class="grow"></span><button class="icon-btn" data-pk="x" aria-label="Close">×</button></div>
      <input class="inp" id="pk-q" placeholder="Type a food name" autocomplete="off" value="${esc(q0)}" style="margin:10px 0"><div id="pk-res" class="reslist"></div>
      <button class="btn small" data-pk="online" style="margin-top:8px">🔎 Search online</button></div>`;
    document.body.appendChild(v);
    let online = [];
    const draw = () => {
      const q = $('#pk-q', v).value.trim(), L = (q ? Foods.search(q) : Foods.all().filter(isMine)).slice(0, 15).concat(online);
      // your own ingredient is always offered, so nothing has to be found online first
      const own = `<button type="button" class="res own" data-pk="own"><span class="t">＋ ${q ? 'Add “' + esc(q) + '” as my own ingredient' : 'Add my own ingredient'}</span><span class="m">You type the grams · calories are optional</span></button>`;
      $('#pk-res', v).innerHTML = (q && !L.length ? '<p class="sub" style="margin:0 0 4px">Not in the app’s list — add it as your own, or try “Search online”.</p>' : '') + (q ? '' : own) + L.map(f => `<button type="button" class="res" data-pf="${esc(f.id)}"><span class="t">${esc(f.name)}</span><span class="m">${Math.round(f.n.kcal || 0)} kcal / 100 g${f.src ? ' · ' + esc(f.src === 'Custom' ? 'your own' : f.src.replace(/ #?\d+$/, '')) : ''}</span></button>`).join('') + (q ? own : '');
    };
    // a simple form for an ingredient the app doesn't know: a name, and calories per 100 g if she has them
    const ownForm = () => {
      const q = $('#pk-q', v).value.trim(), box = $('.vbox', v);
      box.innerHTML = `<div class="row"><b>Your own ingredient</b><span class="grow"></span><button class="icon-btn" data-pk="x" aria-label="Close">×</button></div>
        <div class="field" style="margin-top:10px"><label for="pk-on">Name</label><input class="inp" id="pk-on" value="${esc(q)}" placeholder="e.g. Liquid egg white" autocomplete="off"></div>
        <p class="sub" style="margin:0 0 8px">Per 100 g — <b>optional</b>. Copy them from the packet if you have it. Left empty, it counts as 0 kcal (a recipe with its own calories from WeRise or the post still uses those).</p>
        <div class="grid4">${[['kcal', 'Calories'], ['p', 'Protein'], ['c', 'Carbs'], ['f', 'Fat']].map(([k, l]) => `<div class="field"><label for="pk-${k}">${l}</label><input class="inp" id="pk-${k}" type="number" min="0" step="any" inputmode="decimal"></div>`).join('')}</div>
        <div class="row" style="gap:8px;margin-top:12px"><button class="btn" data-pk="back">‹ Back</button><span class="grow"></span><button class="btn primary" data-pk="own-save">Add ingredient</button></div>`;
      const el = $('#pk-on', v); el.focus(); try { el.setSelectionRange(el.value.length, el.value.length); } catch (_) { }
    };
    draw();
    $('#pk-q', v).oninput = () => { online = []; draw(); };
    $('#pk-q', v).focus();
    const top = v.innerHTML;
    v.onclick = async e => {
      if (e.target === v || e.target.closest('[data-pk=x]')) return v.remove();
      if (e.target.closest('[data-pk=own]')) return ownForm();
      if (e.target.closest('[data-pk=back]')) { const q = ($('#pk-on', v) || {}).value || ''; v.innerHTML = top; $('#pk-q', v).value = q; $('#pk-q', v).oninput = () => { online = []; draw(); }; draw(); return; }
      if (e.target.closest('[data-pk=own-save]')) {
        const nm = ($('#pk-on', v).value || '').trim(); if (!nm) return toast('Type the ingredient’s name.');
        const num = k => { const x = parseFloat(($('#pk-' + k, v).value || '').replace(',', '.')); return isFinite(x) && x > 0 ? x : 0; };
        const n = Nut.zero(); Object.assign(n, { kcal: num('kcal'), p: num('p'), c: num('c'), f: num('f') });
        const f = Foods.save({ id: 'my:' + uid(), name: nm.charAt(0).toUpperCase() + nm.slice(1), cat: 'Other', n, u: {}, src: 'Custom' });
        v.remove(); cb(f); return;
      }
      if (e.target.closest('[data-pk=online]')) {
        const q = $('#pk-q', v).value.trim(); if (!q) return;
        $('#pk-res', v).innerHTML = '<p class="sub">Searching…</p>';
        const [u, o] = await Promise.allSettled([Foods.usda(q), Foods.off(q)]);
        online = [].concat(u.status === 'fulfilled' ? u.value : [], o.status === 'fulfilled' ? o.value.slice(0, 8) : []);
        return draw();
      }
      const b = e.target.closest('[data-pf]'); if (!b) return;
      let f = Foods.byId(b.dataset.pf) || online.find(x => x.id === b.dataset.pf);
      if (f && /^(usda|off):/.test(f.id) && !Foods.custom().some(x => x.id === f.id)) Foods.save(Object.assign({}, f, { saved: Date.now() }));
      v.remove(); if (f) cb(f);
    };
  }

  /* ---------- targets ---------- */
  function openTargets() {
    const c = FoodCfg.get();
    openSheet(`<h3>Daily target<span class="grow"></span>${CLOSE}</h3>
      <div class="field"><label for="tg-kcal">Calories per day</label><input class="inp big" id="tg-kcal" type="number" min="800" max="5000" inputmode="numeric" value="${c.kcal}"></div>
      <div class="grid2"><div class="field"><label for="tg-p">Protein %</label><input class="inp" id="tg-p" type="number" min="5" max="70" value="${c.split[0]}"></div><div class="field"><label for="tg-f">Fat %</label><input class="inp" id="tg-f" type="number" min="5" max="70" value="${c.split[1]}"></div></div>
      <div class="field"><label for="tg-c">Carbs %</label><input class="inp" id="tg-c" type="number" min="5" max="80" value="${c.split[2]}"></div>
      <p class="sub" id="tg-sum"></p>
      <div class="field"><label for="tg-key">USDA key (optional, free)</label><input class="inp" id="tg-key" value="${esc(c.fdcKey || '')}" placeholder="Paste your free key from fdc.nal.usda.gov" autocomplete="off"><span class="sub">Lets online search use the full USDA database any time. Without it, a shared key allows only a few searches an hour.</span></div>
      <button class="btn primary" style="width:100%" data-sa="tg-save">Save</button>`);
    const sum = () => { const s = ['p', 'f', 'c'].reduce((t, k) => t + (+$('#tg-' + k).value || 0), 0); $('#tg-sum').textContent = 'Protein + fat + carbs = ' + s + '%' + (s !== 100 ? ' — should add up to 100%' : ' ✓'); return s; };
    sum();
    $('#sheetBox').oninput = sum;
    $('#sheetBox').onclick = e => {
      if (e.target.closest('[data-sa=close]')) return closeSheet();
      if (!e.target.closest('[data-sa=tg-save]')) return;
      if (sum() !== 100) return toast('Protein, fat and carbs need to add up to 100%.');
      Docs.set('food-settings', Object.assign(c, { kcal: Math.max(800, +$('#tg-kcal').value || 1230), split: ['p', 'f', 'c'].map(k => +$('#tg-' + k).value), fdcKey: ($('#tg-key').value || '').trim() }));
      closeSheet(); toast('Target saved');
    };
  }
  function openAllNut() {
    const T = Log.totals(day());
    openSheet(`<h3>All nutrients · ${esc(niceDay(day()))}<span class="grow"></span>${CLOSE}</h3>
      <div class="card">${NUT.map(([k, l, u, t, kind]) => `<div class="item"><div class="body"><div class="t">${l}</div>${t ? bar(T[k], t, kind === 'limit' ? 'limit' : '') : ''}</div><div class="kc">${Nut.fmt(k, T[k])} ${u}${t ? '<small>' + (kind === 'limit' ? 'limit ' : 'of ') + Nut.fmt(k, t) + '</small>' : ''}</div></div>`).join('')}</div>`);
    $('#sheetBox').onclick = e => { if (e.target.closest('[data-sa=close]')) closeSheet(); };
  }
  function openPlanPick(k) {
    // the matching group comes first, then every other recipe — any recipe can go in any meal (breakfast for dinner is fine)
    const L = Recipes.all().sort((a, b) => a.name.localeCompare(b.name)), inPlan = new Set(planGet()[k] || []);
    const top = k === 's' ? ['s', 'x'] : [k], slot = { b: 'breakfast', l: 'lunch', d: 'dinner', s: 'snacks & drinks' }[k] || 'this meal';
    const btn = r => { const pp = Recipes.perPortion(r); return `<button type="button" class="res" data-pr="${r.id}"><span class="t">${esc(r.name)}${inPlan.has(r.id) ? ' <span class="pill good">in your plan</span>' : ''}</span><span class="m">${Math.round(pp.kcal)} kcal · ${Math.round(pp.p)} g protein per portion</span></button>`; };
    openSheet(`<h3>Choose a recipe for ${esc(slot)}<span class="grow"></span>${CLOSE}</h3>
      ${L.length ? `<p class="sub" style="margin:-4px 0 6px">Any recipe can go here${L.some(r => top.includes(recipeCat(r))) ? ` — your ${esc(slot)} recipes are first, everything else is below` : ', like breakfast for dinner'}.</p>` + groupRecipes(L, top).map(([c, xs]) => `<div class="lbl">${CAT_TITLE[c]}</div><div class="reslist">${xs.map(btn).join('')}</div>`).join('') : '<p class="sub">No recipes yet — add one in Recipes first.</p>'}
      <button class="btn" style="width:100%;margin-top:10px" data-sa="pp-new">＋ New recipe</button>`);
    $('#sheetBox').onclick = e => {
      if (e.target.closest('[data-sa=close]')) return closeSheet();
      if (e.target.closest('[data-sa=pp-new]')) return openEditor(null);
      const b = e.target.closest('[data-pr]'); if (!b) return;
      const P = planGet(); if (!P[k].includes(b.dataset.pr)) P[k].push(b.dataset.pr);
      Docs.set('plan', P); closeSheet();
    };
  }
  function logPlan() {
    const d = day(), tp = todaysPlan(d), have = new Set(Log.entries(d).map(e => e.rid).filter(Boolean));
    let n = 0; const outs = [];
    for (const [m, id] of [['b', tp.b], ['l', tp.l], ['d', tp.d]].concat(tp.s.map(id => { const r = Recipes.get(id); return [r && r.meal === 'x' ? 'x' : 's', id]; }))) {
      const r = id && Recipes.get(id); if (!r || have.has(id)) continue;
      const e = { m, nm: r.name, rid: r.id, port: 1, amt: '1 portion', n: Recipes.perPortion(r) }, res = Stock.forLog(e, r); if (res.stk) e.stk = res.stk; outs.push(...res.outs);
      Log.add(d, e); n++;
    }
    Stock.alertOut(outs, n ? 'Logged ' + n + ' planned item' + (n > 1 ? 's' : '') + ' — edit any that you changed' : (planGet().b.length ? 'Your plan for today is already logged' : 'No plan yet — set it up in Food → Plan'));
  }
  function prep() {
    const days = Math.max(1, Math.min(14, parseInt(($('#f-prepdays') || {}).value, 10) || 7));
    const count = {};
    for (let i = 0; i < days; i++) {
      const tp = todaysPlan(addDays(todayKey(), i + (new Date().getDay() === 6 ? 1 : 0)));
      for (const id of [tp.b, tp.l, tp.d].concat(tp.s)) if (id) count[id] = (count[id] || 0) + 1;
    }
    let items = 0;
    for (const [id, portions] of Object.entries(count)) { const r = Recipes.get(id); if (!r) continue; addRecipeToGrocery(r, portions / Math.max(1, +r.serves || 1)); items += (r.ingr || []).length; }
    if (!items) return toast('Choose your breakfasts, lunches and dinners first.');
    F.sub = 'grocery'; render(); toast('Grocery list ready for ' + days + ' days');
  }
  async function handle(a, el) {
    if (a === 'f-sub') { F.sub = el.dataset.s; render(); window.scrollTo(0, 0); return true; }
    if (a === 'f-day') { const d = addDays(day(), +el.dataset.n); if (d <= todayKey()) { F.day = d === todayKey() ? null : d; Docs.load([Log.path(d)]); } render(); return true; }
    if (a === 'f-add') { openAdd(el.dataset.m); return true; }
    if (a === 'f-edit') { const e = Log.entries(day()).find(x => x.id === el.dataset.id); if (e) openAdd(e.m, e); return true; }
    if (a === 'f-scan') { openScan(guessMeal()); return true; }
    if (a === 'f-logplan') { logPlan(); return true; }
    if (a === 'f-daymeal') { DayMeal.open(); return true; }
    if (a === 'f-allnut') { openAllNut(); return true; }
    if (a === 'f-targets') { openTargets(); return true; }
    if (a === 'f-rnew') { openEditor(null); return true; }
    if (a === 'f-rlink') { Import.openLink(); return true; }
    if (a === 'f-cook') { Cook.open(el.dataset.id); return true; }
    if (a === 'f-recipe') { openRecipe(el.dataset.id); return true; }
    if (a === 'f-rcat') { F.rcat = el.dataset.c; render(); return true; }
    if (a === 'f-plan-pick') { openPlanPick(el.dataset.k); return true; }
    if (a === 'f-plan-rm') { const P = planGet(); P[el.dataset.k] = P[el.dataset.k].filter(x => x !== el.dataset.id); Docs.set('plan', P); return true; }
    if (a === 'f-prep') { prep(); return true; }
    if (a === 'f-gtick') { const x = Grocery.items().find(i => i.id === el.dataset.id); if (x) { const c = Object.assign({}, x, { done: !x.done }); delete c.id; Grocery.set(x.id, c); if (c.done) Stock.add(x.fid, x.g || 0, 'bought', x.name); else if (x.fid && x.g) Stock.use(x.fid, x.g, 'unticked'); } return true; }
    if (a === 'f-gview') { F.gview = el.dataset.v; render(); return true; }
    if (a === 'f-prepweek') { Prep.open(); return true; }
    if (/^k-/.test(a)) return Stock.handle(a, el);
    if (a === 'f-grm') { Grocery.remove(el.dataset.id); return true; }
    if (a === 'f-gaddbtn') { const v = ($('#f-gadd').value || '').trim(); if (!v) return true; const f = Foods.search(v)[0]; Grocery.add({ name: v, aisle: f && Foods.norm(f.name).includes(Foods.norm(v).split(' ')[0]) ? CAT_AISLE[f.cat] || 'other' : 'other' }); return true; }
    if (a === 'f-gclear') { for (const x of Grocery.items().filter(i => i.done)) Grocery.remove(x.id); return true; }
    if (a === 'f-gcopy') {
      const L = Grocery.items().filter(x => !x.done), txt = AISLES.map(([k, l]) => { const xs = L.filter(x => (x.aisle || 'other') === k); return xs.length ? l + ':\n' + xs.map(x => '• ' + x.name + (x.g ? ' — ' + Math.round(x.g) + ' g' : '')).join('\n') : ''; }).filter(Boolean).join('\n\n');
      try { if (navigator.share) await navigator.share({ title: 'Grocery list', text: txt }); else { await navigator.clipboard.writeText(txt); toast('Copied'); } } catch (_) { try { await navigator.clipboard.writeText(txt); toast('Copied'); } catch (__) { } }
      return true;
    }
    return false;
  }
  function summary() {
    const d = todayKey(), T = Log.totals(d), tg = FoodCfg.targets();
    return { kcal: T.kcal, target: tg.kcal, p: T.p, pT: tg.p, n: Log.entries(d).length };
  }
  function pickRecipe(id) { const r = Recipes.get(id); if (!r || !$('#fa-body')) return; A.pick = { recipe: r }; A.port = 1; drawAmount(); }
  return { html, handle, summary, openAdd, openEditor, openRecipe, pickRecipe, todaysPlan, pickFood, planGet, F };
})();
