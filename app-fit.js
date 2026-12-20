/* 🎯 Fit a recipe to what you want in ONE portion: calories, protein, carbs and fat.
   The app shares the grams out between the ingredients — as close to your numbers as it can, while keeping
   every ingredient at an amount that makes sense on one plate. If something is missing (often protein),
   it suggests a food to add or a bigger portion. Any line can be changed by hand (grams or calories);
   changed lines are kept 🔒 and "Re-balance the rest" shares out what's left. */
'use strict';
const Fit = (() => {
  const MAC = ['kcal', 'p', 'c', 'f'];
  const LAB = { kcal: 'Calories', p: 'Protein', c: 'Carbs', f: 'Fat' };
  const per = (f, k) => (+(f && f.n && f.n[k]) || 0) / 100;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const words = f => String(f.name + ' ' + (f.alias || '')).toLowerCase();
  const R = v => Math.round(+v || 0);
  // grams shown and saved: 5 g steps above 50 g, whole grams above 10 g, half grams below
  const round = g => g >= 50 ? Math.round(g / 5) * 5 : g >= 10 ? Math.round(g) : Math.round(g * 2) / 2;
  const fmtG = g => String(Math.round((+g || 0) * 10) / 10);

  /* Sensible grams for ONE portion: [lowest, usual, highest].
     null = keep it as written (spices, salt, water, anything with almost no calories). */
  function role(f) {
    const n = f.n || {}, kc = +n.kcal || 0, cat = f.cat || 'Other', s = words(f);
    if (cat === 'Drinks' && /\bmilk\b/.test(s)) return [50, 240, 400];   // almond milk in a pudding or oats
    if (cat === 'Spices' || cat === 'Drinks' && kc < 25 || kc < 5) return null;
    if (cat === 'Oils & fats' || /\b(oil|butter|ghee)\b/.test(s) && kc > 600) return [0, 5, 15];
    if (cat === 'Meat & fish') return [60, 120, 250];
    if (cat === 'Dairy & eggs') {
      if (/egg white/.test(s)) return [30, 100, 250];
      if (/\beggs?\b/.test(s)) return [50, 100, 200];
      if (/chees|labneh|halloumi|feta|parmesan/.test(s)) return [10, 30, 70];
      if (/\bmilk\b/.test(s) && kc < 100) return [50, 200, 350];
      return [50, 150, 300];
    }
    if (cat === 'Nuts & seeds') return [5, 15, 40];
    if (cat === 'Legumes') return kc > 250 ? [15, 40, 90] : [40, 120, 250];
    if (cat === 'Bread & grains') return kc > 300 ? [15, 40, 90] : kc > 180 ? [25, 50, 120] : [40, 130, 250];
    if (cat === 'Vegetables') {
      if (/garlic/.test(s)) return [2, 6, 15];
      if (/ginger|parsley|coriander|cilantro|herb|mint|basil|dill/.test(s)) return [2, 8, 30];
      if (/onion|shallot/.test(s)) return [10, 40, 100];
      if (/sauerkraut|kimchi|pickle/.test(s)) return [15, 40, 100];
      if ((+n.c || 0) >= 12) return [50, 120, 300];   // starchy: potato, sweet potato, corn
      return [20, 80, 200];
    }
    if (cat === 'Fruit') {
      if (/avocado/.test(s)) return [20, 50, 100];
      if (/lemon|lime/.test(s)) return [5, 10, 30];
      if (kc > 200) return [8, 24, 50];               // dates, dried fruit
      return [30, 100, 200];
    }
    if (cat === 'Sweets') return [0, 10, 30];
    if (cat === 'Drinks') return [50, 200, 350];
    return kc > 300 ? [0, 10, 30] : [0, 30, 120];
  }

  /* The grams that come closest to the target. Calories and protein count most; each ingredient is kept
     between its lowest and highest amount and as near its usual amount as the target allows.
     Locked lines, spices and lines taken out don't move. */
  function solve(items, target) {
    const rows = MAC.filter(k => +target[k] > 0);
    const W = { kcal: 4, p: 3, c: 1.2, f: 1.2 }, FLOOR = { kcal: 60, p: 6, c: 8, f: 4 }, LAM = 0.01;
    const sc = {}; for (const k of rows) sc[k] = W[k] / Math.pow(Math.max(+target[k], FLOOR[k]), 2);
    const free = items.map(it => !!(it.f && !it.out && !it.fixed && it.lock == null));
    const x = items.map((it, i) => !it.f || it.out ? 0 : it.fixed ? it.g0 || 0 : it.lock != null ? +it.lock : clamp(it.typ, it.lo, it.hi));
    const res = {}; for (const k of rows) res[k] = items.reduce((a, it, i) => a + per(it.f, k) * x[i], 0) - target[k];
    for (let sweep = 0; sweep < 600; sweep++) {
      let moved = 0;
      for (let i = 0; i < items.length; i++) {
        if (!free[i]) continue;
        const it = items[i], t = Math.max(it.typ, 1);
        let num = LAM / t, den = LAM / (t * t);
        for (const k of rows) { const a = per(it.f, k); if (!a) continue; num -= sc[k] * a * (res[k] - a * x[i]); den += sc[k] * a * a; }
        const nx = clamp(num / den, it.lo, it.hi), d = nx - x[i];
        if (Math.abs(d) > 1e-9) { for (const k of rows) res[k] += per(items[i].f, k) * d; x[i] = nx; moved = Math.max(moved, Math.abs(d)); }
      }
      if (moved < 0.005) break;
    }
    return x.map((g, i) => free[i] ? round(g) : g);
  }

  function totals(items, x) {
    const T = { kcal: 0, p: 0, c: 0, f: 0 };
    items.forEach((it, i) => { if (it.f && !it.out) for (const k of MAC) T[k] += per(it.f, k) * (+x[i] || 0); });
    return T;
  }
  // close enough? extra protein is fine, so it only counts as "more"
  const TOL = { kcal: w => Math.max(25, w * 0.06), p: w => Math.max(3, w * 0.08), c: w => Math.max(5, w * 0.12), f: w => Math.max(3, w * 0.15) };
  function status(k, got, want) {
    if (!(want > 0)) return 'none';
    const d = got - want;
    if (Math.abs(d) <= TOL[k](want)) return 'ok';
    if (k === 'p' && d > 0) return 'more';
    return d < 0 ? 'short' : 'over';
  }
  // what to fix first: protein, then calories; carbs or fat only when calories don't already say it
  function issues(T, t) {
    const out = [];
    for (const k of ['p', 'kcal', 'f', 'c']) {
      const st = status(k, T[k], t[k]); if (st !== 'short' && st !== 'over') continue;
      if ((k === 'c' || k === 'f') && out.some(x => x.k === 'kcal' && x.st === st)) continue;
      out.push({ k, st, d: T[k] - t[k] });
    }
    return out.slice(0, 2);
  }

  /* Foods to add when something is short — from her "what to eat" list first, never from her "avoid" list. */
  const SHARE = { p: f => 4 * (+f.n.p || 0), c: f => 4 * (+f.n.c || 0), f: f => 9 * (+f.n.f || 0) };
  const kind = f => Foods.norm(String(f.name).replace(/\(.*?\)/g, ' ')).split(' ').slice(0, 2).join(' ');
  const shortName = f => String(f.name).replace(/\s*\(.*?\)/g, '').replace(/,.*$/, '');
  // a sweet dish (pudding, oats, smoothie bowl) gets yogurt or egg white, not chicken
  function sweetDish(items) {
    const fs = items.filter(it => it.f && !it.out).map(it => it.f);
    return !fs.some(f => f.cat === 'Meat & fish' || f.cat === 'Legumes') && fs.some(f => f.cat === 'Sweets' || f.cat === 'Fruit' && !/avocado|lemon|lime|tomato|olive/.test(words(f)) || /\b(chia|oats?|granola|cocoa|maple|honey|dates?)\b/.test(words(f)));
  }
  function ideas(k, items, n) {
    const m = k === 'kcal' ? 'c' : k, sweet = sweetDish(items);
    const have = new Set(items.filter(it => it.f && !it.out).map(it => kind(it.f)));
    const mine = Object.values(Docs.get('foods', {}) || {}).filter(f => f && f.n && f.n.kcal > 0);
    const first = m === 'p' ? (sweet ? ['Dairy & eggs'] : ['Meat & fish', 'Dairy & eggs', 'Legumes']) : m === 'c' ? (sweet ? ['Fruit', 'Bread & grains'] : ['Bread & grains', 'Vegetables', 'Legumes']) : (sweet ? ['Nuts & seeds'] : ['Oils & fats', 'Fruit', 'Nuts & seeds']);
    const no = sweet ? ['Meat & fish', 'Legumes', 'Vegetables', 'Oils & fats'] : m === 'c' ? ['Fruit'] : [];
    const L = mine.concat(typeof FOODS !== 'undefined' ? FOODS : [])
      .filter(f => f.n && (+f.n.kcal || 0) > 20 && role(f) && !have.has(kind(f)) && !['Sweets', 'Drinks', 'Spices', 'Other'].concat(no).includes(f.cat) && !avoidHits(f.name, f.tags).length)
      .map(f => ({ f, sh: SHARE[m](f) / f.n.kcal, mine: isMine(f) ? 1 : 0, pri: first.includes(f.cat) ? 1 : 0 }))
      .filter(x => x.sh >= (m === 'p' ? 0.45 : 0.6));
    L.sort((a, b) => (b.mine - a.mine) || (b.pri - a.pri) || (b.sh - a.sh));
    const out = [], seen = new Set();
    for (const x of L) { const kd = kind(x.f); if (seen.has(kd)) continue; seen.add(kd); out.push(x.f); if (out.length >= (n || 4)) break; }
    return out;
  }
  // a bigger or smaller portion: every line times k
  const scaled = (items, x, k) => x.map((g, i) => { const it = items[i]; return !it.f || it.out ? g : it.fixed ? Math.round(g * k * 10) / 10 : round(g * k); });

  // the lines of a recipe, ready to share out (grams per ONE portion)
  function build(ingr, serves) {
    return ingr.map((i, idx) => {
      const f = i.fid && Foods.byId(i.fid), g0 = +i.g > 0 ? i.g / serves : null;
      if (!f) return { idx, f: null, name: i.name || i.text };
      return place({ idx, f, g0 });
    });
  }
  function place(it) {
    const r = role(it.f);
    if (!r) return Object.assign(it, { fixed: true, g0: it.g0 || 0 });
    const typ = it.g0 || r[1];
    // something already in the recipe keeps at least a quarter of its amount — it shouldn't quietly disappear
    const lo = it.add ? r[0] : Math.max(r[0], Math.round(typ / 4 * 2) / 2);
    return Object.assign(it, { fixed: false, lo: Math.min(lo, typ), hi: Math.max(r[2], typ), typ, lock: null });
  }

  /* ---------- the screen ---------- */
  function open(ctx) {
    const serves = Math.max(1, +ctx.serves || 1), cfg = FoodCfg.get(), day = +cfg.kcal || 1230, sp = cfg.split || [35, 30, 35];
    const fromK = kcal => ({ kcal: Math.round(kcal / 10) * 10, p: R(kcal * sp[0] / 100 / 4), f: R(kcal * sp[1] / 100 / 9), c: R(kcal * sp[2] / 100 / 4) });
    const PRE = [['⅓ of my day', fromK(day / 3)], ['½ of my day', fromK(day / 2)], ['¼ · a snack', fromK(day / 4)]];
    const last = cfg.fitLast && cfg.fitLast.kcal > 0 ? cfg.fitLast : null;
    if (last && !PRE.some(p => MAC.every(k => +p[1][k] === +last[k]))) PRE.push(['Last time', last]);
    const items = build(ctx.ingr, serves);
    const S = { t: Object.assign({}, ctx.target && ctx.target.kcal > 0 ? ctx.target : last || PRE[0][1]), dirty: {}, x: [], edited: false, note: '' };
    const live = () => items.map((it, i) => [it, i]).filter(([it]) => it.f && !it.fixed && !it.out);
    const solveNow = () => { S.x = solve(items, S.t); S.edited = false; };

    const v = document.createElement('div');
    v.className = 'viewer fitter';
    v.innerHTML = `<div class="vbox" role="dialog" aria-modal="true" aria-labelledby="ft-h">
      <div class="row"><b id="ft-h" style="font-size:17px">🎯 Fit to my target</b><span class="grow"></span><button class="icon-btn" data-ft="x" aria-label="Close">×</button></div>
      <p class="sub" style="margin:6px 0 10px">What do you want in <b>one portion</b>? The app shares the grams out between your ingredients — then change anything you don’t like.</p>
      ${ctx.stated ? '<p class="banner warn" style="margin:0 0 10px;padding:10px 12px;font-size:13.5px">This recipe has calories from WeRise or the post. New grams replace them with calories counted from the ingredients.</p>' : ''}
      <div class="chips" id="ft-pre"></div>
      <div class="grid4" style="margin-top:10px">${MAC.map(k => `<div class="field"><label for="ft-${k}">${LAB[k]}${k === 'kcal' ? '' : ' (g)'}</label><input class="inp" id="ft-${k}" data-tk="${k}" type="number" min="0" step="1" inputmode="numeric" placeholder="${k === 'kcal' ? 'kcal' : 'g'}"></div>`).join('')}</div>
      <p class="sub" id="ft-chk" style="margin:6px 0 0"></p>
      <div id="ft-res"></div>
      <div class="row wrap ftbar"><button class="btn" data-ft="x">Cancel</button><span class="grow"></span><button class="btn primary" data-ft="use">Use these amounts</button></div>
    </div>`;
    document.body.appendChild(v);
    const $v = s => v.querySelector(s);

    const drawPre = () => { $v('#ft-pre').innerHTML = PRE.map(([l, t], n) => `<button type="button" class="chip ${MAC.every(k => +t[k] === +S.t[k]) ? 'on' : ''}" data-pre="${n}" aria-label="${l}: ${t.kcal} calories">${l} · ${t.kcal}</button>`).join(''); };
    const drawT = () => { for (const k of MAC) { const el = $v('#ft-' + k); if (el && document.activeElement !== el) el.value = S.t[k] > 0 ? S.t[k] : ''; } };
    const drawChk = () => {
      const t = S.t, sum = 4 * (+t.p || 0) + 4 * (+t.c || 0) + 9 * (+t.f || 0), el = $v('#ft-chk');
      if (!(t.kcal > 0)) { el.innerHTML = 'Type your calories, or tap a choice above.'; return; }
      const off = sum && Math.abs(sum - t.kcal) > Math.max(30, t.kcal * 0.1);
      el.innerHTML = sum ? `Protein, carbs and fat add up to <b>${R(sum)} kcal</b>${off ? ` — ${sum > t.kcal ? 'more' : 'less'} than ${R(t.kcal)}, so the app gets as close as it can to both.` : '.'}` : 'Add protein, carbs and fat too — or leave them empty to aim for calories only.';
    };
    const macroLine = (it, g) => `P ${R(per(it.f, 'p') * g)} · C ${R(per(it.f, 'c') * g)} · F ${R(per(it.f, 'f') * g)}${approxCount(it.f, g) ? ' · ' + esc(approxCount(it.f, g)) : ''}`;
    const rowH = (it, i) => {
      const g = +S.x[i] || 0, kc = per(it.f, 'kcal') * g, L = it.lock != null, nm = esc(shortName(it.f));
      return `<div class="frow${L ? ' on' : ''}" data-row="${i}">
        <button type="button" class="lk" data-fl="${i}" aria-pressed="${L}" aria-label="${L ? nm + ' is kept at this amount — tap to let the app change it' : 'Keep ' + nm + ' at this amount'}">${L ? '🔒' : '🔓'}</button>
        <div class="fn"><div class="t">${esc(it.f.name)}${it.add ? ' <span class="pill good">added</span>' : ''}</div></div>
        <button type="button" class="fx" data-fx="${i}" aria-label="Take ${nm} out of the recipe">×</button>
        <div class="fio"><label class="fin"><input type="number" min="0" step="any" inputmode="decimal" data-fg="${i}" value="${fmtG(g)}" aria-label="${nm} grams"><span>g</span></label><label class="fin k"><input type="number" min="0" step="1" inputmode="numeric" data-fk="${i}" value="${R(kc)}" aria-label="${nm} calories"><span>kcal</span></label><span class="m" data-fm="${i}">${macroLine(it, g)}</span></div>
      </div>`;
    };
    const totH = () => {
      const T = totals(items, S.x);
      return `<div class="ftot">${MAC.map(k => {
        const want = +S.t[k] || 0, got = T[k], st = status(k, got, want), d = got - want;
        const badge = st === 'ok' ? '✓' : st === 'none' ? '' : (d < 0 ? '↓ ' : '↑ ') + R(Math.abs(d));
        return `<div class="ft ${st}"><div class="l">${LAB[k]}</div><div class="v">${R(got)}<small>${k === 'kcal' ? '' : ' g'}</small></div><div class="w">${want > 0 ? 'aim ' + R(want) : 'no aim'}${badge ? ' <b>' + badge + '</b>' : ''}</div></div>`;
      }).join('')}</div>`;
    };
    const advH = () => {
      const T = totals(items, S.x), L = live();
      if (!L.length) return '';
      const iss = issues(T, S.t);
      if (!iss.length) return `<p class="fok">✓ ${S.edited ? 'Your changes still fit your target.' : 'This fits your target.'} Change any line if you’d like it different.</p>`;
      return iss.map(({ k, st, d }) => {
        const amt = R(Math.abs(d)) + (k === 'kcal' ? ' kcal' : ' g'), word = { kcal: 'Calories are', p: 'Protein is', c: 'Carbs are', f: 'Fat is' }[k];
        if (st === 'short') {
          // a bigger portion only when it gets there without doubling the plate
          const fs = ideas(k, items, 4), need = S.t[k] / Math.max(T[k], 1), kx = Math.round(clamp(need, 1.05, 2) * 100) / 100, T2 = totals(items, scaled(items, S.x, kx)), big = need <= 2;
          let more = '';
          if (k === 'p') {
            const c = L.filter(([it]) => per(it.f, 'p') * 400 / Math.max(per(it.f, 'kcal') * 100, 1) >= 0.45).sort((a, b) => per(b[0].f, 'p') * S.x[b[1]] - per(a[0].f, 'p') * S.x[a[1]])[0];
            if (c) { const add = Math.min(round(Math.abs(d) / per(c[0].f, 'p')), 250); if (add >= 5) more = `<button type="button" class="btn small" data-fm2="${c[1]}" data-g="${add}">More ${esc(shortName(c[0].f).toLowerCase())} (+${add} g), less of the rest</button>`; }
          }
          return `<div class="fadv"><b>${word} ${amt} short</b><p class="sub">${k === 'p' ? 'Add a protein food' : k === 'f' ? 'Add a little healthy fat' : 'Add a carb'}${big ? ' — or make the portion bigger.' : '. A bigger portion would more than double the plate, so adding is better here.'}</p>
            <div class="chips">${fs.map(f => `<button type="button" class="chip" data-fa="${esc(f.id)}">＋ ${esc(shortName(f))}</button>`).join('')}<button type="button" class="chip" data-fa="pick">＋ Something else…</button></div>
            ${more || big ? `<div class="row wrap" style="gap:8px;margin-top:8px">${more}${big ? `<button type="button" class="btn small" data-fs="${kx}">Bigger portion (×${kx}) → ${R(T2.kcal)} kcal · P ${R(T2.p)} g</button>` : ''}</div>` : ''}</div>`;
        }
        // over: the ingredient that gives the most of it
        const c = L.map(([it, i]) => [it, i, per(it.f, k) * S.x[i]]).filter(x => x[2] > 0).sort((a, b) => b[2] - a[2])[0];
        const kx = Math.round(clamp(S.t[k] / Math.max(T[k], 1), 0.4, 0.95) * 100) / 100, T2 = totals(items, scaled(items, S.x, kx));
        const nm = c && esc(shortName(c[0].f).toLowerCase());
        return `<div class="fadv"><b>${word} ${amt} over</b><p class="sub">${c ? `Most of it comes from ${nm} (${R(c[2])}${k === 'kcal' ? ' kcal' : ' g'})${c[0].lock != null ? ', kept at your amount' : ''}.` : 'The ingredients can’t get lower without changing the recipe a lot.'}</p>
          <div class="row wrap" style="gap:8px">${c ? `<button type="button" class="btn small" data-fl0="${c[1]}">Use less ${nm}</button><button type="button" class="btn small" data-fx="${c[1]}">Take ${nm} out</button>` : ''}<button type="button" class="btn small" data-fs="${kx}">Smaller portion (×${kx}) → ${R(T2.kcal)} kcal · P ${R(T2.p)} g</button></div></div>`;
      }).join('');
    };
    const drawRes = () => {
      const el = $v('#ft-res'), L = live(), unk = items.map((it, i) => [it, i]).filter(([it]) => !it.f), fixed = items.filter(it => it.f && it.fixed && !it.out), out = items.map((it, i) => [it, i]).filter(([it]) => it.f && it.out);
      if (!(S.t.kcal > 0) && !MAC.some(k => S.t[k] > 0)) { el.innerHTML = ''; return; }
      el.innerHTML = `<div class="lbl" style="margin-top:16px">Your ingredients — grams for one portion</div>
        ${serves > 1 ? `<p class="sub" style="margin:-4px 0 8px">The recipe makes ${serves} portions, so it will use ${serves}× these grams.</p>` : ''}
        ${unk.map(([it, i]) => `<div class="frow unk"><span class="pill bad">?</span><div class="fn"><div class="t">${esc(it.name)}</div><div class="m">Choose the food so it can count</div></div><button type="button" class="btn small" data-fp="${i}">Choose</button></div>`).join('')}
        ${L.length ? `<div class="frows">${L.map(([it, i]) => rowH(it, i)).join('')}</div>` : '<p class="sub">Choose the food for your ingredients first.</p>'}
        ${fixed.length ? `<p class="sub" style="margin:8px 0 0">Kept as written: ${fixed.map(it => esc(shortName(it.f).toLowerCase())).join(', ')}.</p>` : ''}
        ${out.length ? `<p class="sub" style="margin:8px 0 0">Taken out: ${out.map(([it, i]) => `${esc(shortName(it.f))} <button type="button" class="linkbtn" data-fb="${i}">Put back</button>`).join(' · ')}</p>` : ''}
        <button type="button" class="btn small" data-fa="pick" style="margin-top:10px">＋ Add an ingredient</button>
        <div class="lbl">One portion</div><div id="ft-tot">${totH()}</div>
        <div id="ft-rb">${rbH()}</div>
        ${S.note ? `<p class="sub" style="margin:8px 0 0">${S.note}</p>` : ''}
        <div id="ft-adv">${advH()}</div>`;
    };
    const rbH = () => {
      const locked = live().some(([it]) => it.lock != null);
      return S.edited || locked ? `<div class="row wrap" style="gap:8px;margin-top:10px">${S.edited ? '<button type="button" class="btn small primary" data-ft="rb">↻ Re-balance the rest</button>' : ''}${locked ? '<button type="button" class="btn small" data-ft="unlock">🔓 Let the app change every line</button>' : ''}</div>${S.edited ? '<p class="sub" style="margin:6px 0 0">Lines you changed are kept 🔒 — the others get new grams to fit your target.</p>' : ''}` : '';
    };
    // after typing in a line: update that row, the totals and the advice — without redrawing the box being typed in
    const refreshAfterEdit = i => {
      const it = items[i], g = +S.x[i] || 0, row = $v(`[data-row="${i}"]`);
      if (row) { row.classList.add('on'); const b = row.querySelector('.lk'); b.textContent = '🔒'; b.setAttribute('aria-pressed', 'true'); }
      const fk = $v(`[data-fk="${i}"]`), fg = $v(`[data-fg="${i}"]`), fm = $v(`[data-fm="${i}"]`);
      if (fk && document.activeElement !== fk) fk.value = R(per(it.f, 'kcal') * g);
      if (fg && document.activeElement !== fg) fg.value = fmtG(g);
      if (fm) fm.innerHTML = macroLine(it, g);
      $v('#ft-tot').innerHTML = totH(); $v('#ft-rb').innerHTML = rbH(); $v('#ft-adv').innerHTML = advH();
    };
    const redo = note => { S.note = note || ''; solveNow(); drawRes(); };
    const addFood = f => {
      if (!f) return;
      const it = place({ idx: null, add: true, f, g0: null });
      if (it.fixed) { it.g0 = (f.u && (f.u.tsp || f.u.piece)) || 1; }
      items.push(it); redo(`Added ${esc(shortName(f))} — the grams were shared out again.`);
    };
    drawPre(); drawT(); drawChk(); solveNow(); drawRes();

    v.addEventListener('input', e => {
      const t = e.target;
      if (t.dataset.tk) {
        const k = t.dataset.tk, val = parseFloat(String(t.value).replace(',', '.')), old = +S.t.kcal || 0;
        S.t[k] = val > 0 ? val : 0;
        if (k === 'kcal') {
          // protein, carbs and fat follow the calories, keeping their balance — unless you typed them yourself
          for (const m of ['p', 'c', 'f']) if (!S.dirty[m]) S.t[m] = old > 0 && S.t[m] > 0 ? R(S.t[m] * S.t.kcal / old) : fromK(S.t.kcal)[m];
        } else S.dirty[k] = 1;
        drawT(); drawChk(); drawPre(); S.note = ''; solveNow(); drawRes(); return;
      }
      if (t.dataset.fg != null || t.dataset.fk != null) {
        const i = +(t.dataset.fg != null ? t.dataset.fg : t.dataset.fk), it = items[i], val = parseFloat(String(t.value).replace(',', '.'));
        if (!(val >= 0)) return;
        const g = t.dataset.fg != null ? val : per(it.f, 'kcal') > 0 ? val / per(it.f, 'kcal') : S.x[i];
        S.x[i] = Math.round(g * 10) / 10; it.lock = S.x[i]; S.edited = true; refreshAfterEdit(i);
      }
    });
    v.addEventListener('click', e => {
      const q = s => e.target.closest(s);
      if (e.target === v || q('[data-ft="x"]')) { v.remove(); return; }
      let b;
      if ((b = q('[data-pre]'))) { S.t = Object.assign({}, PRE[+b.dataset.pre][1]); S.dirty = {}; drawPre(); drawT(); drawChk(); return redo(); }
      if ((b = q('[data-fl]'))) { const it = items[+b.dataset.fl]; if (it.lock != null) { it.lock = null; return redo(); } it.lock = S.x[+b.dataset.fl]; return drawRes(); }
      // use less: at its lowest already → let it go lower; otherwise keep it at about ⅔ and re-balance the rest
      if ((b = q('[data-fl0]'))) { const i = +b.dataset.fl0, it = items[i], g = +S.x[i] || 0; if (it.lock == null && g <= it.lo + 0.5) { it.lo = 0; return redo(); } it.lock = round(g * 0.67); return redo(`${esc(shortName(it.f))} cut to ${fmtG(it.lock)} g 🔒 — the rest was re-balanced.`); }
      if ((b = q('[data-fx]'))) { items[+b.dataset.fx].out = true; return redo(`${esc(shortName(items[+b.dataset.fx].f))} taken out.`); }
      if ((b = q('[data-fb]'))) { items[+b.dataset.fb].out = false; return redo(); }
      if ((b = q('[data-fm2]'))) { const i = +b.dataset.fm2, it = items[i]; it.lock = round((+S.x[i] || 0) + +b.dataset.g); return redo(`${esc(shortName(it.f))} kept at ${fmtG(it.lock)} g 🔒 — the rest was re-balanced.`); }
      if ((b = q('[data-fs]'))) {
        const k = +b.dataset.fs; S.x = scaled(items, S.x, k);
        for (const [it, i] of live()) if (it.lock != null) it.lock = S.x[i];
        S.edited = false; S.note = `Portion ×${k} — ${k > 1 ? 'bigger' : 'smaller'}, so calories ${k > 1 ? 'go above' : 'come under'} your aim. Change any line if you like.`; return drawRes();
      }
      if ((b = q('[data-fa]'))) { if (b.dataset.fa === 'pick') return Food.pickFood('', addFood); return addFood(Foods.byId(b.dataset.fa)); }
      if ((b = q('[data-fp]'))) {
        const i = +b.dataset.fp, it = items[i];
        return Food.pickFood(it.name || '', f => {
          const ing = ctx.ingr[it.idx]; ing.fid = f.id; ing.n100 = f.n;
          if (!(ing.g > 0)) ing.g = null;
          items[i] = place({ idx: it.idx, f, g0: +ing.g > 0 ? ing.g / serves : null });
          if (ctx.changed) ctx.changed();
          redo();
        });
      }
      if (q('[data-ft="rb"]')) return redo('Re-balanced — your 🔒 lines stayed as you set them.');
      if (q('[data-ft="unlock"]')) { for (const it of items) if (it.f) it.lock = null; return redo(); }
      if (q('[data-ft="use"]')) {
        if (!live().length) { $v('#ft-chk').innerHTML = '<b>Choose the food for your ingredients first.</b>'; return; }
        const set = [], add = [], remove = [];
        items.forEach((it, i) => {
          if (!it.f) return;
          if (it.out) { if (it.idx != null) remove.push(it.idx); return; }
          if (it.add) add.push({ f: it.f, g: +S.x[i] || 0 }); else set.push([it.idx, +S.x[i] || 0]);
        });
        const t = {}; for (const k of MAC) t[k] = R(S.t[k]);
        Docs.patch('food-settings', { fitLast: t });
        v.remove();
        ctx.onApply({ set, add, remove, target: t, totals: totals(items, S.x) });
      }
    });
    setTimeout(() => { const el = $v('#ft-kcal'); if (el && !(S.t.kcal > 0)) el.focus(); }, 50);
    return { items, S };
  }

  return { role, solve, totals, status, issues, ideas, sweetDish, scaled, build, open };
})();
