/* Life System — core: data, sync, reminders, notifications, quick-add parser */
'use strict';
const VERSION = '1.0.0';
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
const dayDiff = (a, b) => Math.round((keyDate(b) - keyDate(a)) / 86400000);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const clone = o => o === undefined ? undefined : JSON.parse(JSON.stringify(o));
const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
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
function whenText(ms) {
  if (ms == null) return '—';
  const d = new Date(ms), now = Date.now(), diff = ms - now;
  const k = dkey(d);
  let rel = '';
  if (diff > 0 && diff < 3600000) rel = 'in ' + Math.max(1, Math.round(diff / 60000)) + ' min · ';
  else if (diff < 0 && diff > -3600000) rel = Math.round(-diff / 60000) + ' min ago · ';
  return rel + niceDay(k) + ' ' + t12(d);
}

/* ---------- the daily checklist (same 24 habits as the workbook) ---------- */
const HABITS = [
  ['Morning', [['wake', 'Woke up on time'], ['water1', 'Water first thing (500 ml)'], ['prayAM', 'Prayer & time with God'], ['skinAM', 'AM skincare'],
    ['medAM', 'Medication — morning (if scheduled)'], ['breakfast', 'Protein breakfast, sitting down'], ['noSocialAM', 'No social media before work']]],
  ['During the day', [['vegLunch', 'Veg first at lunch'], ['noSoda', 'No soda'], ['noJunk', 'No unplanned sweets / junk'], ['waterGoal', 'Water target reached'],
    ['medDay', 'Medication — daytime (if scheduled)'], ['focus', 'Focused work (no social at work)'], ['walk', '10-min walk after a meal'], ['socialWin', 'Social media only in my windows']]],
  ['Evening', [['gym', 'Gym session or planned recovery'], ['trading', 'Trading rules followed (or no trade)'], ['dinner', 'Healthy dinner, finished on time'],
    ['prayPM', 'Prayer & reflection'], ['skinPM', 'PM skincare'], ['medPM', 'Medication — evening (if scheduled)'], ['prep', 'Prepared for tomorrow'],
    ['phoneDown', 'Phone out of bedroom / down on time'], ['lightsOut', 'Lights out on time']]]
];
const HABIT_LIST = HABITS.flatMap(([, h]) => h);
const HABIT_NAME = Object.fromEntries(HABIT_LIST);
const PASS = [0.6, 0.7, 0.8, 0.8];

const DEF_DEEDS = {
  g: ['Gave charity', 'Prayed on time', 'Read scripture', 'Remembered God', 'Helped someone', 'Kind words', 'Called / visited family',
    'Forgave someone', 'Kept a promise', 'Controlled my anger', 'Shared food', 'Thanked someone'],
  b: ['Gossiped / backbiting', 'Lied', 'Lost my temper', 'Bad language', 'Complained', 'Envy / jealousy', 'Broke a promise',
    'Judged or mocked someone', 'Rude to family', 'Wasted time scrolling', 'Missed a prayer', 'Showed off']
};
const AMENDS = {
  'Gossiped / backbiting': 'Say something good about them, and ask forgiveness.',
  'Lied': 'Correct it with the truth as soon as you can.',
  'Lost my temper': 'Apologise. Next time: pause, breathe, leave the room.',
  'Bad language': 'Replace it with silence or a kind word next time.',
  'Complained': 'Name three things you are grateful for right now.',
  'Envy / jealousy': 'Pray for good for that person.',
  'Broke a promise': 'Make it right, and only promise what you will do.',
  'Judged or mocked someone': 'Apologise, or do something kind for them.',
  'Rude to family': 'Apologise and do something kind for them today.',
  'Wasted time scrolling': 'Phone in another room for the next hour.',
  'Missed a prayer': 'Make it up and set a reminder for the next one.',
  'Showed off': 'Do one good deed today that nobody knows about.'
};

/* ---------- settings ---------- */
const DEF_PROFILE = { age: '', height: '', weight: '', target: '', activity: '1.375', wake: '06:00', bed: '22:00', workdays: [0, 1, 2, 3, 4],
  tradeWin: '5:30–7:00 PM, Mon–Fri', maxLoss: '', maxTrades: '', currency: 'BHD' };
const ACTIVITY = [['1.375', 'Desk job + gym 3–4x/week'], ['1.465', 'Desk job + gym 4–5x/week + daily walks'], ['1.55', 'On my feet a lot + gym 4–5x/week']];
function settings() {
  const s = Cloud.get('life/settings') || {};
  const p = Object.assign({}, DEF_PROFILE, s.p || {});
  if (!Array.isArray(p.workdays)) p.workdays = DEF_PROFILE.workdays;
  const deeds = s.deeds || {};
  return {
    p, hide: s.hide || {}, ch: s.ch || '',
    deeds: { g: Array.isArray(deeds.g) ? deeds.g : DEF_DEEDS.g, b: Array.isArray(deeds.b) ? deeds.b : DEF_DEEDS.b }
  };
}
function calc(p) {
  const a = +p.age, h = +p.height, w = +p.weight, t = +p.target, m = +p.activity || 1.375;
  const out = { ready: a > 0 && h > 0 && w > 0 };
  out.waterL = w > 0 ? Math.round(w * 0.033 * 10) / 10 : 2.5;
  if (!out.ready) return out;
  out.bmi = w / ((h / 100) ** 2);
  out.bmr = 10 * w + 6.25 * h - 5 * a - 161;
  out.tdee = out.bmr * m;
  out.gentle = Math.max(1200, Math.round(out.tdee * 0.85 / 50) * 50);
  out.target = Math.max(1200, Math.round(out.tdee * 0.8 / 50) * 50);
  const ref = out.bmi >= 30 && t > 0 ? t : w;
  out.protein = Math.round(ref * 1.6 / 5) * 5;
  out.proteinHi = Math.round(ref * 2.2 / 5) * 5;
  out.perMeal = Math.round(out.protein / 3 / 5) * 5;
  out.rate = [(w * 0.005).toFixed(1), (w * 0.01).toFixed(1)];
  out.weeks = t > 0 && t < w ? Math.ceil((w - t) / 0.5) : null;
  return out;
}
const waterGlasses = () => Math.max(4, Math.round(calc(settings().p).waterL * 4));

/* ---------- Cloud: offline-first sync of small JSON documents (life_docs table) ---------- */
const Cloud = (() => {
  let sb = null, uid = null, email = '', srv = new Map(), out = [], failed = [], fetched = false, lastSync = '', pulling = null, flushing = false, chan = null, live = false, vc = null, retryT = 0, emitT = 0, saveT = 0;
  const listeners = new Set(), hooks = { status: null, fail: null };
  const key = k => 'ls-' + uid + '-' + k;
  const merge = (t, s) => { for (const k of Object.keys(s)) { const v = s[k]; if (isObj(v) && isObj(t[k])) merge(t[k], v); else t[k] = clone(v); } return t; };
  const ts = s => Date.parse(String(s || '').replace(/(\.\d{3})\d+/, '$1')) || 0;
  function load() {
    srv = new Map(); out = []; failed = []; lastSync = '';
    try { const s = JSON.parse(localStorage.getItem(key('srv')) || 'null'); if (s && s.d) { srv = new Map(Object.entries(s.d)); lastSync = s.t || ''; } } catch (_) { }
    try { out = JSON.parse(localStorage.getItem(key('out')) || '[]') || []; } catch (_) { out = []; }
    try { failed = JSON.parse(localStorage.getItem(key('fail')) || '[]') || []; } catch (_) { failed = []; }
  }
  function saveSrv() { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(key('srv'), JSON.stringify({ t: lastSync, d: Object.fromEntries(srv) })); } catch (_) { } }, 400); }
  function saveOut() { try { localStorage.setItem(key('out'), JSON.stringify(out)); localStorage.setItem(key('fail'), JSON.stringify(failed)); return true; } catch (_) { return false; } }
  function apply(m, op) { if (op.k === 'set') m.set(op.p, clone(op.d)); else if (op.k === 'merge') m.set(op.p, merge(m.has(op.p) ? clone(m.get(op.p)) : {}, op.d)); else m.delete(op.p); }
  function view() { if (vc) return vc; const m = new Map(srv); for (const op of out) apply(m, op); return (vc = m); }
  function emit() { vc = null; clearTimeout(emitT); emitT = setTimeout(() => { for (const l of listeners) { try { l(); } catch (e) { console.error(e); } } hooks.status && hooks.status(); }, 0); }
  function enqueue(k, p, d) {
    if (!uid) return;
    out.push({ k, p, d: clone(d), t: Date.now() });
    if (!saveOut()) hooks.fail && hooks.fail({ message: 'This device is out of storage. Stay online until it syncs.' });
    emit(); flush();
  }
  const transient = r => { const s = r.status | 0; return s === 0 || s === 401 || s === 408 || s === 429 || s >= 500; };
  async function flush() {
    if (flushing || !sb || !uid) return;
    flushing = true;
    try {
      while (out.length) {
        const op = out[0]; let r;
        try {
          if (op.k === 'set') r = await sb.rpc('life_set_doc', { p_path: op.p, p_data: op.d });
          else if (op.k === 'merge') r = await sb.rpc('life_merge_doc', { p_path: op.p, p_data: op.d });
          else r = await sb.from('life_docs').delete().eq('user_id', uid).eq('path', op.p);
        } catch (e) { r = { error: { message: String(e && e.message || e) }, status: 0 }; }
        if (r.error) {
          if (transient(r) && (op.n || 0) < 50) { op.n = (op.n || 0) + 1; saveOut(); clearTimeout(retryT); retryT = setTimeout(flush, Math.min(30000, 1500 * 2 ** Math.min(op.n, 4))); hooks.status && hooks.status(); break; }
          out.shift(); failed.push(Object.assign({}, op, { err: String(r.error.message || 'error') })); saveOut(); emit(); hooks.fail && hooks.fail(r.error); continue;
        }
        apply(srv, op); out.shift(); saveOut(); saveSrv(); emit();
      }
    } finally { flushing = false; }
  }
  function pull(full) {
    if (!sb || !uid) return Promise.resolve();
    if (pulling) return pulling;
    pulling = (async () => {
      const since = full || !lastSync ? '' : new Date(ts(lastSync) - 120000).toISOString();
      let q = sb.from('life_docs').select('path,data,updated_at');
      if (since) q = q.gt('updated_at', since);
      const r = await q.limit(20000);
      if (r.error) throw r.error;
      if (!since) srv = new Map();
      for (const row of r.data || []) { srv.set(row.path, row.data); if (ts(row.updated_at) > ts(lastSync)) lastSync = row.updated_at; }
      fetched = true; saveSrv(); emit();
    })().finally(() => { pulling = null; });
    return pulling;
  }
  function subscribe() {
    try { if (chan) sb.removeChannel(chan); } catch (_) { }
    chan = sb.channel('life-docs-' + uid).on('postgres_changes', { event: '*', schema: 'public', table: 'life_docs', filter: 'user_id=eq.' + uid }, pl => {
      if (pl.eventType === 'DELETE') { const p = pl.old && pl.old.path; if (p) { srv.delete(p); saveSrv(); emit(); } else pull(true).catch(() => { }); return; }
      const n = pl.new;
      if (n && n.path && n.data != null) { srv.set(n.path, n.data); if (ts(n.updated_at) > ts(lastSync)) lastSync = n.updated_at; saveSrv(); emit(); }
      else pull(false).catch(() => { });
    }).subscribe(s => { const was = live; live = s === 'SUBSCRIBED'; if (live && !was && fetched) pull(false).catch(() => { }); hooks.status && hooks.status(); });
  }
  function storedUser() { try { const s = JSON.parse(localStorage.getItem('ls-auth') || 'null'); const u = s && (s.user || (s.currentSession && s.currentSession.user)); return u && u.id ? u : null; } catch (_) { return null; } }
  return {
    hooks, on: f => { listeners.add(f); return () => listeners.delete(f); },
    client: () => sb, uid: () => uid,
    get: p => clone(view().get(p)),
    keys: prefix => [...view().keys()].filter(k => k.startsWith(prefix)).sort(),
    all: () => Object.fromEntries(view()),
    set: (p, d) => enqueue('set', p, d),
    merge: (p, d) => enqueue('merge', p, d),
    del: p => enqueue('del', p),
    init(url, k) { sb = window.supabase.createClient(url, k, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'ls-auth' } }); },
    async session() {
      try { const { data, error } = await sb.auth.getSession(); if (data && data.session) return data.session.user; if (error && storedUser()) return storedUser(); }
      catch (_) { if (storedUser()) return storedUser(); }
      return null;
    },
    start(user) { uid = user.id; email = user.email || ''; load(); vc = null; fetched = false; subscribe(); pull(true).then(flush).catch(e => hooks.fail && hooks.fail(e, 'pull')); flush(); },
    async signIn(e, p) { const r = await sb.auth.signInWithPassword({ email: e, password: p }); if (r.error) throw r.error; return r.data.user; },
    async signOut() { try { if (chan) sb.removeChannel(chan); } catch (_) { } try { await sb.auth.signOut(); } catch (_) { } try { localStorage.removeItem('ls-auth'); } catch (_) { } },
    refresh() { if (!uid) return; flush(); pull(false).catch(() => { }); },
    syncNow() { if (!uid) return Promise.resolve(); flush(); return pull(true); },
    retryFailed() { out.push(...failed.map(f => { const o = Object.assign({}, f); delete o.err; delete o.n; return o; })); failed = []; saveOut(); emit(); flush(); },
    info: () => ({ pending: out.length, stuck: out.length > 0 && (out[0].n || 0) > 0, failed: failed.length, fetched, live, online: navigator.onLine !== false, email, lastSync, uid })
  };
})();

/* ---------- day documents ---------- */
const dayPath = k => 'life/day/' + k;
const deedPath = k => 'life/deeds/' + k;
const day = k => Cloud.get(dayPath(k)) || {};
function dayScore(k, s) {
  s = s || settings();
  const d = day(k), h = d.h || {};
  let done = 0, total = 0;
  for (const [id] of HABIT_LIST) {
    if (s.hide[id] || h[id] === '-') continue;
    total++;
    if (h[id] === 1) done++;
  }
  return { done, total, pct: total ? done / total : 0, any: Object.values(h).some(v => v === 1 || v === '-') };
}
function deedsOf(k) {
  const e = (Cloud.get(deedPath(k)) || {}).e || {};
  return Object.entries(e).filter(([, v]) => v && v.l).map(([id, v]) => Object.assign({ id }, v)).sort((a, b) => a.t - b.t);
}

/* ---------- reminders (life_reminders table; needs a connection) ---------- */
const Rem = (() => {
  let list = [], chan = null, loaded = false;
  const listeners = new Set();
  const cacheKey = () => 'ls-' + Cloud.uid() + '-rem';
  const emit = () => { for (const l of listeners) { try { l(); } catch (e) { console.error(e); } } };
  function cache() { try { localStorage.setItem(cacheKey(), JSON.stringify(list)); } catch (_) { } }
  function restore() { try { list = JSON.parse(localStorage.getItem(cacheKey()) || '[]') || []; } catch (_) { list = []; } }
  async function load() {
    const sb = Cloud.client();
    const { data, error } = await sb.from('life_reminders').select('*').order('created_at', { ascending: true });
    if (error) throw error;
    list = data || []; loaded = true; cache(); emit();
  }
  function subscribe() {
    const sb = Cloud.client();
    try { if (chan) sb.removeChannel(chan); } catch (_) { }
    chan = sb.channel('life-rem-' + Cloud.uid()).on('postgres_changes', { event: '*', schema: 'public', table: 'life_reminders', filter: 'user_id=eq.' + Cloud.uid() }, pl => {
      if (pl.eventType === 'DELETE') { const id = pl.old && pl.old.id; list = list.filter(r => r.id !== id); }
      else if (pl.new && pl.new.id) { const i = list.findIndex(r => r.id === pl.new.id); if (i >= 0) list[i] = pl.new; else list.push(pl.new); }
      cache(); emit();
    }).subscribe(st => { if (st === 'SUBSCRIBED' && loaded) load().catch(() => { }); });
  }
  const offlineErr = () => new Error('You are offline. Reminders need a connection to be saved.');
  async function add(r) {
    if (navigator.onLine === false) throw offlineErr();
    const row = { title: r.title, note: r.note || null, next_at: new Date(r.next).toISOString(), rule: r.rule || { kind: 'none', tz: TZ }, enabled: true, done: false };
    const { data, error } = await Cloud.client().from('life_reminders').insert(row).select('*').single();
    if (error) throw error;
    if (!list.find(x => x.id === data.id)) list.push(data);
    cache(); emit(); return data;
  }
  async function update(id, patch) {
    if (navigator.onLine === false) throw offlineErr();
    patch = Object.assign({ updated_at: new Date().toISOString() }, patch);
    const { data, error } = await Cloud.client().from('life_reminders').update(patch).eq('id', id).select('*').single();
    if (error) throw error;
    const i = list.findIndex(r => r.id === id); if (i >= 0) list[i] = data;
    cache(); emit(); return data;
  }
  async function remove(id) {
    if (navigator.onLine === false) throw offlineErr();
    const { error } = await Cloud.client().from('life_reminders').delete().eq('id', id);
    if (error) throw error;
    list = list.filter(r => r.id !== id); cache(); emit();
  }
  async function snooze(id, minutes) {
    const r = list.find(x => x.id === id);
    const at = Date.now() + minutes * 60000;
    if (!r) return;
    if (!r.rule || r.rule.kind === 'none') return update(id, { next_at: new Date(at).toISOString(), enabled: true, done: false });
    return add({ title: r.title, note: 'Snoozed', next: at, rule: { kind: 'none', tz: TZ } });
  }
  return {
    on: f => { listeners.add(f); return () => listeners.delete(f); },
    list: () => list.slice(), loaded: () => loaded,
    start() { restore(); emit(); subscribe(); return load().catch(e => { console.warn(e); }); },
    load, add, update, remove, snooze
  };
})();

/* ---------- push notifications ---------- */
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
    const { data, error } = await Cloud.client().functions.invoke(CFG.fn || 'life-remind', { body: { action } });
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
    const row = { endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, device: device() };
    const { error } = await Cloud.client().from('life_push_subs').upsert(row, { onConflict: 'endpoint' });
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
    return sub;
  }
  async function enable() {
    if (!supported()) throw new Error(isIOS && !standalone() ? 'On iPhone, add the app to your Home Screen first (see below).' : 'This browser does not support notifications.');
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') throw new Error(perm === 'denied' ? 'Notifications are blocked for this app. Allow them in your settings, then try again.' : 'Permission was not given.');
    await subscribe();
  }
  async function refresh() { // keep this device's subscription registered
    try { if (supported() && Notification.permission === 'granted') await subscribe(); } catch (e) { console.warn('push refresh', e); }
  }
  async function disable() {
    const r = await reg(); const sub = await r.pushManager.getSubscription();
    if (sub) { await Cloud.client().from('life_push_subs').delete().eq('endpoint', sub.endpoint); await sub.unsubscribe(); }
  }
  async function state() {
    if (!supported()) return isIOS && !standalone() ? 'ios-install' : 'unsupported';
    if (Notification.permission === 'denied') return 'denied';
    if (Notification.permission !== 'granted') return 'off';
    try { const sub = await (await reg()).pushManager.getSubscription(); return sub ? 'on' : 'off'; } catch (_) { return 'off'; }
  }
  return { enable, disable, refresh, state, test: () => call('test'), status: () => call('status'), device, isIOS, standalone, supported };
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
