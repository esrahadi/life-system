/* Routine Reminder — reminders: screens and actions */
'use strict';
const S = { c: null, showDone: false, svc: null, push: null, tab: 'rem' };
const CHECK = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>';
const CLOSE = '<button type="button" class="icon-btn xbtn" data-sa="close" aria-label="Close" style="width:38px;height:38px"></button>';
const NIGHT = [
  ['quran', '📖', 'Read Quran', '21:00', false, /quran|qur'an|quraan/i],
  ['skin', '🧴', 'Night skincare', '21:30', false, /skin ?care/i],
  ['meds', '💊', 'Take my medication', '21:45', true, /\bmed(s|icine|ication)?\b|pill|tablet/i]
];
const disp = t => Meds.showTitle(t);
const isCareOrMed = r => Meds.isMed(r) || Care.isCare(r);
function icon(title) {
  const t = String(title || '');
  if (/^💊/.test(t)) return '💊';
  if (/^🧴/.test(t)) return '🧴';
  if (/^💇/.test(t)) return '💇';
  for (const [, ic, , , , re] of NIGHT) if (re.test(t)) return ic;
  if (/water|drink/i.test(t)) return '💧';
  if (/pray|salah|salat|dhikr|god|allah/i.test(t)) return '🤲';
  if (/gym|workout|walk|exercise/i.test(t)) return '🏋️';
  if (/call|phone/i.test(t)) return '📞';
  if (/pay|bill|bank|rent/i.test(t)) return '💳';
  if (/buy|shop|grocer/i.test(t)) return '🛒';
  if (/sleep|bed|lights/i.test(t)) return '🌙';
  if (/trad|chart|stock/i.test(t)) return '📈';
  return '🔔';
}

/* ---------- toast & sheet ---------- */
let toastT = 0;
function toast(msg, actions, ms) {
  const el = $('#toast');
  el.innerHTML = `<span>${esc(msg)}</span>` + (actions || []).map((a, i) => `<button data-i="${i}">${esc(a.label)}</button>`).join('');
  el.classList.remove('hidden');
  el.onclick = e => { const b = e.target.closest('button'); if (!b) return; const a = actions[+b.dataset.i]; el.classList.add('hidden'); a && a.fn(); };
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.add('hidden'), ms || (actions && actions.length ? 6000 : 3000));
}
const errMsg = e => (e && (e.message || e.error_description)) || String(e);
function openSheet(html) { $('#sheetBox').innerHTML = html; $('#sheetBox').onclick = null; $('#sheetBox').oninput = null; $('#sheetBox').onchange = null; $('#sheet').classList.remove('hidden'); }
function closeSheet() { $('#sheet').classList.add('hidden'); $('#sheetBox').innerHTML = ''; S.c = null; PhotoField.unbind(); render(); }
$('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') closeSheet(); });

/* ---------- grouping ---------- */
function groups() {
  const now = Date.now(), tk = todayKey(), G = { now: [], today: [], later: [], notes: [], routines: [], done: [] };
  for (const r of Rem.all()) {
    const next = r.next_at ? Date.parse(r.next_at) : null;
    if (!isRepeat(r)) {
      if (r.done) G.done.push(r);
      else if (!next) G.notes.push(r);
      else if (!r.enabled || next <= now) G.now.push(r);
      else if (dkey(new Date(next)) === tk) G.today.push(r);
      else G.later.push(r);
      continue;
    }
    const med = isCareOrMed(r), rt = Routine.isRoutine(r);
    if (!med && !rt) G.routines.push(r);
    if (r.enabled === false) continue;
    const sent = r.last_sent_at ? Date.parse(r.last_sent_at) : 0, ld = r.rule.lastDone ? Date.parse(r.rule.lastDone) : 0;
    const quiet = Math.max(ld, r.rule.snoozedAt ? Date.parse(r.rule.snoozedAt) : 0);
    if (rt) { if (sent > quiet && now - sent < 90 * 60000) G.now.push(r); continue; }
    const waiting = !!r.rule.nagAt || (!isInterval(r) && sent > quiet && now - sent < 12 * 3600000);
    if (waiting) G.now.push(r);
    else if (med) continue;
    else if (!isInterval(r) && ld && dkey(new Date(ld)) === tk) G.today.push(Object.assign({}, r, { _doneToday: true }));
    else if (next && dkey(new Date(next)) === tk) G.today.push(r);
  }
  const nx = r => r._doneToday ? Date.parse(r.rule.lastDone) : (r.next_at ? Date.parse(r.next_at) : 0);
  G.now.sort((a, b) => (Date.parse(a.last_sent_at || a.next_at) || 0) - (Date.parse(b.last_sent_at || b.next_at) || 0));
  G.today.sort((a, b) => nx(a) - nx(b));
  G.later.sort((a, b) => nx(a) - nx(b));
  G.notes.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  const tod = r => r.rule.at || (r.next_at ? hmStr(new Date(r.next_at)) : '99:99');
  G.routines.sort((a, b) => tod(a) < tod(b) ? -1 : 1);
  G.done.sort((a, b) => Date.parse(b.updated_at || b.last_sent_at || 0) - Date.parse(a.updated_at || a.last_sent_at || 0));
  return G;
}

/* ---------- main screen ---------- */
function meta(r, ctx) {
  const next = r.next_at ? Date.parse(r.next_at) : null, parts = [];
  if (ctx === 'now') {
    const t = isRepeat(r) ? (r.last_sent_at ? Date.parse(r.last_sent_at) : next) : next;
    parts.push(`<span class="late">${t ? 'Due ' + whenText(t, true) : 'Due now'}</span>`);
    if (r.rule && r.rule.nagAt) parts.push('reminding again every ' + (r.rule.nag || 10) + ' min');
  } else if (r._doneToday) parts.push('Done today ✓ · next ' + whenText(next));
  else if (ctx === 'routine') parts.push(r.enabled === false ? 'Off' : (Sched.describe(r.rule) + (next ? ' · next ' + whenText(next, true) : '')));
  else if (next) parts.push(`<b>${esc(whenText(next, ctx === 'today'))}</b>`);
  if (ctx !== 'routine' && ctx !== 'now' && isRepeat(r) && !r._doneToday) parts.push(esc(Sched.describe(r.rule).replace(/ at \d.*$/, '').replace(/^Daily$/, 'every day').replace(/^Every /, 'every ')));
  if (ctx === 'routine' && r.rule.nag) parts.push('keeps reminding');
  if (ctx === 'notes') parts.push('No time · tap to add one');
  if (r.note) parts.push(esc(r.note));
  if (r._pending) parts.push('⏳ saving when you’re online');
  return parts.join(' · ');
}
function item(r, ctx) {
  const done = r.done || r._doneToday;
  if (ctx === 'routine') {
    return `<div class="item"><div class="ico">${icon(r.title)}</div><div class="body" data-a="edit" data-id="${r.id}"><div class="t">${esc(disp(r.title))}</div><div class="m">${meta(r, ctx)}</div></div>
      <button class="switch ${r.enabled === false ? '' : 'on'}" data-a="toggle" data-id="${r.id}" aria-label="On or off"></button></div>`;
  }
  const right = ctx === 'now' ? `<button class="btn small" data-a="snooze" data-id="${r.id}" data-n="10">Snooze</button>` : '';
  return `<div class="item ${done ? 'isdone' : ''} ${ctx === 'now' ? 'now' : ''}"><button class="tick" data-a="${done ? 'undone' : 'done'}" data-id="${r.id}" aria-label="Done">${CHECK}</button>
    <div class="body" data-a="${Meds.isMed(r) ? 'med-edit' : Care.isCare(r) ? 'care-edit' : Routine.isRoutine(r) ? 'rt-edit' : 'edit'}" data-id="${r.id}"${Meds.isMed(r) ? ` data-g="${esc(r.rule.med.g)}"` : Care.isCare(r) ? ` data-g="${esc(r.rule.care.g)}"` : ''}><div class="t">${icon(r.title) !== '🔔' ? icon(r.title) + ' ' : ''}${esc(disp(r.title))}</div><div class="m">${meta(r, ctx)}</div></div>${right}</div>`;
}
function section(title, list, ctx, extra) {
  if (!list.length) return '';
  return `<div class="sec ${ctx === 'now' ? 'now' : ''}">${title} <span class="n">${list.length}</span><span class="grow"></span>${extra || ''}</div><div class="card">${list.map(r => item(r, ctx)).join('')}</div>`;
}
function nightCard(G) {
  if (Prefs.get().hideNight) return '';
  const all = Rem.all();
  const missing = NIGHT.filter(([k, , , , , re]) => !all.some(r => re.test(r.title)) && !(k === 'meds' && Meds.has()) && !(k === 'skin' && Care.has('skin')));
  if (!missing.length) return '';
  return `<div class="sec">🌙 Your night routine<span class="grow"></span><button data-a="night-hide">Hide</button></div><div class="card pad">
    <p class="sub" style="margin:0 0 6px">Every night at these times you'll get a reminder on your phone. Change a time, then tap Add.</p>
    ${missing.map(([k, ic, t, tm, nag]) => `<div class="routine"><div class="ico" style="width:38px;height:38px;border-radius:12px;background:var(--soft);display:flex;align-items:center;justify-content:center">${ic}</div>
      <div class="grow"><b>${t}</b>${nag ? '<div class="sub">Keeps reminding until you tap Done</div>' : ''}</div>
      <input class="inp" type="time" id="night-${k}" value="${tm}"><button class="btn small primary" data-a="night-add" data-k="${k}">Add</button></div>`).join('')}
    ${missing.length > 1 ? '<button class="btn" style="width:100%;margin-top:10px" data-a="night-all">Add all ' + missing.length + '</button>' : ''}</div>`;
}
function medsCard() {
  const s = Meds.summary(); if (!s) return '';
  const nx = s.next;
  const txt = s.total ? s.taken + ' of ' + s.total + ' taken today' : 'Nothing to take today';
  const nt = nx ? ' · next: ' + esc(nx.r.rule.med.name) + ' ' + esc(t12(new Date(nx.at))) : (s.total && s.taken === s.total ? ' · all done ✓' : '');
  return `<button class="medsum" data-a="tab" data-t="meds"><span class="ico">💊</span><span class="grow"><b>Meds</b><span class="sub">${txt}${nt}</span></span><span class="chev">›</span></button>`;
}
function careCard() {
  const s = Care.summary(); if (!s) return '';
  let txt = s.total ? s.done + ' of ' + s.total + ' done today' : 'Nothing today';
  if (s.next) txt += ' · next: ' + esc(s.next.r.rule.care.name) + ' ' + esc(t12(new Date(s.next.d.at)));
  else if (s.total && s.done === s.total) txt += ' · all done ✓';
  if (s.wash) txt += ' · 🚿 ' + esc(whenText(Date.parse(s.wash.next_at), true));
  return `<button class="medsum" data-a="tab" data-t="care"><span class="ico">🧴</span><span class="grow"><b>Skin & Hair</b><span class="sub">${txt}</span></span><span class="chev">›</span></button>`;
}
function routineCard() {
  const s = Routine.summary(); if (!s) return '';
  let txt = s.next ? 'Next: ' + esc(s.next.title.replace(/^\S+\s/, '')) + ' ' + esc(Sched.t12(s.next.rule.at)) : 'Nothing more today';
  if (s.habits) txt += ' · habits ' + s.done + '/' + s.habits;
  return `<button class="medsum" data-a="tab" data-t="routine"><span class="ico">📅</span><span class="grow"><b>Routine</b><span class="sub">${txt}</span></span><span class="chev">›</span></button>`;
}
function foodCard() {
  const s = Food.summary();
  const txt = s.n ? Math.round(s.kcal) + ' of ' + s.target + ' kcal · protein ' + Math.round(s.p) + '/' + Math.round(s.pT) + ' g' : 'Nothing logged today · target ' + s.target + ' kcal';
  return `<button class="medsum" data-a="tab" data-t="food"><span class="ico">🥗</span><span class="grow"><b>Food</b><span class="sub">${txt}</span></span><span class="chev">›</span></button>`;
}
const TABS = { rem: 'New reminder', routine: 'Add to your routine', food: 'Add food', meds: 'Add a vitamin or medicine', care: 'Add a skincare or hair product' };
function render() {
  if ($('#app').classList.contains('hidden')) return;
  const h = new Date().getHours();
  $('#hello').textContent = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  $('#today').textContent = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  $('#tabs').classList.remove('hidden');
  $$('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === S.tab));
  $('#fab').setAttribute('aria-label', TABS[S.tab] || TABS.rem);
  if (S.tab !== 'rem') { const y0 = window.scrollY; $('#view').innerHTML = S.tab === 'meds' ? Meds.html() : S.tab === 'care' ? Care.html() : S.tab === 'food' ? Food.html() : Routine.html(); window.scrollTo(0, y0); fillBanner(); return; }
  const G = groups();
  const empty = !G.now.length && !G.today.length && !G.later.length && !G.notes.length && !G.routines.length;
  const y = window.scrollY;
  $('#view').innerHTML = `<div id="pushBanner"></div>
    <button class="capture" data-a="compose"><span class="plus">+</span>What do you need to remember?</button>
    ${section('Now', G.now, 'now')}
    ${routineCard()}${foodCard()}${medsCard()}${careCard()}
    ${G.today.length ? section('Today', G.today, 'today') : (empty ? '' : '<div class="sec">Today</div><div class="card"><div class="empty">Nothing else today.</div></div>')}
    ${section('Coming up', G.later, 'later')}
    ${section('Notes', G.notes, 'notes')}
    ${nightCard(G)}
    ${section('Every day & repeating', G.routines, 'routine')}
    ${G.done.length ? `<div class="sec">Done <span class="n">${G.done.length}</span><span class="grow"></span><button data-a="showdone">${S.showDone ? 'Hide' : 'Show'}</button>${S.showDone ? '<button data-a="cleardone">Clear</button>' : ''}</div>${S.showDone ? `<div class="card">${G.done.slice(0, 30).map(r => item(r, 'done')).join('')}</div>` : ''}` : ''}
    ${empty ? '<div class="empty">Tap the button above whenever something comes to mind.</div>' : ''}`;
  window.scrollTo(0, y);
  fillBanner();
}
async function fillBanner() {
  const st = await Push.state();
  S.push = st;
  $('#gearDot').classList.toggle('hidden', st === 'on');
  $('#gearDot').classList.toggle('off', st !== 'on');
  const el = $('#pushBanner'); if (!el) return;
  let html = '';
  if (st === 'ios-install') html = `<div class="banner"><b>Get pop-ups on your iPhone</b>Open this page in Safari → tap <b style="display:inline">Share</b> → <b style="display:inline">Add to Home Screen</b>. Then open Routine Reminder from your Home Screen.</div>`;
  else if (st === 'denied') html = `<div class="banner warn"><b>Notifications are blocked</b>${Push.isIOS ? 'iPhone Settings → Notifications → Routine Reminder → Allow Notifications.' : 'Click the lock icon left of the address → Notifications → Allow, then reload.'}</div>`;
  else if (st === 'off') html = `<div class="banner"><b>Turn on pop-ups for this device</b>So reminders appear on your screen even when the app is closed.<div style="margin-top:10px"><button class="btn primary small" data-a="pushon">Turn on notifications</button></div></div>`;
  else if (st === 'unsupported') html = `<div class="banner warn">This browser can't show notifications. Use the Home Screen app on iPhone, or Edge/Chrome on your laptop.</div>`;
  if ($('#pushBanner')) $('#pushBanner').innerHTML = html;
}

/* ---------- composer ---------- */
const WHEN = [['m10', 'In 10 min'], ['h1', 'In 1 hour'], ['tonight', 'Tonight 9 PM'], ['tom', 'Tomorrow 9 AM'], ['pick', 'Pick date & time'], ['none', 'No time, just note it']];
const REP = [['once', 'Once'], ['d1', 'Every day'], ['work', 'Work days'], ['w', 'Every week'], ['h1', 'Every hour'], ['custom', 'Custom…']];
const MED_RE = /\b(med|meds|medicine|medication|pill|pills|tablet|tablets|vitamin|vitamins|dose)\b/i;
function chipWhen(id, now) {
  const tk = dkey(new Date(now));
  if (id === 'm10') return { ms: now + 600000 };
  if (id === 'h1') return { ms: now + 3600000 };
  if (id === 'tonight') { const t = Parse.at(tk, '21:00'); return { ms: t > now ? t : Parse.at(addDays(tk, 1), '21:00'), hm: '21:00' }; }
  if (id === 'tom') return { ms: Parse.at(addDays(tk, 1), '09:00'), hm: '09:00' };
  if (id === 'pick') { const d = ($('#c-date') || {}).value || tk, t = ($('#c-time') || {}).value || '09:00'; return { ms: Parse.at(d, t), hm: t }; }
  return null;
}
function chipRule(id) {
  return ({ d1: { kind: 'days', every: 1 }, work: { kind: 'weekly', days: Prefs.get().workdays.slice() }, w: { kind: 'weekly', days: [] }, h1: { kind: 'hours', every: 1 } })[id] || null;
}
function customRule(pre) {
  const g = id => { const el = document.getElementById(pre + '-' + id); return el ? el.value : ''; };
  const kind = g('kind') || 'days', rule = { kind, tz: TZ };
  const days = $$('#' + pre + '-days button.on').map(b => +b.dataset.d);
  if (['minutes', 'hours', 'days'].includes(kind)) rule.every = Math.max(1, parseInt(g('every'), 10) || 1);
  if (kind === 'weekly' || ((kind === 'minutes' || kind === 'hours') && days.length && days.length < 7)) rule.days = days;
  if (kind === 'minutes' || kind === 'hours') { const ad = document.getElementById(pre + '-allday'); if (ad && !ad.classList.contains('on')) { rule.ws = g('ws'); rule.we = g('we'); } }
  else if (g('at')) rule.at = g('at');
  return rule;
}
function customHTML(pre, r) {
  r = r || { kind: 'days', every: 1 };
  const P = Prefs.get(), kind = r.kind === 'none' ? 'days' : r.kind, days = r.days || [];
  const allDay = (r.kind === 'minutes' || r.kind === 'hours') ? !(r.ws && r.we) : false; // new hourly reminders default to quiet hours
  return `<div class="grid2"><div class="field"><label>Repeat</label><select class="inp" id="${pre}-kind" data-k="kind">
      ${[['minutes', 'Every … minutes'], ['hours', 'Every … hours'], ['days', 'Every … days'], ['weekly', 'On certain days'], ['monthly', 'Every month']].map(([k, l]) => `<option value="${k}" ${k === kind ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    <div class="field ${['minutes', 'hours', 'days'].includes(kind) ? '' : 'hidden'}" id="${pre}-everyf"><label>Every</label><input class="inp" type="number" min="1" inputmode="numeric" id="${pre}-every" value="${r.every || (kind === 'minutes' ? 30 : 1)}"></div></div>
  <div class="field ${['weekly', 'minutes', 'hours'].includes(kind) ? '' : 'hidden'}" id="${pre}-daysf"><label>${kind === 'weekly' ? 'On these days' : 'Only on these days (optional)'}</label>
    <div class="days7" id="${pre}-days">${DN.map((n, i) => `<button type="button" data-d="${i}" class="${days.includes(i) ? 'on' : ''}">${n}</button>`).join('')}</div></div>
  <div class="field ${['days', 'weekly', 'monthly'].includes(kind) ? '' : 'hidden'}" id="${pre}-atf"><label>At</label><input class="inp" type="time" id="${pre}-at" value="${r.at || ''}"></div>
  <div class="${['minutes', 'hours'].includes(kind) ? '' : 'hidden'}" id="${pre}-winf">
    <div class="toggle" data-k="allday"><button type="button" class="switch ${allDay ? 'on' : ''}" id="${pre}-allday"></button><div class="txt">All day and night<small>Off = only between the hours below</small></div></div>
    <div class="grid2 ${allDay ? 'hidden' : ''}" id="${pre}-win"><div class="field"><label>From</label><input class="inp" type="time" id="${pre}-ws" value="${r.ws || P.ws}"></div>
      <div class="field"><label>Until</label><input class="inp" type="time" id="${pre}-we" value="${r.we || P.we}"></div></div></div>`;
}
function syncCustom(pre) {
  const k = ($('#' + pre + '-kind') || {}).value; if (!k) return;
  $('#' + pre + '-everyf').classList.toggle('hidden', !['minutes', 'hours', 'days'].includes(k));
  $('#' + pre + '-daysf').classList.toggle('hidden', !['weekly', 'minutes', 'hours'].includes(k));
  $('#' + pre + '-atf').classList.toggle('hidden', !['days', 'weekly', 'monthly'].includes(k));
  $('#' + pre + '-winf').classList.toggle('hidden', !['minutes', 'hours'].includes(k));
  $('#' + pre + '-daysf label').textContent = k === 'weekly' ? 'On these days' : 'Only on these days (optional)';
}
function compose() {
  const c = S.c, now = Date.now(), P = Prefs.get();
  const p = Parse.parse(c.text, now, { workdays: P.workdays, defaultWindow: [P.ws, P.we] });
  const title = p.title || '';
  if (c.when === 'none') return { title, next: null, rule: { kind: 'none', tz: TZ }, note: '', noTime: true };
  const when = c.when ? chipWhen(c.when, now) : null;
  let rule;
  if (c.rep === 'once') rule = { kind: 'none', tz: TZ };
  else if (c.rep === 'custom') rule = customRule('c');
  else if (c.rep) rule = Object.assign({ tz: TZ }, chipRule(c.rep));
  else rule = Object.assign({}, p.rule);
  const startMs = when ? when.ms : (p.next || null);
  const startHM = when ? (when.hm || hmStr(new Date(when.ms))) : (p.rule.at || (p.next ? hmStr(new Date(p.next)) : null));
  let next = null;
  if (rule.kind === 'none') next = startMs;
  else if (rule.kind === 'minutes' || rule.kind === 'hours') {
    if (c.rep !== 'custom' && !(rule.ws && rule.we && !rule.autoWin)) {
      if (p.rule.ws && !p.rule.autoWin) { rule.ws = p.rule.ws; rule.we = p.rule.we; } else { rule.ws = P.ws; rule.we = P.we; }
    }
    next = Sched.first(rule, now, when ? when.ms : null);
  } else {
    if (!(c.rep === 'custom' && rule.at)) rule.at = startHM || '09:00';
    const sd = new Date(startMs || now);
    if (rule.kind === 'weekly' && !(rule.days && rule.days.length)) rule.days = [sd.getDay()];
    if (rule.kind === 'monthly' && !rule.dom) rule.dom = sd.getDate();
    next = Sched.first(rule, now, startMs ? Parse.at(dkey(sd), '00:00') : null);
  }
  delete rule.autoWin;
  if (c.nag && rule.kind !== 'minutes' && rule.kind !== 'hours') { rule.nag = P.nag || 10; rule.nagMax = 6; } else { delete rule.nag; delete rule.nagMax; }
  return { title, next, rule, note: '' };
}
function refreshComposer() {
  if (!S.c) return;
  const c = S.c, r = compose();
  $$('#c-when .chip').forEach(b => b.classList.toggle('on', b.dataset.v === c.when));
  $$('#c-rep .chip').forEach(b => b.classList.toggle('on', b.dataset.v === c.rep));
  $('#c-pick').classList.toggle('hidden', c.when !== 'pick');
  $('#c-custom').classList.toggle('hidden', c.rep !== 'custom');
  $('#c-repwrap').classList.toggle('hidden', c.when === 'none');
  const interval = r.rule.kind === 'minutes' || r.rule.kind === 'hours';
  $('#c-nagrow').classList.toggle('hidden', c.when === 'none' || interval);
  $('#c-nag').classList.toggle('on', !!c.nag);
  let prev;
  if (!c.text.trim()) prev = '<span>✍️</span><span class="sub">Type what you need to remember. You can also write the time, like “call mom tomorrow 5pm” or “water every hour”.</span>';
  else if (r.noTime) prev = `<span>📝</span><span><b>${esc(r.title || 'Note')}</b><br><span class="sub">Saved as a note — no alert</span></span>`;
  else if (!r.next) prev = `<span>⏰</span><span><b>${esc(r.title || 'Reminder')}</b><br><span class="sub">When? Pick a time below.</span></span>`;
  else prev = `<span>${r.rule.kind === 'none' ? '🔔' : '🔁'}</span><span><b>${esc(r.title || 'Reminder')}</b><br><span class="sub">${esc(whenText(r.next))}${r.rule.kind !== 'none' ? ' · ' + esc(Sched.describe(r.rule)) : ''}${r.rule.nag ? ' · keeps reminding' : ''}</span></span>`;
  $('#c-prev').innerHTML = prev;
  const mn = medName(r.title || c.text);
  const ml = mn ? `<button type="button" class="btn small medlink" data-sa="tomeds">💊 Add “${esc(mn)}” in Meds instead — with food & time tips</button>` : '';
  if (c._ml !== ml) { c._ml = ml; $('#c-medlink').innerHTML = ml; } // don't redraw under a tap
  $('#c-save').disabled = !c.text.trim() || (!r.next && !r.noTime);
  $('#c-save').textContent = r.noTime ? 'Save note' : 'Save reminder';
}
function medName(t) {
  t = String(t || '').trim();
  if (!t || /^(buy|order|get|pick up|refill|shop)\b/i.test(t) || !Meds.libOf(t)) return '';
  t = t.replace(/^(take|have|drink)\s+(my\s+|the\s+)?/i, '').trim();
  return t ? t[0].toUpperCase() + t.slice(1) : '';
}
function openComposer(text) {
  S.c = { text: text || '', when: null, rep: null, nag: false, nagTouched: false };
  const tk = todayKey(), soon = new Date(Date.now() + 3600000);
  openSheet(`<h3>New reminder<span class="grow"></span>${CLOSE}</h3>
    <form id="c-form" autocomplete="off"><input class="inp big" id="c-text" placeholder="What do you need to remember?" enterkeyhint="done" value="${esc(S.c.text)}"></form>
    <div class="preview" id="c-prev"></div>
    <div id="c-medlink"></div>
    <div class="lbl">When</div><div class="chips" id="c-when">${WHEN.map(([v, l]) => `<button type="button" class="chip" data-v="${v}">${l}</button>`).join('')}</div>
    <div class="grid2 hidden" id="c-pick" style="margin-top:10px"><input class="inp" type="date" id="c-date" value="${tk}"><input class="inp" type="time" id="c-time" value="${hmStr(soon)}"></div>
    <div id="c-repwrap"><div class="lbl">Repeat</div><div class="chips" id="c-rep">${REP.map(([v, l]) => `<button type="button" class="chip" data-v="${v}">${l}</button>`).join('')}</div>
      <div class="hidden" id="c-custom" style="margin-top:12px">${customHTML('c')}</div></div>
    <div class="toggle" id="c-nagrow" data-k="nag"><button type="button" class="switch" id="c-nag"></button><div class="txt">Keep reminding me until I tap Done<small>Again every ${Prefs.get().nag || 10} min, up to an hour — good for medication</small></div></div>
    <button class="btn primary" style="width:100%;margin-top:6px" id="c-save">Save reminder</button>`);
  const box = $('#sheetBox');
  const inp = $('#c-text');
  inp.focus();
  box.oninput = e => {
    if (e.target.id === 'c-text') { S.c.text = e.target.value; if (!S.c.nagTouched) S.c.nag = MED_RE.test(S.c.text); }
    refreshComposer();
  };
  box.onchange = e => { if (e.target.id === 'c-kind') syncCustom('c'); refreshComposer(); };
  box.onclick = e => {
    if (e.target.closest('[data-sa=close]')) return closeSheet();
    if (e.target.closest('[data-sa=tomeds]')) { const n = medName(compose().title || S.c.text); closeSheet(); S.tab = 'meds'; render(); Meds.openForm({ name: n }); return; }
    const chip = e.target.closest('.chip');
    if (chip && chip.closest('#c-when')) { S.c.when = S.c.when === chip.dataset.v ? null : chip.dataset.v; return refreshComposer(); }
    if (chip && chip.closest('#c-rep')) { S.c.rep = S.c.rep === chip.dataset.v ? null : chip.dataset.v; if (S.c.rep === 'custom') syncCustom('c'); return refreshComposer(); }
    const day = e.target.closest('.days7 button'); if (day) { day.classList.toggle('on'); return refreshComposer(); }
    const tg = e.target.closest('.toggle');
    if (tg && tg.dataset.k === 'nag') { S.c.nag = !S.c.nag; S.c.nagTouched = true; return refreshComposer(); }
    if (tg && tg.dataset.k === 'allday') { const sw = $('#c-allday'); sw.classList.toggle('on'); $('#c-win').classList.toggle('hidden', sw.classList.contains('on')); return refreshComposer(); }
    if (e.target.closest('#c-save')) saveComposer();
  };
  $('#c-form').onsubmit = e => { e.preventDefault(); saveComposer(); };
  refreshComposer();
}
async function saveComposer() {
  const r = compose();
  if (!S.c.text.trim()) return;
  if (!r.next && !r.noTime) return toast('Pick a time, or choose “No time, just note it”.');
  if (r.next && r.rule.kind === 'none' && r.next < Date.now() - 30000) return toast('That time has already passed.');
  r.title = r.title || S.c.text.trim();
  $('#c-save').disabled = true;
  try {
    const res = await Rem.add(r);
    closeSheet();
    const msg = r.noTime ? 'Saved to your notes' : 'Reminder set · ' + whenText(r.next);
    toast(res && res.queued ? msg + ' (will sync when online)' : msg, S.push === 'on' || r.noTime ? [] : [{ label: 'Turn on pop-ups', fn: () => Push.enable().then(() => { toast('Pop-ups are on ✓'); render(); }).catch(e => toast(errMsg(e))) }]);
  } catch (e) { toast(errMsg(e)); $('#c-save').disabled = false; }
}

/* ---------- edit ---------- */
function openEdit(id) {
  const r = Rem.find(id); if (!r) return;
  const next = r.next_at ? new Date(Date.parse(r.next_at)) : null;
  const rule = r.rule || { kind: 'none' }, rep = rule.kind && rule.kind !== 'none';
  const base = next || new Date(Date.now() + 3600000);
  openSheet(`<h3>Edit<span class="grow"></span>${CLOSE}</h3>
    <div class="field"><label>Reminder</label><input class="inp big" id="e-title" value="${esc(r.title)}"></div>
    <div class="field"><label>Note (shown in the pop-up)</label><input class="inp" id="e-note" value="${esc(r.note || '')}" placeholder="Optional"></div>
    <div class="toggle" data-k="hastime"><button type="button" class="switch ${next || rep ? 'on' : ''}" id="e-hastime"></button><div class="txt">Remind me<small>Off = keep it as a note with no alert</small></div></div>
    <div id="e-timewrap" class="${next || rep ? '' : 'hidden'}">
      <div class="toggle" data-k="rep"><button type="button" class="switch ${rep ? 'on' : ''}" id="e-rep"></button><div class="txt">Repeat</div></div>
      <div class="grid2 ${rep ? 'hidden' : ''}" id="e-once"><div class="field"><label>Date</label><input class="inp" type="date" id="e-date" value="${dkey(base)}"></div><div class="field"><label>Time</label><input class="inp" type="time" id="e-time" value="${hmStr(base)}"></div></div>
      <div class="${rep ? '' : 'hidden'}" id="e-repf">${customHTML('e', rep ? Object.assign({}, rule, { at: rule.at || hmStr(base) }) : { kind: 'days', every: 1, at: hmStr(base) })}</div>
      <div class="toggle" data-k="nag" id="e-nagrow"><button type="button" class="switch ${rule.nag ? 'on' : ''}" id="e-nag"></button><div class="txt">Keep reminding me until I tap Done<small>Again every ${Prefs.get().nag || 10} min, up to an hour</small></div></div>
    </div>
    <div class="row" style="margin-top:10px"><button class="btn danger" data-sa="del">Delete</button><span class="grow"></span><button class="btn primary" data-sa="save">Save</button></div>`);
  const box = $('#sheetBox');
  box.onchange = e => { if (e.target.id === 'e-kind') syncCustom('e'); };
  box.onclick = async e => {
    if (e.target.closest('[data-sa=close]')) return closeSheet();
    const day = e.target.closest('.days7 button'); if (day) { day.classList.toggle('on'); return; }
    const tg = e.target.closest('.toggle');
    if (tg) {
      const k = tg.dataset.k;
      const sw = tg.querySelector('.switch'); sw.classList.toggle('on');
      if (k === 'hastime') $('#e-timewrap').classList.toggle('hidden', !sw.classList.contains('on'));
      if (k === 'rep') { $('#e-once').classList.toggle('hidden', sw.classList.contains('on')); $('#e-repf').classList.toggle('hidden', !sw.classList.contains('on')); syncCustom('e'); }
      if (k === 'allday') $('#e-win').classList.toggle('hidden', sw.classList.contains('on'));
      return;
    }
    const a = e.target.closest('[data-sa]'); if (!a) return;
    if (a.dataset.sa === 'del') {
      try { await Rem.remove(id); closeSheet(); toast('Deleted', [{ label: 'Undo', fn: () => Rem.add({ title: r.title, note: r.note, next: r.next_at ? Math.max(Date.parse(r.next_at), Date.now() + 60000) : null, rule: r.rule }).catch(x => toast(errMsg(x))) }]); }
      catch (x) { toast(errMsg(x)); }
      return;
    }
    const title = $('#e-title').value.trim(); if (!title) return toast('Give it a name.');
    const note = $('#e-note').value.trim() || null;
    const hasTime = $('#e-hastime').classList.contains('on'), isRep = $('#e-rep').classList.contains('on');
    let patch = { title, note, done: false, enabled: true };
    if (!hasTime) patch = Object.assign(patch, { next_at: null, rule: { kind: 'none', tz: TZ } });
    else if (!isRep) {
      const t = Parse.at($('#e-date').value || todayKey(), $('#e-time').value || '09:00');
      if (t < Date.now() - 30000) return toast('That time has already passed.');
      patch = Object.assign(patch, { next_at: iso(t), rule: { kind: 'none', tz: TZ } });
    } else {
      const nr = customRule('e');
      if (nr.kind === 'weekly' && !(nr.days && nr.days.length)) return toast('Pick at least one day.');
      if (!['minutes', 'hours'].includes(nr.kind) && !nr.at) nr.at = hmStr(base);
      if (nr.kind === 'monthly') nr.dom = rule.dom || base.getDate();
      patch = Object.assign(patch, { rule: nr, next_at: iso(Sched.first(nr, Date.now())) });
    }
    if (hasTime && $('#e-nag').classList.contains('on') && !['minutes', 'hours'].includes(patch.rule.kind)) { patch.rule.nag = Prefs.get().nag || 10; patch.rule.nagMax = 6; }
    try { await Rem.update(id, patch); closeSheet(); toast(patch.next_at ? 'Saved · ' + whenText(Date.parse(patch.next_at)) : 'Saved'); }
    catch (x) { toast(errMsg(x)); }
  };
}

/* ---------- settings ---------- */
function openSettings() {
  const P = Prefs.get();
  openSheet(`<h3>Settings<span class="grow"></span>${CLOSE}</h3>
    <div class="lbl" style="margin-top:0">Colours</div>
    <div class="themes">${THEMES.map(([id, name, c1, c2]) => `<button class="theme ${P.theme === id ? 'on' : ''}" data-theme="${id}"><div class="sw" style="background:${c2};border:1px solid rgba(128,128,128,.25)"><i style="background:${c1}"></i></div>${name}</button>`).join('')}</div>
    <div class="lbl">Pop-up notifications</div>
    <div id="set-push" class="sub">Checking…</div>
    <div id="set-devs" style="margin-top:8px"></div>
    <div class="lbl">Hourly reminders stay quiet outside</div>
    <div class="grid2"><div class="field"><label>From</label><input class="inp" type="time" id="set-ws" value="${P.ws}"></div><div class="field"><label>Until</label><input class="inp" type="time" id="set-we" value="${P.we}"></div></div>
    <div class="field"><label>“Keep reminding me” repeats every</label><select class="inp" id="set-nag">${[5, 10, 15, 20].map(n => `<option value="${n}" ${+P.nag === n ? 'selected' : ''}>${n} minutes</option>`).join('')}</select></div>
    <div class="field"><label>My work days</label><div class="days7" id="set-wd">${DN.map((n, i) => `<button type="button" data-d="${i}" class="${P.workdays.includes(i) ? 'on' : ''}">${n}</button>`).join('')}</div></div>
    <div class="lbl">Account</div>
    <p class="sub" style="margin:0 0 10px">Signed in as <b>${esc(USER && USER.email || '')}</b></p>
    <div class="row wrap"><button class="btn small" data-sa="update">Check for update</button><button class="btn small danger" data-sa="signout">Sign out</button></div>
    <p class="sub" style="margin-top:12px">Routine Reminder ${VERSION}</p>`);
  fillSettingsPush();
  const box = $('#sheetBox');
  box.onchange = e => {
    if (e.target.id === 'set-ws' || e.target.id === 'set-we') Prefs.set({ ws: $('#set-ws').value || '07:00', we: $('#set-we').value || '23:00' });
    if (e.target.id === 'set-nag') Prefs.set({ nag: +e.target.value });
  };
  box.onclick = async e => {
    if (e.target.closest('[data-sa=close]')) return closeSheet();
    const th = e.target.closest('.theme');
    if (th) { Prefs.set({ theme: th.dataset.theme }); applyTheme(th.dataset.theme); $$('.theme', box).forEach(b => b.classList.toggle('on', b === th)); return; }
    const wd = e.target.closest('#set-wd button');
    if (wd) { wd.classList.toggle('on'); Prefs.set({ workdays: $$('#set-wd button.on').map(b => +b.dataset.d) }); return; }
    const a = e.target.closest('[data-sa],[data-a]'); if (!a) return;
    const act = a.dataset.sa || a.dataset.a;
    if (act === 'signout') { await Auth.signOut(); location.reload(); }
    if (act === 'update') checkUpdate(true);
    if (act === 'pushon') { a.disabled = true; try { await Push.enable(); toast('Pop-ups are on for this device ✓'); } catch (x) { toast(errMsg(x)); } fillSettingsPush(); render(); }
    if (act === 'pushtest') pushTest();
    if (act === 'devdel') { try { await sb.from('life_push_subs').delete().eq('id', a.dataset.id); toast('Removed'); fillSettingsPush(); } catch (x) { toast(errMsg(x)); } }
  };
}
async function fillSettingsPush() {
  const el = $('#set-push'); if (!el) return;
  const st = await Push.state();
  let html = '';
  if (st === 'on') {
    html = `<div class="row wrap"><span class="pill good">On for this ${esc(Push.device())}</span><button class="btn small" data-a="pushtest">Send a test</button></div>`;
    try {
      const s = await Push.status(), age = s.lastTick ? (Date.parse(s.now) - Date.parse(s.lastTick)) / 1000 : null;
      html += `<div style="margin-top:8px">${age == null ? '<span class="pill warn">Reminder timer isn’t running yet</span>' : age < 180 ? '<span class="pill good">Reminder timer running ✓</span>' : `<span class="pill warn">Reminder timer last ran ${Math.round(age / 60)} min ago</span>`}</div>`;
    } catch (e) { html += `<div style="margin-top:8px"><span class="pill warn">Can’t reach the reminder service</span></div>`; }
  } else if (st === 'off') html = `<button class="btn primary small" data-a="pushon">Turn on for this device</button>`;
  else if (st === 'ios-install') html = 'Add the app to your Home Screen first (Safari → Share → Add to Home Screen), then open it from there.';
  else if (st === 'denied') html = 'Blocked — allow notifications for Routine Reminder in your device settings.';
  else html = 'This browser can’t show notifications.';
  if ($('#set-push')) $('#set-push').innerHTML = html;
  try {
    const { data } = await sb.from('life_push_subs').select('id,device,last_ok,endpoint').order('created_at');
    let mine = ''; try { mine = localStorage.getItem('ls-push-endpoint') || ''; } catch (_) { }
    const d = $('#set-devs');
    if (d) d.innerHTML = (data || []).length ? `<div class="card" style="margin:0">${data.map(x => `<div class="item"><div class="body"><div class="t">${esc(x.device || 'Device')}${x.endpoint === mine ? ' <span class="pill good">this one</span>' : ''}</div><div class="m">${x.last_ok ? 'Last pop-up ' + esc(whenText(Date.parse(x.last_ok))) : 'No pop-ups yet'}</div></div><button class="btn small danger" data-a="devdel" data-id="${x.id}">Remove</button></div>`).join('')}</div>` : '';
  } catch (_) { }
}
async function pushTest() {
  try {
    const r = await Push.test(), res = (r && r.results) || [];
    const ok = res.filter(x => x.status >= 200 && x.status < 300).length;
    if (!res.length) toast('No devices yet. Turn on notifications first.');
    else if (ok === res.length) toast('Test sent to ' + ok + ' device' + (ok === 1 ? '' : 's') + ' ✓');
    else toast('Sent to ' + ok + ' of ' + res.length + ': ' + res.filter(x => !(x.status >= 200 && x.status < 300)).map(x => (x.device || 'device') + ' ' + x.status).join(', '), [], 8000);
  } catch (e) { toast('Test failed: ' + errMsg(e), [], 8000); }
}

/* ---------- main-screen actions ---------- */
async function addNight(k, time) {
  const n = NIGHT.find(x => x[0] === k); if (!n) return;
  const at = time || ($('#night-' + k) || {}).value || n[3];
  const rule = { kind: 'days', every: 1, at, tz: TZ };
  if (n[4]) { rule.nag = Prefs.get().nag || 10; rule.nagMax = 6; }
  const next = Sched.first(rule, Date.now());
  await Rem.add({ title: n[2], rule, next });
  return next;
}
document.addEventListener('click', async e => {
  const el = e.target.closest('[data-a]');
  if (!el || el.closest('#sheet')) return;
  e.preventDefault();
  const a = el.dataset.a, id = el.dataset.id;
  try {
    if (await Meds.handle(a, el)) return;
    if (await Care.handle(a, el)) return;
    if (await Food.handle(a, el)) return;
    if (await Routine.handle(a, el)) return;
    if (await Body.handle(a, el)) return;
    if (a === 'compose') openComposer();
    else if (a === 'edit') openEdit(id);
    else if (a === 'done') { if (navigator.vibrate) navigator.vibrate(12); const rr = Rem.find(id), orig = rr && rr.rule && rr.rule.snoozeOf ? Rem.find(rr.rule.snoozeOf) : rr, wasMed = Meds.isMed(orig); await Rem.done(id); toast(wasMed ? 'Taken ✓' : 'Done ✓', [{ label: 'Undo', fn: () => Rem.undone(id).catch(x => toast(errMsg(x))) }]); }
    else if (a === 'undone') await Rem.undone(id);
    else if (a === 'snooze') { await Rem.snooze(id, +el.dataset.n || 10); toast('I’ll remind you again in ' + (el.dataset.n || 10) + ' min'); }
    else if (a === 'toggle') {
      const r = Rem.find(id); if (!r) return;
      if (r.enabled === false) await Rem.update(id, { enabled: true, next_at: iso(Sched.first(r.rule, Date.now())) });
      else await Rem.update(id, { enabled: false, rule: withoutNag(r.rule) });
    }
    else if (a === 'night-add') { const nx = await addNight(el.dataset.k); toast('Added · first one ' + whenText(nx)); }
    else if (a === 'night-all') {
      const todo = NIGHT.filter(([, , , , , re]) => !Rem.all().some(r => re.test(r.title))).map(([k, , , tm]) => [k, ($('#night-' + k) || {}).value || tm]);
      for (const [k, tm] of todo) await addNight(k, tm);
      toast('Night routine added ✓');
    }
    else if (a === 'night-hide') { Prefs.set({ hideNight: true }); render(); }
    else if (a === 'showdone') { S.showDone = !S.showDone; render(); }
    else if (a === 'cleardone') { const G = groups(); for (const r of G.done) await Rem.remove(r.id); toast('Cleared'); }
    else if (a === 'pushon') { el.disabled = true; await Push.enable(); toast('Pop-ups are on for this device ✓', [{ label: 'Send a test', fn: pushTest }]); render(); }
  } catch (x) { toast(errMsg(x)); render(); }
});
const addNew = () => S.tab === 'meds' ? Meds.openForm() : S.tab === 'care' ? Care.openForm() : S.tab === 'food' ? (Food.F.sub === 'body' ? Body.openMeasure() : Food.F.sub === 'recipes' ? Import.openChooser() : Food.F.sub === 'grocery' && Food.F.gview === 'kitchen' ? Stock.handle('k-add') : Food.openAdd()) : S.tab === 'routine' ? Routine.openItem(null) : openComposer();
$('#fab').onclick = () => addNew();
$('#gear').onclick = () => openSettings();
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !$('#sheet').classList.contains('hidden')) return closeSheet();
  const a = document.activeElement;
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(a && a.tagName) || !$('#sheet').classList.contains('hidden')) return;
  if ((e.key === 'n' || e.key === 'N' || e.key === '+') && !e.ctrlKey && !e.metaKey && !$('#app').classList.contains('hidden')) { e.preventDefault(); addNew(); }
});

/* ---------- service worker & updates ---------- */
let swReg = null, reloading = false;
async function checkUpdate(manual) {
  if (!swReg) { if (manual) toast('Updates are only available in the installed app.'); return; }
  try { await swReg.update(); } catch (_) { }
  if (swReg.waiting) $('#update').classList.remove('hidden');
  else if (manual) toast('You have the latest version (' + VERSION + ').');
}
function handleNotif(action, id) {
  if (!id) return;
  const go = () => action === 'done' ? Rem.done(id).then(() => toast('Done ✓')) : action === 'snooze' ? Rem.snooze(id, 10).then(() => toast('I’ll remind you again in 10 min')) : null;
  const p = Rem.find(id) ? go() : Rem.load().then(go);
  if (p) p.catch(x => toast(errMsg(x)));
}
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').then(reg => {
    if (!reg) return;
    swReg = reg;
    if (reg.waiting && navigator.serviceWorker.controller) $('#update').classList.remove('hidden');
    reg.addEventListener('updatefound', () => { const w = reg.installing; w && w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) $('#update').classList.remove('hidden'); }); });
  }).catch(e => console.warn('sw', e));
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (reloading || !hadController) return; reloading = true; location.reload(); });
  navigator.serviceWorker.addEventListener('message', e => { const m = e.data || {}; if (m.type === 'notif') handleNotif(m.action, m.id); });
}
$('#update').onclick = () => { if (swReg && swReg.waiting) swReg.waiting.postMessage('skip'); else location.reload(); };

/* ---------- boot ---------- */
const docPaths = () => { const m = todayKey().slice(0, 7), pm = addDays(todayKey().slice(0, 8) + '01', -1).slice(0, 7); return ['food-settings', 'foods', 'recipes', 'plan', 'grocery', 'routine', 'body', 'stock', 'stocklog', 'prepped', 'prepcfg', 'food:' + m, 'food:' + pm, 'checks:' + m, 'checks:' + pm]; };
async function loadDocs() {
  const ok = await Docs.load(docPaths());
  const fs = Docs.get('food-settings', {});
  if (ok && !fs.seeded && typeof FOOD_SEED !== 'undefined') {
    if (!Object.keys(Docs.get('recipes', {})).length) Docs.patch('recipes', FOOD_SEED.recipes);
    if (!Docs.get('plan', null)) Docs.set('plan', FOOD_SEED.plan);
    Docs.set('food-settings', Object.assign({ kcal: 1230, split: [35, 30, 35] }, fs, { seeded: true }));
  }
}
function startApp(user) {
  USER = user;
  $('#login').classList.add('hidden'); $('#app').classList.remove('hidden'); $('#fab').classList.remove('hidden');
  Rem.on(() => { if ($('#sheet').classList.contains('hidden')) render(); });
  Rem.start().then(() => {
    const q = new URLSearchParams(location.search), d = q.get('done'), s = q.get('snooze');
    if (d || s) { history.replaceState(null, '', location.pathname); handleNotif(d ? 'done' : 'snooze', d || s); }
  });
  Push.refresh();
  Docs.on(() => { if ($('#sheet').classList.contains('hidden')) render(); });
  Promise.all([Meals.load(), Meds.loadPhotos(), loadDocs()]).then(() => { if ($('#sheet').classList.contains('hidden')) render(); });
  render();
  setInterval(() => { if ($('#sheet').classList.contains('hidden') && document.visibilityState === 'visible') render(); }, 30000);
}
function showLogin(msg) {
  $('#app').classList.add('hidden'); $('#fab').classList.add('hidden'); $('#tabs').classList.add('hidden'); $('#login').classList.remove('hidden');
  if (msg) { $('#loginErr').textContent = msg; $('#loginErr').classList.remove('hidden'); }
}
$('#loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  const btn = $('#loginBtn'), err = $('#loginErr');
  btn.disabled = true; btn.textContent = 'Signing in…'; err.classList.add('hidden');
  try { startApp(await Auth.signIn($('#em').value.trim(), $('#pw').value)); }
  catch (x) {
    const m = errMsg(x);
    err.textContent = /invalid login/i.test(m) ? 'Wrong email or password.' : /fetch|network|load failed/i.test(m) ? 'No connection. Check your internet and try again.' : m;
    err.classList.remove('hidden');
  } finally { btn.disabled = false; btn.textContent = 'Sign in'; }
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || !USER) return;
  Rem.load().catch(() => { }); Rem.flush(); Docs.load(docPaths()); render();
});
window.addEventListener('online', () => { if (USER) { Rem.flush(); Rem.load().catch(() => { }); } });
(async function boot() {
  if (!CFG.url || !CFG.key || !window.supabase) { $('#cfgNote').textContent = 'Setup needed: config.js is missing the Supabase URL and key.'; return showLogin(); }
  Auth.init();
  sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT' && USER) showLogin(); });
  const u = await Auth.session();
  if (u) startApp(u); else showLogin();
})();
