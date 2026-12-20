/* Meal prep week: when to shop, when to cook, what to cook first — in sessions of about 1–1½ hours.
   Default from her routine: Saturday = big shop + cook #1 (Sat–Tue), Tuesday (no gym) = small top-up shop
   + cook #2 (Wed–Fri). Cooked food keeps 3–4 days in the fridge, which is why there are two cook days. */
'use strict';

const Prep = (() => {
  const CFGP = 'prepcfg';
  const DN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], DF = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const DEF = { shop1: { d: 6, at: '09:00' }, cook1: { d: 6, at: '10:30' }, shop2: { d: 2, at: '15:15' }, cook2: { d: 2, at: '15:45' }, two: true, dinners: false, max: 90 };
  function cfg() { const c = Docs.get(CFGP, {}) || {}; const o = Object.assign({}, DEF, c); for (const k of ['shop1', 'cook1', 'shop2', 'cook2']) o[k] = Object.assign({}, DEF[k], c[k] || {}); return o; }
  const setCfg = p => Docs.patch(CFGP, p);
  const t12 = at => { const [h, m] = at.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
  const plusMin = (at, min) => { const [h, m] = at.split(':').map(Number), t = h * 60 + m + Math.round(min); return `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };
  const wdOf = k => keyDate(k).getDay();
  const nextWd = (from, wd) => { let k = from; for (let i = 0; i < 7; i++) { if (wdOf(k) === wd) return k; k = addDays(k, 1); } return from; };

  // the coming prep week: which days each cook session covers, and the portions of each recipe
  function week(fromKey) {
    const c = cfg(), today = fromKey || todayKey();
    const c1 = nextWd(today, c.cook1.d);
    let c2 = c.two ? nextWd(addDays(c1, 1), c.cook2.d) : null;
    if (c2 && c2 === c1) c2 = null;
    const morning2 = c2 && c.cook2.at < '12:00';
    const end = addDays(c1, 6), days1 = [], days2 = [];
    for (let k = c1; k <= end; k = addDays(k, 1)) { if (!c2 || k < c2 || (k === c2 && !morning2)) days1.push(k); else days2.push(k); }
    const meals = c.dinners ? ['b', 'l', 'd'] : ['b', 'l'];
    const count = days => {
      const m = new Map();
      for (const k of days) { const tp = Food.todaysPlan(k); for (const ml of meals) { const id = tp[ml]; if (!id || !Recipes.get(id)) continue; const x = m.get(id) || { r: Recipes.get(id), n: 0, meals: new Set(), days: [] }; x.n++; x.meals.add(ml); x.days.push(k); m.set(id, x); } }
      return [...m.values()].map(x => Object.assign(x, { meals: [...x.meals] }));
    };
    const s1 = { no: 1, date: c1, at: c.cook1.at, days: days1, items: count(days1) };
    const s2 = c2 ? { no: 2, date: c2, at: c.cook2.at, days: days2, items: count(days2) } : null;
    for (const s of [s1, s2].filter(Boolean)) { s.fresh = s.items.filter(x => isFresh(x.r)); s.batch = s.items.filter(x => !isFresh(x.r)); s.time = timeline(s.batch, s.at); }
    const sh1 = nextWd(addDays(c1, -6), c.shop1.d);   // the shop on or before cook #1
    const sh2 = c2 ? (() => { let k = c2; for (let i = 0; i < 7; i++) { if (wdOf(k) === c.shop2.d) return k; k = addDays(k, -1); } return c2; })() : null;
    return { c, s1, s2, shop1: { date: sh1, at: c.shop1.at }, shop2: sh2 ? { date: sh2, at: c.shop2.at } : null, all: days1.concat(days2) };
  }

  // ---------- what to cook first ----------
  const KIND = { bake: 'oven', boil: 'stove', fry: 'pan', blend: 'hands', stir: 'hands', season: 'hands', chop: 'hands', rest: 'chill', serve: 'serve', cook: 'pan' };
  const first = s => {
    const parts = (s + ' ').match(/[^.!?]+[.!?]+\s|[^.!?]+$/g) || [s];
    const keep = parts.map(x => x.trim()).filter(x => x && !/^(?:pre)?heat (?:the )?oven\b/i.test(x));
    let t = (keep[0] || s).replace(/\s*(?:,|and)?\s*divide (?:everything|it|them)? ?into \d+ (?:boxes|containers)\.?/i, '.').replace(/\.\.$/, '.').trim();
    return t.length > 110 ? t.slice(0, 108).replace(/\s+\S*$/, '') + '…' : t;
  };
  function kindOf(st) {
    const a = Cook.actionOf(st);
    if (a.k === 'fry' && /\btoast\b/i.test(st) && !/\b(fry|saut[eé]|sear|brown|skillet|melt|pan)\b/i.test(st)) return 'toast';
    if (a.k === 'cook') return /\b(cook|heat|warm)\b/i.test(st) ? 'pan' : 'hands';
    return KIND[a.k] || 'hands';
  }
  // made on the day in a few minutes (yogurt bowls, toast, fruit): not part of a cook session
  const isFresh = r => !(r.steps || []).some(st => ['oven', 'stove', 'pan'].includes(kindOf(st)));
  function timeline(items, startAt) {
    const T = { oven: [], stove: [], pan: [], hands: [], chill: [] };
    let temp = null, boxes = 0, portions = 0;
    const produce = new Map();
    for (const { r, n } of items) {
      boxes += n; portions += n;
      for (const st of r.steps || []) {
        const tm = Cook.timesIn(st), sec = tm.length ? Math.max(...tm.map(t => t.sec)) : 0;
        let kind = kindOf(st); if (kind === 'toast') kind = 'hands';
        if (kind === 'serve') { if (!/\b(top|drizzle|sprinkle|garnish)\b/i.test(st)) continue; kind = 'hands'; }   // dividing into boxes happens at the end
        const tp = /(\d{3})\s*°?\s*([CF])\b/.exec(st); if (tp && kind === 'oven' && !temp) temp = tp[1] + ' °' + tp[2];
        let min = sec / 60;
        if (!min) min = kind === 'oven' ? 25 : kind === 'stove' ? 15 : kind === 'pan' ? (/\bheat|melt|toast\b/i.test(st) ? 4 : 10) : kind === 'chill' ? 0 : /^(have|eat|enjoy|serve)\b/i.test(st) ? 0 : 3;
        if (!min && kind === 'hands') continue;
        if (kind === 'pan' && n > 3) min *= 1 + 0.5 * (Math.ceil(n / 3) - 1);      // bigger batches go in the pan in turns
        if (kind === 'hands' && n > 2) min += Math.min(6, (n - 2) * 0.75);
        if (/\bpreheat|heat the oven\b/i.test(st) && !/\b(roast|bake)\b/i.test(st)) { const tp2 = /(\d{3})\s*°?\s*([CF])\b/.exec(st); if (tp2) temp = tp2[1] + ' °' + tp2[2]; continue; }
        T[kind].push({ r, st: first(st), min, n });
      }
      for (const i of r.ingr || []) { const f = i.fid && Foods.byId(i.fid), k = f && Keep.of(f.id); if (f && /Fruit|Vegetables/.test(f.cat || '') && !(k && k.fresh) && f.id !== 'lemon_juice' && f.id !== 'garlic') produce.set(f.id, f); }
    }
    const veg = [...produce.values()].map(f => f.name.replace(/\s*\(.*?\)/g, '').toLowerCase());
    const chop = veg.length ? Math.min(25, veg.length * 3 * (1 + 0.08 * Math.max(0, portions - 2))) : 0;
    const out = [], at = m => plusMin(startAt, m);
    let t = 0;
    out.push({ t, ic: '🧺', what: `Get ready: clear the counter, fill the sink with hot soapy water, take out ${boxes} box${boxes === 1 ? '' : 'es'}${T.oven.length ? `, preheat the oven${temp ? ' to ' + temp : ''}` : ''}${T.stove.length ? ', put water on to boil' : ''}.`, min: 5 });
    t = 5;
    if (chop) out.push({ t, ic: '🔪', what: `Wash & chop: ${veg.join(', ')}${T.oven.length ? ' — the oven ones first' : ''}.`, min: chop });
    const ovenAt = 5 + (T.oven.length ? Math.min(chop, 10) : 0), stoveAt = 5 + Math.min(chop, 15), panAt = 5 + chop;
    const ovenD = T.oven.length ? Math.max(...T.oven.map(x => x.min)) : 0, stoveD = T.stove.length ? Math.max(...T.stove.map(x => x.min)) : 0;
    for (const x of T.oven) out.push({ t: ovenAt, ic: '🔥', what: `Oven — ${x.r.name}${x.n > 1 ? ` (×${x.n})` : ''}: ${x.st}`, min: x.min, passive: true });
    for (const x of T.stove) out.push({ t: stoveAt, ic: '🍲', what: `Stove — ${x.r.name}${x.n > 1 ? ` (×${x.n})` : ''}: ${x.st}`, min: x.min, passive: true });
    let p = panAt;
    for (const x of T.pan) { out.push({ t: p, ic: '🍳', what: `Pan — ${x.r.name}${x.n > 1 ? ` (×${x.n})` : ''}: ${x.st}`, min: x.min }); p += x.min; }
    for (const x of T.hands) { out.push({ t: p, ic: '🥣', what: `While that cooks — ${x.r.name}${x.n > 1 ? ` (×${x.n})` : ''}: ${x.st}`, min: x.min }); p += x.min; }
    const cookEnd = Math.max(p, ovenAt + ovenD, stoveAt + stoveD);
    const portion = 6 + boxes * 0.6;
    out.push({ t: cookEnd, ic: '📦', what: `Cool & pack: spread hot food out to cool, then portion into the boxes and write the day on each. Into the fridge within 2 hours (1 hour on hot days).${T.chill.length ? ' Chill: ' + [...new Set(T.chill.map(x => x.r.name))].join(', ') + '.' : ''}`, min: portion });
    out.push({ t: cookEnd + portion, ic: '🧽', what: 'Wipe down and wash the last pans — you’re done.', min: 5 });
    const total = Math.round(cookEnd + portion + 5);
    for (const o of out) o.clock = at(o.t);
    // the recipe with the most hands-on time, if the session runs long
    const act = new Map(); for (const k of ['pan', 'hands']) for (const x of T[k]) act.set(x.r.id, (act.get(x.r.id) || 0) + x.min);
    const heavy = [...act.entries()].sort((a, b) => b[1] - a[1])[0];
    return { steps: out.sort((a, b) => a.t - b.t), total, end: at(total), heavy: heavy ? Recipes.get(heavy[0]) : null, veg };
  }

  // ---------- shopping ----------
  function needs(W) {
    const c = W.c, need = new Map();   // key → { fid, name, g1, g2 }
    const put = (i, g, trip) => { const f = i.fid && Foods.byId(i.fid), k = f ? f.id : 'n:' + String(i.name || i.text).toLowerCase(); const x = need.get(k) || { fid: f ? f.id : null, name: f ? f.name : i.name || i.text, g1: 0, g2: 0, n: 0 }; x['g' + trip] += g || 0; x.n++; need.set(k, x); };
    // bought on the big shop unless it wouldn't last until it's cooked or eaten — then on the top-up
    const daysBetween = (a, b) => Math.round((keyDate(b) - keyDate(a)) / 864e5);
    const tripFor = (fid, k) => { if (!W.s2 || !W.shop2 || k < W.shop2.date) return 1; const kp = fid && Keep.of(fid), r = kp && (kp.f || (kp.p && kp.p[2] === 'd' ? kp.p : null)); if (!r || kp.ripen) return 1; const lastFor = r[0] * ({ d: 1, w: 7, m: 30, y: 365 }[r[2]] || 1); return daysBetween(W.shop1.date, k) > lastFor ? 2 : 1; };
    const addRecipe = (r, portions, k) => { const f = portions / Math.max(1, +r.serves || 1); for (const i of r.ingr || []) { if (i.fid === 'water') continue; put(i, (i.g || 0) * f, tripFor(i.fid, k)); } };
    for (const s of [W.s1, W.s2].filter(Boolean)) {
      for (const x of s.batch) addRecipe(x.r, x.n, s.date);                    // bought for the cook day
      for (const x of s.fresh) for (const k of x.days) addRecipe(x.r, 1, k);    // made on the day
    }
    // fresh dinners and snacks & drinks, day by day
    for (const k of W.all) {
      const tp = Food.todaysPlan(k);
      const ids = (c.dinners ? [] : [tp.d]).concat(tp.s || []).filter(Boolean);
      for (const id of ids) { const r = Recipes.get(id); if (r) addRecipe(r, 1, k); }
    }
    // what's already in the kitchen counts first
    const L = [...need.values()];
    for (const x of L) {
      let h = x.fid ? Stock.have(x.fid) : 0; x.have = h;
      const a = Math.min(h, x.g1); x.g1 -= a; h -= a; x.g2 = Math.max(0, x.g2 - h);
    }
    return L;
  }
  function makeLists() {
    const W = week(), L = needs(W);
    if (!W.s1.items.length) { toast('Choose your breakfasts and lunches in Plan first.'); return 0; }
    for (const x of Grocery.items()) if (!x.done && (x.from || []).includes('Meal prep')) Grocery.remove(x.id);
    let n = 0;
    for (const x of L) for (const trip of [1, 2]) {
      const g = x['g' + trip]; if (!(g > 0.5) && !(trip === 1 && !x.fid && x.n && !x.g1 && !x.g2 && !x.have)) continue;
      const f = x.fid && Foods.byId(x.fid);
      Grocery.add({ fid: x.fid, name: x.name, g: g > 0 ? Math.round(g) : undefined, aisle: f ? CAT_AISLE[f.cat] || 'other' : 'other', from: ['Meal prep'], trip: W.s2 ? trip : 1, tripDay: trip === 2 && W.shop2 ? DN[wdOf(W.shop2.date)] : DN[wdOf(W.shop1.date)] });
      n++;
    }
    return n;
  }

  // ---------- reminders ----------
  async function remind() {
    const c = cfg();
    if (c.rem && c.rem.length) { toast('Your meal prep reminders are already on — change them in Reminders.'); return; }
    const ev = [['🛒 Big grocery shop', 'Meal prep: the shopping list is in Food → Grocery.', c.shop1], ['🍳 Meal prep — cook #1', 'About 1–1½ hours. Open Food → Plan → Meal prep week for the order.', c.cook1]];
    if (c.two) ev.push(['🛒 Top-up shop', 'Fresh things for the rest of the week.', c.shop2], ['🍳 Meal prep — cook #2', 'Food → Plan → Meal prep week.', c.cook2]);
    const ids = [];
    try {
      for (const [title, note, e] of ev) { const rule = { kind: 'weekly', every: 1, days: [e.d], at: e.at, tz: TZ }; const row = await Rem.add({ title, note, rule, next: Sched.first(rule, Date.now()) }); if (row && row.id) ids.push(row.id); }
      setCfg({ rem: ids.length ? ids : ['set'] });
      toast('Weekly reminders set: ' + ev.map(x => DN[x[2].d] + ' ' + t12(x[2].at)).join(', '));
    } catch (x) { toast('Couldn’t set the reminders: ' + errMsg(x)); }
  }

  // ---------- done cooking: into the kitchen record ----------
  function done(s) {
    const outs = [];
    for (const { r, n } of s.batch) { const res = Stock.takeRecipe(r, n, 'meal prep'); outs.push(...res.outs); const P = Keep.plan(r, n); Stock.addPrepped(r.id, n, P.keep || null); }
    setCfg({ done: { [s.date + ':' + s.no]: true } });
    Stock.alertOut(outs);
    if (!outs.length) toast('Kitchen updated — your cooked portions are in Food → Grocery → My kitchen.');
  }

  // ---------- the sheet ----------
  const GUIDE = [
    ['Plan', 'Two breakfasts and two lunches you alternate (A/B days), plus light dinners. Keep the same plan for a few weeks — it gets quicker every time.'],
    ['Shop twice', 'One big shop for the week, then a small top-up for things that don’t last: berries, salad leaves, fish and chicken for the second half of the week.'],
    ['Cook twice', 'Cooked food keeps 3–4 days in the fridge, so cook #1 covers the first days and cook #2 the rest. Each session stays around an hour.'],
    ['Cook in this order', 'Oven first (longest, hands-off) → stove (rice, lentils, boiling) → pan (chicken, eggs) → while those cook, make the no-cook things (chia pudding, overnight oats, salads) → cool → pack.'],
    ['Pack it smart', 'One portion per box with the day written on it. Keep dressings, yogurt toppings, avocado and berries separate — add them on the day.'],
    ['Clean as you go', 'Start with a sink of hot soapy water and wash while things are in the oven, so there’s almost nothing left at the end.'],
    ['Stay safe', 'Into the fridge within 2 hours of cooking (1 hour on hot days). Reheat until steaming hot (74 °C). Thaw in the fridge overnight.']
  ];
  const fmtDays = days => days.length ? (days.length === 1 ? DN[wdOf(days[0])] : DN[wdOf(days[0])] + '–' + DN[wdOf(days[days.length - 1])]) : '';
  const MEALN = { b: 'Breakfast', l: 'Lunch', d: 'Dinner' };
  function sessionHTML(s, W) {
    const tl = s.time, over = tl.total > W.c.max, k = s.date + ':' + s.no, isDone = (W.c.done || {})[k];
    const keepMax = Math.min(...s.batch.map(x => { const P = Keep.plan(x.r, x.n); return P.keep == null ? 99 : P.keep; }).concat([99]));
    const lateDays = s.days.filter((d, i) => i > keepMax);
    return `<div class="sec">🍳 Cook #${s.no} — ${DF[wdOf(s.date)]} ${t12(s.at)}<span class="grow"></span><span class="sub" style="font-weight:600">about ${tl.total} min</span></div>
      <div class="card pad psess">
        <p class="sub" style="margin:0 0 8px">Covers <b>${fmtDays(s.days)}</b> · you finish around <b>${t12(tl.end)}</b></p>
        ${s.batch.length ? `<div class="lbl" style="margin-top:0">Cook now</div><div class="pmake">${s.batch.map(x => `<div class="prow"><span class="pill">${x.meals.map(m => MEALN[m]).join(' + ')}</span> <b>${esc(x.r.name)}</b> × ${x.n} <button type="button" class="linkbtn" data-a="p-cook" data-id="${x.r.id}" data-n="${x.n}">Cook mode →</button></div>`).join('')}</div>` : s.items.length ? '' : '<p class="sub">Nothing planned for these days yet.</p>'}
        ${s.fresh.length ? `<div class="lbl">Make fresh on the day — just a few minutes</div><div class="pmake">${s.fresh.map(x => `<div class="prow"><span class="pill">${x.meals.map(m => MEALN[m]).join(' + ')}</span> <b>${esc(x.r.name)}</b> <span class="sub">· ${x.days.map(d => DN[wdOf(d)]).join(', ')}</span></div>`).join('')}</div>` : ''}
        ${over ? `<div class="banner warn" style="margin:10px 0 0"><b>About ${tl.total} min — over your ${W.c.max}</b>${tl.heavy ? `Move <b style="display:inline">${esc(tl.heavy.name)}</b> to your other cook day, or swap it for something quicker.` : 'Try a quicker recipe for one of these.'}</div>` : ''}
        ${lateDays.length ? `<p class="sub" style="margin:10px 0 0">❄️ Freeze the portions for ${fmtDays(lateDays)} straight away — they’d be past ${keepMax} days in the fridge.</p>` : ''}
        ${s.batch.length ? `<div class="lbl" style="margin-top:12px">In this order</div><ol class="ptl">${tl.steps.map(x => `<li class="${x.passive ? 'pas' : ''}"><span class="pt">${t12(x.clock)}</span><span class="pi">${x.ic}</span><span class="pw">${esc(x.what)}${x.min >= 1 ? ` <span class="sub">· ${Math.round(x.min)} min${x.passive ? ', hands-off' : ''}</span>` : ''}</span></li>`).join('')}</ol>
          <button class="btn ${isDone ? '' : 'primary'}" style="width:100%;margin-top:10px" data-a="p-done" data-s="${s.no}"${isDone ? ' disabled' : ''}>${isDone ? '✓ Kitchen updated' : '✓ Done cooking — update my kitchen'}</button>` : ''}
      </div>`;
  }
  function html() {
    const W = week(), c = W.c, L = W.s1.items.length ? needs(W) : [];
    const n1 = L.filter(x => x.g1 > 0.5 || (!x.fid && x.n)).length, n2 = L.filter(x => x.g2 > 0.5).length, haveN = L.filter(x => x.have > 0 && !(x.g1 > 0.5) && !(x.g2 > 0.5)).length;
    const ev = [
      { k: W.shop1.date, at: W.shop1.at, ic: '🛒', t: 'Big shop', m: `${n1} item${n1 === 1 ? '' : 's'}${haveN ? ` · ${haveN} you already have` : ''}` },
      { k: W.s1.date, at: W.s1.at, ic: '🍳', t: 'Cook #1', m: `about ${W.s1.time.total} min · covers ${fmtDays(W.s1.days)}` }
    ];
    if (W.s2) ev.push({ k: W.shop2.date, at: W.shop2.at, ic: '🛒', t: 'Top-up shop', m: `${n2} fresh item${n2 === 1 ? '' : 's'}` }, { k: W.s2.date, at: W.s2.at, ic: '🍳', t: 'Cook #2', m: `about ${W.s2.time.total} min · covers ${fmtDays(W.s2.days)}` });
    ev.sort((a, b) => (a.k + a.at).localeCompare(b.k + b.at));
    const sel = (id, v) => `<select class="inp" id="${id}">${DF.map((d, i) => `<option value="${i}"${+v === i ? ' selected' : ''}>${d}</option>`).join('')}</select>`;
    return `${!W.s1.items.length ? '<div class="banner warn"><b>Choose your meals first</b>Pick two breakfasts and two lunches in Food → Plan, then come back here.</div>' : ''}
      <div class="pweek">${ev.map(e => `<div class="pev"><span class="pd"><b>${DN[wdOf(e.k)]}</b>${t12(e.at)}</span><span class="pic">${e.ic}</span><span class="pb"><b>${e.t}</b><span class="sub">${e.m}</span></span></div>`).join('')}
        <div class="pev"><span class="pd"><b>Every</b>evening</span><span class="pic">🌙</span><span class="pb"><b>${c.dinners ? 'Dinner from the fridge' : 'Light dinner, cooked fresh'}</b><span class="sub">${c.dinners ? 'reheat or eat cold' : 'about 15–20 min'}</span></span></div></div>
      <div class="row wrap" style="gap:8px;margin:12px 0"><button class="btn primary" data-a="p-lists">🛒 Make the shopping list${W.s2 ? 's' : ''}</button><button class="btn" data-a="p-remind">🔔 Remind me every week</button></div>
      ${sessionHTML(W.s1, W)}${W.s2 ? sessionHTML(W.s2, W) : ''}
      <details class="kmore pset"><summary>⚙️ Change days & times</summary>
        <div class="pgrid">
          <label>Big shop</label>${sel('p-s1d', c.shop1.d)}<input class="inp" type="time" id="p-s1t" value="${c.shop1.at}">
          <label>Cook #1</label>${sel('p-c1d', c.cook1.d)}<input class="inp" type="time" id="p-c1t" value="${c.cook1.at}">
          ${c.two ? `<label>Top-up shop</label>${sel('p-s2d', c.shop2.d)}<input class="inp" type="time" id="p-s2t" value="${c.shop2.at}">
          <label>Cook #2</label>${sel('p-c2d', c.cook2.d)}<input class="inp" type="time" id="p-c2t" value="${c.cook2.at}">` : ''}
        </div>
        <label class="tgl"><input type="checkbox" id="p-two"${c.two ? ' checked' : ''}> Two cook days (fresher — recommended)</label>
        <label class="tgl"><input type="checkbox" id="p-din"${c.dinners ? ' checked' : ''}> Prep dinners too</label>
        <div class="row" style="gap:8px;align-items:center;margin-top:6px"><label for="p-max" class="sub">Most time in the kitchen</label><input class="inp" type="number" id="p-max" min="30" max="180" step="15" value="${c.max}" style="width:90px"><span class="sub">min</span></div>
        <button class="btn" data-a="p-save" style="margin-top:10px">Save</button>
      </details>
      <details class="kmore pguide"><summary>📘 How to meal prep — the short version</summary><ol>${GUIDE.map(([t, d]) => `<li><b>${t}.</b> ${d}</li>`).join('')}</ol></details>`;
  }
  function open() {
    openSheet(`<h3>🗓 Meal prep week<span class="grow"></span>${CLOSE}</h3><div id="prep-body">${html()}</div>`);
    const box = $('#sheetBox'), redraw = () => { const el = $('#prep-body'); if (el) el.innerHTML = html(); };
    box.onclick = async e => {
      if (e.target.closest('[data-sa=close]')) return closeSheet();
      const b = e.target.closest('[data-a]'); if (!b) return;
      const a = b.dataset.a;
      if (a === 'p-lists') { const n = makeLists(); if (n) { closeSheet(); Food.F.sub = 'grocery'; Food.F.gview = 'list'; render(); toast(`Shopping list${week().s2 ? 's' : ''} ready — ${n} item${n === 1 ? '' : 's'}`); } return; }
      if (a === 'p-remind') { await remind(); return; }
      if (a === 'p-cook') { const r = Recipes.get(b.dataset.id); if (r) Cook.open(r.id, (+b.dataset.n || 1) / Math.max(1, +r.serves || 1)); return; }
      if (a === 'p-done') { const W = week(), s = +b.dataset.s === 2 ? W.s2 : W.s1; if (s) { done(s); redraw(); } return; }
      if (a === 'p-save') {
        const v = id => $(id) ? $(id).value : null, two = $('#p-two').checked;
        const p = { shop1: { d: +v('#p-s1d'), at: v('#p-s1t') || DEF.shop1.at }, cook1: { d: +v('#p-c1d'), at: v('#p-c1t') || DEF.cook1.at }, two, dinners: $('#p-din').checked, max: Math.max(30, Math.min(180, parseInt(v('#p-max'), 10) || 90)) };
        if ($('#p-s2d')) { p.shop2 = { d: +v('#p-s2d'), at: v('#p-s2t') || DEF.shop2.at }; p.cook2 = { d: +v('#p-c2d'), at: v('#p-c2t') || DEF.cook2.at }; }
        setCfg(p); redraw(); toast('Saved' + (cfg().rem ? ' — change your reminders in Reminders too' : '')); return;
      }
    };
  }
  return { open, week, timeline, needs, makeLists, done, cfg, html };
})();
