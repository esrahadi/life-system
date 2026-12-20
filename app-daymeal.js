/* Routine Reminder — "Today in 1 or 2 meals": on days you only eat once or twice, build the whole day's food
   so it reaches your calories with plenty of protein — either a high-protein bowl made from your "what to eat"
   list, or one of your own recipes made bigger. Shows the grams for the whole day and for each meal. */
'use strict';

const DayMeal = (() => {
  /* ---------- the bowl: groups of foods from your list ---------- */
  const G = {
    protein: ['chicken_raw', 'salmon', 'steak', 'beef_ground90', 'lentils', 'edamame'],
    carb: ['sweet_potato', 'potato', 'sourdough'],
    leafy: ['spinach', 'kale'],
    veg: ['broccoli', 'red_pepper', 'zucchini', 'mushrooms', 'beetroot', 'carrot', 'cauliflower', 'tomato', 'cucumber'],
    fat: ['avocado', 'pumpkin_seeds', 'almonds', 'hemp', 'cashews'],
    fruit: ['mixed_berries', 'kiwi', 'papaya', 'blueberries', 'strawberries', 'orange', 'mango', 'watermelon']
  };
  const ICON = { protein: '🍗', carb: '🍠', leafy: '🥬', veg: '🥦', fat: '🥑', fruit: '🍓' };
  const FICON = { chicken_raw: '🍗', salmon: '🐟', steak: '🥩', beef_ground90: '🥩', lentils: '🫘', lentils_dry: '🫘', edamame: '🫛', eggs: '🥚', egg: '🥚', tuna: '🐟', shrimp: '🍤',
    sweet_potato: '🍠', sweet_potato_cooked: '🍠', potato: '🥔', sourdough: '🍞', oats: '🌾', rice: '🍚', quinoa: '🌾',
    spinach: '🥬', kale: '🥬', broccoli: '🥦', cauliflower: '🥦', red_pepper: '🫑', zucchini: '🥒', cucumber: '🥒', mushrooms: '🍄', beetroot: '🫜', carrot: '🥕', tomato: '🍅', onion: '🧅', garlic: '🧄',
    avocado: '🥑', almonds: '🌰', cashews: '🥜', pumpkin_seeds: '🌰', hemp: '🌱', chia: '🌱', olive_oil: '🫒',
    mixed_berries: '🫐', blueberries: '🫐', strawberries: '🍓', kiwi: '🥝', papaya: '🍈', orange: '🍊', mango: '🥭', watermelon: '🍉', banana: '🍌', lemon_juice: '🍋', lime: '🍋',
    greek_yogurt_0: '🥣', yogurt_plain_skim: '🥣', milk: '🥛', salt: '🧂' };
  const icon = p => FICON[p.fid] || ICON[p.role] || (p.role === 'yogurt' ? '🥣' : p.role === 'oil' ? '🫒' : p.role === 'chia' ? '🌱' : '•');
  const LABEL = { protein: 'Protein', carb: 'Carbs', leafy: 'Greens', veg: 'Vegetable', fat: 'Healthy fat', fruit: 'Fruit' };
  const SHORT = { chicken_raw: 'Chicken', salmon: 'Salmon', steak: 'Steak', beef_ground90: 'Beef', lentils: 'Lentil', edamame: 'Edamame', sweet_potato: 'sweet potato', potato: 'potato', sourdough: 'sourdough', mixed_berries: 'berry', kiwi: 'kiwi', papaya: 'papaya', blueberries: 'blueberry', strawberries: 'strawberry', orange: 'orange', mango: 'mango', watermelon: 'watermelon' };
  // limits per day (grams); fixed amounts for greens, veg, fruit, chia and cooking oil
  const RANGE = { protein: [80, 450], carb: [0, 450], fat: [0, 160], yogurt: [0, 350] };
  const FIXED = { leafy: { spinach: 60, kale: 50 }, veg: 130, fruit: 120, chia: 10, oil: 5 };
  const FAT_MAX = { avocado: 160, pumpkin_seeds: 40, almonds: 40, hemp: 40, cashews: 40 };
  const avail = k => G[k].filter(id => { const f = Foods.byId(id); return f && isMine(f) && !avoidHits(f.name, f.tags).length; });

  /* ---------- targets ---------- */
  function drinksKcal() {
    const P = Docs.get('plan', {}) || {}; let k = 0;
    for (const id of P.s || []) { const r = Recipes.get(id); if (r && r.meal === 'x') k += Recipes.perPortion(r).kcal; }
    return k;
  }
  function targets(withDrinks) {
    const c = FoodCfg.get(), dk = withDrinks ? Math.round(drinksKcal()) : 0, K = Math.max(500, c.kcal - dk);
    return { K, P: K * c.split[0] / 400, F: K * c.split[1] / 900, C: K * c.split[2] / 400, dk, day: c.kcal };
  }
  // p.adj: the recipe gave its own calories/macros, so its ingredients are counted to match them
  const total = parts => { const t = Nut.zero(); for (const p of parts) { const f = p.f || Foods.byId(p.fid); if (f && p.g) { const x = Nut.scale(f.n, p.g); if (p.adj) for (const k in p.adj) x[k] *= p.adj[k]; Nut.add(t, x); } } return t; };
  // how far a set of grams is from the day's targets
  function cost(t, T, w) {
    const r = (a, b) => (a - b) / b;
    return (w.k || 6) * r(t.kcal, T.K) ** 2 + (w.p || 6) * Math.min(0, r(t.p, T.P)) ** 2 + 0.6 * r(t.p, T.P) ** 2 + (w.c != null ? w.c : 1) * r(t.c, T.C) ** 2 + (w.f != null ? w.f : 1) * r(t.f, T.F) ** 2;
  }
  // nudge the free amounts up and down until the day fits best
  function tune(parts, T, w) {
    const free = parts.filter(p => p.free);
    let best = cost(total(parts), T, w);
    for (const step of [40, 20, 10, 5, 2]) {
      for (let guard = 0; guard < 200; guard++) {
        let moved = false;
        for (const p of free) {
          const st = (p.step || 1) * step;
          for (const d of [st, -st]) {
            const g0 = p.g, g1 = Math.min(p.max, Math.max(p.min, g0 + d));
            if (g1 === g0) continue;
            p.g = g1; const c = cost(total(parts), T, w);
            if (c < best - 1e-9) { best = c; moved = true; } else p.g = g0;
          }
        }
        if (!moved) break;
      }
    }
    return parts;
  }
  const nice = (f, g) => {
    if (!g) return 0;
    const u = f.u || {};
    if (f.id === 'egg' && u.piece) return Math.max(u.piece, Math.round(g / u.piece) * u.piece);
    if (f.id === 'cooking_spray') return Math.round(g * 4) / 4;
    if (g < 20) return Math.max(1, Math.round(g));
    return Math.round(g / 5) * 5;
  };

  /* ---------- make one for me ---------- */
  function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function pickSet(seed, lock) {
    const r = rng(seed), pick = k => { const L = avail(k); return L.length ? L[Math.floor(r() * L.length)] : null; };
    const S = { protein: pick('protein'), carb: pick('carb'), leafy: pick('leafy'), veg: pick('veg'), fat: pick('fat'), fruit: pick('fruit') };
    Object.assign(S, lock || {});
    if (S.protein === 'lentils' && !(lock && lock.carb)) S.carb = null;   // lentils are already the carbs
    return S;
  }
  function buildBowl(S, T) {
    const P = id => Foods.byId(id), parts = [];
    const add = (role, id, g, free, min, max, step) => { const f = P(id); if (f) parts.push({ role, fid: id, f, g, free: !!free, min: min || 0, max: max || g, step: step || 1 }); };
    if (S.protein) add('protein', S.protein, 180, true, RANGE.protein[0], ['lentils', 'edamame'].includes(S.protein) ? 600 : RANGE.protein[1]);
    if (S.carb) add('carb', S.carb, 150, true, RANGE.carb[0], RANGE.carb[1]);
    if (S.leafy) add('leafy', S.leafy, FIXED.leafy[S.leafy] || 60);
    if (S.veg) add('veg', S.veg, FIXED.veg);
    if (S.fat) add('fat', S.fat, S.fat === 'avocado' ? 80 : 20, true, S.fat === 'avocado' ? 40 : 10, FAT_MAX[S.fat] || 40, S.fat === 'avocado' ? 1 : 0.5);
    if (P('olive_oil')) add('oil', 'olive_oil', FIXED.oil);
    if (P('greek_yogurt_0')) add('yogurt', 'greek_yogurt_0', 150, true, RANGE.yogurt[0], ['lentils', 'edamame'].includes(S.protein) ? 450 : RANGE.yogurt[1]);
    if (S.fruit) add('fruit', S.fruit, FIXED.fruit);
    if (P('chia')) add('chia', 'chia', FIXED.chia);
    tune(parts, T, {});
    for (const p of parts) p.g = nice(p.f, p.g);
    return parts.filter(p => p.g > 0);
  }
  function bowlName(S) {
    const veg = S.veg ? Foods.byId(S.veg).name.replace(/\s*\(.*\)/, '').toLowerCase() : '';
    const main = (SHORT[S.protein] || 'Protein') + (S.carb ? ', ' + (SHORT[S.carb] || S.carb) : '') + (veg ? ' & ' + veg : '') + ' bowl';
    return main + (S.fruit ? ' + ' + (SHORT[S.fruit] || 'fruit') + ' yogurt' : '');
  }
  function bowlSteps(S, parts) {
    const g = role => { const p = parts.find(x => x.role === role); return p ? p.g : 0; };
    const st = [];
    const P = {
      chicken_raw: 'Season the chicken with salt, pepper and a pinch of cayenne. Cook it in a hot pan with the olive oil for 6–7 minutes on each side until cooked through, then slice.',
      salmon: 'Season the salmon and bake it at 200 °C for 12–15 minutes (or air-fry 10 minutes).',
      steak: 'Season the steak and sear it in a very hot pan with the olive oil, 3–4 minutes on each side. Rest it for 5 minutes, then slice.',
      beef_ground90: 'Brown the beef in a hot pan with the olive oil for 8–10 minutes, breaking it up. Season with salt, pepper and cumin.',
      lentils: 'Warm the cooked lentils in a pan with the olive oil, a pinch of salt and cumin for 3–4 minutes.',
      edamame: 'Boil the edamame for 3 minutes, drain and season with a pinch of salt.'
    };
    const C = {
      sweet_potato: 'Cube the sweet potato and roast it at 200 °C for 25–30 minutes (or microwave for 6–8 minutes).',
      potato: 'Cube the potato and boil it for 12–15 minutes until soft (or roast at 200 °C for 30 minutes).',
      sourdough: 'Toast the sourdough.'
    };
    if (S.carb && C[S.carb]) st.push(C[S.carb]);
    if (S.protein && P[S.protein]) st.push(P[S.protein]);
    const vn = S.veg && Foods.byId(S.veg).name.replace(/\s*\(.*\)/, '').toLowerCase();
    if (S.veg) st.push(['broccoli', 'cauliflower', 'carrot'].includes(S.veg) ? `Steam the ${vn} for 4–5 minutes.` : ['tomato', 'cucumber'].includes(S.veg) ? `Chop the ${vn}.` : S.veg === 'beetroot' ? 'Cube the beetroot and roast it with the potatoes for 25–30 minutes (or use ready-cooked beetroot).' : `Slice the ${vn} and cook it in the same pan for 4–5 minutes.`);
    if (S.leafy) st.push(S.leafy === 'kale' ? 'Massage the kale with a squeeze of lemon and a pinch of salt.' : 'Wilt the spinach in the hot pan for 1 minute.');
    const fn = S.fat && Foods.byId(S.fat).name.replace(/\s*\(.*\)/, '').toLowerCase();
    st.push(`Put everything in a bowl — or in 2 boxes if you’re eating 2 meals — and top with the ${fn || 'seeds'}.`);
    if (g('yogurt')) st.push(`For the side: mix the Greek yogurt with the ${S.fruit ? Foods.byId(S.fruit).name.toLowerCase() : 'fruit'} and the chia seeds. Eat it after your meal.`);
    return st;
  }

  /* ---------- one of your recipes, made bigger ---------- */
  function scaleRecipe(r, T, boost) {
    const base = (r.ingr || []).filter(i => i.g && (i.fid || i.n100)).map(i => ({ fid: i.fid, f: Foods.byId(i.fid) || { id: i.fid || 'x', name: i.name || i.text, n: i.n100, u: {} }, g0: i.g, text: i.text }));
    const per = Recipes.total(r);
    let s = per.kcal > 0 ? T.K / per.kcal : 1;
    const raw = Recipes.total(r, true), adj = {};
    if (r.stated && r.stated.kcal > 0) for (const k of ['kcal', 'p', 'c', 'f']) if (r.stated[k] != null && raw[k] > 0) adj[k] = r.stated[k] / raw[k];
    const parts = base.map(b => Object.assign({ role: 'recipe', fid: b.fid, f: b.f, g: b.g0 * s, text: b.text }, Object.keys(adj).length ? { adj } : {}));
    let y = null, ymax = 400;
    const inRecipe = () => parts.filter(p => p.role === 'recipe' && p.fid === 'greek_yogurt_0').reduce((a, p) => a + p.g, 0);
    if (boost && Foods.byId('greek_yogurt_0')) { y = { role: 'yogurt', fid: 'greek_yogurt_0', f: Foods.byId('greek_yogurt_0'), g: 0, free: true, min: 0, max: 400, step: 1 }; parts.push(y); }
    // tune the size (one number for the whole recipe) and the yogurt
    const w = { k: 30, p: 4, c: 0.15, f: 0.15 };
    const apply = sc => { s = sc; parts.forEach((p, k) => { if (p.role === 'recipe') p.g = base[k].g0 * s; }); };
    let best = cost(total(parts), T, w);
    for (const step of [0.4, 0.2, 0.1, 0.05, 0.02]) {
      for (let guard = 0; guard < 200; guard++) {
        let moved = false;
        for (const d of [step, -step]) { const s0 = s, s1 = Math.max(0.2, Math.min(6, s0 + d)); apply(s1); const c = cost(total(parts), T, w); if (c < best - 1e-9) { best = c; moved = true; } else apply(s0); }
        if (y) for (const d of [step * 100, -step * 100]) { ymax = Math.max(0, 450 - inRecipe()); const g0 = y.g, g1 = Math.max(0, Math.min(Math.min(400, ymax), g0 + d)); if (g1 === g0) continue; y.g = g1; const c = cost(total(parts), T, w); if (c < best - 1e-9) { best = c; moved = true; } else y.g = g0; }
        if (!moved) break;
      }
    }
    if (y && y.g > Math.max(0, 450 - inRecipe())) y.g = Math.max(0, 450 - inRecipe());
    // the extra yogurt joins the recipe's own yogurt
    const own = y && parts.find(p => p.role === 'recipe' && p.fid === 'greek_yogurt_0');
    if (own && y.g) { own.g += y.g; own.boost = y.g; y.g = 0; }
    for (const p of parts) p.g = nice(p.f, p.g);
    return { parts: parts.filter(p => p.g > 0), scale: Math.round(s * 100) / 100 };
  }

  /* ---------- screen ---------- */
  const ST = { meals: 1, mode: 'make', seed: 1, lock: {}, drinks: true, rid: null, boost: true, logAs: { 1: ['l'], 2: ['b', 'l'] } };
  let RES = null;
  function compute() {
    const T = targets(ST.drinks);
    if (ST.mode === 'make') {
      const S = pickSet(ST.seed, ST.lock);
      const parts = buildBowl(S, T);
      RES = { T, S, parts, name: bowlName(S), steps: bowlSteps(S, parts), src: null };
    } else {
      const r = ST.rid && Recipes.get(ST.rid);
      if (!r) { RES = { T, parts: [], name: '', steps: [], src: null }; return; }
      const autoBoost = Recipes.total(r).p / Math.max(1, Recipes.total(r).kcal) < T.P / T.K * 0.85;
      const { parts, scale } = scaleRecipe(r, T, ST.boost && autoBoost);
      RES = { T, parts, name: r.name, steps: r.steps || [], src: r, scale, boosted: ST.boost && autoBoost };
    }
    RES.t = total(RES.parts);
  }
  const fmtG = g => g >= 1000 ? (Math.round(g / 100) / 10) + ' kg' : (g < 10 ? Math.round(g * 10) / 10 : Math.round(g)) + ' g';
  function ingrRows() {
    const two = ST.meals === 2;
    return RES.parts.map(p => {
      const f = p.f, cnt = approxCount(f, p.g), cnt2 = two ? approxCount(f, p.g / 2) : '';
      return `<tr><td>${icon(p)} ${esc(f.name)}${p.role === 'yogurt' && ST.mode === 'recipes' ? ' <span class="pill good">protein boost</span>' : p.boost ? ' <span class="pill good">+' + Math.round(p.boost) + ' g for protein</span>' : ''}</td><td class="num">${fmtG(p.g)}${cnt ? '<small>' + esc(cnt) + '</small>' : ''}</td>${two ? `<td class="num">${fmtG(p.g / 2)}${cnt2 ? '<small>' + esc(cnt2) + '</small>' : ''}</td>` : ''}</tr>`;
    }).join('');
  }
  function nutCard() {
    const t = RES.t, T = RES.T, pct = (v, x) => Math.max(0, Math.min(100, v / x * 100));
    const row = (l, v, x, u) => `<div><div class="mt"><span>${l}</span><b>${Math.round(v)}<small> / ${Math.round(x)} ${u}</small></b></div><div class="nbar ${l === 'Calories' ? 'main' : ''}"><i style="width:${pct(v, x).toFixed(0)}%"></i></div></div>`;
    const micro = ['fib', 'fe', 'ca', 'b12', 'vc', 'fol', 'mg', 'k', 'vd'].map(k => { const [, l, u, d] = NUTI[k], p = Math.round((t[k] || 0) / d * 100); return `<div class="mi ${p >= 100 ? 'full' : ''}"><div class="mt"><span>${l}</span><b>${p}%</b></div><div class="nbar"><i style="width:${Math.min(100, p)}%"></i></div></div>`; }).join('');
    const tips = [];
    if (t.p < T.P * 0.85) tips.push(ST.mode === 'recipes' && !ST.boost ? 'Protein is low — turn on the protein boost.' : ST.mode === 'recipes' ? 'Protein is a little low for this recipe — add 2 eggs or a piece of chicken on the side, or pick a recipe with more protein.' : 'Protein is a little low — try another idea or a different protein.');
    if ((t.fe || 0) < 18 * 0.5) tips.push('Iron is low today — red meat, lentils, spinach and pumpkin seeds help; have vitamin C (kiwi, pepper, lemon) with them.');
    if ((t.ca || 0) < 1000 * 0.5) tips.push('Calcium is low — a glass of milk or more Greek yogurt helps.');
    return `<div class="card pad"><div class="macros dmmac" style="margin-top:0">${row('Calories', t.kcal, T.K, 'kcal')}${row('Protein', t.p, T.P, 'g')}${row('Carbs', t.c, T.C, 'g')}${row('Fat', t.f, T.F, 'g')}</div>
      <div class="lbl" style="margin-top:12px">Vitamins & minerals for the day <span class="sub" style="font-weight:500">(% of what you need)</span></div><div class="micro">${micro}</div>
      ${tips.length ? `<div class="coach" style="margin-top:12px">${tips.map(x => `<p><span>💡</span><span>${esc(x)}</span></p>`).join('')}</div>` : ''}</div>`;
  }
  function html() {
    if (!RES) compute();
    const T = RES.T, two = ST.meals === 2;
    const recs = Recipes.all().filter(r => r.meal !== 'x' && r.meal !== 's' && (r.ingr || []).length).sort((a, b) => a.name.localeCompare(b.name));
    const pick = ST.mode === 'make'
      ? `<div class="row" style="gap:8px;margin:2px 0 10px"><b class="grow dmname">${esc(RES.name)}</b><button class="btn small" data-sa="dm-shuffle">🔄 Another idea</button></div>
         <div class="chips">${['protein', 'carb', 'veg', 'leafy', 'fat', 'fruit'].filter(k => RES.S[k]).map(k => `<button type="button" class="chip" data-swap="${k}" title="Change the ${LABEL[k].toLowerCase()}">${icon({ fid: RES.S[k], role: k })} ${esc(Foods.byId(RES.S[k]).name.replace(/\s*\(.*\)/, ''))} ⇄</button>`).join('')}</div>
         <p class="sub" style="margin:6px 0 0">Tap a food to swap it for another from your list. Weights are raw (before cooking), except where it says cooked.</p>`
      : `<div class="field"><label for="dm-rec">Which recipe?</label><select class="inp" id="dm-rec"><option value="">Choose one of your recipes…</option>${recs.map(r => `<option value="${r.id}" ${r.id === ST.rid ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select></div>
         ${RES.src ? `<p class="sub" style="margin:0 0 8px">Make <b>${RES.scale}×</b> the recipe (${(+RES.src.serves || 1) * RES.scale > 0 ? 'about ' + Math.round((+RES.src.serves || 1) * RES.scale * 10) / 10 + ' of its portions' : ''}).</p>
         <label class="toggle"><input type="checkbox" id="dm-boost" ${ST.boost ? 'checked' : ''}><span class="txt">Protein boost<small>If the recipe is low in protein, add Greek yogurt on the side and make the recipe a little smaller so calories stay the same.</small></span></label>` : ''}`;
    return `<h3>Today in 1 or 2 meals<span class="grow"></span>${CLOSE}</h3>
      <div class="segtabs two"><button type="button" class="${ST.meals === 1 ? 'on' : ''}" data-meals="1">1 meal</button><button type="button" class="${two ? 'on' : ''}" data-meals="2">2 meals</button></div>
      <div class="segtabs two"><button type="button" class="${ST.mode === 'make' ? 'on' : ''}" data-mode="make">Make one for me</button><button type="button" class="${ST.mode === 'recipes' ? 'on' : ''}" data-mode="recipes">From my recipes</button></div>
      <div class="banner" style="margin:0 0 12px"><b>Food for today: ${T.K.toLocaleString('en')} kcal</b>${T.dk ? `Your ${T.day.toLocaleString('en')} kcal target, minus ${T.dk} kcal for your daily drinks.` : `Your daily target.`} Protein goal about ${Math.round(T.P)} g.</div>
      <label class="toggle" style="margin-top:-4px"><input type="checkbox" id="dm-drinks" ${ST.drinks ? 'checked' : ''}><span class="txt">Leave room for my daily drinks<small>The detox drinks in your plan (${Math.round(drinksKcal())} kcal)</small></span></label>
      ${pick}
      ${RES.parts.length ? `
      <div class="lbl">${two ? 'Ingredients — for the day, and for each meal' : 'Ingredients for the day'}</div>
      <table class="dmtab"><thead><tr><th></th><th class="num">${two ? 'Whole day' : 'Amount'}</th>${two ? '<th class="num">Each meal</th>' : ''}</tr></thead><tbody>${ingrRows()}</tbody></table>
      <div class="dmeat">${two ? `🍽️🍽️ <b>Eat it as 2 meals:</b> make everything, then split it into 2 equal plates (or boxes) — each plate is the “Each meal” column, about <b>${Math.round(RES.t.kcal / 2)} kcal and ${Math.round(RES.t.p / 2)} g protein</b>.` : `🍽️ <b>Eat it as 1 meal:</b> everything above on one plate — about <b>${Math.round(RES.t.kcal)} kcal and ${Math.round(RES.t.p)} g protein</b>. Want to split it? Tap <b>2 meals</b> above.`}</div>
      ${nutCard()}
      ${RES.steps.length ? `<div class="lbl">How to make it</div><ol class="steps">${RES.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}
      <div class="lbl">Log it as</div>
      <div class="chips" id="dm-logas">${MEALS.filter(m => m[0] !== 'x' && m[0] !== 's').map(([k, l]) => `<button type="button" class="chip ${ST.logAs[ST.meals].includes(k) ? 'on' : ''}" data-logas="${k}">${l}</button>`).join('')}</div>
      <div class="row wrap" style="gap:8px;margin-top:12px">
        <button class="btn primary" data-sa="dm-log">＋ Log ${two ? 'both meals' : 'it'}</button>
        <button class="btn" data-sa="dm-grocery">🛒 Grocery list</button>
        <button class="btn" data-sa="dm-save">💾 Save as a recipe</button>
        <button class="btn" data-sa="dm-cook">👩‍🍳 Show me how</button></div>` : (ST.mode === 'recipes' ? '<p class="sub">Choose a recipe and I’ll size it for your whole day.</p>' : '<p class="sub">Your “what to eat” list needs at least one protein food (chicken, salmon, steak, beef, lentils or edamame). Add one in 📅 Routine → What to eat.</p>')}`;
  }
  function draw() { const box = $('#sheetBox'); if (!box) return; const y = box.scrollTop; box.innerHTML = html(); box.scrollTop = y; }
  function asRecipe() {
    return { name: RES.name + (ST.mode === 'make' ? '' : ' — sized for the day'), serves: ST.meals, meal: ST.meals === 1 ? 'l' : 'l',
      ingr: RES.parts.map(p => ({ text: fmtG(p.g) + ' ' + p.f.name, name: p.f.name, fid: p.f.id, g: Math.round(p.g * 10) / 10, n100: p.f.n })),
      steps: RES.steps.slice(), notes: `Made for a ${ST.meals}-meal day: about ${Math.round(RES.t.kcal)} kcal and ${Math.round(RES.t.p)} g protein in total.`,
      stated: RES.parts.some(p => p.adj) ? { kcal: Math.round(RES.t.kcal), p: Math.round(RES.t.p), c: Math.round(RES.t.c), f: Math.round(RES.t.f) } : null };
  }
  let savedId = null;
  function save() { if (savedId && Recipes.get(savedId)) return savedId; savedId = Recipes.save(asRecipe()); return savedId; }
  function open() {
    RES = null; savedId = null;
    openSheet('');
    const box = $('#sheetBox');
    draw();
    box.onchange = e => {
      if (e.target.id === 'dm-drinks') { ST.drinks = e.target.checked; RES = null; compute(); draw(); }
      if (e.target.id === 'dm-rec') { ST.rid = e.target.value || null; RES = null; savedId = null; compute(); draw(); }
      if (e.target.id === 'dm-boost') { ST.boost = e.target.checked; RES = null; savedId = null; compute(); draw(); }
    };
    box.onclick = e => {
      if (e.target.closest('[data-sa=close]')) return closeSheet();
      const m = e.target.closest('[data-meals]'); if (m) { ST.meals = +m.dataset.meals; savedId = null; return draw(); }
      const md = e.target.closest('[data-mode]'); if (md) { ST.mode = md.dataset.mode; RES = null; savedId = null; compute(); return draw(); }
      const sw = e.target.closest('[data-swap]');
      if (sw) { const k = sw.dataset.swap, L = avail(k), cur = RES.S[k], nx = L[(L.indexOf(cur) + 1) % L.length]; ST.lock = Object.assign({}, RES.S, { [k]: nx }); RES = null; savedId = null; compute(); return draw(); }
      const la = e.target.closest('[data-logas]');
      if (la) { const k = la.dataset.logas, cur = ST.logAs[ST.meals]; ST.logAs[ST.meals] = cur.includes(k) ? cur.filter(x => x !== k) : cur.concat(k).slice(-ST.meals); return draw(); }
      const a = e.target.closest('[data-sa]'); if (!a) return;
      if (a.dataset.sa === 'dm-shuffle') { ST.seed++; ST.lock = {}; RES = null; savedId = null; compute(); return draw(); }
      if (a.dataset.sa === 'dm-log') {
        const as = ST.logAs[ST.meals].slice(0, ST.meals); while (as.length < ST.meals) as.push(['l', 'd', 'b'].find(x => !as.includes(x)));
        const per = {}; for (const k of NUTK) per[k] = (RES.t[k] || 0) / ST.meals;
        const d = todayKey();
        // take the food out of the kitchen; each logged meal remembers its share, to put back if it's deleted
        const used = [], outs = [];
        for (const p of RES.parts) if (p.fid && p.g > 0 && Stock.get(p.fid)) { used.push([p.fid, Math.round(p.g * 10) / 10]); if (Stock.use(p.fid, p.g, RES.name)) outs.push(p.fid); }
        as.forEach((m, i) => Log.add(d, Object.assign({ m, nm: RES.name + (ST.meals === 2 ? ` (meal ${i + 1} of 2)` : ''), amt: ST.meals === 2 ? 'half of the day’s amount' : 'the day’s amount', n: per }, used.length ? { stk: { used: used.map(([f, g]) => [f, Math.round(g / ST.meals * 10) / 10]) } } : {})));
        Stock.alertOut(outs);
        closeSheet(); Food.F.sub = 'today'; Food.F.day = null; render();
        toast(ST.meals === 2 ? 'Logged 2 meals · ' + Math.round(RES.t.kcal) + ' kcal' : 'Logged · ' + Math.round(RES.t.kcal) + ' kcal');
        return;
      }
      if (a.dataset.sa === 'dm-grocery') { addRecipeToGrocery(asRecipe(), 1); toast('Added ' + RES.parts.length + ' items to your grocery list'); return; }
      if (a.dataset.sa === 'dm-save') { save(); toast('Saved to your recipes as “' + RES.name + '”'); return; }
      if (a.dataset.sa === 'dm-cook') { const id = save(); closeSheet(); Cook.open(id, 1); return; }
    };
  }
  return { open, compute, targets, buildBowl, pickSet, scaleRecipe, total, avail, ST, get res() { return RES; } };
})();
