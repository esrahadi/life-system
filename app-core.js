/* Routine Reminder — reminders: core (auth, reminders store, notifications, quick-add parser) */
'use strict';
const VERSION = '3.2.1';
const CFG = window.LIFE_CONFIG || {};
const TZ = (Intl.DateTimeFormat().resolvedOptions().timeZone) || 'Asia/Bahrain';
const $ = (s, el) => (el || document).querySelector(s);
const $$ = (s, el) => [...(el || document).querySelectorAll(s)];
const pad = n => String(n).padStart(2, '0');
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dkey = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const todayKey = () => dkey(new Date());
const keyDate = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (k, n) => { const d = keyDate(k); d.setDate(d.getDate() + n); return dkey(d); };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const iso = t => new Date(t).toISOString();
const DN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function t12(d) { const h = d.getHours(), m = d.getMinutes(); return (h % 12 || 12) + ':' + pad(m) + ' ' + (h < 12 ? 'AM' : 'PM'); }
function hmStr(d) { return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
function niceDay(k) {
  const t = todayKey();
  if (k === t) return 'Today';
  if (k === addDays(t, -1)) return 'Yesterday';
  if (k === addDays(t, 1)) return 'Tomorrow';
  const d = keyDate(k);
  return DN[d.getDay()] + ' ' + d.getDate() + ' ' + MN[d.getMonth()];
}
function whenText(ms, short) {
  if (ms == null) return '';
  const d = new Date(ms), diff = ms - Date.now(), k = dkey(d);
  let rel = '';
  if (diff > 0 && diff < 3600000) rel = 'in ' + Math.max(1, Math.round(diff / 60000)) + ' min · ';
  if (short && k === todayKey()) return rel + t12(d);
  return rel + (k === todayKey() ? (d.getHours() >= 18 ? 'Tonight' : 'Today') : niceDay(k)) + ' ' + t12(d);
}

/* ---------- preferences (per device) ---------- */
const THEMES = [
  ['rose', 'Rose', '#D9467C', '#FFF4F6'], ['lavender', 'Lavender', '#7B57E0', '#F6F3FF'], ['ocean', 'Ocean', '#1C86C8', '#F0F7FC'],
  ['sage', 'Sage', '#4F8A55', '#F3F6F0'], ['midnight', 'Midnight', '#8FA8FF', '#0D1322'], ['gold', 'Black & Gold', '#D4AF37', '#0C0C0C']
];
const DEFAULT_THEME = 'midnight';
const Prefs = (() => {
  let p = { theme: DEFAULT_THEME, ws: '07:00', we: '23:00', nag: 10, workdays: [0, 1, 2, 3, 4] };
  try { Object.assign(p, JSON.parse(localStorage.getItem('ls-prefs') || '{}')); } catch (_) { }
  return {
    get: () => p,
    set(patch) { Object.assign(p, patch); try { localStorage.setItem('ls-prefs', JSON.stringify(p)); } catch (_) { } }
  };
})();
function applyTheme(id) {
  const t = THEMES.find(x => x[0] === id) || THEMES[0];
  document.documentElement.dataset.theme = t[0];
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.setAttribute('content', t[3]);
}
applyTheme(Prefs.get().theme);

/* ---------- auth ---------- */
let sb = null, USER = null;
const Auth = {
  init() { sb = window.supabase.createClient(CFG.url, CFG.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'ls-auth' } }); },
  async session() {
    const stored = () => { try { const s = JSON.parse(localStorage.getItem('ls-auth') || 'null'); const u = s && (s.user || (s.currentSession && s.currentSession.user)); return u && u.id ? u : null; } catch (_) { return null; } };
    try { const { data } = await sb.auth.getSession(); if (data && data.session) return data.session.user; } catch (_) { }
    return navigator.onLine === false ? stored() : null;
  },
  async signIn(e, p) { const r = await sb.auth.signInWithPassword({ email: e, password: p }); if (r.error) throw r.error; return r.data.user; },
  async signOut() { try { await sb.auth.signOut(); } catch (_) { } try { localStorage.removeItem('ls-auth'); } catch (_) { } }
};

/* ---------- reminders store (life_reminders table) ---------- */
const withoutNag = rule => { const r = Object.assign({}, rule || {}); delete r.nagAt; delete r.nagLeft; return r; };
const isRepeat = r => !!(r.rule && r.rule.kind && r.rule.kind !== 'none');
const isInterval = r => !!(r.rule && (r.rule.kind === 'minutes' || r.rule.kind === 'hours'));
const Rem = (() => {
  let list = [], pending = [], chan = null, loaded = false;
  const listeners = new Set();
  const key = s => 'ls-' + USER.id + '-' + s;
  const emit = () => { for (const l of listeners) { try { l(); } catch (e) { console.error(e); } } };
  const save = () => { try { localStorage.setItem(key('rem'), JSON.stringify(list)); localStorage.setItem(key('pend'), JSON.stringify(pending)); } catch (_) { } };
  function restore() {
    try { list = JSON.parse(localStorage.getItem(key('rem')) || '[]') || []; } catch (_) { list = []; }
    try { pending = JSON.parse(localStorage.getItem(key('pend')) || '[]') || []; } catch (_) { pending = []; }
  }
  const netErr = e => navigator.onLine === false || /fetch|network|load failed|timed? ?out|offline/i.test(String(e && (e.message || e)));
  const offline = () => new Error('No connection right now. Try again when you are online.');
  async function load() {
    const { data, error } = await sb.from('life_reminders').select('*').order('created_at', { ascending: true });
    if (error) throw error;
    list = data || []; loaded = true; save(); emit();
  }
  function subscribe() {
    try { if (chan) sb.removeChannel(chan); } catch (_) { }
    chan = sb.channel('life-rem-' + USER.id).on('postgres_changes', { event: '*', schema: 'public', table: 'life_reminders', filter: 'user_id=eq.' + USER.id }, pl => {
      if (pl.eventType === 'DELETE') { const id = pl.old && pl.old.id; list = list.filter(r => r.id !== id); }
      else if (pl.new && pl.new.id) { const i = list.findIndex(r => r.id === pl.new.id); if (i >= 0) list[i] = pl.new; else list.push(pl.new); }
      save(); emit();
    }).subscribe(st => { if (st === 'SUBSCRIBED' && loaded) load().catch(() => { }); });
  }
  const toRow = r => ({ title: r.title, note: r.note || null, next_at: r.next ? iso(r.next) : null, rule: r.rule || { kind: 'none', tz: TZ }, enabled: r.enabled !== false, done: false });
  async function insert(row) {
    const { data, error } = await sb.from('life_reminders').insert(row).select('*').single();
    if (error) throw error;
    if (!list.find(x => x.id === data.id)) list.push(data);
    return data;
  }
  async function add(r) {
    const row = toRow(r);
    if (navigator.onLine === false) { pending.push({ tmp: 'tmp-' + uid(), row }); save(); emit(); return { queued: true }; }
    try { const d = await insert(row); save(); emit(); return d; }
    catch (e) { if (netErr(e)) { pending.push({ tmp: 'tmp-' + uid(), row }); save(); emit(); return { queued: true }; } throw e; }
  }
  let flushing = false;
  async function flush() {
    if (flushing || !pending.length || navigator.onLine === false) return;
    flushing = true;
    try {
      while (pending.length) {
        try { await insert(pending[0].row); pending.shift(); save(); emit(); }
        catch (e) { if (netErr(e)) break; pending.shift(); save(); emit(); }
      }
    } finally { flushing = false; }
  }
  async function update(id, patch) {
    if (String(id).startsWith('tmp-')) {
      const p = pending.find(x => x.tmp === id); if (p) Object.assign(p.row, patch); save(); emit(); return;
    }
    if (navigator.onLine === false) throw offline();
    patch = Object.assign({ updated_at: iso(Date.now()) }, patch);
    const { data, error } = await sb.from('life_reminders').update(patch).eq('id', id).select('*').single();
    if (error) throw error;
    const i = list.findIndex(r => r.id === id); if (i >= 0) list[i] = data;
    save(); emit(); return data;
  }
  async function remove(id) {
    if (String(id).startsWith('tmp-')) { pending = pending.filter(x => x.tmp !== id); save(); emit(); return; }
    if (navigator.onLine === false) throw offline();
    const { error } = await sb.from('life_reminders').delete().eq('id', id);
    if (error) throw error;
    list = list.filter(r => r.id !== id); save(); emit();
  }
  const find = id => all().find(r => r.id === id);
  function all() { return list.concat(pending.map(p => Object.assign({ id: p.tmp, _pending: true, created_at: iso(Date.now()) }, p.row))); }
  async function done(id) {
    const r = find(id); if (!r) return;
    const now = iso(Date.now());
    // a snoozed copy of a medicine dose: finish it and mark the dose itself as taken
    if (r.rule && r.rule.snoozeOf) {
      await update(id, { done: true, enabled: false, rule: withoutNag(r.rule) });
      const o = find(r.rule.snoozeOf);
      if (o && isRepeat(o)) await done(o.id);
      return;
    }
    if (!isRepeat(r)) return update(id, { done: true, enabled: false, rule: withoutNag(r.rule) });
    const rule = Object.assign(withoutNag(r.rule), { lastDone: now });
    delete rule.snoozedAt; delete rule.skipped;
    if (r.rule.med || r.rule.care) rule.log = (r.rule.log || []).concat(now).slice(-60);
    const patch = { rule };
    const next = r.next_at ? Date.parse(r.next_at) : null;
    // ticked before its time today → skip today's alert (undo puts it back)
    if (next && next > Date.now() && dkey(new Date(next)) === todayKey() && !isInterval(r)) { patch.next_at = iso(Sched.next(r.rule, next, Date.now())); rule.skipped = r.next_at; }
    const res = await update(id, patch);
    // skin & hair: "wash it out" follow-up
    if (r.rule.care && r.rule.care.wash && typeof Care !== 'undefined') { try { await Care.afterDone(r); } catch (e) { console.warn(e); } }
    for (const c of all().filter(x => x.rule && x.rule.snoozeOf === id && !x.done)) { try { await update(c.id, { done: true, enabled: false, rule: withoutNag(c.rule) }); } catch (_) { } }
    return res;
  }
  async function undone(id) {
    const r = find(id); if (!r) return;
    if (!isRepeat(r)) return update(id, { done: false });
    const rule = Object.assign({}, r.rule, { lastDone: null });
    if ((r.rule.med || r.rule.care) && r.rule.log && r.rule.log.length) rule.log = r.rule.log.slice(0, -1);
    const patch = { rule };
    if (r.rule.skipped) { if (Date.parse(r.rule.skipped) > Date.now()) patch.next_at = r.rule.skipped; delete rule.skipped; }
    const res = await update(id, patch);
    if (r.rule.care && typeof Care !== 'undefined') { try { await Care.afterUndone(r); } catch (_) { } }
    return res;
  }
  async function snooze(id, minutes) {
    const r = find(id); if (!r) return;
    const at = Date.now() + minutes * 60000;
    if (!isRepeat(r)) return update(id, { next_at: iso(at), enabled: true, done: false, rule: withoutNag(r.rule) });
    const med = !!(r.rule.med || r.rule.care);
    await update(id, { rule: Object.assign(withoutNag(r.rule), med ? { snoozedAt: iso(Date.now()) } : { lastDone: iso(Date.now()) }) });
    const rule = { kind: 'none', tz: TZ, nag: r.rule.nag || 0, nagMax: r.rule.nagMax || 0 };
    if (med) rule.snoozeOf = id;
    return add({ title: r.title, note: r.note, next: at, rule });
  }
  return {
    on: f => { listeners.add(f); return () => listeners.delete(f); },
    all, find, loaded: () => loaded, pendingCount: () => pending.length,
    start() { restore(); emit(); subscribe(); flush(); return load().catch(e => console.warn(e)); },
    load, add, update, remove, done, undone, snooze, flush
  };
})();

/* ---------- notifications ---------- */
const Push = (() => {
  const ua = navigator.userAgent || '';
  const isIOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  function device() {
    if (/iPhone/.test(ua)) return 'iPhone';
    if (/iPad/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'iPad';
    const br = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
    const os = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /Mac/.test(ua) ? 'Mac' : 'Computer';
    return os + ' · ' + br;
  }
  const b64ToBytes = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const b = atob(s); return Uint8Array.from(b, c => c.charCodeAt(0)); };
  const bytesToB64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  async function call(action) {
    const { data, error } = await sb.functions.invoke(CFG.fn || 'life-remind', { body: { action } });
    if (error) {
      let msg = error.message || String(error);
      try { const j = await error.context.json(); if (j && j.error) msg = j.error; } catch (_) { }
      throw new Error(msg);
    }
    return data;
  }
  let pubKey = '';
  async function publicKey() { if (!pubKey) pubKey = (await call('vapid')).publicKey; return pubKey; }
  async function reg() { return Promise.race([navigator.serviceWorker.ready, new Promise((_, rej) => setTimeout(() => rej(new Error('The app is still installing. Close it and open it again.')), 6000))]); }
  async function save(sub) {
    const j = sub.toJSON();
    const { error } = await sb.from('life_push_subs').upsert({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, device: device() }, { onConflict: 'endpoint' });
    if (error) throw error;
    try { localStorage.setItem('ls-push-endpoint', j.endpoint); } catch (_) { }
  }
  async function subscribe() {
    const key = await publicKey();
    const r = await reg();
    let sub = await r.pushManager.getSubscription();
    if (sub && sub.options && sub.options.applicationServerKey && bytesToB64(sub.options.applicationServerKey) !== key) { await sub.unsubscribe(); sub = null; }
    if (!sub) sub = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(key) });
    await save(sub);
  }
  async function enable() {
    if (!supported()) throw new Error(isIOS && !standalone() ? 'On iPhone, add the app to your Home Screen first.' : 'This browser can’t show notifications.');
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') throw new Error(perm === 'denied' ? 'Notifications are blocked. Allow them in your settings, then try again.' : 'Permission was not given.');
    await subscribe();
  }
  async function refresh() { try { if (supported() && Notification.permission === 'granted') await subscribe(); } catch (e) { console.warn('push refresh', e); } }
  async function state() {
    if (!supported()) return isIOS && !standalone() ? 'ios-install' : 'unsupported';
    if (Notification.permission === 'denied') return 'denied';
    if (Notification.permission !== 'granted') return 'off';
    try { const sub = await (await reg()).pushManager.getSubscription(); return sub ? 'on' : 'off'; } catch (_) { return 'off'; }
  }
  return { enable, refresh, state, test: () => call('test'), status: () => call('status'), device, isIOS };
})();

/* ---------- quick-add parser: "call mom tomorrow 5pm", "water every 2 hours 9am-9pm" ---------- */
const Parse = (() => {
  const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const DAYS = { sun: 0, mon: 1, tue: 2, tues: 2, wed: 3, thu: 4, thur: 4, thurs: 4, fri: 5, sat: 6 };
  const dayRe = '(sun|mon|tue|tues|wed|thu|thur|thurs|fri|sat)(?:day|nesday|sday|urday|rsday)?';
  const timeRe = '(\\d{1,2})(?:[:.](\\d{2}))?\\s*(am|pm|a\\.m\\.|p\\.m\\.)?';
  function toHM(h, m, ap, assume) {
    h = +h; m = +(m || 0);
    if (ap) { ap = ap[0]; if (ap === 'p' && h < 12) h += 12; if (ap === 'a' && h === 12) h = 0; }
    else if (assume && h >= 1 && h <= 7) h += 12; // "at 5" means 5 PM
    if (h > 23 || m > 59) return null;
    return pad(h) + ':' + pad(m);
  }
  function parse(text, now, opts) {
    opts = opts || {};
    now = now || Date.now();
    let s = ' ' + String(text || '').replace(/\s+/g, ' ') + ' ';
    let low = s.toLowerCase();
    const cut = re => { const m = low.match(re); if (!m) return null; const i = m.index; s = s.slice(0, i) + ' ' + s.slice(i + m[0].length); low = s.toLowerCase(); return m; };
    let rule = null, time = null, date = null, rel = null, ws = null, we = null, dom = null;
    let m;
    // active hours: "from 9am to 9pm", "between 9 and 21", "9am-9pm"
    if ((m = cut(new RegExp('\\b(?:from|between)\\s+' + timeRe + '\\s*(?:to|-|–|and|until|till)\\s*' + timeRe + '\\b'))) ||
        (m = cut(new RegExp('\\b(\\d{1,2})(?:[:.](\\d{2}))?\\s*(am|pm)\\s*(?:-|–|to)\\s*(\\d{1,2})(?:[:.](\\d{2}))?\\s*(am|pm)\\b')))) {
      ws = toHM(m[1], m[2], m[3], false); we = toHM(m[4], m[5], m[6], true);
    }
    // repeats
    if ((m = cut(/\bevery\s+(\d+)\s*(?:min|mins|minute|minutes|m)\b/))) rule = { kind: 'minutes', every: +m[1] };
    else if ((m = cut(/\bevery\s+(?:minute|min)\b/))) rule = { kind: 'minutes', every: 1 };
    else if ((m = cut(/\bevery\s+half\s+(?:an\s+)?hour\b/))) rule = { kind: 'minutes', every: 30 };
    else if ((m = cut(/\bevery\s+(\d+)\s*(?:h|hr|hrs|hour|hours)\b/))) rule = { kind: 'hours', every: +m[1] };
    else if ((m = cut(/\b(?:every\s+hour|hourly)\b/))) rule = { kind: 'hours', every: 1 };
    else if ((m = cut(/\bevery\s+(\d+)\s*days?\b/))) rule = { kind: 'days', every: +m[1] };
    else if ((m = cut(/\b(?:every\s*day|everyday|daily|each\s+day|every\s+morning|every\s+night|every\s+evening)\b/))) {
      rule = { kind: 'days', every: 1 };
      if (/morning/.test(m[0])) time = '09:00'; if (/night/.test(m[0])) time = '21:00'; if (/evening/.test(m[0])) time = '19:00';
    }
    else if ((m = cut(/\b(?:every\s+weekday|weekdays|on\s+weekdays|every\s+workday|workdays|work\s+days)\b/))) rule = { kind: 'weekly', days: (opts.workdays || [0, 1, 2, 3, 4]).slice() };
    else if ((m = cut(/\b(?:every\s+weekend|weekends|on\s+weekends)\b/))) rule = { kind: 'weekly', days: [5, 6] };
    else if ((m = cut(new RegExp('\\bevery\\s+((?:' + dayRe + '(?:\\s*(?:,|and|&)\\s*)?)+)')))) {
      const days = [...m[1].matchAll(new RegExp(dayRe, 'g'))].map(x => DAYS[x[1]]);
      rule = { kind: 'weekly', days: [...new Set(days)] };
    }
    else if ((m = cut(/\b(?:monthly|every\s+month)(?:\s+on\s+the\s+(\d{1,2})(?:st|nd|rd|th)?)?\b/))) { rule = { kind: 'monthly' }; if (m[1]) dom = +m[1]; }
    else if ((m = cut(/\b(?:weekly|every\s+week)\b/))) rule = { kind: 'weekly', days: [] };
    if (rule && rule.kind === 'monthly' && !dom && (m = cut(/\bon\s+the\s+(\d{1,2})(?:st|nd|rd|th)?\b/))) dom = +m[1];
    // relative
    if ((m = cut(/\bin\s+(\d+|an?|one|half\s+an?)\s*(min|mins|minute|minutes|m|hour|hours|h|hr|hrs|day|days)\b/))) {
      let n = /half/.test(m[1]) ? 0.5 : /^(a|an|one)$/.test(m[1]) ? 1 : +m[1];
      const u = m[2][0] === 'm' ? 60000 : m[2][0] === 'h' ? 3600000 : 86400000;
      if (/half/.test(m[1]) && u === 60000) n = 30;
      rel = now + n * u;
    } else if ((m = cut(/\bin\s+half\s+an\s+hour\b/))) rel = now + 1800000;
    // dates
    const base = new Date(now);
    if ((m = cut(/\b(?:day\s+after\s+tomorrow)\b/))) date = dkey(new Date(base.getFullYear(), base.getMonth(), base.getDate() + 2));
    else if ((m = cut(/\b(?:tomorrow|tmrw|tmr|tomorow)\b/))) date = dkey(new Date(base.getFullYear(), base.getMonth(), base.getDate() + 1));
    else if ((m = cut(/\btoday\b/))) date = dkey(base);
    if ((m = cut(/\btonight\b/))) { date = date || dkey(base); time = time || '21:00'; }
    if ((m = cut(/\bthis\s+(morning|afternoon|evening)\b/))) { date = date || dkey(base); time = time || { morning: '09:00', afternoon: '15:00', evening: '19:00' }[m[1]]; }
    if (!rule && (m = cut(new RegExp('\\b(?:on\\s+|next\\s+|this\\s+)?' + dayRe + '\\b')))) {
      const wd = DAYS[m[1]]; let add = (wd - base.getDay() + 7) % 7; if (add === 0 || /next/.test(m[0])) add = add || 7;
      date = dkey(new Date(base.getFullYear(), base.getMonth(), base.getDate() + add));
    }
    if ((m = cut(new RegExp('\\b(?:on\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(' + MONTHS.join('|') + ')[a-z]*\\.?(?:\\s+(\\d{4}))?\\b'))) ||
        (m = cut(new RegExp('\\b(?:on\\s+)?(' + MONTHS.join('|') + ')[a-z]*\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?\\b')))) {
      let d, mo, y = m[3] ? +m[3] : base.getFullYear();
      if (/^\d/.test(m[1])) { d = +m[1]; mo = MONTHS.indexOf(m[2].slice(0, 3)); } else { mo = MONTHS.indexOf(m[1].slice(0, 3)); d = +m[2]; }
      let dt = new Date(y, mo, d);
      if (!m[3] && dt < new Date(base.getFullYear(), base.getMonth(), base.getDate())) dt = new Date(y + 1, mo, d);
      date = dkey(dt);
    } else if ((m = cut(/\b(?:on\s+)?(\d{1,2})[\/](\d{1,2})(?:[\/](\d{2,4}))?\b/))) {
      let y = m[3] ? +m[3] : base.getFullYear(); if (y < 100) y += 2000;
      let dt = new Date(y, +m[2] - 1, +m[1]);
      if (!m[3] && dt < new Date(base.getFullYear(), base.getMonth(), base.getDate())) dt = new Date(y + 1, +m[2] - 1, +m[1]);
      date = dkey(dt);
    }
    // times
    if ((m = cut(/\b(?:at\s+)?(noon|midday)\b/))) time = '12:00';
    else if ((m = cut(/\b(?:at\s+)?midnight\b/))) time = '00:00';
    else if ((m = cut(new RegExp('\\b(?:at\\s+)?(\\d{1,2})(?:[:.](\\d{2}))?\\s*(am|pm|a\\.m\\.|p\\.m\\.)')))) time = toHM(m[1], m[2], m[3], false);
    else if ((m = cut(/\b(?:at\s+)?(\d{1,2})[:.](\d{2})\b/))) time = toHM(m[1], m[2], null, false);
    else if ((m = cut(/\bat\s+(\d{1,2})\b/))) time = toHM(m[1], 0, null, true);
    if (!time && (m = cut(/\b(?:in\s+the\s+|at\s+|this\s+)?(morning|afternoon|evening|night)\b/))) time = { morning: '09:00', afternoon: '15:00', evening: '19:00', night: '21:00' }[m[1]];
    // title
    let title = s.replace(/^\s*(?:please\s+)?(?:remind\s+me\s+(?:to\s+|about\s+|that\s+)?|reminder\s*(?:to|:)?\s*|don'?t\s+forget\s+(?:to\s+)?)/i, '')
      .replace(/\s+(?:at|on|in|to|by|from)\s*$/i, '').replace(/^\s*(?:to|at|on)\s+/i, '')
      .replace(/\s{2,}/g, ' ').replace(/\s+([,.!?])/g, '$1').replace(/^[\s,.;:-]+|[\s,;:-]+$/g, '').trim();
    if (title) title = title[0].toUpperCase() + title.slice(1);
    // compose
    let next = null;
    if (rule) {
      rule.tz = TZ;
      if (rule.kind === 'minutes' || rule.kind === 'hours') {
        if (ws && we) { rule.ws = ws; rule.we = we; }
        else if (opts.defaultWindow && !(rule.kind === 'minutes' && rule.every >= 60 * 24)) { rule.ws = opts.defaultWindow[0]; rule.we = opts.defaultWindow[1]; rule.autoWin = true; }
        const start = rel || (date || time ? at(date || dkey(base), time || hmStr(base)) : null);
        next = Sched.first(rule, now, start);
      } else {
        rule.at = time || (rule.kind === 'weekly' || rule.kind === 'monthly' || rule.kind === 'days' ? '09:00' : null);
        if (rule.kind === 'monthly') rule.dom = dom || (date ? keyDate(date).getDate() : base.getDate());
        if (rule.kind === 'weekly' && !rule.days.length) rule.days = [date ? keyDate(date).getDay() : base.getDay()];
        next = Sched.first(rule, now, date ? at(date, '00:00') : null);
      }
    } else if (rel) next = rel;
    else if (date || time) {
      next = at(date || dkey(base), time || '09:00');
      if (!date && next <= now) next = at(addDays(dkey(base), 1), time);
    }
    return { title, next, rule: rule || { kind: 'none', tz: TZ }, found: !!(rule || rel || date || time) };
  }
  function at(k, hm) { const [h, mi] = hm.split(':').map(Number); const d = keyDate(k); d.setHours(h, mi, 0, 0); return d.getTime(); }
  return { parse, at };
})();
