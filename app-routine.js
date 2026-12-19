/* Routine Reminder — 📅 Routine: your week from your sheet (timetable with pop-ups), daily habits checklist,
   and the lists you keep (what to avoid, what to eat, things to buy, bath plan). Everything can be edited. */
'use strict';

const Routine = (() => {
  const WK = [0, 1, 2, 3, 4], ALL = [0, 1, 2, 3, 4, 5, 6];
  const BATH_NOTE = '15 minutes. No bath tonight? No phone — read Surat al-Baqarah.';
  // from "daily_Routine.xlsx" — times I picked are marked so in the setup screen
  const SEED = [
    { k: 'wake', t: '⏰ Wake up — no phone, read your book', at: '05:00', days: WK, on: false },
    { k: 'alk', t: '🍋 Alkaline shot', note: '2 lemons squeezed + 1 tsp sodium bicarbonate', at: '05:10', days: ALL, on: true, mine: true },
    { k: 'cay', t: '🌶️ Lemon, cayenne & coconut oil', note: '¼ lemon squeezed + 1/16 tsp cayenne + a little water. Then ½ tbsp solid coconut oil with a large pinch of unrefined sea salt in your mouth — bite and drink together.', at: '05:30', days: ALL, on: true, mine: true },
    { k: 'water', t: '💧 Make your 1 L lemon water', note: '1 L water + 1 lemon + 1 tsp sodium bicarbonate — sip it through the day', at: '06:30', days: ALL, on: true, mine: true },
    { k: 'work', t: '💼 Be at work', at: '07:00', days: WK, on: false },
    { k: 'bfast', t: '🍳 Breakfast', note: 'Breakfast A or B from your Food plan', at: '09:30', days: WK, on: true },
    { k: 'lunch', t: '🍽️ Lunch', note: 'Lunch A or B from your Food plan', at: '13:00', days: WK, on: true },
    { k: 'leave', t: '🚗 Leave work', at: '15:00', days: WK, on: false },
    { k: 'gym', t: '🏋️ Gym', at: '15:15', end: '16:30', days: [0, 1, 3, 4], on: true },
    { k: 'trade', t: '📈 Trading', at: '17:00', end: '19:00', days: WK, on: true },
    { k: 'dinner', t: '🥗 Light dinner', at: '19:30', days: WK, on: true },
    { k: 'bath0', t: '🛁 Bath: wash hair & body, then rosemary serum', note: BATH_NOTE, at: '20:00', days: [0], on: true },
    { k: 'bath1', t: '🛁 Bath: body only, then hair serum', note: BATH_NOTE, at: '20:00', days: [1, 4], on: true },
    { k: 'bath2', t: '🛁 Bath: hair & body', note: BATH_NOTE, at: '20:00', days: [2], on: true },
    { k: 'bath3', t: '🛁 Bath: body only, then rosemary serum', note: BATH_NOTE, at: '20:00', days: [3], on: true },
    { k: 'sleep', t: '🌙 Read Quran, then asleep by 9:30', at: '21:00', days: WK, on: true, mine: true },
    { k: 'ghusl', t: '🛁 Ghusl for Jumuʿah: hair & body', at: '10:00', days: [5], on: true, mine: true },
    { k: 'friday', t: '🤲 Friday: trade or study, and be closer to God', days: [5], at: '09:00', on: false, mine: true },
    { k: 'reset', t: '🗓️ Reset: plan the week, prep meals, grocery shopping', at: '10:00', days: [6], on: true, mine: true },
    { k: 'baqara', t: '📖 No phone — read Surat al-Baqarah', at: '20:00', days: [6], on: true }
  ];
  const HABITS = [
    { id: 'oil', t: 'Oil pulling in the morning', ic: '🪥' },
    { id: 'book', t: 'Read a book before work', ic: '📚', days: WK },
    { id: 'meds', t: 'Take my meds', ic: '💊', link: 'meds' },
    { id: 'skin', t: 'Skincare', ic: '🧴', link: 'care' },
    { id: 'hair', t: 'Haircare', ic: '💇', link: 'care' },
    { id: 'gym', t: 'Gym', ic: '🏋️', days: [0, 1, 3, 4] },
    { id: 'istighfar', t: 'Istighfar', ic: '🤲' },
    { id: 'dhikr', t: 'Remember God — call His 99 names', ic: '📿' },
    { id: 'layl', t: 'Salat al-layl', ic: '🌙', days: [4, 5] },
    { id: 'quran', t: 'Read Quran before sleep', ic: '📖' },
    { id: 'nomusic', t: 'No music — Quran, dua or something useful', ic: '🎧' },
    { id: 'nosocial', t: 'No scrolling social media', ic: '📵' }
  ];
  const BUY = [{ id: 'blender', t: 'A blender to prepare juice shots' }];
  const BATH_PLAN = 'Sat: no bath · Sun: hair & body, rosemary serum · Mon: body, hair serum · Tue: hair & body · Wed: body, rosemary serum · Thu: body, hair serum · Fri: hair & body + ghusl Jumuʿah.\nThis can change. Hair should be clean before applying the hair serum — it usually needs a wash every two days as it gets oily.';
  const DAYN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  const R = { wd: null };
  const isRoutine = r => !!(r && r.rule && r.rule.routine);
  const rows = () => Rem.all().filter(r => isRoutine(r) && !r.done);
  const doc = () => Object.assign({ habits: HABITS, avoid: AVOID_DEFAULT, eat: EAT_DEFAULT, buy: BUY, bath: BATH_PLAN }, Docs.get('routine', {}));
  const save = part => Docs.set('routine', Object.assign(doc(), part));
  const wdToday = () => new Date().getDay();
  const minutes = s => { const m = /^(\d\d?):(\d\d)$/.exec(s || ''); return m ? +m[1] * 60 + +m[2] : null; };
  const range = r => r.rule.routine.end ? Sched.t12(r.rule.at) + '–' + Sched.t12(r.rule.routine.end) : Sched.t12(r.rule.at);
  function forDay(wd) { return rows().filter(r => (r.rule.days && r.rule.days.length ? r.rule.days : ALL).includes(wd)).sort((a, b) => (minutes(a.rule.at) || 0) - (minutes(b.rule.at) || 0)); }

  /* ----- habits ticks ----- */
  const ckPath = k => 'checks:' + k.slice(0, 7);
  const ticked = (k, id) => !!(((Docs.get(ckPath(k), {}) || {})[k] || {})[id]);
  const tick = (k, id, v) => Docs.patch(ckPath(k), { [k]: { [id]: v ? 1 : null } });
  const habitDays = h => h.days && h.days.length ? h.days : ALL;
  function linkState(h) {
    if (h.link === 'meds') { const s = Meds.summary(); return s && s.total ? { txt: s.taken + ' of ' + s.total + ' taken', done: s.taken >= s.total } : null; }
    if (h.link === 'care') { const s = Care.summary(); return s && s.total ? { txt: s.done + ' of ' + s.total + ' done', done: s.done >= s.total } : null; }
    return null;
  }
  function isDone(h, k) { if (ticked(k, h.id)) return true; if (k === todayKey()) { const ls = linkState(h); if (ls && ls.done) return true; } return false; }
  function weekDots(h) {
    let html = '';
    for (let i = 6; i >= 0; i--) {
      const k = addDays(todayKey(), -i), wd = keyDate(k).getDay();
      if (!habitDays(h).includes(wd)) { html += '<i style="opacity:.25"></i>'; continue; }
      html += `<i class="${isDone(h, k) ? 'y' : ''}" title="${DN[wd]}"></i>`;
    }
    return html;
  }

  /* ----- screen ----- */
  function setupCard() {
    return `<div class="card pad"><b style="font-size:17px">Set up your routine from your sheet</b>
      <p class="sub" style="margin:6px 0 12px">Your Sunday–Thursday timetable, gym days, bath plan, weekend, detox drinks and daily habits — with pop-ups at each time. You can change everything afterwards.</p>
      <button class="btn primary" style="width:100%" data-a="rt-setup">Set up my routine</button></div>`;
  }
  function html() {
    const wd = R.wd == null ? wdToday() : R.wd, isToday = wd === wdToday(), D = doc();
    const list = forDay(wd), nowM = new Date().getHours() * 60 + new Date().getMinutes();
    let cur = -1;
    if (isToday) list.forEach((r, i) => { const s = minutes(r.rule.at), e = minutes(r.rule.routine.end) || s; if (s <= nowM) cur = i; if (e > nowM && s <= nowM) cur = i; });
    const tl = list.map((r, i) => {
      const past = isToday && i < cur, now = isToday && i === cur;
      return `<div class="item rt ${past ? 'past' : ''} ${now ? 'cur' : ''}"><div class="mtime">${esc(Sched.t12(r.rule.at))}</div><div class="body" data-a="rt-edit" data-id="${r.id}"><div class="t">${esc(r.title)}</div><div class="m">${r.rule.routine.end ? esc(range(r)) : ''}${r.rule.routine.end && r.note ? ' · ' : ''}${r.note ? esc(r.note) : ''}${now ? ' <span class="pill good">now</span>' : ''}</div></div><button class="switch ${r.enabled === false ? '' : 'on'}" data-a="toggle" data-id="${r.id}" aria-label="Pop-up on or off"></button></div>`;
    }).join('');
    const tk = todayKey(), todayWd = wdToday();
    const habits = (D.habits || []).filter(h => habitDays(h).includes(todayWd));
    const nDone = habits.filter(h => isDone(h, tk)).length;
    const hab = habits.map(h => {
      const done = isDone(h, tk), ls = linkState(h);
      return `<div class="item ${done ? 'isdone' : ''}"><button class="tick" data-a="rt-tick" data-h="${esc(h.id)}" aria-label="Done">${CHECK}</button><div class="body" data-a="rt-tick" data-h="${esc(h.id)}"><div class="t">${h.ic ? h.ic + ' ' : ''}${esc(h.t)}</div><div class="dots">${weekDots(h)}<span>last 7 days</span></div></div>${ls ? `<button class="btn small" data-a="tab" data-t="${h.link}">${esc(ls.txt)}</button>` : ''}</div>`;
    }).join('');
    const has = rows().length > 0;
    const chipsList = (arr, kind) => `<div class="chips">${arr.map(x => `<span class="chip">${esc(typeof x === 'string' ? x : x.t)}</span>`).join('') || '<span class="sub">Empty</span>'}</div>`;
    const buy = (D.buy || []);
    return `${!has && !D.seeded ? setupCard() : ''}
      <div class="days7 wkpick">${ALL.map(d => `<button data-a="rt-day" data-d="${d}" class="${d === wd ? 'on' : ''}">${DN[d]}${d === todayWd ? '<i></i>' : ''}</button>`).join('')}</div>
      <div class="sec">${isToday ? 'Today' : esc(DAYN[wd])}<span class="grow"></span><button data-a="rt-new">＋ Add</button></div>
      <div class="card">${tl || `<div class="empty">Nothing planned on ${esc(DAYN[wd])}.</div>`}</div>
      <p class="sub disclaimer" style="margin-top:-8px">The switch turns the pop-up for that item on or off. Tap an item to change its time, days or text.</p>
      <div class="sec">Daily habits <span class="n">${nDone}/${habits.length}</span><span class="grow"></span><button data-a="rt-habits">Edit</button></div>
      <div class="card">${hab || '<div class="empty">No habits for today.</div>'}</div>
      <div class="sec">⛔ What to avoid<span class="grow"></span><button data-a="rt-list" data-k="avoid">Edit</button></div>
      <div class="card pad">${chipsList(D.avoid || [], 'avoid')}<p class="sub" style="margin:10px 0 0">Food you log is checked against this list.</p></div>
      <div class="sec">✅ What to eat<span class="grow"></span><button data-a="rt-list" data-k="eat">Edit</button></div>
      <div class="card pad">${chipsList(D.eat || [], 'eat')}</div>
      <div class="sec">🛍️ Things to buy<span class="grow"></span><button data-a="rt-list" data-k="buy">Edit</button></div>
      <div class="card">${buy.length ? buy.map(b => `<div class="item ${b.done ? 'isdone' : ''}"><button class="tick" data-a="rt-buy" data-id="${esc(b.id)}" aria-label="Bought">${CHECK}</button><div class="body"><div class="t">${esc(b.t)}</div></div></div>`).join('') : '<div class="empty">Nothing to buy.</div>'}</div>
      <div class="sec">🛁 Bath plan<span class="grow"></span><button data-a="rt-bath">Edit</button></div>
      <div class="card pad" style="white-space:pre-line;font-size:14.5px">${esc(D.bath || '')}</div>
      ${has ? '<p class="sub disclaimer"><button class="linkbtn" data-a="rt-setup">Add items from my sheet again</button></p>' : ''}`;
  }

  /* ----- set up from the sheet ----- */
  function openSetup() {
    const existing = Rem.all().filter(r => !r.done);
    const have = new Set(rows().map(r => r.rule.routine.k));
    const dupe = s => s.k === 'sleep' ? existing.some(r => !isRoutine(r) && /quran|qur'an/i.test(r.title)) : false;
    const items = SEED.filter(s => !have.has(s.k)).map(s => Object.assign({}, s, { use: !dupe(s), dupe: dupe(s) }));
    if (!items.length) { toast('Everything from your sheet is already in your routine.'); return; }
    openSheet(`<h3>Your routine<span class="grow"></span>${CLOSE}</h3>
      <p class="sub" style="margin:0 0 10px">From your sheet. Untick anything you don’t want, change any time, and choose which ones pop up on your phone. Times marked “✎ my pick” weren’t in your sheet, so I chose them — change them here or later.</p>
      <div class="banner warn" style="font-size:13.5px"><b>About the baking-soda drinks</b>Each teaspoon of sodium bicarbonate has about 1,260 mg of sodium, so the two drinks add about 2,500 mg a day — more than the 2,300 mg daily limit on their own. Please check them with your doctor, especially if you have blood pressure, kidney or heart concerns. Baking soda also lowers stomach acid, which can reduce how well you absorb iron and some medicines — ask your pharmacist how far apart to keep them from your meds. They’re set up exactly as you wrote them.</div>
      <div class="card" id="su-list">${items.map((s, i) => `<div class="item su"><input type="checkbox" class="cb" data-i="${i}" ${s.use ? 'checked' : ''} aria-label="Include"><div class="body"><div class="t">${esc(s.t)}</div><div class="m">${s.days.length === 7 ? 'Every day' : esc(Sched.describe({ kind: 'weekly', days: s.days, at: s.at }).replace(/ at .*$/, '').replace('Every ', ''))}${s.dupe ? ' · you already have a Quran reminder' : ''}</div>
        <div class="row" style="margin-top:8px"><input class="inp tm" type="time" data-i="${i}" value="${s.at}" aria-label="Time">${s.mine ? '<span class="sub nw" title="Time picked by Claude">✎ my pick</span>' : ''}<span class="grow"></span><span class="sub nw">Pop-up</span><button type="button" class="switch ${s.on ? 'on' : ''}" data-sw="${i}" aria-label="Pop-up"></button></div></div></div>`).join('')}</div>
      <label class="toggle"><input type="checkbox" id="su-meals" checked><span class="txt">Use these meal and bed times for new medicine & skincare timings<small>Breakfast 9:30, lunch 1:00, dinner 7:30, bed 9:30. Medicine reminders you already have stay exactly as they are.</small></span></label>
      <button class="btn primary" style="width:100%" data-sa="su-go">Create my routine</button>`);
    const box = $('#sheetBox');
    box.onclick = async e => {
      if (e.target.closest('[data-sa=close]')) return closeSheet();
      const sw = e.target.closest('[data-sw]'); if (sw) { const s = items[+sw.dataset.sw]; s.on = !s.on; sw.classList.toggle('on', s.on); return; }
      if (!e.target.closest('[data-sa=su-go]')) return;
      $$('#su-list .cb').forEach(cb => { items[+cb.dataset.i].use = cb.checked; });
      $$('#su-list .tm').forEach(t => { if (/^\d\d:\d\d$/.test(t.value)) items[+t.dataset.i].at = t.value; });
      const go = items.filter(s => s.use), btn = e.target.closest('button');
      btn.disabled = true; btn.textContent = 'Creating…';
      try {
        if ($('#su-meals').checked) await Meals.set({ breakfast: '09:30', lunch: '13:00', dinner: '19:30', bed: '21:30' });
        for (const s of go) await addItem(s);
        save({ seeded: true });
        closeSheet();
        toast('Your routine is set up ✓ ' + go.filter(s => s.on).length + ' pop-ups on');
      } catch (x) { btn.disabled = false; btn.textContent = 'Create my routine'; toast(errMsg(x)); }
    };
  }
  async function addItem(s) {
    const rule = { kind: 'weekly', days: s.days.slice(), at: s.at, tz: TZ, routine: { k: s.k || 'u' + uid() } };
    if (s.end) rule.routine.end = s.end;
    const next = Sched.first(rule, Date.now());
    return Rem.add({ title: s.t, note: s.note || null, rule, next, enabled: s.on !== false });
  }

  /* ----- add / edit one item ----- */
  function openItem(id, preset) {
    const r = id ? Rem.find(id) : null;
    const E = r ? { t: r.title, note: r.note || '', at: r.rule.at, end: r.rule.routine.end || '', days: (r.rule.days || ALL).slice(), on: r.enabled !== false } : Object.assign({ t: '', note: '', at: '12:00', end: '', days: [R.wd == null ? wdToday() : R.wd], on: true }, preset || {});
    openSheet(`<h3>${r ? 'Edit' : 'Add to your routine'}<span class="grow"></span>${CLOSE}</h3>
      <div class="field"><label for="ri-t">What</label><input class="inp" id="ri-t" value="${esc(E.t)}" placeholder="e.g. 🚶 Evening walk" autocomplete="off"></div>
      <div class="grid2"><div class="field"><label for="ri-at">Time</label><input class="inp" id="ri-at" type="time" value="${esc(E.at)}"></div><div class="field"><label for="ri-end">Until (optional)</label><input class="inp" id="ri-end" type="time" value="${esc(E.end)}"></div></div>
      <div class="lbl">Days</div><div class="days7" id="ri-days">${ALL.map(d => `<button type="button" data-d="${d}" class="${E.days.includes(d) ? 'on' : ''}">${DN[d]}</button>`).join('')}</div>
      <div class="chips quick" style="margin-top:8px"><button type="button" class="chip" data-pre="wk">Sun–Thu</button><button type="button" class="chip" data-pre="all">Every day</button><button type="button" class="chip" data-pre="we">Fri & Sat</button></div>
      <div class="field" style="margin-top:12px"><label for="ri-note">Note (optional)</label><input class="inp" id="ri-note" value="${esc(E.note)}" autocomplete="off"></div>
      <div class="toggle" data-sa="ri-on"><span class="txt">Pop-up on my phone<small>At the start time</small></span><button type="button" class="switch ${E.on ? 'on' : ''}" id="ri-sw" aria-label="Pop-up"></button></div>
      <div class="row" style="margin-top:8px">${r ? '<button class="btn danger" data-sa="ri-del">Delete</button>' : ''}<span class="grow"></span><button class="btn primary" data-sa="ri-save">Save</button></div>`);
    const drawDays = () => $$('#ri-days button').forEach(b => b.classList.toggle('on', E.days.includes(+b.dataset.d)));
    $('#sheetBox').onclick = async e => {
      if (e.target.closest('[data-sa=close]')) return closeSheet();
      const d = e.target.closest('#ri-days [data-d]'); if (d) { const n = +d.dataset.d; E.days = E.days.includes(n) ? E.days.filter(x => x !== n) : E.days.concat(n); return drawDays(); }
      const p = e.target.closest('[data-pre]'); if (p) { E.days = p.dataset.pre === 'wk' ? WK.slice() : p.dataset.pre === 'we' ? [5, 6] : ALL.slice(); return drawDays(); }
      if (e.target.closest('[data-sa=ri-on]')) { E.on = !E.on; $('#ri-sw').classList.toggle('on', E.on); return; }
      const a = e.target.closest('[data-sa]'); if (!a) return;
      try {
        if (a.dataset.sa === 'ri-del') { await Rem.remove(r.id); closeSheet(); toast('Removed from your routine'); return; }
        if (a.dataset.sa !== 'ri-save') return;
        const t = $('#ri-t').value.trim(), at = $('#ri-at').value, end = $('#ri-end').value, note = $('#ri-note').value.trim();
        if (!t) return toast('Write what it is.');
        if (!/^\d\d:\d\d$/.test(at)) return toast('Choose a time.');
        if (!E.days.length) return toast('Choose at least one day.');
        a.disabled = true;
        if (r) {
          const rule = Object.assign(withoutNag(r.rule), { days: E.days.slice().sort(), at, routine: Object.assign({}, r.rule.routine, { end: end || undefined }) });
          if (!end) delete rule.routine.end;
          delete rule.lastDone; delete rule.skipped;
          await Rem.update(r.id, { title: t, note: note || null, rule, enabled: E.on, next_at: iso(Sched.first(rule, Date.now())) });
        } else await addItem({ k: E.k, t, note, at, end, days: E.days.slice().sort(), on: E.on });
        closeSheet(); toast(r ? 'Saved' : 'Added to your routine');
      } catch (x) { a.disabled = false; toast(errMsg(x)); }
    };
  }

  /* ----- edit lists ----- */
  function openList(kind) {
    const D = doc();
    const title = { avoid: 'What to avoid', eat: 'What to eat', buy: 'Things to buy' }[kind];
    let arr = JSON.parse(JSON.stringify(D[kind] || []));
    const txt = x => typeof x === 'string' ? x : x.t;
    openSheet(`<h3>${title}<span class="grow"></span>${CLOSE}</h3>
      <div class="row" style="gap:8px;margin-bottom:12px"><input class="inp" id="ls-in" placeholder="Add…" autocomplete="off"><button class="btn primary" data-sa="ls-add">Add</button></div>
      <div class="card" id="ls-box"></div>
      ${kind === 'avoid' ? '<p class="sub">Sugar, sodas, dairy and prawns are recognised automatically in the food you log (cow milk and Greek yogurt count as allowed). For anything you add, foods whose name contains that word are flagged.</p>' : kind === 'eat' ? '<p class="sub">Foods matching this list are marked “your list” when you search, and never flagged as something to avoid.</p>' : ''}
      <button class="btn primary" style="width:100%;margin-top:8px" data-sa="ls-save">Save</button>`);
    const draw = () => { $('#ls-box').innerHTML = arr.length ? arr.map((x, i) => `<div class="item"><div class="body"><div class="t">${esc(txt(x))}</div></div><button class="icon-btn" data-rm="${i}" aria-label="Remove">×</button></div>`).join('') : '<div class="empty">Empty</div>'; };
    draw();
    const add = () => {
      const v = ($('#ls-in').value || '').trim(); if (!v) return;
      if (kind === 'eat') arr.push(v); else if (kind === 'avoid') arr.push({ id: 'c' + uid(), t: v, custom: true }); else arr.push({ id: 'b' + uid(), t: v });
      $('#ls-in').value = ''; draw(); $('#ls-in').focus();
    };
    $('#sheetBox').onkeydown = e => { if (e.target.id === 'ls-in' && e.key === 'Enter') { e.preventDefault(); add(); } };
    $('#sheetBox').onclick = e => {
      if (e.target.closest('[data-sa=close]')) return closeSheet();
      const rm = e.target.closest('[data-rm]'); if (rm) { arr.splice(+rm.dataset.rm, 1); return draw(); }
      if (e.target.closest('[data-sa=ls-add]')) return add();
      if (e.target.closest('[data-sa=ls-save]')) { if (($('#ls-in').value || '').trim()) add(); save({ [kind]: arr }); closeSheet(); toast('Saved'); }
    };
  }
  function openHabits() {
    let arr = JSON.parse(JSON.stringify(doc().habits || []));
    openSheet(`<h3>Daily habits<span class="grow"></span>${CLOSE}</h3>
      <div class="row" style="gap:8px;margin-bottom:12px"><input class="inp" id="hb-in" placeholder="Add a habit, e.g. Drink 2 L water" autocomplete="off"><button class="btn primary" data-sa="hb-add">Add</button></div>
      <div class="card" id="hb-box"></div>
      <p class="sub">Tap the day letters to choose which days a habit is for.</p>
      <button class="btn primary" style="width:100%;margin-top:8px" data-sa="hb-save">Save</button>`);
    const draw = () => { $('#hb-box').innerHTML = arr.map((h, i) => `<div class="item" style="flex-wrap:wrap"><div class="body"><div class="t">${h.ic ? h.ic + ' ' : ''}${esc(h.t)}</div><div class="days7 mini">${ALL.map(d => `<button type="button" data-hd="${i}:${d}" class="${habitDays(h).includes(d) ? 'on' : ''}">${DN[d][0]}</button>`).join('')}</div></div><button class="icon-btn" data-rm="${i}" aria-label="Remove">×</button></div>`).join('') || '<div class="empty">No habits</div>'; };
    draw();
    const add = () => { const v = ($('#hb-in').value || '').trim(); if (!v) return; arr.push({ id: 'h' + uid(), t: v, ic: '✅' }); $('#hb-in').value = ''; draw(); };
    $('#sheetBox').onkeydown = e => { if (e.target.id === 'hb-in' && e.key === 'Enter') { e.preventDefault(); add(); } };
    $('#sheetBox').onclick = e => {
      if (e.target.closest('[data-sa=close]')) return closeSheet();
      const rm = e.target.closest('[data-rm]'); if (rm) { arr.splice(+rm.dataset.rm, 1); return draw(); }
      const hd = e.target.closest('[data-hd]');
      if (hd) { const [i, d] = hd.dataset.hd.split(':').map(Number), h = arr[i], cur = habitDays(h).slice(); h.days = cur.includes(d) ? cur.filter(x => x !== d) : cur.concat(d).sort(); if (!h.days.length) h.days = [d]; if (h.days.length === 7) delete h.days; return draw(); }
      if (e.target.closest('[data-sa=hb-add]')) return add();
      if (e.target.closest('[data-sa=hb-save]')) { if (($('#hb-in').value || '').trim()) add(); save({ habits: arr }); closeSheet(); toast('Saved'); }
    };
  }
  function openBath() {
    openSheet(`<h3>Bath plan<span class="grow"></span>${CLOSE}</h3>
      <textarea class="inp" id="bp" rows="8">${esc(doc().bath || '')}</textarea>
      <p class="sub">This is your note. The bath pop-ups themselves are in the timetable — tap one there to change it.</p>
      <button class="btn primary" style="width:100%" data-sa="bp-save">Save</button>`);
    $('#sheetBox').onclick = e => {
      if (e.target.closest('[data-sa=close]')) return closeSheet();
      if (e.target.closest('[data-sa=bp-save]')) { save({ bath: $('#bp').value }); closeSheet(); toast('Saved'); }
    };
  }

  async function handle(a, el) {
    if (a === 'rt-day') { R.wd = +el.dataset.d; render(); return true; }
    if (a === 'rt-setup') { openSetup(); return true; }
    if (a === 'rt-new') { openItem(null); return true; }
    if (a === 'rt-edit') { openItem(el.dataset.id); return true; }
    if (a === 'rt-tick') {
      const h = (doc().habits || []).find(x => x.id === el.dataset.h); if (!h) return true;
      const k = todayKey(), v = !isDone(h, k);
      if (!v && !ticked(k, h.id) && linkState(h)) { S.tab = h.link; render(); window.scrollTo(0, 0); return true; }
      if (navigator.vibrate && v) navigator.vibrate(12);
      tick(k, h.id, v); render(); return true;
    }
    if (a === 'rt-buy') { const D = doc(), b = (D.buy || []).find(x => x.id === el.dataset.id); if (b) { b.done = !b.done; save({ buy: D.buy }); } return true; }
    if (a === 'rt-list') { openList(el.dataset.k); return true; }
    if (a === 'rt-habits') { openHabits(); return true; }
    if (a === 'rt-bath') { openBath(); return true; }
    return false;
  }
  function summary() {
    const wd = wdToday(), nowM = new Date().getHours() * 60 + new Date().getMinutes();
    const list = forDay(wd);
    if (!list.length) return null;
    const next = list.find(r => minutes(r.rule.at) > nowM);
    const D = doc(), tk = todayKey(), hs = (D.habits || []).filter(h => habitDays(h).includes(wd));
    return { next, habits: hs.length, done: hs.filter(h => isDone(h, tk)).length };
  }
  return { html, handle, summary, isRoutine, openItem, doc, SEED, HABITS, forDay };
})();
