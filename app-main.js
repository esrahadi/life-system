/* Life System — app shell, events, boot */
'use strict';
const S = { route: 'today', sub: '', day: todayKey(), qa: { text: '', when: null, rep: null, more: false, formInit: null }, calMonth: null, svc: null, lastToday: todayKey() };
const NAV = [['today', 'Today'], ['reminders', 'Reminders'], ['deeds', 'Deeds'], ['progress', 'Progress'], ['guide', 'Guide'], ['me', 'Me']];
const MOBILE_NAV = [['today', 'Today'], ['reminders', 'Remind'], ['deeds', 'Deeds'], ['progress', 'Progress'], ['more', 'More']];
const TITLES = { today: 'Today', reminders: 'Reminders', deeds: 'Good & Bad Deeds', progress: 'Progress', guide: 'Guide', me: 'Me & Settings', more: 'More' };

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
function openSheet(html) { $('#sheetBox').innerHTML = html; $('#sheet').classList.remove('hidden'); }
function closeSheet() { $('#sheet').classList.add('hidden'); $('#sheetBox').innerHTML = ''; }
$('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') closeSheet(); });

/* ---------- render ---------- */
let renderQ = false, dirty = false;
function editing() { const a = document.activeElement; return a && a.closest && a.closest('#view') && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.type !== 'checkbox'; }
function scheduleRender() {
  if (editing()) { dirty = true; return; }
  if (renderQ) return; renderQ = true;
  requestAnimationFrame(() => { renderQ = false; render(); });
}
document.addEventListener('focusout', () => setTimeout(() => { if (dirty && !editing()) { dirty = false; render(); } }, 50));
function navHTML(items, cls) {
  return items.map(([id, label]) => `<button class="${S.route === id || (id === 'more' && (S.route === 'guide' || S.route === 'me')) ? 'on' : ''}" data-a="go" data-to="${id}">${ICON[id] || ICON.more}<span>${label}</span></button>`).join('');
}
function render() {
  $('#side').innerHTML = `<div class="brand"><img src="icon-192.png" alt="">Life System</div>` + navHTML(NAV) + `<div class="kbd">Press <b>N</b> to add a reminder</div>`;
  $('#nav').innerHTML = navHTML(MOBILE_NAV);
  $('#title').textContent = TITLES[S.route] || 'Life System';
  const y = window.scrollY;
  let html = '';
  try {
    if (S.route === 'today') html = vToday();
    else if (S.route === 'reminders') html = vReminders();
    else if (S.route === 'deeds') html = vDeeds();
    else if (S.route === 'progress') html = vProgress();
    else if (S.route === 'guide') html = vGuide(S.sub);
    else if (S.route === 'me') html = vMe();
    else if (S.route === 'more') html = `<div class="card"><button class="gitem" style="width:100%;border:0;padding:0" data-a="go" data-to="me"><span>⚙️</span><div><b>Me & settings</b><div class="sub">Details, calories & protein, habits, deed buttons, devices, backup</div></div></button></div>` + vGuide('');
  } catch (e) { console.error(e); html = `<div class="banner warn">Something went wrong showing this page: ${esc(errMsg(e))}</div>`; }
  $('#view').innerHTML = html;
  window.scrollTo(0, S.keepScroll ? y : 0); S.keepScroll = false;
  if (S.route === 'reminders') { fillPushCard(); if (S.qa.more) updateQA(); }
  if (S.route === 'me') fillDevices();
  syncUI();
}
function syncUI() {
  const i = Cloud.info(), el = $('#sync');
  let cls = '', txt = 'Synced';
  if (!i.online) { cls = 'off'; txt = i.pending ? 'Offline · ' + i.pending + ' waiting' : 'Offline'; }
  else if (i.failed) { cls = 'err'; txt = 'Sync problem'; }
  else if (i.pending) { cls = 'wait'; txt = 'Saving…'; }
  else if (!i.fetched) { cls = 'wait'; txt = 'Loading…'; }
  el.className = cls; el.querySelector('span').textContent = txt;
}
function go(to, opts) {
  const [r, sub] = to.split('/');
  if (location.hash !== '#' + to) { S.pendingFocus = opts && opts.focus; location.hash = to; }
  else { S.route = r; S.sub = sub || ''; render(); }
}
function route() {
  const h = decodeURIComponent(location.hash.slice(1)) || 'today';
  const [r, sub] = h.split('/');
  S.route = TITLES[r] ? r : 'today'; S.sub = sub || '';
  render();
  if (S.pendingFocus) { S.pendingFocus = false; setTimeout(() => { const q = $('#qa'); q && q.focus(); }, 60); }
}
window.addEventListener('hashchange', route);

/* ---------- data helpers ---------- */
function setPath(obj, path, val) { const ks = path.split('.'); let o = obj; ks.slice(0, -1).forEach(k => { o = o[k] = o[k] || {}; }); o[ks[ks.length - 1]] = val; return obj; }
const fieldT = {};
function saveField(el) {
  const f = el.dataset.f, k = el.dataset.k || S.day;
  let v = el.value;
  if (el.type === 'number') v = v === '' ? null : +v;
  clearTimeout(fieldT[f + k]);
  fieldT[f + k] = setTimeout(() => Cloud.merge(dayPath(k), setPath({}, f, v)), 450);
}
function saveSettings(patch) { Cloud.merge('life/settings', patch); }
function deedTime(k) { return k === todayKey() ? Date.now() : keyDate(k).getTime() + 12 * 3600000; }
function logDeed(kk, label) {
  const id = uid(), k = S.day;
  Cloud.merge(deedPath(k), { e: { [id]: { t: deedTime(k), k: kk, l: label } } });
  if (navigator.vibrate) navigator.vibrate(12);
  const charity = /charity/i.test(label);
  toast((kk === 'g' ? 'Recorded: ' : 'Noted: ') + label, [
    { label: 'Undo', fn: () => Cloud.merge(deedPath(k), { e: { [id]: null } }) },
    { label: charity ? 'Add amount' : 'Add note', fn: () => editDeed(id, k) }
  ]);
}
function editDeed(id, k) {
  k = k || S.day;
  const e = ((Cloud.get(deedPath(k)) || {}).e || {})[id]; if (!e) return;
  const cur = settings().p.currency || 'BHD';
  openSheet(`<h3>${esc(e.l)}</h3>
    ${e.k === 'g' ? `<div class="field"><label>Amount (${esc(cur)}, optional)</label><input class="inp" id="de-a" type="number" step="0.001" inputmode="decimal" value="${esc(e.a || '')}"></div>` : ''}
    <div class="field"><label>Note (optional)</label><input class="inp" id="de-n" value="${esc(e.n || '')}"></div>
    ${e.k === 'b' ? `<label class="row" style="margin-bottom:12px"><input type="checkbox" id="de-m" ${e.m ? 'checked' : ''}> I made it right ${AMENDS[e.l] ? `<span class="sub">— ${esc(AMENDS[e.l])}</span>` : ''}</label>` : ''}
    <div class="row"><button class="btn danger" data-sa="ddel">Delete</button><span class="grow"></span><button class="btn" data-sa="close">Cancel</button><button class="btn primary" data-sa="dsave">Save</button></div>`);
  $('#sheetBox').onclick = ev => {
    const a = ev.target.closest('[data-sa]'); if (!a) return;
    if (a.dataset.sa === 'close') return closeSheet();
    if (a.dataset.sa === 'ddel') { Cloud.merge(deedPath(k), { e: { [id]: null } }); closeSheet(); return toast('Deleted'); }
    const patch = { n: $('#de-n').value.trim() || null };
    if ($('#de-a')) patch.a = $('#de-a').value === '' ? null : +$('#de-a').value;
    if ($('#de-m')) patch.m = $('#de-m').checked;
    Cloud.merge(deedPath(k), { e: { [id]: patch } }); closeSheet(); toast('Saved');
  };
}
function deedSheet(kk) {
  const s = settings();
  openSheet(`<h3>${kk === 'g' ? '🌿 Record a good deed' : '⚠️ Record a bad deed'}</h3><div class="deedgrid">${s.deeds[kk].map(l => `<button class="deed ${kk}" data-sl="${esc(l)}">${esc(l)}</button>`).join('')}</div>
    <div class="row" style="margin-top:14px"><span class="grow"></span><button class="btn" data-sa="close">Close</button></div>`);
  $('#sheetBox').onclick = ev => {
    const b = ev.target.closest('[data-sl]');
    if (b) { closeSheet(); logDeed(kk, b.dataset.sl); return; }
    if (ev.target.closest('[data-sa=close]')) closeSheet();
  };
}

/* ---------- reminders actions ---------- */
function updateQA() {
  const c = composeQA(), el = $('#qaPrev'), btn = $('[data-a=qadd]');
  if (!el) return;
  el.innerHTML = !S.qa.text.trim() && !S.qa.more ? '<span class="sub">Type anything — e.g. “call mom tomorrow 5pm”, “water every 2 hours 9am-9pm”, “gym every sun, mon, wed, thu 7pm”.</span>'
    : !c.next ? '<span>⏰</span><span><b>When?</b> Pick a time below, or add it to your text.</span>'
    : `<span>${c.rule.kind === 'none' ? '🔔' : '🔁'}</span><span><b>${esc(c.title || 'Reminder')}</b><br><span class="sub">${whenText(c.next)}${c.rule.kind !== 'none' ? ' · ' + esc(Sched.describe(c.rule)) : ''}</span></span>`;
  if (btn) btn.disabled = !c.next;
}
async function addFromQA() {
  const c = composeQA();
  if (!c.next) return toast('Add a time, or tap one of the “When” options.');
  if (c.rule.kind === 'none' && c.next < Date.now() - 30000) return toast('That time has already passed.');
  if (!c.title) c.title = 'Reminder';
  try {
    const btn = $('[data-a=qadd]'); if (btn) btn.disabled = true;
    await Rem.add(c);
    S.qa = { text: '', when: null, rep: null, more: false, formInit: null };
    S.keepScroll = true; render();
    const st = await Push.state();
    toast('Reminder set · ' + whenText(c.next), st === 'on' ? [] : [{ label: 'Turn on notifications', fn: () => go('reminders') }]);
  } catch (e) { toast(errMsg(e)); updateQA(); }
}
function editReminder(id) {
  const r = Rem.list().find(x => x.id === id); if (!r) return;
  openSheet(`<h3>Edit reminder</h3>${formHTML('ed', { withTitle: true, title: r.title, note: r.note, next: r.next_at ? Date.parse(r.next_at) : null, rule: r.rule })}
    <div class="row"><span class="grow"></span><button class="btn" data-sa="close">Cancel</button><button class="btn primary" data-sa="save">Save</button></div>`);
  $('#sheetBox').onclick = async ev => {
    if (handleFormClick(ev)) return;
    const a = ev.target.closest('[data-sa]'); if (!a) return;
    if (a.dataset.sa === 'close') return closeSheet();
    const v = readForm('ed');
    if (!v.title) return toast('Give the reminder a name.');
    if (!v.next) return toast('Choose a date and time.');
    if (v.rule.kind === 'none' && v.next < Date.now() - 30000) return toast('That time has already passed.');
    try { await Rem.update(id, { title: v.title, note: v.note || null, rule: v.rule, next_at: new Date(v.next).toISOString(), enabled: true, done: false }); closeSheet(); toast('Saved · ' + whenText(v.next)); }
    catch (e) { toast(errMsg(e)); }
  };
  $('#sheetBox').onchange = handleFormChange;
}
function handleFormClick(ev) {
  const b = ev.target.closest('[data-a=dayt]');
  if (b) { ev.preventDefault(); b.classList.toggle('on'); if (S.route === 'reminders' && S.qa.more) updateQA(); return true; }
  return false;
}
function handleFormChange(ev) {
  const t = ev.target, id = t.id || '';
  const pre = id.split('-')[0];
  if (t.dataset.a === 'formkind') {
    const k = t.value;
    $('#' + pre + '-everyf').classList.toggle('hidden', !['minutes', 'hours', 'days'].includes(k));
    $('#' + pre + '-daysf').classList.toggle('hidden', !['weekly', 'minutes', 'hours'].includes(k));
    $('#' + pre + '-winf').classList.toggle('hidden', !['minutes', 'hours'].includes(k));
    $('#' + pre + '-daysf label').textContent = k === 'weekly' ? 'On these days' : 'Only on these days (optional)';
    const ev2 = $('#' + pre + '-every'); if (ev2 && k === 'minutes' && +ev2.value < 2) ev2.value = 30;
  }
  if (t.dataset.a === 'allday') $('#' + pre + '-win').classList.toggle('hidden', t.checked);
  if (pre === 'qa') updateQA();
}

/* ---------- click handling ---------- */
document.addEventListener('click', async e => {
  const el = e.target.closest('[data-a]');
  if (!el || el.closest('#sheet')) return;
  const a = el.dataset.a, d = el.dataset;
  if (el.tagName === 'A' || a === 'qadd' || a === 'qmore' || el.tagName === 'BUTTON') e.preventDefault();
  const k = S.day, day0 = day(k);
  switch (a) {
    case 'go': go(d.to, { focus: d.focus }); break;
    case 'day': S.day = d.n === '0' ? todayKey() : addDays(S.day, +d.n); S.keepScroll = true; render(); break;
    case 'hab': {
      const v = (day0.h || {})[d.id];
      Cloud.merge(dayPath(k), { h: { [d.id]: v === 1 ? null : 1 } });
      if (navigator.vibrate && v !== 1) navigator.vibrate(10);
      break;
    }
    case 'na': { const v = (day0.h || {})[d.id]; Cloud.merge(dayPath(k), { h: { [d.id]: v === '-' ? null : '-' } }); break; }
    case 'water': {
      const w = Math.max(0, (day0.w || 0) + +d.n), patch = { w };
      if (w >= waterGlasses() && (day0.h || {}).waterGoal == null) patch.h = { waterGoal: 1 };
      Cloud.merge(dayPath(k), patch);
      if (+d.n > 0) toast('💧 ' + w + ' of ' + waterGlasses() + ' glasses');
      break;
    }
    case 'crav': { const cr = day0.cr || {}; Cloud.merge(dayPath(k), { cr: { [d.f]: Math.max(0, (cr[d.f] || 0) + +d.n) } }); break; }
    case 'deedsheet': deedSheet(d.k); break;
    case 'deed': logDeed(d.k, d.l); break;
    case 'deededit': editDeed(d.id); break;
    case 'qwhen': S.qa.when = S.qa.when === d.id ? null : d.id; S.keepScroll = true; render(); break;
    case 'qrep': S.qa.rep = S.qa.rep === d.id ? null : d.id; S.keepScroll = true; render(); break;
    case 'qmore': S.qa.formInit = S.qa.more ? null : composeQA(); S.qa.more = !S.qa.more; S.keepScroll = true; render(); break;
    case 'qadd': addFromQA(); break;
    case 'dayt': el.classList.toggle('on'); if (S.qa.more) updateQA(); break;
    case 'redit': editReminder(d.id); break;
    case 'rtoggle': {
      const r = Rem.list().find(x => x.id === d.id); if (!r) break;
      try {
        if (r.enabled) { await Rem.update(r.id, { enabled: false }); toast('Paused'); }
        else {
          let next = r.next_at ? Date.parse(r.next_at) : Date.now() + 600000;
          if (r.rule && r.rule.kind !== 'none') next = Sched.first(r.rule, Date.now());
          else if (next < Date.now()) next = Date.now() + 600000;
          await Rem.update(r.id, { enabled: true, done: false, next_at: new Date(next).toISOString() }); toast('Resumed · ' + whenText(next));
        }
      } catch (err) { toast(errMsg(err)); }
      break;
    }
    case 'rdel': {
      const r = Rem.list().find(x => x.id === d.id); if (!r) break;
      try {
        await Rem.remove(r.id);
        toast('Deleted “' + r.title + '”', [{ label: 'Undo', fn: () => Rem.add({ title: r.title, note: r.note, rule: r.rule, next: Math.max(Date.parse(r.next_at) || 0, Date.now() + 60000) }).catch(x => toast(errMsg(x))) }]);
      } catch (err) { toast(errMsg(err)); }
      break;
    }
    case 'rsnooze': try { await Rem.snooze(d.id, +d.n); toast('Snoozed ' + (+d.n >= 60 ? (+d.n / 60) + ' hour' : d.n + ' min')); } catch (err) { toast(errMsg(err)); } break;
    case 'rclear': { const dn = Rem.list().filter(r => r.done); try { for (const r of dn) await Rem.remove(r.id); toast('Cleared'); } catch (err) { toast(errMsg(err)); } break; }
    case 'rsug': {
      const [t, r, n] = SUGGEST()[+d.i]; const rule = Object.assign({ tz: TZ }, r);
      try { const next = Sched.first(rule, Date.now()); await Rem.add({ title: t, note: n, rule, next }); toast('Added · next ' + whenText(next)); } catch (err) { toast(errMsg(err)); }
      break;
    }
    case 'pushon': {
      el.disabled = true; el.textContent = 'Turning on…';
      try { await Push.enable(); S.svc = null; toast('Notifications are on for this device ✓', [{ label: 'Send a test', fn: () => pushTest() }]); }
      catch (err) { toast(errMsg(err)); }
      fillPushCard(); break;
    }
    case 'pushtest': pushTest(); break;
    case 'devdel': {
      try { await Cloud.client().from('life_push_subs').delete().eq('id', d.id); toast('Removed'); fillDevices(); } catch (err) { toast(errMsg(err)); }
      break;
    }
    case 'chstart': saveSettings({ ch: $('#chStart').value || todayKey() }); toast('Challenge started. Day 1 — show up, not perfection.'); break;
    case 'chreset': openSheet(`<h3>Challenge start date</h3><div class="field"><input class="inp" type="date" id="chNew" value="${settings().ch}"></div>
        <div class="row"><button class="btn danger" data-sa="clear">Stop challenge</button><span class="grow"></span><button class="btn" data-sa="close">Cancel</button><button class="btn primary" data-sa="save">Save</button></div>`);
      $('#sheetBox').onclick = ev => { const b = ev.target.closest('[data-sa]'); if (!b) return; if (b.dataset.sa === 'save') saveSettings({ ch: $('#chNew').value }); if (b.dataset.sa === 'clear') saveSettings({ ch: null }); closeSheet(); };
      break;
    case 'cal': { const [y, m] = (S.calMonth || todayKey().slice(0, 7)).split('-').map(Number); const dt = new Date(y, m - 1 + +d.n, 1); S.calMonth = dt.getFullYear() + '-' + pad(dt.getMonth() + 1); S.keepScroll = true; render(); break; }
    case 'wday': { const p = settings().p; const i = +d.d; const w = p.workdays.includes(i) ? p.workdays.filter(x => x !== i) : [...p.workdays, i].sort(); saveSettings({ p: { workdays: w } }); break; }
    case 'deedadd': {
      const inp = $('#newdeed-' + d.k), v = inp.value.trim(); if (!v) break;
      const s = settings(); if (s.deeds[d.k].includes(v)) break;
      saveSettings({ deeds: { [d.k]: [...s.deeds[d.k], v] } }); inp.value = ''; break;
    }
    case 'deeddel': { const s = settings(); saveSettings({ deeds: { [d.k]: s.deeds[d.k].filter((_, i) => i !== +d.i) } }); break; }
    case 'deedreset': saveSettings({ deeds: { g: DEF_DEEDS.g, b: DEF_DEEDS.b } }); toast('Deed buttons reset'); break;
    case 'sync': try { await Cloud.syncNow(); await Rem.load(); toast('Synced ✓'); } catch (err) { toast(errMsg(err)); } break;
    case 'retry': Cloud.retryFailed(); break;
    case 'backup': {
      const blob = new Blob([JSON.stringify({ app: 'Life System', version: VERSION, exportedAt: new Date().toISOString(), docs: Cloud.all(), reminders: Rem.list() }, null, 1)], { type: 'application/json' });
      const url = URL.createObjectURL(blob), aEl = document.createElement('a');
      aEl.href = url; aEl.download = 'life-system-backup-' + todayKey() + '.json'; document.body.appendChild(aEl); aEl.click(); aEl.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000); break;
    }
    case 'update': checkUpdate(true); break;
    case 'sugall': S.sugAll = true; S.keepScroll = true; render(); break;
    case 'signout': await Cloud.signOut(); location.reload(); break;
  }
});
async function pushTest() {
  try {
    const r = await Push.test();
    const res = (r && r.results) || [];
    const ok = res.filter(x => x.status >= 200 && x.status < 300).length;
    if (!res.length) toast('No devices are registered yet. Turn on notifications first.');
    else if (ok === res.length) toast('Test sent to ' + ok + ' device' + (ok === 1 ? '' : 's') + ' ✓');
    else toast('Sent to ' + ok + ' of ' + res.length + '. ' + res.filter(x => !(x.status >= 200 && x.status < 300)).map(x => (x.device || 'device') + ': ' + x.status + ' ' + (x.info || '')).join('; '), [], 9000);
  } catch (e) { toast('Test failed: ' + errMsg(e), [], 8000); }
}
document.addEventListener('change', e => {
  const t = e.target;
  if (t.closest('#sheet')) return;
  if (t.closest('#qaMore')) return handleFormChange(e);
  if (t.dataset.p) { const v = t.value; saveSettings({ p: { [t.dataset.p]: v } }); return; }
  if (t.dataset.a === 'hidehab') { saveSettings({ hide: { [t.dataset.id]: t.checked ? null : true } }); return; }
  if (t.dataset.f) saveField(t);
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'qa') { S.qa.text = t.value; updateQA(); return; }
  if (t.closest('#qaMore')) { updateQA(); return; }
  if (t.dataset.f && t.closest('#view')) saveField(t);
  if (t.dataset.p && $('#numbers')) { const p = Object.assign({}, settings().p, { [t.dataset.p]: t.value }); $('#numbers').innerHTML = numbersHTML(calc(p)); }
});
document.addEventListener('submit', e => {
  if (e.target.id === 'qaForm') { e.preventDefault(); addFromQA(); }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeSheet();
  const a = document.activeElement;
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(a && a.tagName)) return;
  if ((e.key === 'n' || e.key === 'N' || e.key === '/') && !e.ctrlKey && !e.metaKey && !$('#app').classList.contains('hidden')) {
    e.preventDefault(); go('reminders', { focus: true }); setTimeout(() => { const q = $('#qa'); q && q.focus(); }, 80);
  }
});
window.addEventListener('scroll', () => $('#top').classList.toggle('scrolled', window.scrollY > 4), { passive: true });

/* ---------- service worker & updates ---------- */
let swReg = null, reloading = false;
async function checkUpdate(manual) {
  if (!swReg) { if (manual) toast('Updates are only available in the installed app.'); return; }
  try { await swReg.update(); } catch (_) { }
  if (swReg.waiting) $('#update').classList.remove('hidden');
  else if (manual) toast('You have the latest version (' + VERSION + ').');
}
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').then(reg => {
    if (!reg) return;
    swReg = reg;
    if (reg.waiting) $('#update').classList.remove('hidden');
    reg.addEventListener('updatefound', () => { const w = reg.installing; w && w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) $('#update').classList.remove('hidden'); }); });
  }).catch(e => console.warn('sw', e));
  const hadController = !!navigator.serviceWorker.controller; // first install takes control silently; only reload for real updates
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (reloading || !hadController) return; reloading = true; location.reload(); });
  navigator.serviceWorker.addEventListener('message', e => {
    const m = e.data || {};
    if (m.type === 'notif' && m.id && m.action === 'snooze') Rem.snooze(m.id, 10).then(() => toast('Snoozed 10 min')).catch(x => toast(errMsg(x)));
    if (m.type === 'notif') go('reminders');
  });
}
$('#update').onclick = () => { if (swReg && swReg.waiting) swReg.waiting.postMessage('skip'); else location.reload(); };

/* ---------- boot ---------- */
async function handleParams() {
  const q = new URLSearchParams(location.search);
  const sn = q.get('snooze');
  if (sn || q.has('done')) history.replaceState(null, '', location.pathname + location.hash);
  if (sn) { try { await Rem.load(); await Rem.snooze(sn, 10); toast('Snoozed 10 min'); } catch (e) { toast(errMsg(e)); } }
}
function startApp(user) {
  $('#login').classList.add('hidden'); $('#app').classList.remove('hidden');
  Cloud.hooks.status = syncUI;
  Cloud.hooks.fail = (e, where) => { if (where !== 'pull') toast('Sync problem: ' + errMsg(e)); syncUI(); };
  Cloud.start(user);
  Cloud.on(scheduleRender);
  Rem.on(() => { if (S.route === 'reminders' || S.route === 'today') scheduleRender(); });
  Rem.start();
  Push.refresh();
  handleParams();
  route();
}
function showLogin(msg) {
  $('#app').classList.add('hidden'); $('#login').classList.remove('hidden');
  if (msg) { $('#loginErr').textContent = msg; $('#loginErr').classList.remove('hidden'); }
}
$('#loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  const btn = $('#loginBtn'), err = $('#loginErr');
  btn.disabled = true; btn.textContent = 'Signing in…'; err.classList.add('hidden');
  try { const u = await Cloud.signIn($('#em').value.trim(), $('#pw').value); startApp(u); }
  catch (x) {
    const m = errMsg(x);
    err.textContent = /invalid login/i.test(m) ? 'Wrong email or password.' : /fetch|network|load failed/i.test(m) ? 'No connection. Check your internet and try again.' : m;
    err.classList.remove('hidden');
  } finally { btn.disabled = false; btn.textContent = 'Sign in'; }
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || $('#app').classList.contains('hidden')) return;
  const t = todayKey();
  if (S.lastToday !== t) { if (S.day === S.lastToday) S.day = t; S.lastToday = t; }
  Cloud.refresh(); Rem.load().catch(() => { }); S.svc = null; scheduleRender();
});
window.addEventListener('online', () => { Cloud.refresh(); syncUI(); });
window.addEventListener('offline', syncUI);
$('#sync').addEventListener('click', () => go('me'));
(async function boot() {
  if (!CFG.url || !CFG.key || !window.supabase) { $('#cfgNote').textContent = 'Setup needed: config.js is missing the Supabase URL and key.'; return showLogin(); }
  Cloud.init(CFG.url, CFG.key);
  Cloud.client().auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT' && !$('#app').classList.contains('hidden')) showLogin(); });
  const u = await Cloud.session();
  if (u) startApp(u); else showLogin();
})();
