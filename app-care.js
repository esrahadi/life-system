/* Routine Reminder — Skin & Hair: product reminders in routine order, with photos, and "wash it out" follow-ups */
'use strict';

const SKIN_TYPES = [
  ['cleanser', 'Cleanser', 1, /cleans|face ?wash|foam|micellar|cleansing/i],
  ['toner', 'Toner', 2, /toner|essence|mist/i],
  ['mask', 'Mask', 3, /mask|peel-?off|clay/i],
  ['serum', 'Serum', 4, /serum|niacinamide|hyaluronic|vitamin ?c|ascorbic|ampoule|booster/i],
  ['treat', 'Treatment', 5, /retin|tretinoin|adapalene|differin|aha|bha|glycolic|salicylic|lactic|mandelic|azelaic|exfoli|acid|spot|acne|benzoyl/i],
  ['eye', 'Eye cream', 6, /\beye/i],
  ['moist', 'Moisturiser', 7, /moistur|cream|lotion|balm|gel-?cream|hydrat/i],
  ['oil', 'Face oil', 8, /\boil\b/i],
  ['spf', 'Sunscreen', 9, /spf|sun ?screen|sun ?block|sun ?cream|uv/i],
  ['other', 'Other', 10, null]
];
const HAIR_TYPES = [
  ['drops', 'Drops / treatment', 1, /drop|minox|solution|lotion|tonic|treatment|spray|foam|medic/i],
  ['serum', 'Serum', 2, /serum/i],
  ['oil', 'Oil', 3, /\boil\b/i],
  ['shampoo', 'Shampoo', 4, /shampoo/i],
  ['cond', 'Conditioner', 5, /condition/i],
  ['mask', 'Hair mask', 6, /mask/i],
  ['other', 'Other', 7, null]
];
// general tips (the product's own instructions, or a doctor's, come first)
const CARE_TIPS = {
  skin: {
    cleanser: 'First step: wash your face, then pat it dry.',
    toner: 'After cleansing, before serums.',
    mask: 'After cleansing. Leave it on for the time the pack says — most masks are used 1–2 times a week.',
    serum: 'After toner and before moisturiser — thin, watery products go on first.',
    eye: 'Pat a small amount gently around the eyes, before moisturiser.',
    moist: 'Locks everything in — after serums and treatments.',
    oil: 'Goes on last at night, after moisturiser.',
    spf: 'Last step every morning. Reapply about every 2 hours when you’re out in the sun.',
    other: 'Follow the instructions on the pack.'
  },
  hair: {
    drops: 'Follow your doctor’s or the pack’s instructions for how much to use and how long to leave it in.',
    serum: 'Usually used on damp or dry lengths — follow the pack.',
    oil: 'Follow the pack for how long to leave it in before washing.',
    shampoo: 'Follow the pack.', cond: 'Follow the pack.', mask: 'Follow the pack for how long to leave it on.', other: 'Follow the instructions on the pack.'
  }
};
const isRetinoid = n => /retin|tretinoin|adapalene|differin/i.test(n || '');
const isAcid = n => /\baha\b|\bbha\b|glycolic|salicylic|lactic|mandelic|exfoli|peel/i.test(n || '');
const CARE_QUICK = [['skin', 'Cleanser'], ['skin', 'Serum'], ['skin', 'Moisturiser'], ['skin', 'Sunscreen'], ['skin', 'Retinol'], ['hair', 'Hair drops'], ['hair', 'Hair oil'], ['hair', 'Hair mask']];
const CARE_SLOT = [['am', 'Morning'], ['pm', 'Night'], ['custom', 'Pick a time']];
const CARE_OFTEN = [['d1', 'Every day'], ['w', 'Certain days'], ['n', 'Every few days']];

const Care = (() => {
  const C = { k: null };
  const rows = () => Rem.all().filter(r => r.rule && r.rule.care);
  const washes = () => Rem.all().filter(r => r.rule && r.rule.washOf && !r.done);
  const types = cat => cat === 'hair' ? HAIR_TYPES : SKIN_TYPES;
  const typeOf = (cat, k) => types(cat).find(t => t[0] === k) || types(cat)[types(cat).length - 1];
  const guessType = (cat, name) => { const t = types(cat).find(x => x[3] && x[3].test(name || '')); return t ? t[0] : null; };
  const T12 = s => Sched.t12(s);
  const hm = s => Sched.hm(s);
  const minToHm = v => { v = ((v % 1440) + 1440) % 1440; return pad(Math.floor(v / 60)) + ':' + pad(v % 60); };
  const slotName = (cat, slot) => cat === 'hair' ? (slot === 'am' ? 'Morning hair care' : slot === 'pm' ? 'Night hair care' : 'Hair care') : (slot === 'am' ? 'Morning skincare' : slot === 'pm' ? 'Night skincare' : 'Skincare');
  const emoji = cat => cat === 'hair' ? '💇' : '🧴';
  const order = r => (r.rule.care.cat === 'hair' ? 100 : 0) + typeOf(r.rule.care.cat, r.rule.care.type)[2];
  function groupsOf(cat) {
    const G = new Map();
    for (const r of rows()) { if (r.rule.care.cat !== cat) continue; const g = r.rule.care.g; if (!G.has(g)) G.set(g, []); G.get(g).push(r); }
    return [...G.entries()].map(([g, list]) => ({ g, list: list.sort((a, b) => (a.rule.at || '') < (b.rule.at || '') ? -1 : 1), c: list[0].rule.care, enabled: list.some(r => r.enabled !== false) }))
      .sort((a, b) => order(a.list[0]) - order(b.list[0]));
  }
  function oftenText(rule) {
    if (rule.kind === 'days') return (rule.every | 0) > 1 ? ((rule.every | 0) === 2 ? 'Every other day' : 'Every ' + rule.every + ' days') : 'Every day';
    if (rule.kind === 'weekly') { const d = (rule.days || []).slice().sort(); return d.length === 7 ? 'Every day' : d.map(x => DN[x]).join(', '); }
    return '';
  }
  function thumb(g, size) {
    const src = Photos.get(g); if (!src) return '';
    return `<button class="thumb ${size || ''}" data-a="care-photo" data-g="${esc(g)}" aria-label="See photo"><img src="${src}" alt=""></button>`;
  }
  // products in the same routine are reminded one after another, 2 minutes apart, in the right order
  async function resequence() {
    const M = Meals.get();
    for (const slot of ['am', 'pm']) {
      const list = rows().filter(r => r.rule.care.slot === slot && r.enabled !== false).sort((a, b) => order(a) - order(b) || (Date.parse(a.created_at || 0) - Date.parse(b.created_at || 0)));
      let i = 0;
      for (const r of list) {
        const at = minToHm(hm(M[slot]) + 2 * i++);
        if (r.rule.at === at) continue;
        const rule = Object.assign({}, r.rule, { at });
        await Rem.update(r.id, { rule, next_at: iso(retime(r, rule)) });
      }
    }
  }

  /* ---------- the "wash it out" follow-up, created when a product is ticked as applied ---------- */
  async function afterDone(r) {
    const c = r.rule.care, w = c && c.wash; if (!w) return;
    if (washes().some(x => x.rule.washOf === r.id && x.enabled !== false)) return;
    const tk = todayKey(), day = w.when === 'same' ? tk : addDays(tk, 1);
    let at = Parse.at(day, w.at || '21:00');
    if (at <= Date.now()) at = Date.now() + 30 * 60000;
    const d = new Date();
    await Rem.add({
      title: '🚿 ' + (w.text || 'Wash out ' + c.name), note: c.name + ' went on ' + DN[d.getDay()] + ' ' + d.getDate() + ' ' + MN[d.getMonth()] + ' at ' + t12(d), next: at,
      rule: { kind: 'none', tz: TZ, washOf: r.id, nag: Prefs.get().nag || 10, nagMax: 6 }
    });
  }
  async function afterUndone(r) {
    for (const x of washes().filter(x => x.rule.washOf === r.id && x.enabled !== false && !x.last_sent_at)) { try { await Rem.remove(x.id); } catch (_) { } }
  }

  /* ---------- screen ---------- */
  function todayItem(r, d) {
    const c = r.rule.care, taken = d.state === 'taken';
    const st = taken ? `<span class="pill good">✓ Done ${esc(t12(new Date(d.at)))}</span>` : d.state === 'due' ? '<span class="pill bad">Now</span>' : d.state === 'snoozed' ? `<span class="pill">Snoozed · ${esc(t12(new Date(d.at)))}</span>` : '';
    const nextWash = c.wash ? washes().find(x => x.rule.washOf === r.id) : null;
    return `<div class="item ${taken ? 'isdone' : ''}"><button class="tick" data-a="${taken ? 'care-undo' : 'care-do'}" data-id="${r.id}" aria-label="Done">${CHECK}</button>
      <div class="mtime">${esc(T12(r.rule.at))}</div>${thumb(c.g, 'sm')}
      <div class="body" data-a="care-edit" data-g="${esc(c.g)}"><div class="t">${esc(c.name)}</div>
        <div class="m">${esc(typeOf(c.cat, c.type)[1])}${c.note ? ' · ' + esc(c.note) : ''}${c.wash ? ' · then ' + esc((c.wash.text || 'wash it out').replace(/^./, x => x.toLowerCase())) + ' ' + (c.wash.when === 'same' ? 'tonight' : 'the next day') : ''}</div>
        ${st || nextWash ? `<div style="margin-top:5px">${st}${nextWash ? ` <span class="pill">🚿 ${esc(whenText(Date.parse(nextWash.next_at), true))}</span>` : ''}</div>` : ''}</div>
      ${d.state === 'due' ? `<button class="btn small" data-a="snooze" data-id="${r.id}" data-n="10">Snooze</button>` : ''}</div>`;
  }
  function washItem(x) {
    const next = x.next_at ? Date.parse(x.next_at) : null, due = x.enabled === false || (next && next <= Date.now());
    return `<div class="item ${due ? 'now' : ''}"><button class="tick" data-a="done" data-id="${x.id}" aria-label="Done">${CHECK}</button>
      <div class="body" data-a="edit" data-id="${x.id}"><div class="t">${esc(x.title)}</div><div class="m">${due ? '<span class="late">Due ' + esc(whenText(next || Date.now(), true)) + '</span>' : '<b>' + esc(whenText(next)) + '</b>'}${x.note ? ' · ' + esc(x.note) : ''}</div></div>
      ${due ? `<button class="btn small" data-a="snooze" data-id="${x.id}" data-n="10">Snooze</button>` : ''}</div>`;
  }
  function groupItem(G) {
    const c = G.c, r0 = G.list[0];
    const when = G.list.map(r => (r.rule.care.slot === 'custom' ? '' : (r.rule.care.slot === 'am' ? 'Morning' : 'Night') + ' · ') + T12(r.rule.at)).join(' & ');
    const nx = G.list.map(r => r.next_at ? Date.parse(r.next_at) : 0).filter(Boolean).sort((a, b) => a - b)[0];
    return `<div class="item">${thumb(G.g) || `<div class="ico">${emoji(c.cat)}</div>`}<div class="body" data-a="care-edit" data-g="${esc(G.g)}">
        <div class="t">${esc(c.name)} <span class="dose">${esc(typeOf(c.cat, c.type)[1])}</span></div>
        <div class="m">${esc(when)} · ${esc(oftenText(r0.rule))}${G.enabled ? (nx ? ' · next ' + esc(whenText(nx, true)) : '') : ' · paused'}${c.wash ? '<br>🚿 Reminds you to ' + esc((c.wash.text || 'wash it out').replace(/^./, x => x.toLowerCase())) + (c.wash.when === 'same' ? ' that night' : ' the next day') + ' at ' + esc(T12(c.wash.at)) : ''}</div></div>
      <button class="switch ${G.enabled ? 'on' : ''}" data-a="care-toggle" data-g="${esc(G.g)}" aria-label="On or off"></button></div>`;
  }
  function warnings() {
    const pmDays = pred => rows().filter(r => r.enabled !== false && r.rule.care.cat === 'skin' && r.rule.care.slot !== 'am' && pred(r.rule.care.name));
    const a = pmDays(isRetinoid), b = pmDays(isAcid);
    if (!a.length || !b.length) return '';
    const days = r => r.rule.kind === 'weekly' ? r.rule.days || [] : [0, 1, 2, 3, 4, 5, 6];
    const clash = a.some(x => b.some(y => days(x).some(d => days(y).includes(d))));
    return clash ? `<div class="card pad"><p class="warnline">⚠️ <b>${esc(a[0].rule.care.name)}</b> and <b>${esc(b[0].rule.care.name)}</b> are both on some of the same nights. Retinol and exfoliating acids together can irritate your skin — many people use them on different nights. Tap one and choose “Certain days”.</p></div>` : '';
  }
  function summary() {
    if (!rows().length) return null;
    const snoozes = Rem.all().filter(x => x.rule && x.rule.snoozeOf && !x.done);
    const L = rows().filter(r => r.enabled !== false).map(r => ({ r, d: dayState(r, snoozes) })).filter(x => x.d);
    const left = L.filter(x => x.d.state !== 'taken').sort((a, b) => (a.r.rule.at || '') < (b.r.rule.at || '') ? -1 : 1);
    return { total: L.length, done: L.length - left.length, next: left[0] || null, wash: washes().sort((a, b) => Date.parse(a.next_at || 0) - Date.parse(b.next_at || 0))[0] || null };
  }
  function html() {
    const M = Meals.get(), skin = groupsOf('skin'), hair = groupsOf('hair'), has = skin.length + hair.length > 0;
    const snoozes = Rem.all().filter(x => x.rule && x.rule.snoozeOf && !x.done);
    const L = rows().filter(r => r.enabled !== false).map(r => ({ r, d: dayState(r, snoozes) })).filter(x => x.d).sort((a, b) => (a.r.rule.at || '') < (b.r.rule.at || '') ? -1 : 1);
    const am = L.filter(x => x.r.rule.care.slot === 'am'), pm = L.filter(x => x.r.rule.care.slot === 'pm'), other = L.filter(x => x.r.rule.care.slot === 'custom');
    const W = washes().sort((a, b) => Date.parse(a.next_at || 0) - Date.parse(b.next_at || 0));
    const block = (title, list) => list.length ? `<div class="sec">${title} <span class="n">${list.filter(x => x.d.state === 'taken').length} of ${list.length} done</span></div><div class="card">${list.map(x => todayItem(x.r, x.d)).join('')}</div>` : '';
    return `<div id="pushBanner"></div>
      <button class="capture" data-a="care-add"><span class="plus">+</span>Add a skincare or hair product</button>
      ${!has ? `<div class="card pad"><p style="margin:0 0 8px"><b>Your skincare & hair care</b></p>
        <p class="sub" style="margin:0 0 12px">Add each product with a photo. I’ll put them in the right order and remind you when it’s time for each one — morning, night, or on certain days. For hair treatments, I can also remind you to wash them out.</p>
        <div class="chips">${CARE_QUICK.map(([c, n]) => `<button class="chip" data-a="care-quick" data-c="${c}" data-n="${esc(n)}">${c === 'hair' ? '💇' : '🧴'} ${esc(n)}</button>`).join('')}</div></div>` : ''}
      ${W.length ? `<div class="sec now">🚿 Wash it out</div><div class="card">${W.map(washItem).join('')}</div>` : ''}
      ${block('☀️ This morning', am)}${block('🌙 Tonight', pm)}${block('Other times today', other)}
      ${has && !L.length ? '<div class="sec">Today</div><div class="card"><div class="empty">Nothing else today.</div></div>' : ''}
      ${warnings()}
      ${skin.length ? `<div class="sec">My skincare <span class="n">${skin.length}</span></div><div class="card">${skin.map(groupItem).join('')}</div>` : ''}
      ${hair.length ? `<div class="sec">My hair care <span class="n">${hair.length}</span></div><div class="card">${hair.map(groupItem).join('')}</div>` : ''}
      <div class="sec">Routine times<span class="grow"></span><button data-a="care-times">Change</button></div>
      <div class="card pad"><div class="mealrow"><span>☀️ Morning <b>${T12(M.am)}</b></span><span>🌙 Night <b>${T12(M.pm)}</b></span></div>
        <p class="sub" style="margin:8px 0 0">Products in the same routine remind you one after another, 2 minutes apart, in the right order.</p></div>
      <p class="sub disclaimer">Tips here are general. Follow the instructions on each product, and your doctor’s for any medicated treatment.</p>`;
  }

  /* ---------- add / edit ---------- */
  function stateFromGroup(g) {
    const list = rows().filter(r => r.rule.care.g === g); if (!list.length) return null;
    const r0 = list[0], c = r0.rule.care, rule = r0.rule;
    const custom = list.find(r => r.rule.care.slot === 'custom');
    return {
      g, gid: g, cat: c.cat, name: c.name, type: c.type, typeTouched: true, slots: list.map(r => r.rule.care.slot), custom: custom ? custom.rule.at : '20:00',
      often: rule.kind === 'weekly' ? 'w' : (rule.every | 0) > 1 ? 'n' : 'd1', days: rule.days && rule.days.length ? rule.days.slice() : [new Date().getDay()],
      every: (rule.every | 0) > 1 ? rule.every : 2, start: r0.next_at ? dkey(new Date(Date.parse(r0.next_at))) : todayKey(),
      wash: !!c.wash, washWhen: c.wash ? c.wash.when : 'next', washAt: c.wash ? c.wash.at : '21:00', washText: c.wash ? c.wash.text : 'Take a bath & wash your hair',
      nag: !!rule.nag, note: c.note || '', photo: Photos.get(g), photoChanged: false, rows: list
    };
  }
  function openForm(opt) {
    opt = opt || {};
    const st = opt.g ? stateFromGroup(opt.g) : null;
    const cat = opt.cat || 'skin';
    C.k = st || { g: null, gid: 'g' + uid(), cat, name: opt.name || '', type: null, typeTouched: false, slots: [], custom: '20:00', often: 'd1', days: [new Date().getDay()], every: 2, start: todayKey(),
      wash: false, washWhen: 'next', washAt: '21:00', washText: 'Take a bath & wash your hair', nag: false, note: '', photo: null, photoChanged: false, rows: [] };
    const k = C.k;
    if (!st) applyGuess(true);
    openSheet(`<h3>${k.g ? 'Edit' : 'Add a product'}<span class="grow"></span>${CLOSE}</h3>
      <div class="chips seg" id="k-cat"></div>
      <div class="field" style="margin-top:12px"><label for="k-name">Product name</label><input class="inp big" id="k-name" placeholder="e.g. Niacinamide serum, hair drops" autocomplete="off" value="${esc(k.name)}"></div>
      <div class="field"><label>Photo <span class="sub" style="font-weight:500">(optional)</span></label><div id="k-photo"></div><input type="file" accept="image/*" id="k-file" class="visually-hidden"></div>
      <div class="lbl">What is it?</div><div class="chips" id="k-type"></div>
      <div id="k-tip" style="margin-top:12px"></div>
      <div class="lbl">When?</div><div class="chips" id="k-slot"></div>
      <div class="field hidden" id="k-customf" style="margin-top:10px"><label for="k-custom">Time</label><input class="inp" type="time" id="k-custom" value="${esc(k.custom)}"></div>
      <div class="lbl">How often?</div><div class="chips" id="k-often"></div>
      <div id="k-oftenx" style="margin-top:10px"></div>
      <div id="k-washwrap"></div>
      <div class="toggle" data-k="nag"><button type="button" class="switch ${k.nag ? 'on' : ''}" id="k-nag"></button><div class="txt">Keep reminding me until I tap Done<small>Again every ${Prefs.get().nag || 10} min, up to an hour</small></div></div>
      <div class="field"><label for="k-note">Note (optional)</label><input class="inp" id="k-note" placeholder="e.g. 2 pumps · avoid eye area" autocomplete="off" value="${esc(k.note)}"></div>
      <div class="preview" id="k-prev"></div>
      <div class="row" style="margin-top:12px">${k.g ? '<button class="btn danger" data-sa="k-del">Delete</button>' : ''}<span class="grow"></span><button class="btn primary" data-sa="k-save" id="k-save">${k.g ? 'Save' : 'Add & remind me'}</button></div>`);
    const box = $('#sheetBox');
    box.oninput = e => {
      const id = e.target.id;
      if (id === 'k-name') { k.name = e.target.value; applyGuess(); renderPhoto(); }
      else if (id === 'k-note') k.note = e.target.value;
      else if (id === 'k-custom') k.custom = e.target.value;
      else if (id === 'k-every') k.every = Math.max(2, parseInt(e.target.value, 10) || 2);
      else if (id === 'k-start') k.start = e.target.value || todayKey();
      else if (id === 'k-washat') k.washAt = e.target.value || '21:00';
      else if (id === 'k-washtext') k.washText = e.target.value;
      else return;
      refresh();
    };
    box.onchange = async e => {
      if (e.target.id !== 'k-file') return;
      const f = e.target.files && e.target.files[0]; e.target.value = '';
      if (!f) return;
      $('#k-photo').innerHTML = '<span class="sub">Adding photo…</span>'; $('#k-photo')._h = null;
      await PhotoField.fromFile(f);
    };
    box.onclick = async e => {
      if (e.target.closest('[data-sa=close]')) return closeSheet();
      const cc = e.target.closest('#k-cat .chip'); if (cc) { if (k.cat !== cc.dataset.v) { k.cat = cc.dataset.v; k.typeTouched = false; applyGuess(true); } return refresh(); }
      const t = e.target.closest('#k-type .chip'); if (t) { k.type = t.dataset.v; k.typeTouched = true; applyDefaults(); return refresh(); }
      const sl = e.target.closest('#k-slot .chip'); if (sl) { const v = sl.dataset.v; k.slots = k.slots.includes(v) ? k.slots.filter(x => x !== v) : k.slots.concat(v); k.slotTouched = true; return refresh(); }
      const of = e.target.closest('#k-often .chip'); if (of) { k.often = of.dataset.v; k.oftenTouched = true; renderOftenX(); return refresh(); }
      const d = e.target.closest('#k-days button'); if (d) { const v = +d.dataset.d; k.days = k.days.includes(v) ? k.days.filter(x => x !== v) : k.days.concat(v); d.classList.toggle('on'); return refresh(); }
      const ww = e.target.closest('#k-washwhen .chip'); if (ww) { k.washWhen = ww.dataset.v; return refresh(); }
      const tg = e.target.closest('.toggle');
      if (tg && tg.dataset.k === 'nag') { k.nag = !k.nag; k.nagTouched = true; $('#k-nag').classList.toggle('on', k.nag); return refresh(); }
      if (tg && tg.dataset.k === 'wash') { k.wash = !k.wash; k.washTouched = true; if (k.wash && !k.nagTouched) { k.nag = true; $('#k-nag').classList.add('on'); } return refresh(); }
      const a = e.target.closest('[data-sa]'); if (!a) return;
      if (a.dataset.sa === 'k-save') return save();
      if (a.dataset.sa === 'k-del') return del();
      if (a.dataset.sa === 'k-rmph') { k.photo = null; k.photoChanged = true; return renderPhoto(); }
      if (a.dataset.sa === 'k-view' && k.photo) return viewPhoto(k.photo, k.name);
    };
    PhotoField.bind(k, renderPhoto);
    renderPhoto(); renderOftenX(); refresh();
    if (!k.name) $('#k-name').focus();
  }
  function renderPhoto() {
    const k = C.k, el = $('#k-photo'); if (!el) return;
    const h = PhotoField.html('k', k);
    if (el._h !== h) { el._h = h; el.innerHTML = h; }
  }
  // guess the type from the name, then sensible defaults for that type
  function applyGuess(force) {
    const k = C.k;
    if (!k.typeTouched || force) { const t = guessType(k.cat, k.name); if (t || force) k.type = t || (force ? null : k.type); }
    applyDefaults();
  }
  function applyDefaults() {
    const k = C.k; if (k.g) return;
    const t = k.type;
    if (!k.slotTouched) k.slots = k.cat === 'hair' ? (t === 'drops' ? ['am'] : t ? ['pm'] : []) : (t === 'spf' || (t === 'serum' && /vitamin ?c|ascorb/i.test(k.name)) ? ['am'] : (t === 'treat' || t === 'oil' || t === 'mask') ? ['pm'] : t ? ['am', 'pm'] : []);
    if (!k.oftenTouched) {
      if (k.cat === 'hair' && t === 'drops') { k.often = 'n'; k.every = 2; }
      else if (t === 'mask' || (k.cat === 'skin' && t === 'treat' && isAcid(k.name))) { k.often = 'w'; k.days = [new Date().getDay()]; }
      else k.often = 'd1';
      renderOftenX();
    }
    if (!k.washTouched) k.wash = k.cat === 'hair' && t === 'drops';
    if (!k.nagTouched) k.nag = k.cat === 'hair' && t === 'drops';
    const n = $('#k-nag'); if (n) n.classList.toggle('on', k.nag);
  }
  function renderOftenX() {
    const k = C.k, el = $('#k-oftenx'); if (!el) return;
    if (k.often === 'w') el.innerHTML = `<div class="field"><label>On</label><div class="days7" id="k-days">${DN.map((n, i) => `<button type="button" data-d="${i}" class="${k.days.includes(i) ? 'on' : ''}">${n}</button>`).join('')}</div></div>`;
    else if (k.often === 'n') el.innerHTML = `<div class="grid2"><div class="field"><label for="k-every">Every … days</label><input class="inp" type="number" min="2" inputmode="numeric" id="k-every" value="${k.every}"></div><div class="field"><label for="k-start">Next time</label><input class="inp" type="date" id="k-start" value="${esc(k.start)}"></div></div>`;
    else el.innerHTML = '';
  }
  function slotTime(slot) { const k = C.k, M = Meals.get(); return slot === 'custom' ? (k.custom || '20:00') : M[slot]; }
  function build() {
    const k = C.k, out = [];
    for (const slot of ['am', 'pm', 'custom'].filter(s => k.slots.includes(s))) {
      const at = slotTime(slot), rule = { tz: TZ, at };
      if (k.often === 'w') Object.assign(rule, { kind: 'weekly', days: k.days.slice().sort() });
      else if (k.often === 'n') Object.assign(rule, { kind: 'days', every: Math.max(2, k.every | 0 || 2) });
      else Object.assign(rule, { kind: 'days', every: 1 });
      if (k.nag) { rule.nag = Prefs.get().nag || 10; rule.nagMax = 6; }
      const wash = k.cat === 'hair' && k.wash ? { when: k.washWhen, at: k.washAt || '21:00', text: (k.washText || '').trim() || 'Wash it out' } : null;
      rule.care = { g: k.gid, cat: k.cat, name: k.name.trim(), type: k.type || 'other', slot, note: k.note.trim(), wash };
      const typeName = typeOf(k.cat, k.type || 'other')[1];
      out.push({ slot, rule, title: emoji(k.cat) + ' ' + rule.care.name, note: slotName(k.cat, slot) + ' · ' + typeName + (rule.care.note ? ' · ' + rule.care.note : '') });
    }
    return out;
  }
  function refresh() {
    const k = C.k; if (!k || !$('#k-cat')) return;
    $('#k-cat').innerHTML = [['skin', '🧴 Skin'], ['hair', '💇 Hair']].map(([v, l]) => `<button type="button" class="chip ${k.cat === v ? 'on' : ''}" data-v="${v}">${l}</button>`).join('');
    $('#k-type').innerHTML = types(k.cat).map(([v, l]) => `<button type="button" class="chip ${k.type === v ? 'on' : ''}" data-v="${v}">${l}</button>`).join('');
    const tip = k.type ? CARE_TIPS[k.cat][k.type] : '';
    let extra = '';
    if (k.cat === 'skin' && isRetinoid(k.name)) extra = 'Retinoids go on at night only, on dry skin. Many people start with 2–3 nights a week. Use sunscreen every morning, and avoid using it on the same night as exfoliating acids (AHA/BHA).';
    else if (k.cat === 'skin' && isAcid(k.name)) extra = 'Exfoliating acids are usually used a few nights a week, not every night at first. Avoid the same night as retinol, and use sunscreen in the morning.';
    else if (k.cat === 'skin' && /vitamin ?c|ascorb/i.test(k.name)) extra = 'Vitamin C serums are usually used in the morning, under sunscreen.';
    $('#k-tip').innerHTML = tip || extra ? `<div class="tipbox"><b>💡 ${esc(k.name.trim() || typeOf(k.cat, k.type)[1])}</b>${extra ? '<p>' + esc(extra) + '</p>' : ''}${tip ? '<p>' + esc(tip) + '</p>' : ''}<small>General tip — the product’s own instructions${k.cat === 'hair' && k.type === 'drops' ? ' and your doctor’s' : ''} come first.</small></div>` : '';
    const M = Meals.get();
    $('#k-slot').innerHTML = CARE_SLOT.map(([v, l]) => `<button type="button" class="chip ${k.slots.includes(v) ? 'on' : ''}" data-v="${v}">${l}${v !== 'custom' ? ' <span class="ct">' + T12(M[v]) + '</span>' : ''}</button>`).join('');
    $('#k-customf').classList.toggle('hidden', !k.slots.includes('custom'));
    $('#k-often').innerHTML = CARE_OFTEN.map(([v, l]) => `<button type="button" class="chip ${k.often === v ? 'on' : ''}" data-v="${v}">${l}</button>`).join('');
    // wash-out follow-up (hair)
    const ww = $('#k-washwrap');
    const washHTML = k.cat !== 'hair' ? '' : `<div class="toggle" data-k="wash"><button type="button" class="switch ${k.wash ? 'on' : ''}" id="k-wash"></button><div class="txt">After I use it, remind me to wash it out<small>When you tap Done, I’ll set a reminder — e.g. to take a bath the next night</small></div></div>
      <div class="${k.wash ? '' : 'hidden'}" id="k-washf"><div class="chips" id="k-washwhen">${[['same', 'The same night'], ['next', 'The next day']].map(([v, l]) => `<button type="button" class="chip ${k.washWhen === v ? 'on' : ''}" data-v="${v}">${l}</button>`).join('')}</div>
        <div class="grid2" style="margin-top:10px"><div class="field"><label for="k-washat">At</label><input class="inp" type="time" id="k-washat" value="${esc(k.washAt)}"></div><div class="field"><label for="k-washtext">Reminder says</label><input class="inp" id="k-washtext" value="${esc(k.washText)}"></div></div></div>`;
    if (ww._h !== k.cat + k.wash + k.washWhen) { ww._h = k.cat + k.wash + k.washWhen; ww.innerHTML = washHTML; }
    // preview
    const doses = build();
    let prev;
    if (!k.name.trim()) prev = `<span>${emoji(k.cat)}</span><span class="sub">Type the product name, or add a photo.</span>`;
    else if (!k.slots.length) prev = '<span>⏰</span><span class="sub">Choose when you use it.</span>';
    else if (k.often === 'w' && !k.days.length) prev = '<span>📅</span><span class="sub">Pick at least one day.</span>';
    else {
      const start = k.often === 'n' ? Parse.at(k.start || todayKey(), '00:00') : null;
      const first = Math.min(...doses.map(d => Sched.first(d.rule, Date.now(), start)));
      const w = doses[0].rule.care.wash;
      prev = `<span>${emoji(k.cat)}</span><span><b>${esc(k.name.trim())}</b><br>${doses.map(d => `<span class="sub">${d.slot === 'am' ? '☀️ Morning' : d.slot === 'pm' ? '🌙 Night' : '⏰ At'} · around ${esc(T12(d.rule.at))}</span><br>`).join('')}<span class="sub">${esc(oftenText(doses[0].rule))}${k.nag ? ' · keeps reminding' : ''}</span><br>${w ? `<span class="sub">🚿 Then: “${esc(w.text)}” ${w.when === 'same' ? 'that night' : 'the next day'} at ${esc(T12(w.at))}</span><br>` : ''}<span class="sub">First reminder: <b>${esc(whenText(first))}</b></span></span>`;
    }
    $('#k-prev').innerHTML = prev;
    $('#k-save').disabled = !(k.name.trim() && k.slots.length && !(k.often === 'w' && !k.days.length));
  }
  async function save() {
    const k = C.k, doses = build();
    if (!k.name.trim()) return toast('Type the product name first.');
    if (!doses.length) return toast('Choose when you use it.');
    $('#k-save').disabled = true;
    const start = k.often === 'n' ? Parse.at(k.start || todayKey(), '00:00') : null;
    try {
      const existing = (k.rows || []).slice();
      for (const d of doses) {
        const old = existing.find(r => r.rule.care.slot === d.slot);
        if (old) {
          existing.splice(existing.indexOf(old), 1);
          const keep = {}; for (const x of ['lastDone', 'log', 'snoozedAt']) if (old.rule[x] != null) keep[x] = old.rule[x];
          const rule = Object.assign({}, d.rule, keep);
          const after = keep.lastDone && dkey(new Date(Date.parse(keep.lastDone))) === todayKey() ? Parse.at(addDays(todayKey(), 1), '00:00') : null;
          const nx = Sched.first(rule, Date.now(), Math.max(start || 0, after || 0) || null);
          await Rem.update(old.id, { title: d.title, note: d.note, rule, next_at: iso(nx), enabled: true, done: false });
        } else {
          await Rem.add({ title: d.title, note: d.note, rule: d.rule, next: Sched.first(d.rule, Date.now(), start) });
        }
      }
      for (const r of existing) await Rem.remove(r.id);
      let photoErr = null;
      if (k.photoChanged) { try { if (k.photo) await Photos.set(k.gid, k.photo); else await Photos.remove(k.gid); } catch (x) { photoErr = x; } }
      await resequence();
      closeSheet();
      const mine = rows().filter(r => r.rule.care.g === k.gid).map(r => r.next_at ? Date.parse(r.next_at) : Infinity);
      if (photoErr) return toast('Saved, but the photo couldn’t be uploaded: ' + errMsg(photoErr), [], 8000);
      toast((k.g ? 'Saved' : k.name.trim() + ' added') + (mine.length ? ' · next reminder ' + whenText(Math.min(...mine)) : ''), S.push === 'on' ? [] : [{ label: 'Turn on pop-ups', fn: () => Push.enable().then(() => { toast('Pop-ups are on ✓'); render(); }).catch(e => toast(errMsg(e))) }]);
    } catch (e) { toast(errMsg(e)); const b = $('#k-save'); if (b) b.disabled = false; }
  }
  async function del() {
    const k = C.k, list = (k.rows || []).slice(); if (!list.length) return closeSheet();
    try {
      for (const r of list) await Rem.remove(r.id);
      await resequence();
      closeSheet();
      const g = k.gid;
      setTimeout(() => { if (!rows().some(r => r.rule.care.g === g)) Photos.remove(g); }, 9000);
      toast(k.name + ' deleted', [{ label: 'Undo', fn: async () => { try { for (const r of list) await Rem.add({ title: r.title, note: r.note, rule: r.rule, next: retime({ next_at: null, rule: r.rule }, r.rule) }); await resequence(); } catch (x) { toast(errMsg(x)); } } }]);
    } catch (x) { toast(errMsg(x)); }
  }
  async function toggle(g) {
    const list = rows().filter(r => r.rule.care.g === g); if (!list.length) return;
    const on = list.some(r => r.enabled !== false);
    for (const r of list) {
      if (on) await Rem.update(r.id, { enabled: false, rule: withoutNag(r.rule) });
      else await Rem.update(r.id, { enabled: true, next_at: iso(retime({ next_at: null, rule: r.rule }, r.rule)) });
    }
    await resequence();
    toast(on ? 'Paused — no reminders until you switch it back on' : 'Back on ✓');
  }
  function openTimes() {
    const M = Meals.get();
    openSheet(`<h3>Routine times<span class="grow"></span>${CLOSE}</h3>
      <p class="sub" style="margin:0 0 12px">When you usually do your morning and night routines.</p>
      <div class="grid2"><div class="field"><label for="ct-am">☀️ Morning</label><input class="inp" type="time" id="ct-am" value="${M.am}"></div>
        <div class="field"><label for="ct-pm">🌙 Night</label><input class="inp" type="time" id="ct-pm" value="${M.pm}"></div></div>
      <button class="btn primary" style="width:100%;margin-top:6px" data-sa="ct-save">Save</button>`);
    $('#sheetBox').onclick = async e => {
      if (e.target.closest('[data-sa=close]')) return closeSheet();
      if (!e.target.closest('[data-sa=ct-save]')) return;
      const v = {}; for (const x of ['am', 'pm']) { const t = $('#ct-' + x).value; if (/^\d\d:\d\d$/.test(t)) v[x] = t; }
      await Meals.set(v);
      try { await resequence(); closeSheet(); toast('Routine times saved'); } catch (x) { toast(errMsg(x)); }
    };
  }
  async function handle(a, el) {
    if (a === 'care-add') { openForm({ cat: 'skin' }); return true; }
    if (a === 'care-quick') { openForm({ cat: el.dataset.c, name: el.dataset.n }); return true; }
    if (a === 'care-edit') { openForm({ g: el.dataset.g }); return true; }
    if (a === 'care-do') { if (navigator.vibrate) navigator.vibrate(12); const id = el.dataset.id, r = Rem.find(id); await Rem.done(id); toast(r && r.rule.care && r.rule.care.wash ? 'Done ✓ · I’ll remind you to wash it out' : 'Done ✓', [{ label: 'Undo', fn: () => Rem.undone(id).catch(x => toast(errMsg(x))) }]); return true; }
    if (a === 'care-undo') { await Rem.undone(el.dataset.id); toast('Marked as not done'); return true; }
    if (a === 'care-toggle') { await toggle(el.dataset.g); return true; }
    if (a === 'care-times') { openTimes(); return true; }
    if (a === 'care-photo') { const g = el.dataset.g, r = rows().find(x => x.rule.care.g === g), src = Photos.get(g); if (src) viewPhoto(src, r && r.rule.care.name); return true; }
    return false;
  }
  return { html, handle, openForm, summary, afterDone, afterUndone, has: cat => rows().some(r => !cat || r.rule.care.cat === cat), isCare: r => !!(r && r.rule && r.rule.care) };
})();
