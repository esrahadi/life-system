/* Life System — views (each returns HTML for #view) */
'use strict';
const ICON = {
  today: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11"/></svg>',
  reminders: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 01-3.46 0"/></svg>',
  deeds: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18"/><path d="M5 7h14"/><path d="M5 7l-3 7a4 4 0 006 0L5 7z"/><path d="M19 7l-3 7a4 4 0 006 0l-3-7z"/></svg>',
  progress: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="M7 14l4-4 4 4 5-6"/></svg>',
  guide: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 016.5 17H20V3H6.5A2.5 2.5 0 004 5.5v14z"/><path d="M20 17v4H6.5A2.5 2.5 0 014 18.5"/></svg>',
  me: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0116 0"/></svg>',
  more: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></svg>',
  send: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg>',
  left: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M15 18l-6-6 6-6"/></svg>',
  right: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M9 18l6-6-6-6"/></svg>',
  check: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>'
};

/* ======================= TODAY ======================= */
function challengeInfo(s, k) {
  if (!s.ch) return null;
  const n = dayDiff(s.ch, k) + 1;
  if (n < 1 || n > 30) return { n, active: false };
  const wk = Math.min(4, Math.ceil(n / 7));
  return { n, wk, pass: PASS[wk - 1], active: true };
}
function ring(pct, label, sub) {
  const C = 2 * Math.PI * 38, off = C * (1 - Math.max(0, Math.min(1, pct)));
  return `<div class="ring"><svg viewBox="0 0 86 86"><circle cx="43" cy="43" r="38" fill="none" stroke="var(--chip)" stroke-width="8"/>
    <circle cx="43" cy="43" r="38" fill="none" stroke="var(--good)" stroke-width="8" stroke-linecap="round" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}"/></svg>
    <div class="v">${label}<small>${sub}</small></div></div>`;
}
function vToday() {
  const s = settings(), k = S.day, d = day(k), h = d.h || {};
  const sc = dayScore(k, s), ch = challengeInfo(s, k);
  const glasses = waterGlasses(), w = d.w || 0, cr = d.cr || {};
  const deeds = deedsOf(k), g = deeds.filter(x => x.k === 'g').length, b = deeds.length - g;
  const isToday = k === todayKey();
  const hr = new Date().getHours();
  const greet = !isToday ? niceDay(k) : hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
  let chLine = '';
  if (ch && ch.active) chLine = `<span class="pill ${sc.pct >= ch.pass ? 'good' : ''}">Day ${ch.n} of 30 · pass ${Math.round(ch.pass * 100)}%</span>`;
  else if (!s.ch) chLine = `<button class="pill" data-a="go" data-to="progress">Start the 30-day challenge →</button>`;
  const field = (f, ph, v) => `<input class="inp" data-f="${f}" placeholder="${esc(ph)}" value="${esc(v || '')}">`;
  const habits = HABITS.map(([sec, list]) => {
    const rows = list.filter(([id]) => !s.hide[id]).map(([id, name]) => {
      const v = h[id], cls = v === 1 ? 'done' : v === '-' ? 'na' : '';
      return `<div class="habit ${cls}"><button class="chk" data-a="hab" data-id="${id}" aria-label="${esc(name)}">${ICON.check}</button>
        <div class="lbl" data-a="hab" data-id="${id}">${esc(name)}</div>
        <button class="na-btn" data-a="na" data-id="${id}">${v === '-' ? 'undo' : 'N/A'}</button></div>`;
    }).join('');
    return rows ? `<div class="card"><div class="sec-title">${sec}</div>${rows}</div>` : '';
  }).join('');
  return `
  <div class="daynav"><button class="icon-btn" data-a="day" data-n="-1" aria-label="Previous day">${ICON.left}</button>
    <div class="d">${niceDay(k)} <span class="sub">${keyDate(k).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}</span></div>
    ${isToday ? '' : '<button class="btn small" data-a="day" data-n="0">Today</button>'}
    <button class="icon-btn" data-a="day" data-n="1" aria-label="Next day">${ICON.right}</button></div>
  <div class="card">
    <div class="hero">${ring(sc.pct, Math.round(sc.pct * 100) + '%', sc.done + ' of ' + sc.total)}
      <div class="grow"><h2 style="margin:0 0 4px">${greet}</h2>
        <div class="sub">${sc.total - sc.done === 0 ? 'Everything done. Proud of you.' : (sc.total - sc.done) + ' habits left. Small steps, no negotiating.'}</div>
        <div style="margin-top:8px">${chLine}</div></div></div>
    <div class="quick">
      <button data-a="go" data-to="reminders" data-focus="1"><span>🔔</span>Reminder</button>
      <button data-a="water" data-n="1"><span>💧</span>+1 glass</button>
      <button data-a="deedsheet" data-k="g"><span>🌿</span>Good deed</button>
      <button data-a="deedsheet" data-k="b"><span>⚠️</span>Bad deed</button>
    </div>
  </div>
  <div class="card"><h2>Top 3 priorities</h2><div class="stack">
    ${[0, 1, 2].map(i => field('pri.' + i, (i + 1) + '.', (d.pri || {})[i])).join('')}</div></div>
  ${habits}
  <div class="card"><h2>💧 Water <span class="sp"></span><span class="sub">${w} / ${glasses} glasses · 250 ml each</span></h2>
    <div class="water">${Array.from({ length: Math.max(glasses, w) }, (_, i) => `<i class="${i < w ? 'f' : ''}"></i>`).join('')}</div>
    <div class="row"><button class="btn small" data-a="water" data-n="-1">− 1</button><button class="btn small primary" data-a="water" data-n="1">+ 1 glass</button></div></div>
  <div class="card"><h2>🍫 Cravings <span class="sp"></span><button class="btn small ghost" data-a="go" data-to="guide/cravings">Protocol</button></h2>
    <div class="counter"><span>Resisted ✓</span><span class="row"><button class="icon-btn" data-a="crav" data-f="r" data-n="-1">−</button><b>${cr.r || 0}</b><button class="icon-btn" data-a="crav" data-f="r" data-n="1">+</button></span></div>
    <div class="counter"><span>Gave in</span><span class="row"><button class="icon-btn" data-a="crav" data-f="g" data-n="-1">−</button><b>${cr.g || 0}</b><button class="icon-btn" data-a="crav" data-f="g" data-n="1">+</button></span></div></div>
  <div class="card"><h2>🌿 Deeds today <span class="sp"></span><button class="btn small ghost" data-a="go" data-to="deeds">Open →</button></h2>
    <div class="tally"><div class="g"><b>${g}</b>good</div><div class="b"><b>${b}</b>bad</div></div></div>
  <div class="card"><h2>🙏 Gratitude — 3 things</h2><div class="stack">${[0, 1, 2].map(i => field('gr.' + i, (i + 1) + '.', (d.gr || {})[i])).join('')}</div></div>
  <div class="card"><h2>🌙 Evening review</h2>
    <div class="field"><label>What went well?</label>${field('rv.well', '', (d.rv || {}).well)}</div>
    <div class="field"><label>What went wrong?</label>${field('rv.wrong', '', (d.rv || {}).wrong)}</div>
    <div class="field" style="margin:0"><label>Fix for tomorrow</label>${field('rv.fix', '', (d.rv || {}).fix)}</div></div>`;
}

/* ======================= REMINDERS ======================= */
const TIME_CHIPS = [['15m', 'In 15 min'], ['1h', 'In 1 hour'], ['eve', 'This evening 7 PM'], ['night', 'Tonight 9 PM'], ['tom', 'Tomorrow 9 AM']];
const REP_CHIPS = [['none', 'Once'], ['m30', 'Every 30 min'], ['h1', 'Every hour'], ['h2', 'Every 2 hours'], ['d1', 'Daily'], ['work', 'Work days'], ['w', 'Weekly'], ['mo', 'Monthly']];
function chipWhen(id, now) {
  const base = new Date(now);
  if (id === '15m') return { ms: now + 15 * 60000 };
  if (id === '1h') return { ms: now + 3600000 };
  if (id === 'eve') { const t = Parse.at(dkey(base), '19:00'); return { ms: t > now ? t : Parse.at(addDays(dkey(base), 1), '19:00'), hm: '19:00' }; }
  if (id === 'night') { const t = Parse.at(dkey(base), '21:00'); return { ms: t > now ? t : Parse.at(addDays(dkey(base), 1), '21:00'), hm: '21:00' }; }
  if (id === 'tom') return { ms: Parse.at(addDays(dkey(base), 1), '09:00'), hm: '09:00' };
  return null;
}
function chipRule(id) {
  const s = settings();
  return ({ none: { kind: 'none' }, m30: { kind: 'minutes', every: 30 }, h1: { kind: 'hours', every: 1 }, h2: { kind: 'hours', every: 2 }, d1: { kind: 'days', every: 1 },
    work: { kind: 'weekly', days: s.p.workdays.slice() }, w: { kind: 'weekly', days: [] }, mo: { kind: 'monthly' } })[id] || null;
}
function defaultWindow() { const p = settings().p; return [p.wake || '06:00', p.bed || '22:00']; }
function composeQA() {
  const now = Date.now(), q = S.qa;
  if (q.more) return document.getElementById('qa-kind') ? readForm('qa', q.text) : (q.formInit || { title: '', next: null, rule: { kind: 'none', tz: TZ }, note: '' });
  const p = Parse.parse(q.text, now, { workdays: settings().p.workdays, defaultWindow: defaultWindow() });
  const when = q.when ? chipWhen(q.when, now) : null;
  let rule = p.rule, next = p.next;
  if (q.rep) {
    rule = Object.assign({ tz: TZ }, chipRule(q.rep));
    if (rule.kind === 'minutes' || rule.kind === 'hours') {
      const pr = p.rule || {};
      if (pr.ws && !pr.autoWin) { rule.ws = pr.ws; rule.we = pr.we; } else { const dw = defaultWindow(); rule.ws = dw[0]; rule.we = dw[1]; rule.autoWin = true; }
      next = Sched.first(rule, now, when ? when.ms : null);
    } else if (rule.kind !== 'none') {
      const pAt = p.rule && p.rule.at ? p.rule.at : (p.next ? hmStr(new Date(p.next)) : null);
      rule.at = (when && when.hm) || pAt || (when ? hmStr(new Date(when.ms)) : '09:00');
      const startMs = when ? when.ms : p.next;
      const startDay = startMs ? new Date(startMs) : new Date(now);
      if (rule.kind === 'weekly' && !rule.days.length) rule.days = [startDay.getDay()];
      if (rule.kind === 'monthly') rule.dom = startDay.getDate();
      next = Sched.first(rule, now, startMs ? Parse.at(dkey(startDay), '00:00') : null);
    } else next = when ? when.ms : (p.rule.kind === 'none' ? p.next : null);
  } else if (when) {
    if (rule.kind === 'none') next = when.ms;
    else if (rule.kind === 'minutes' || rule.kind === 'hours') next = Sched.first(rule, now, when.ms);
    else { rule = Object.assign({}, rule, { at: when.hm || hmStr(new Date(when.ms)) }); next = Sched.first(rule, now, Parse.at(dkey(new Date(when.ms)), '00:00')); }
  }
  delete rule.autoWin;
  return { title: p.title, next, rule, note: '' };
}
function remRuleText(r) { return r && r.kind && r.kind !== 'none' ? Sched.describe(r) : 'Once'; }
function formHTML(pre, v) {
  const d = v.next ? new Date(v.next) : new Date(Date.now() + 3600000);
  const r = v.rule || { kind: 'none' };
  const kind = r.kind || 'none';
  const days = r.days || [];
  const allDay = !(r.ws && r.we);
  const dw = defaultWindow();
  return `
  ${v.withTitle ? `<div class="field"><label>Reminder</label><input class="inp" id="${pre}-title" value="${esc(v.title || '')}"></div>` : ''}
  <div class="grid2"><div class="field"><label>${kind === 'none' ? 'Date' : 'Starting'}</label><input class="inp" type="date" id="${pre}-date" value="${dkey(d)}"></div>
    <div class="field"><label>Time</label><input class="inp" type="time" id="${pre}-time" value="${r.at && kind !== 'minutes' && kind !== 'hours' ? r.at : hmStr(d)}"></div></div>
  <div class="grid2"><div class="field"><label>Repeat</label><select class="inp" id="${pre}-kind" data-a="formkind">
      ${[['none', 'Once'], ['minutes', 'Every … minutes'], ['hours', 'Every … hours'], ['days', 'Every … days'], ['weekly', 'Weekly on…'], ['monthly', 'Monthly']].map(([k, l]) => `<option value="${k}" ${k === kind ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    <div class="field ${['minutes', 'hours', 'days'].includes(kind) ? '' : 'hidden'}" id="${pre}-everyf"><label>Every</label><input class="inp" type="number" min="1" id="${pre}-every" value="${r.every || (kind === 'minutes' ? 30 : 1)}"></div></div>
  <div class="field ${['weekly', 'minutes', 'hours'].includes(kind) ? '' : 'hidden'}" id="${pre}-daysf"><label>${kind === 'weekly' ? 'On these days' : 'Only on these days (optional)'}</label>
    <div class="days7" id="${pre}-days">${DN.map((n, i) => `<button type="button" data-a="dayt" data-d="${i}" class="${days.includes(i) ? 'on' : ''}">${n}</button>`).join('')}</div></div>
  <div class="${['minutes', 'hours'].includes(kind) ? '' : 'hidden'}" id="${pre}-winf">
    <label class="row" style="margin-bottom:8px;font-size:14px"><input type="checkbox" id="${pre}-allday" ${allDay ? 'checked' : ''} data-a="allday"> All day and night (no quiet hours)</label>
    <div class="grid2 ${allDay ? 'hidden' : ''}" id="${pre}-win"><div class="field"><label>From</label><input class="inp" type="time" id="${pre}-ws" value="${r.ws || dw[0]}"></div>
      <div class="field"><label>Until</label><input class="inp" type="time" id="${pre}-we" value="${r.we || dw[1]}"></div></div></div>
  <div class="field"><label>Note (optional)</label><input class="inp" id="${pre}-note" value="${esc(v.note || '')}" placeholder="Shown in the notification"></div>`;
}
function readForm(pre, fallbackTitle) {
  const g = id => { const el = document.getElementById(pre + '-' + id); return el ? el.value : ''; };
  const now = Date.now();
  const titleEl = document.getElementById(pre + '-title');
  const title = titleEl ? titleEl.value.trim() : Parse.parse(fallbackTitle || '', now).title;
  const kind = g('kind') || 'none';
  const date = g('date') || todayKey(), time = g('time') || '09:00';
  const days = $$('#' + pre + '-days button.on').map(b => +b.dataset.d);
  const rule = { kind, tz: TZ };
  let next;
  if (kind === 'none') next = Parse.at(date, time);
  else if (kind === 'minutes' || kind === 'hours') {
    rule.every = Math.max(1, parseInt(g('every'), 10) || 1);
    if (days.length && days.length < 7) rule.days = days;
    const ad = document.getElementById(pre + '-allday');
    if (ad && !ad.checked) { rule.ws = g('ws'); rule.we = g('we'); }
    next = Sched.first(rule, now, Parse.at(date, time));
  } else {
    rule.at = time;
    if (kind === 'days') rule.every = Math.max(1, parseInt(g('every'), 10) || 1);
    if (kind === 'weekly') rule.days = days.length ? days : [keyDate(date).getDay()];
    if (kind === 'monthly') rule.dom = keyDate(date).getDate();
    next = Sched.first(rule, now, Parse.at(date, '00:00'));
  }
  return { title, next, rule, note: g('note').trim() };
}
function remItem(r) {
  const next = r.next_at ? Date.parse(r.next_at) : null;
  const rep = r.rule && r.rule.kind !== 'none';
  let meta;
  if (r.done) meta = 'Done · ' + (r.last_sent_at ? whenText(Date.parse(r.last_sent_at)) : '');
  else if (!r.enabled) meta = 'Paused · ' + remRuleText(r.rule);
  else meta = (next ? whenText(next) : '—') + (rep ? ' · ' + remRuleText(r.rule) : '');
  const acts = r.done
    ? `<button class="btn small" data-a="rsnooze" data-id="${r.id}" data-n="10">Snooze 10 min</button><button class="btn small" data-a="rsnooze" data-id="${r.id}" data-n="60">In 1 hour</button><button class="btn small danger" data-a="rdel" data-id="${r.id}">Delete</button>`
    : `<button class="btn small" data-a="redit" data-id="${r.id}">Edit</button><button class="btn small" data-a="rtoggle" data-id="${r.id}">${r.enabled ? 'Pause' : 'Resume'}</button>${!rep && r.enabled ? `<button class="btn small" data-a="rsnooze" data-id="${r.id}" data-n="10">+10 min</button>` : ''}<button class="btn small danger" data-a="rdel" data-id="${r.id}">Delete</button>`;
  return `<div class="rem ${r.enabled ? '' : 'off'}"><div class="bell">${rep ? '🔁' : '🔔'}</div><div class="grow"><div class="t">${esc(r.title)}</div>
    <div class="m">${esc(meta)}${r.note ? ' · ' + esc(r.note) : ''}</div><div class="acts">${acts}</div></div></div>`;
}
const SUGGEST = () => {
  const p = settings().p, wake = p.wake || '06:00', bed = p.bed || '22:00';
  const minus = (hm, m) => { const [h, mi] = hm.split(':').map(Number); const t = (h * 60 + mi - m + 1440) % 1440; return pad(Math.floor(t / 60)) + ':' + pad(t % 60); };
  return [
    ['Drink water 💧', { kind: 'hours', every: 2, ws: '09:00', we: '21:00' }, 'One glass now'],
    ['Pause — remember God 🤲', { kind: 'hours', every: 3, ws: '10:00', we: '19:00' }, 'One breath, one line of prayer or gratitude'],
    ['Morning medication 💊', { kind: 'days', every: 1, at: minus(wake, -20) }, 'As prescribed'],
    ['Evening skincare + medication', { kind: 'days', every: 1, at: minus(bed, 50) }, ''],
    ['Phone on the charger outside the bedroom 📵', { kind: 'days', every: 1, at: minus(bed, 30) }, ''],
    ['Prepare tomorrow: bag, clothes, food, top 3', { kind: 'days', every: 1, at: minus(bed, 65) }, ''],
    ['Lights out 🌙', { kind: 'days', every: 1, at: bed }, ''],
    ['Trading prep — no prep, no trade 📈', { kind: 'weekly', days: [1, 2, 3, 4, 5], at: '16:45' }, 'Watchlist, levels, max loss'],
    ['Weekly review + plan next week', { kind: 'weekly', days: [6], at: '18:00' }, 'Progress tab'],
    ['Grocery shop + meal prep 🥗', { kind: 'weekly', days: [6], at: '10:00' }, 'Eat before you shop'],
    ['Weigh-in (before food)', { kind: 'weekly', days: [0, 3, 5], at: minus(wake, -10) }, ''],
    ['10-minute walk after lunch 🚶‍♀️', { kind: 'weekly', days: p.workdays.slice(), at: '13:00' }, '']
  ];
};
function vReminders() {
  const list = Rem.list();
  const active = list.filter(r => r.enabled && !r.done).sort((a, b) => Date.parse(a.next_at) - Date.parse(b.next_at));
  const paused = list.filter(r => !r.enabled && !r.done);
  const done = list.filter(r => r.done).sort((a, b) => Date.parse(b.last_sent_at || 0) - Date.parse(a.last_sent_at || 0));
  const c = composeQA();
  const prev = !S.qa.text.trim() && !S.qa.more ? '<span class="sub">Type anything — e.g. “call mom tomorrow 5pm”, “water every 2 hours 9am-9pm”, “gym every sun, mon, wed, thu 7pm”.</span>'
    : !c.next ? '<span>⏰</span><span><b>When?</b> Pick a time below, or add it to your text.</span>'
    : `<span>${c.rule.kind === 'none' ? '🔔' : '🔁'}</span><span><b>${esc(c.title || 'Reminder')}</b><br><span class="sub">${whenText(c.next)}${c.rule.kind !== 'none' ? ' · ' + esc(Sched.describe(c.rule)) : ''}</span></span>`;
  const sug = SUGGEST().filter(([t]) => !list.some(r => r.title === t));
  return `
  <div id="pushCard"></div>
  <div class="card">
    <form class="qa" id="qaForm" autocomplete="off"><input class="inp" id="qa" placeholder="Remind me to…" value="${esc(S.qa.text)}" enterkeyhint="done"><button class="go" type="submit" aria-label="Add reminder">${ICON.send}</button></form>
    <div class="preview" id="qaPrev">${prev}</div>
    <div class="${S.qa.more ? 'hidden' : ''}">
      <div class="sub" style="margin:10px 0 6px">When</div>
      <div class="chips">${TIME_CHIPS.map(([id, l]) => `<button class="chip ${S.qa.when === id ? 'on' : ''}" data-a="qwhen" data-id="${id}">${l}</button>`).join('')}</div>
      <div class="sub" style="margin:12px 0 6px">Repeat</div>
      <div class="chips">${REP_CHIPS.map(([id, l]) => `<button class="chip ${S.qa.rep === id ? 'on' : ''}" data-a="qrep" data-id="${id}">${l}</button>`).join('')}</div>
    </div>
    <div class="row" style="margin-top:12px"><button class="btn small ghost" data-a="qmore">${S.qa.more ? '← Quick mode' : 'More options…'}</button><span class="grow"></span>
      <button class="btn primary" data-a="qadd" ${c.next ? '' : 'disabled'}>Add reminder</button></div>
    <div id="qaMore" class="${S.qa.more ? '' : 'hidden'}" style="margin-top:12px">${S.qa.more ? formHTML('qa', S.qa.formInit || {}) : ''}</div>
  </div>
  <div class="card"><h2>Coming up <span class="sp"></span><span class="sub">${active.length}</span></h2>
    ${active.length ? active.map(remItem).join('') : `<div class="empty">${Rem.loaded() ? 'No reminders yet. Add one above or pick a suggestion below.' : 'Loading…'}</div>`}</div>
  ${paused.length ? `<div class="card"><h2>Paused</h2>${paused.map(remItem).join('')}</div>` : ''}
  ${done.length ? `<div class="card"><h2>Done <span class="sp"></span><button class="btn small ghost" data-a="rclear">Clear all</button></h2>${done.slice(0, 15).map(remItem).join('')}</div>` : ''}
  ${sug.length ? `<div class="card"><h2>Suggestions from your plan</h2><p class="sub" style="margin:-4px 0 10px">One tap adds it. You can edit times after.</p>
    ${sug.slice(0, S.sugAll ? 99 : 5).map(([t, r, n]) => [t, r, n, SUGGEST().findIndex(x => x[0] === t)]).map(([t, r, n, i]) => `<div class="rem"><div class="bell">✨</div><div class="grow"><div class="t">${esc(t)}</div><div class="m">${esc(Sched.describe(Object.assign({ tz: TZ }, r)))}</div></div><button class="btn small" data-a="rsug" data-i="${i}">Add</button></div>`).join('')}${sug.length > 5 && !S.sugAll ? `<button class="btn small ghost" data-a="sugall">Show all ${sug.length} suggestions</button>` : ''}</div>` : ''}`;
}
async function fillPushCard() {
  const el = $('#pushCard'); if (!el) return;
  const st = await Push.state();
  let html = '';
  if (st === 'ios-install') html = `<div class="banner info"><b>Get reminders on your iPhone</b><br>1. Open this page in <b>Safari</b>. 2. Tap <b>Share</b> → <b>Add to Home Screen</b>. 3. Open <b>Life System</b> from your Home Screen and come back here to turn notifications on.</div>`;
  else if (st === 'unsupported') html = `<div class="banner warn">This browser can't show notifications. On your laptop use Edge or Chrome; on iPhone use the Home Screen app.</div>`;
  else if (st === 'denied') html = `<div class="banner warn"><b>Notifications are blocked on this device.</b><br>${Push.isIOS ? 'iPhone Settings → Notifications → Life System → Allow Notifications.' : 'Click the lock icon left of the address → Notifications → Allow, then reload.'}</div>`;
  else if (st === 'off') html = `<div class="card"><h2>🔔 Turn on notifications for this device</h2><p class="sub" style="margin:-4px 0 12px">Reminders arrive even when the app is closed. Do this once on your iPhone and once on your laptop.</p><button class="btn primary" data-a="pushon">Turn on notifications</button></div>`;
  else {
    let svc = '';
    try {
      if (!S.svc || Date.now() - S.svc.at > 60000) S.svc = Object.assign({ at: Date.now() }, await Push.status());
      const age = S.svc.lastTick ? (Date.parse(S.svc.now) - Date.parse(S.svc.lastTick)) / 1000 : null;
      svc = age == null ? '<span class="pill warn">Reminder timer not running yet — finish setup step 3</span>'
        : age < 180 ? `<span class="pill good">Reminder timer running · checked ${Math.max(1, Math.round(age))}s ago</span>`
        : `<span class="pill warn">Reminder timer last ran ${Math.round(age / 60)} min ago</span>`;
      svc += ` <span class="pill">${S.svc.devices} device${S.svc.devices === 1 ? '' : 's'}</span>`;
    } catch (e) { svc = `<span class="pill warn">Can't reach the reminder service: ${esc(e.message)}</span>`; }
    html = `<div class="card"><div class="row wrap"><div class="grow"><b>✓ Notifications are on</b> <span class="sub">(${esc(Push.device())})</span><div style="margin-top:6px">${svc}</div></div>
      <button class="btn small" data-a="pushtest">Send a test</button></div></div>`;
  }
  if ($('#pushCard')) $('#pushCard').innerHTML = html;
}

/* ======================= DEEDS ======================= */
function vDeeds() {
  const s = settings(), k = S.day, list = deedsOf(k);
  const cnt = {}; list.forEach(x => { cnt[x.k + x.l] = (cnt[x.k + x.l] || 0) + 1; });
  const g = list.filter(x => x.k === 'g').length, b = list.length - g;
  const chips = kk => s.deeds[kk].map(l => `<button class="deed ${kk}" data-a="deed" data-k="${kk}" data-l="${esc(l)}">${kk === 'g' ? '＋' : '−'} ${esc(l)}${cnt[kk + l] ? ` <span class="n">${cnt[kk + l]}</span>` : ''}</button>`).join('');
  // last 14 days
  const days = Array.from({ length: 14 }, (_, i) => addDays(todayKey(), i - 13));
  const series = days.map(dk => { const l = deedsOf(dk); const gg = l.filter(x => x.k === 'g').length; return [dk, gg, l.length - gg]; });
  const max = Math.max(3, ...series.map(x => Math.max(x[1], x[2])));
  const W = 560, H = 150, bw = W / 14;
  const bars = series.map(([dk, gg, bb], i) => {
    const x = i * bw, hg = (gg / max) * (H - 30), hb = (bb / max) * (H - 30);
    return `<rect x="${x + bw * 0.12}" y="${H - 18 - hg}" width="${bw * 0.36}" height="${hg}" rx="3" fill="var(--good)"/>
      <rect x="${x + bw * 0.52}" y="${H - 18 - hb}" width="${bw * 0.36}" height="${hb}" rx="3" fill="var(--bad)"/>
      <text x="${x + bw / 2}" y="${H - 4}" font-size="10" text-anchor="middle" fill="var(--muted)">${keyDate(dk).getDate()}</text>`;
  }).join('');
  // month insights
  const month = days.length ? Cloud.keys('life/deeds/' + todayKey().slice(0, 7)).flatMap(p => deedsOf(p.slice(11))) : [];
  const badCount = {}; let charity = 0, charityN = 0;
  month.forEach(x => { if (x.k === 'b') badCount[x.l] = (badCount[x.l] || 0) + 1; if (/charity/i.test(x.l)) { charityN++; charity += +x.a || 0; } });
  const topBad = Object.entries(badCount).sort((a, b2) => b2[1] - a[1])[0];
  let streak = 0;
  if (topBad) { for (let i = 0; i < 365; i++) { const dk = addDays(todayKey(), -i); if (deedsOf(dk).some(x => x.k === 'b' && x.l === topBad[0])) break; streak++; } }
  const entries = list.slice().reverse().map(x => `<div class="entry"><span class="dot ${x.k}"></span><div class="grow"><b>${esc(x.l)}</b>${x.a ? ` · ${esc(x.a)} ${esc(s.p.currency || 'BHD')}` : ''}
      <div class="sub">${t12(new Date(x.t))}${x.n ? ' · ' + esc(x.n) : ''}${x.k === 'b' ? (x.m ? ' · <span class="pill good">made it right ✓</span>' : AMENDS[x.l] ? ' · ' + esc(AMENDS[x.l]) : '') : ''}</div></div>
      <button class="btn small" data-a="deededit" data-id="${x.id}">Edit</button></div>`).join('');
  return `
  <div class="daynav"><button class="icon-btn" data-a="day" data-n="-1">${ICON.left}</button><div class="d">${niceDay(k)}</div>
    ${k === todayKey() ? '' : '<button class="btn small" data-a="day" data-n="0">Today</button>'}<button class="icon-btn" data-a="day" data-n="1">${ICON.right}</button></div>
  <div class="card"><div class="tally"><div class="g"><b>${g}</b>good deeds</div><div class="b"><b>${b}</b>bad deeds</div></div>
    <p class="sub" style="margin:10px 0 0">Tap to record. Be honest — this is between you and God, and the goal is progress, not perfection.</p></div>
  <div class="card"><h2>🌿 Good deeds</h2><div class="deedgrid">${chips('g')}</div></div>
  <div class="card"><h2>⚠️ Bad deeds</h2><div class="deedgrid">${chips('b')}</div></div>
  <div class="card"><h2>${niceDay(k)}'s record</h2>${entries || '<div class="empty">Nothing recorded yet.</div>'}</div>
  <div class="card"><h2>Last 14 days <span class="sp"></span><span class="pill good">good</span><span class="pill bad">bad</span></h2>
    <svg class="chart" viewBox="0 0 ${W} ${H}">${bars}</svg></div>
  <div class="card"><h2>This month</h2>
    <div class="grid2"><div><div class="sub">Charity</div><b style="font-size:20px">${charityN}×</b>${charity ? ` <span class="sub">${charity.toFixed(3).replace(/\.?0+$/, '')} ${esc(s.p.currency || 'BHD')}</span>` : ''}</div>
      <div><div class="sub">Most frequent bad deed</div><b>${topBad ? esc(topBad[0]) + ' (' + topBad[1] + '×)' : 'None 🎉'}</b>${topBad ? `<div class="sub">${streak} day${streak === 1 ? '' : 's'} clean since</div>` : ''}</div></div></div>
  <p class="note" style="text-align:center">Edit the buttons on the <a href="#me">Me</a> tab.</p>`;
}

/* ======================= PROGRESS ======================= */
function streaks(id, s) {
  let cur = 0, best = 0, run = 0, counting = true;
  const t = todayKey();
  for (let i = 0; i < 120; i++) {
    const k = addDays(t, -i), v = (day(k).h || {})[id];
    if (v === '-') continue;
    if (v === 1) { run++; if (counting) cur++; }
    else { if (i === 0) continue; counting = false; best = Math.max(best, run); run = 0; }
  }
  return { cur, best: Math.max(best, run) };
}
function vProgress() {
  const s = settings(), t = todayKey();
  // challenge
  let chal;
  if (!s.ch) chal = `<div class="card"><h2>🏁 30-day challenge</h2><p class="sub">Four weeks, gentle start, rising standards. A day passes when your Today score reaches 60% (week 1), 70% (week 2) or 80% (weeks 3–4).</p>
    <div class="row" style="margin-top:10px"><input class="inp" type="date" id="chStart" value="${t}" style="max-width:200px"><button class="btn primary" data-a="chstart">Start</button></div></div>`;
  else {
    let passed = 0;
    const sq = Array.from({ length: 30 }, (_, i) => {
      const k = addDays(s.ch, i), sc = dayScore(k, s), pass = PASS[Math.min(3, Math.floor(i / 7))];
      const future = k > t, ok = sc.pct >= pass && sc.any;
      if (ok && !future) passed++;
      return `<i class="${future ? '' : ok ? 'p' : (k < t ? 'm' : '')} ${k === t ? 't' : ''}" title="${k}">${i + 1}</i>`;
    }).join('');
    const n = dayDiff(s.ch, t) + 1;
    const wk = [0, 1, 2, 3].map(w => { const ks = Array.from({ length: w === 3 ? 9 : 7 }, (_, i) => addDays(s.ch, w * 7 + i)).filter(k => k <= t); const v = ks.map(k => dayScore(k, s).pct); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length * 100) + '%' : '—'; });
    chal = `<div class="card"><h2>🏁 30-day challenge <span class="sp"></span><span class="pill">${n < 1 ? 'starts ' + niceDay(s.ch) : n > 30 ? 'finished' : 'day ' + n + ' of 30'}</span></h2>
      <div class="squares">${sq}</div>
      <div class="grid2" style="margin-top:12px;grid-template-columns:repeat(4,1fr)">${wk.map((v, i) => `<div><div class="sub">Week ${i + 1}</div><b>${v}</b></div>`).join('')}</div>
      <p class="sub" style="margin:10px 0 0">${passed} day${passed === 1 ? '' : 's'} passed so far. <a href="#guide/challenge">What each week means →</a> · <a href="#" data-a="chreset">change start date</a></p></div>`;
  }
  // calendar
  const [cy, cm] = (S.calMonth || t.slice(0, 7)).split('-').map(Number);
  const first = new Date(cy, cm - 1, 1), dim = new Date(cy, cm, 0).getDate();
  let cal = DN.map(d => `<div class="h">${d[0]}</div>`).join('') + '<i style="visibility:hidden"></i>'.repeat(first.getDay());
  for (let d = 1; d <= dim; d++) {
    const k = cy + '-' + pad(cm) + '-' + pad(d), sc = dayScore(k, s);
    const col = !sc.any || k > t ? '' : `background:color-mix(in srgb,var(--good) ${Math.round(15 + sc.pct * 85)}%,var(--chip));color:${sc.pct > 0.55 ? '#fff' : 'var(--text)'}`;
    cal += `<i style="${col}" title="${k}: ${Math.round(sc.pct * 100)}%">${d}</i>`;
  }
  // habits (last 30 days)
  const last = Array.from({ length: 30 }, (_, i) => addDays(t, -i));
  const hs = HABIT_LIST.filter(([id]) => !s.hide[id]).map(([id, name]) => {
    let done = 0, tot = 0;
    last.forEach(k => { const d = day(k); if (!d.h) return; const v = d.h[id]; if (v === '-') return; tot++; if (v === 1) done++; });
    return { id, name, pct: tot ? done / tot : null, st: streaks(id, s) };
  });
  const tracked = hs.filter(x => x.pct != null).sort((a, b) => a.pct - b.pct);
  const weak = new Set(tracked.slice(0, 3).map(x => x.id));
  const hrows = hs.map(x => `<div class="hstat"><span>${weak.has(x.id) && x.pct < 0.8 ? '⚠️ ' : ''}${esc(x.name)}</span>
    <div class="bar"><i style="width:${Math.round((x.pct || 0) * 100)}%;${x.pct != null && x.pct < 0.6 ? 'background:var(--bad)' : ''}"></i></div>
    <span class="sub" style="text-align:right">${x.pct == null ? '—' : Math.round(x.pct * 100) + '%'}${x.st.cur > 1 ? ' 🔥' + x.st.cur : ''}</span></div>`).join('');
  // body
  const d0 = day(t);
  const wpts = Array.from({ length: 120 }, (_, i) => addDays(t, i - 119)).map(k => [k, +day(k).wt || null]).filter(x => x[1]);
  let chart = '<div class="empty">Log your weight a few mornings a week to see the trend.</div>';
  if (wpts.length >= 2) {
    const W = 560, H = 160, xs = wpts.map(x => +keyDate(x[0])), ys = wpts.map(x => x[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys) - 0.5, y1 = Math.max(...ys) + 0.5;
    const X = v => 30 + (v - x0) / Math.max(1, x1 - x0) * (W - 40), Y = v => 10 + (1 - (v - y0) / (y1 - y0)) * (H - 30);
    const avg = wpts.map((p, i) => { const win = wpts.filter(q => +keyDate(q[0]) <= +keyDate(p[0]) && +keyDate(q[0]) > +keyDate(p[0]) - 7 * 86400000); return [X(+keyDate(p[0])), Y(win.reduce((a, q) => a + q[1], 0) / win.length)]; });
    chart = `<svg class="chart" viewBox="0 0 ${W} ${H}">
      <text x="4" y="16" font-size="10" fill="var(--muted)">${y1.toFixed(1)}</text><text x="4" y="${H - 18}" font-size="10" fill="var(--muted)">${y0.toFixed(1)}</text>
      ${wpts.map(p => `<circle cx="${X(+keyDate(p[0]))}" cy="${Y(p[1])}" r="3" fill="var(--teal)" opacity=".45"/>`).join('')}
      <polyline fill="none" stroke="var(--primary)" stroke-width="2.5" points="${avg.map(p => p.join(',')).join(' ')}"/></svg>
      <p class="sub">Dots = weigh-ins · line = 7-day average. Start ${wpts[0][1]} kg → latest ${wpts[wpts.length - 1][1]} kg (${(wpts[wpts.length - 1][1] - wpts[0][1]).toFixed(1)} kg).</p>`;
  }
  return `${chal}
  <div class="card"><h2>📅 Daily score <span class="sp"></span><button class="icon-btn" data-a="cal" data-n="-1">${ICON.left}</button>
    <span class="sub" style="min-width:90px;text-align:center">${MN[cm - 1]} ${cy}</span><button class="icon-btn" data-a="cal" data-n="1">${ICON.right}</button></h2>
    <div class="cal">${cal}</div></div>
  <div class="card"><h2>⚖️ Body</h2><div class="grid3">
      <div class="field"><label>Weight (kg)</label><input class="inp" type="number" step="0.1" inputmode="decimal" data-f="wt" value="${esc(d0.wt || '')}"></div>
      <div class="field"><label>Waist (cm)</label><input class="inp" type="number" step="0.5" inputmode="decimal" data-f="ws" value="${esc(d0.ws || '')}"></div>
      <div class="field"><label>Energy 1–10</label><input class="inp" type="number" min="1" max="10" inputmode="numeric" data-f="en" value="${esc(d0.en || '')}"></div></div>
    ${chart}</div>
  <div class="card"><h2>✅ Habits — last 30 days</h2><p class="sub" style="margin:-4px 0 8px">⚠️ marks your 3 weakest habits — the ones to focus on next week. 🔥 = current streak.</p>${hrows}</div>`;
}

/* ======================= GUIDE ======================= */
function blocksHTML(blocks) {
  return blocks.map(b => {
    if (b.t === 'h1') return `<h3>${esc(b.x)}</h3>`;
    if (b.t === 'h2') return `<h4>${esc(b.x)}</h4>`;
    if (b.t === 'p') return `<p class="${b.s || ''}">${esc(b.x).replace(/\n/g, '<br>')}</p>`;
    if (b.t === 'ul') return `<ul>${b.x.map(i => `<li>${esc(i)}</li>`).join('')}</ul>`;
    if (b.t === 'check') return `<ul>${b.x.map(i => `<li>☐ ${esc(i)}</li>`).join('')}</ul>`;
    if (b.t === 'table') {
      const hide0 = b.h[0] === '#';
      const hs = hide0 ? b.h.slice(1) : b.h;
      return `<table class="gt"><thead><tr>${hs.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${b.r.map(r => {
        const cells = hide0 ? r.slice(1) : r;
        return `<tr>${cells.map((c, i) => `<td data-l="${esc(hs[i] || '')}">${esc(c).replace(/\n/g, '<br>')}</td>`).join('')}</tr>`;
      }).join('')}</tbody></table>`;
    }
    return '';
  }).join('');
}
function vGuide(id) {
  const G = window.LIFE_GUIDE || [];
  if (id) {
    const g = G.find(x => x.id === id);
    if (g) return `<button class="btn small ghost" data-a="go" data-to="guide">${ICON.left.replace('<svg', '<svg width="16" height="16"')} All guides</button>
      <div class="card guide"><h2 style="font-size:20px">${g.icon} ${esc(g.title)}</h2>${g.sub ? `<p class="sub">${esc(g.sub)}</p>` : ''}${blocksHTML(g.blocks)}</div>`;
  }
  return `<p class="sub" style="margin:0 0 12px">Everything from your Discipline Life System, ready on your phone.</p>
    <div class="glist">${G.map(g => `<button class="gitem" data-a="go" data-to="guide/${g.id}"><span>${g.icon}</span><div><b>${esc(g.title)}</b><div class="sub">${esc((g.sub || '').slice(0, 90))}${(g.sub || '').length > 90 ? '…' : ''}</div></div></button>`).join('')}</div>`;
}

/* ======================= ME ======================= */
function numbersHTML(c) {
  return c.ready ? `<div class="grid2">
      <div><div class="sub">Start here (weeks 1–2)</div><b style="font-size:20px">${c.gentle.toLocaleString()} kcal</b></div>
      <div><div class="sub">Fat-loss target (week 3+)</div><b style="font-size:20px">${c.target.toLocaleString()} kcal</b></div>
      <div><div class="sub">Protein per day</div><b style="font-size:20px">${c.protein} g</b> <span class="sub">(~${c.perMeal} g/meal, up to ${c.proteinHi} g)</span></div>
      <div><div class="sub">Water</div><b style="font-size:20px">${c.waterL} L</b> <span class="sub">+0.5 L on gym days</span></div></div>
      <p class="sub" style="margin:10px 0 0">Maintenance ≈ ${Math.round(c.tdee).toLocaleString()} kcal · BMI ${c.bmi.toFixed(1)} · healthy pace ${c.rate[0]}–${c.rate[1]} kg/week${c.weeks ? ' · about ' + c.weeks + ' weeks to your target' : ''}. Estimates (Mifflin–St Jeor); your weekly trend is the real test. Never below 1,200 kcal without medical supervision.</p>`
    : '<p class="sub">Fill in age, height and weight to see your calories, protein and water.</p>';
}
function vMe() {
  const s = settings(), p = s.p, c = calc(p), info = Cloud.info();
  const inp = (f, label, type, extra) => `<div class="field"><label>${label}</label><input class="inp" data-p="${f}" type="${type || 'text'}" value="${esc(p[f] || '')}" ${extra || ''}></div>`;
  const nums = numbersHTML(c);
  return `
  <div class="card"><h2>👤 My details</h2>
    <div class="grid3">${inp('age', 'Age', 'number', 'inputmode="numeric"')}${inp('height', 'Height (cm)', 'number', 'inputmode="numeric"')}${inp('weight', 'Weight (kg)', 'number', 'step="0.1" inputmode="decimal"')}</div>
    <div class="grid2">${inp('target', 'Target weight (kg)', 'number', 'step="0.1" inputmode="decimal"')}
      <div class="field"><label>Activity</label><select class="inp" data-p="activity">${ACTIVITY.map(([v, l]) => `<option value="${v}" ${p.activity === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div>
    <div class="grid2">${inp('wake', 'Planned wake time', 'time')}${inp('bed', 'Planned lights out', 'time')}</div>
    <div class="field"><label>My work days</label><div class="days7" id="wdays">${DN.map((n, i) => `<button type="button" data-a="wday" data-d="${i}" class="${p.workdays.includes(i) ? 'on' : ''}">${n}</button>`).join('')}</div></div>
  </div>
  <div class="card"><h2>📊 My numbers</h2><div id="numbers">${nums}</div></div>
  <div class="card"><h2>📈 Trading rules</h2>
    ${inp('tradeWin', 'Trading window (Bahrain time)')}<div class="grid2">${inp('maxLoss', 'Daily max loss ($)', 'number')}${inp('maxTrades', 'Max trades per day', 'number')}</div>
    <p class="sub" style="margin:0">Your full rules are in Guide → Trader Mindset.</p></div>
  <div class="card"><h2>✅ Habits that apply to me</h2><p class="sub" style="margin:-4px 0 8px">Untick habits that never apply (for example, no daytime medication). They disappear from Today.</p>
    ${HABIT_LIST.map(([id, n]) => `<label class="row" style="padding:6px 0;font-size:14px"><input type="checkbox" data-a="hidehab" data-id="${id}" ${s.hide[id] ? '' : 'checked'}> ${esc(n)}</label>`).join('')}</div>
  <div class="card"><h2>🌿 Deed buttons</h2>
    ${['g', 'b'].map(kk => `<div class="sub" style="margin:6px 0">${kk === 'g' ? 'Good deeds' : 'Bad deeds'}</div><div class="chips">${s.deeds[kk].map((l, i) => `<span class="chip ${kk === 'g' ? 'good' : 'bad'}">${esc(l)} <button class="btn ghost small" style="min-height:0;padding:0 0 0 6px" data-a="deeddel" data-k="${kk}" data-i="${i}" aria-label="Remove">✕</button></span>`).join('')}</div>
      <div class="row" style="margin:8px 0 12px"><input class="inp" id="newdeed-${kk}" placeholder="Add a ${kk === 'g' ? 'good' : 'bad'} deed"><button class="btn small" data-a="deedadd" data-k="${kk}">Add</button></div>`).join('')}
    <button class="btn small ghost" data-a="deedreset">Reset to the default list</button></div>
  <div class="card"><h2>🔔 Notification devices</h2><div id="devList" class="sub">Loading…</div>
    <div class="row wrap" style="margin-top:10px"><button class="btn small" data-a="go" data-to="reminders">Set up this device</button><button class="btn small" data-a="pushtest">Send a test</button></div></div>
  <div class="card"><h2>☁️ Account & data</h2>
    <p class="sub" style="margin:0 0 10px">Signed in as <b>${esc(info.email)}</b> · ${info.pending ? info.pending + ' change(s) waiting to sync' : 'everything synced'}${info.failed ? ` · <a href="#" data-a="retry">${info.failed} failed — retry</a>` : ''}</p>
    <div class="row wrap"><button class="btn small" data-a="sync">Sync now</button><button class="btn small" data-a="backup">Download backup</button><button class="btn small" data-a="update">Check for update</button><button class="btn small danger" data-a="signout">Sign out</button></div>
    <p class="note" style="margin-top:10px">Life System ${VERSION}</p></div>`;
}
async function fillDevices() {
  const el = $('#devList'); if (!el) return;
  try {
    const { data, error } = await Cloud.client().from('life_push_subs').select('id,device,created_at,last_ok,endpoint').order('created_at');
    if (error) throw error;
    let mine = ''; try { mine = localStorage.getItem('ls-push-endpoint') || ''; } catch (_) { }
    el.innerHTML = (data || []).length ? data.map(d => `<div class="entry"><div class="grow"><b>${esc(d.device || 'Device')}</b>${d.endpoint === mine ? ' <span class="pill good">this device</span>' : ''}
        <div class="sub">Added ${niceDay(dkey(new Date(d.created_at)))}${d.last_ok ? ' · last delivered ' + whenText(Date.parse(d.last_ok)) : ''}</div></div>
        <button class="btn small danger" data-a="devdel" data-id="${d.id}">Remove</button></div>`).join('') : 'No devices yet. Open Reminders on each device and turn on notifications.';
  } catch (e) { el.textContent = 'Could not load devices: ' + e.message; }
}
