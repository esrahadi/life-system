/* What's in your kitchen. Items go in when you tick them on the shopping list (or add them by hand),
   and come out when you finish cooking a recipe in Cook mode or log food. Portions you batch-cooked
   are kept as "cooked portions" and used first when you log that recipe, so nothing is counted twice. */
'use strict';

const Stock = (() => {
  const P = 'stock', HIST = 'stocklog', PREP = 'prepped';
  const r1 = v => Math.round(v * 10) / 10;
  const doc = () => Docs.get(P, {}) || {};
  const keyOf = (fid, name) => fid || 'n:' + String(name || '').toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]+/g, ' ').trim();
  const get = k => doc()[k] || null;
  const all = () => Object.entries(doc()).filter(([, x]) => x).map(([k, x]) => Object.assign({ k }, x));
  const foodOf = x => x && x.fid ? Foods.byId(x.fid) : null;
  const nameOf = x => { const f = foodOf(x); return f ? f.name : x && (x.name || x.k) || ''; };
  const piece = x => { const f = foodOf(x); return f && f.u && f.u.piece || 0; };
  // out: nothing left (less than a third of one piece for things you count); low: a quarter or less of what you last bought
  const isOut = x => x && x.g != null && (x.g <= 0.5 || piece(x) && x.g < piece(x) / 3);
  const isLow = x => x && !isOut(x) && x.g != null && x.buy > 0 && x.g <= x.buy * 0.25;
  const have = fid => { const x = get(fid); return x && x.g > 0 ? x.g : 0; };

  function note(k, d, why) {
    const id = 'h' + uid(), L = Docs.get(HIST, {}) || {}, ids = Object.keys(L).filter(i => L[i]).sort((a, b) => (L[a].t || 0) - (L[b].t || 0));
    const patch = { [id]: { t: Date.now(), k, d: r1(d), why: why || '' } };
    for (const old of ids.slice(0, Math.max(0, ids.length - 149))) patch[old] = null;   // keep the last 150
    Docs.patch(HIST, patch);
  }
  // add what you bought (g may be unknown for things without a food match)
  function add(fid, g, why, name) {
    const k = keyOf(fid, name), x = get(k), gg = +g || 0;
    const c = { fid: fid || null, name: fid ? null : name || null, g: r1(((x && x.g) || 0) + gg), buy: gg > 0 ? gg : (x && x.buy) || 0, at: Date.now(), bought: gg > 0 || !x ? Date.now() : x.bought || null, alerted: false };
    if (!fid && !gg) c.g = null;                       // "have it" without an amount
    Docs.patch(P, { [k]: c }); if (gg || !fid) note(k, gg, why || 'bought');
    return k;
  }
  // take out what you used; returns true when that finished it
  function use(fid, g, why) {
    const x = fid && get(fid); if (!x || x.g == null || !(g > 0)) return false;
    const before = x.g, after = r1(Math.max(0, before - g));
    const c = Object.assign({}, x, { g: after, at: Date.now() }); delete c.k;
    const out = !isOut(x) && isOut(c);
    if (out) c.alerted = true;
    Docs.patch(P, { [fid]: c }); note(fid, -(before - after), why || 'used');
    return out;
  }
  function set(k, g, why) { const x = get(k); if (!x) return; const c = Object.assign({}, x, { g: g == null ? null : r1(Math.max(0, g)), at: Date.now(), alerted: false }); delete c.k; if (g > (x.g || 0)) c.buy = g; Docs.patch(P, { [k]: c }); note(k, (g || 0) - (x.g || 0), why || 'changed'); }
  function remove(k) { Docs.patch(P, { [k]: null }); note(k, 0, 'removed'); }
  // a recipe's ingredients for `portions` portions; returns the foods that ran out
  function takeRecipe(r, portions, why) {
    const f = portions / Math.max(1, +r.serves || 1), outs = [], used = [];
    for (const i of r.ingr || []) if (i.fid && i.g) { const g = i.g * f; if (get(i.fid)) used.push([i.fid, r1(g)]); if (use(i.fid, g, why || r.name)) outs.push(i.fid); }
    return { outs, used };
  }
  function giveBack(used, why) { for (const [fid, g] of used || []) { const x = get(fid); if (!x) continue; const c = Object.assign({}, x, { g: r1((x.g || 0) + g), alerted: false }); delete c.k; Docs.patch(P, { [fid]: c }); note(fid, g, why || 'put back'); } }

  // cooked portions waiting in the fridge or freezer
  const prepDoc = () => Docs.get(PREP, {}) || {};
  const prepped = () => Object.entries(prepDoc()).filter(([, x]) => x && x.n > 0).map(([rid, x]) => Object.assign({ rid }, x));
  function addPrepped(rid, n, keepDays) { const x = prepDoc()[rid]; const eatBy = keepDays ? addDays(todayKey(), keepDays) : null; Docs.patch(PREP, { [rid]: { n: r1(((x && x.n) || 0) + n), at: todayKey(), by: eatBy } }); }
  function takePrepped(rid, n) { const x = prepDoc()[rid]; if (!x || !(x.n > 0)) return 0; const t = Math.min(x.n, n); Docs.patch(PREP, { [rid]: Object.assign({}, x, { n: r1(x.n - t) }) }); return t; }
  function putPrepped(rid, n) { const x = prepDoc()[rid] || { at: todayKey() }; Docs.patch(PREP, { [rid]: Object.assign({}, x, { n: r1((x.n || 0) + n) }) }); }

  // logging food: cooked portions first, then the raw ingredients.
  // Returns { stk: what was taken (kept on the log entry, to undo), outs: foods that just ran out }
  function forLog(e, recipe) {
    if (recipe) {
      const port = +e.port || 1, fromPrep = takePrepped(recipe.id, port), rest = port - fromPrep;
      const res = rest > 0.01 ? takeRecipe(recipe, rest, recipe.name) : { outs: [], used: [] };
      return { stk: fromPrep || res.used.length ? { prep: fromPrep ? [recipe.id, fromPrep] : null, used: res.used } : null, outs: res.outs };
    }
    if (e.f && e.g && get(e.f)) { const out = use(e.f, e.g, e.nm); return { stk: { used: [[e.f, r1(e.g)]] }, outs: out ? [e.f] : [] }; }
    return { stk: null, outs: [] };
  }
  function undoLog(stk) { if (!stk) return; if (stk.prep) putPrepped(stk.prep[0], stk.prep[1]); giveBack(stk.used, 'log removed'); }

  // "You've used up: Avocado…" with an Add-to-list button; `before` puts another message first in the same toast
  function alertOut(fids, before) {
    const L = [...new Set(fids || [])].map(fid => ({ fid, f: Foods.byId(fid) })).filter(x => x.f);
    if (!L.length) { if (before) toast(before); return false; }
    const names = L.map(x => x.f.name.replace(/\s*\(.*?\)/g, '')).join(', ');
    toast(`${before ? before + ' — ' : ''}You’ve used up: ${names}. Buy ${L.length > 1 ? 'them' : 'it'} again before you cook ${L.length > 1 ? 'with them' : 'with it'} next time.`, [{ label: 'Add to list', fn: () => { for (const x of L) addToList(x.fid); toast('Added to your shopping list'); } }], 9000);
    return true;
  }
  function addToList(k) {
    const x = get(k) || { fid: k }, f = foodOf(x);
    if (Grocery.items().some(i => !i.done && (f ? i.fid === f.id : i.name === x.name))) return;
    Grocery.add(f ? { fid: f.id, name: f.name, g: Math.round(x.buy || (f.u && f.u.piece) || 100), aisle: CAT_AISLE[f.cat] || 'other', from: ['Used up'] } : { name: x.name, aisle: 'other', from: ['Used up'] });
  }
  // fresh food: use it by the shortest fridge time from the day it was bought
  function freshness(x) {
    const kp = x.fid && Keep.of(x.fid); if (!kp || !kp.f || !x.bought || !(x.g > 0)) return '';
    const U = { d: 1, w: 7, m: 30, y: 365 }, mn = kp.f[0] * U[kp.f[2]], mx = kp.f[1] * U[kp.f[2]]; if (mx > 21) return '';
    const age = Math.floor((keyDate(todayKey()) - keyDate(dkey(new Date(x.bought)))) / 864e5);
    if (age > mx) return '<span class="pill bad">past its fridge time — check it</span>';
    if (age >= mn) return '<span class="pill warn">use it today</span>';
    return `use by ${new Date(keyDate(dkey(new Date(x.bought))).getTime() + mn * 864e5).toLocaleDateString('en-GB', { weekday: 'short' })}`;
  }
  const gtxt = g => g >= 1000 ? r1(g / 1000) + ' kg' : Math.round(g) + ' g';
  const amount = x => x.g == null ? 'have it' : `${gtxt(x.g)}${foodOf(x) && x.g > 0 ? ' ' + approxCount(foodOf(x), x.g) : ''}`;

  function html() {
    const L = all(), out = L.filter(isOut), low = L.filter(isLow), ok = L.filter(x => !isOut(x) && !isLow(x)), pr = prepped();
    const row = (x, kind) => `<div class="item"><div class="ico">${kind === 'out' ? '⛔' : kind === 'low' ? '⚠️' : '✅'}</div><div class="body" data-a="k-edit" data-k="${esc(x.k)}"><div class="t">${esc(nameOf(x))}</div><div class="m">${kind === 'out' ? 'Finished' : esc(amount(x))}${kind !== 'out' && freshness(x) ? ' · ' + freshness(x) : x.fid && Keep.chip(x.fid) && kind !== 'out' ? ' · ' + Keep.chip(x.fid) : ''}</div></div>${kind !== 'ok' ? `<button class="btn small" data-a="k-buy" data-k="${esc(x.k)}">＋ List</button>` : ''}</div>`;
    const byAisle = xs => AISLES.map(([k, l]) => [l, xs.filter(x => (foodOf(x) ? CAT_AISLE[foodOf(x).cat] || 'other' : 'other') === k)]).filter(g => g[1].length);
    const H = Object.values(Docs.get(HIST, {}) || {}).filter(Boolean).sort((a, b) => b.t - a.t).slice(0, 12);
    return `<p class="sub" style="margin:0 0 12px">Tick things on your shopping list when you buy them and they’re added here. Finishing a recipe in Cook mode, or logging food, takes them out.</p>
      <div class="row wrap" style="gap:8px;margin:0 0 14px"><button class="btn small" data-a="k-add">＋ Add what I have</button>${out.length + low.length ? `<button class="btn small primary" data-a="k-buyall">🛒 Add finished & low to list (${out.length + low.length})</button>` : ''}</div>
      ${pr.length ? `<div class="sec">🍱 Cooked portions</div><div class="card">${pr.map(x => { const r = Recipes.get(x.rid); return r ? `<div class="item"><div class="ico">🍱</div><div class="body"><div class="t">${esc(r.name)}</div><div class="m">${x.n} portion${x.n === 1 ? '' : 's'} · cooked ${esc(niceDay(x.at))}${x.by ? ` · <b>eat by ${esc(niceDay(x.by))}</b> or freeze` : ''}</div></div><button class="icon-btn" data-a="k-prm" data-rid="${x.rid}" aria-label="Remove">×</button></div>` : ''; }).join('')}</div>` : ''}
      ${out.length ? `<div class="sec">⛔ Finished — buy again</div><div class="card">${out.map(x => row(x, 'out')).join('')}</div>` : ''}
      ${low.length ? `<div class="sec">⚠️ Running low</div><div class="card">${low.map(x => row(x, 'low')).join('')}</div>` : ''}
      ${ok.length ? byAisle(ok).map(([l, xs]) => `<div class="sec">${l}</div><div class="card">${xs.map(x => row(x, 'ok')).join('')}</div>`).join('') : out.length || low.length ? '' : '<div class="card"><div class="empty">Nothing here yet. Tick items on your shopping list as you buy them, or tap <b>＋ Add what I have</b>.</div></div>'}
      ${H.length ? `<details class="kmore" style="margin-top:12px"><summary>Recent changes</summary><div class="card" style="margin-top:8px">${H.map(h => { const x = get(h.k) || { k: h.k, fid: h.k.startsWith('n:') ? null : h.k, name: h.k.replace(/^n:/, '') }; return `<div class="item"><div class="body"><div class="t">${esc(nameOf(x))} <span class="sub">${h.d > 0 ? '+' + gtxt(h.d) : h.d < 0 ? '−' + gtxt(-h.d) : ''}</span></div><div class="m">${esc(h.why)} · ${esc(new Date(h.t).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' }))}</div></div></div>`; }).join('')}</div></details>` : ''}`;
  }

  function openEdit(k) {
    const x = get(k); if (!x) return;
    const f = foodOf(x), pc = piece(x);
    openSheet(`<h3>${esc(nameOf(x))}<span class="grow"></span>${CLOSE}</h3>
      <p class="sub" style="margin:0 0 10px">How much is left? ${pc ? `One ${esc(f.name.replace(/\s*\(.*?\)/g, '').toLowerCase())} is about ${Math.round(pc)} g.` : ''}</p>
      <div class="row" style="gap:8px"><input class="inp" id="k-g" type="number" min="0" inputmode="decimal" value="${x.g == null ? '' : x.g}" placeholder="grams"><span class="sub">g</span>${pc ? `<input class="inp" id="k-pc" type="number" min="0" step="0.5" inputmode="decimal" value="${x.g == null ? '' : r1(x.g / pc)}" style="width:90px"><span class="sub">pieces</span>` : ''}</div>
      ${f ? `<p class="sub" style="margin:10px 0 0">${Keep.chip(f.id) ? Keep.chip(f.id) + ' · ' : ''}<button type="button" class="linkbtn" data-keepguide="1" data-q="${esc(f.name.split(/[ ,(]/)[0])}">How to store it</button></p>` : ''}
      <div class="row wrap" style="gap:8px;margin-top:14px"><button class="btn danger" data-sa="k-del">Remove</button><button class="btn" data-sa="k-zero">It’s finished</button><span class="grow"></span><button class="btn primary" data-sa="k-save">Save</button></div>`);
    const box = $('#sheetBox');
    box.oninput = e => { if (e.target.id === 'k-pc' && pc) $('#k-g').value = Math.round((parseFloat(e.target.value) || 0) * pc); if (e.target.id === 'k-g' && pc && $('#k-pc')) $('#k-pc').value = r1((parseFloat(e.target.value) || 0) / pc); };
    box.onclick = e => {
      if (e.target.closest('[data-sa=close]')) return closeSheet();
      const a = e.target.closest('[data-sa]'); if (!a) return;
      if (a.dataset.sa === 'k-save') { const v = $('#k-g').value; set(k, v === '' ? null : parseFloat(v), 'you changed it'); closeSheet(); }
      if (a.dataset.sa === 'k-zero') { set(k, 0, 'finished'); closeSheet(); toast(nameOf(x) + ' is finished', [{ label: 'Add to list', fn: () => { addToList(k); toast('Added to your shopping list'); } }]); }
      if (a.dataset.sa === 'k-del') { remove(k); closeSheet(); }
    };
  }
  function openAddHave() {
    Food.pickFood('', f => {
      const pc = f.u && f.u.piece;
      openSheet(`<h3>${esc(f.name)}<span class="grow"></span>${CLOSE}</h3><p class="sub" style="margin:0 0 10px">How much do you have?</p>
        <div class="row" style="gap:8px"><input class="inp" id="k-g" type="number" min="0" inputmode="decimal" placeholder="grams" value="${pc ? Math.round(pc) : ''}"><span class="sub">g</span>${pc ? `<input class="inp" id="k-pc" type="number" min="0" step="0.5" inputmode="decimal" value="1" style="width:90px"><span class="sub">pieces</span>` : ''}</div>
        <div class="row" style="margin-top:14px"><span class="grow"></span><button class="btn primary" data-sa="k-addok">Add to my kitchen</button></div>`);
      const box = $('#sheetBox');
      box.oninput = e => { if (e.target.id === 'k-pc' && pc) $('#k-g').value = Math.round((parseFloat(e.target.value) || 0) * pc); if (e.target.id === 'k-g' && pc && $('#k-pc')) $('#k-pc').value = r1((parseFloat(e.target.value) || 0) / pc); };
      box.onclick = e => { if (e.target.closest('[data-sa=close]')) return closeSheet(); if (e.target.closest('[data-sa=k-addok]')) { add(f.id, parseFloat($('#k-g').value) || 0, 'you added it'); closeSheet(); toast(f.name + ' added to your kitchen'); } };
    });
  }
  function handle(a, el) {
    if (a === 'k-edit') { openEdit(el.dataset.k); return true; }
    if (a === 'k-buy') { addToList(el.dataset.k); toast('Added to your shopping list'); return true; }
    if (a === 'k-buyall') { const L = all().filter(x => isOut(x) || isLow(x)); for (const x of L) addToList(x.k); toast('Added ' + L.length + ' to your shopping list'); return true; }
    if (a === 'k-add') { openAddHave(); return true; }
    if (a === 'k-prm') { Docs.patch(PREP, { [el.dataset.rid]: null }); return true; }
    return false;
  }
  const outCount = () => all().filter(x => isOut(x) || isLow(x)).length;
  return { freshness, add, use, set, remove, get, all, have, isOut, isLow, takeRecipe, giveBack, addPrepped, takePrepped, putPrepped, prepped, forLog, undoLog, alertOut, addToList, html, handle, outCount, keyOf };
})();
