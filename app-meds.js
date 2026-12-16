/* Routine Reminder — Meds: vitamins & medicines, with food & timing tips and their own reminders */
'use strict';

/* General timing tips for common vitamins and supplements.
   A doctor's, pharmacist's or the pack's instructions always come first; doses are only ever what the user types.
   food: before = 30 min before a meal (empty stomach) · with · after = just after eating · after2 = 2 h after a meal (empty stomach) · any
   meal: breakfast · lunch · dinner · bed · custom */
const MEDLIB = [
  { k: 'thyroid', use: 'Replaces thyroid hormone when your thyroid doesn’t make enough (an underactive thyroid).', re: /levothyrox|thyrox|euthyrox|eltroxin|synthroid|thyroid/i, rx: true, food: 'before', meal: 'breakfast',
    why: 'This is a prescription medicine, so follow your doctor’s instructions. It’s usually taken alone on an empty stomach with water, 30–60 minutes before breakfast.',
    tips: ['Keep iron, calcium, magnesium and multivitamins at least 4 hours away from it.', 'Coffee and milk can also stop it working well, so take it before them.'] },
  { k: 'multi', use: 'Fills small gaps in the vitamins and minerals you get from food.', re: /multi|centrum|one ?a ?day|supradyn|pregnacare|prenatal|wellwoman|wellman|perfectil|vitabiotics|seven seas|hair.{0,6}(vit|skin)/i, food: 'with', meal: 'lunch',
    alts: [['lunch', 'with'], ['breakfast', 'with'], ['dinner', 'with']],
    why: 'A multivitamin mixes vitamins that need fat with ones that don’t, so take it with a meal.',
    tips: ['Many multivitamins contain calcium, iron or zinc, so keep it about 2 hours away from separate iron or calcium tablets.'] },
  { k: 'iron', use: 'Your body uses iron to make haemoglobin, which carries oxygen in your blood. It’s used to treat or prevent low iron and iron-deficiency anaemia.', re: /\biron\b|ferrous|ferric|\bferr?o|fefol|feroglobin|maltofer|spatone|ferrograd/i, food: 'before', meal: 'breakfast',
    alts: [['breakfast', 'before'], ['lunch', 'after2'], ['dinner', 'after2']],
    why: 'Iron absorbs best on an empty stomach, with water or a glass of orange juice (vitamin C helps it absorb).',
    tips: ['Keep tea, coffee, milk, calcium and antacids about 2 hours away from it.', 'If it upsets your stomach, taking it with a little food is OK.', 'If your pack says to take it with food, follow the pack.', 'Dark or black stools are normal with iron.'] },
  { k: 'calcium', use: 'Keeps bones and teeth strong, and helps your muscles and nerves work.', re: /calcium|caltrate|\bcal-?d\b|os-?cal|\btums\b|cacit/i, food: 'with', meal: 'lunch',
    alts: [['lunch', 'with'], ['dinner', 'with'], ['breakfast', 'with']],
    why: 'Most calcium tablets (calcium carbonate) need food to absorb well. Calcium citrate works with or without food.',
    tips: ['Your body takes in about 500 mg or less at a time best, so bigger doses are usually split.', 'Keep it about 2 hours away from iron and zinc, and take it at a different meal from magnesium.'] },
  { k: 'b12', use: 'Helps make red blood cells and keeps your nerves healthy. It’s used to treat or prevent low B12.', re: /\bb\s*-?\s*12|cobalamin/i, food: 'before', meal: 'breakfast',
    why: 'B12 dissolves in water, so it doesn’t need food. Morning is best because it can feel energising.',
    tips: ['If it upsets your stomach, take it with breakfast instead — that’s fine.', 'Under-the-tongue tablets: let it dissolve fully.', 'B12 injections: follow your clinic’s schedule.'] },
  { k: 'bcomplex', use: 'A mix of B vitamins that help your body turn food into energy and keep nerves healthy.', re: /b[\s-]*complex|\bvit(amin)?\s*-?\s*b\b|\bb[\s-]?(50|100)\b|neurobion/i, food: 'with', meal: 'breakfast',
    why: 'Take B vitamins in the morning, as they can feel energising. With breakfast is gentler on the stomach.',
    tips: ['Bright yellow pee is normal with B vitamins.'] },
  { k: 'folic', use: 'Helps your body make new cells and red blood cells. It’s especially important before and in early pregnancy.', re: /fol(ic|ate)|\bb\s*9\b|folacin/i, food: 'any', meal: 'breakfast',
    why: 'Folic acid works with or without food. Pick a time you’ll remember — breakfast is easy.' },
  { k: 'vitd', use: 'Helps your body absorb calcium for strong bones and teeth, and supports your muscles and immune system. It’s used to treat or prevent low vitamin D.', re: /\bvit(amin)?\s*-?\s*d\s*[23]?\b|\bd\s*[23]\b|calciferol|\bdevarol|\bd-?vit/i, food: 'with', meal: 'lunch',
    why: 'Vitamin D dissolves in fat, so take it with a meal that has some fat in it (eggs, cheese, olive oil, nuts…) — usually your biggest meal.',
    tips: ['High-dose capsules (weekly or monthly): take it on the day your doctor told you, and don’t double up if you miss one — ask your doctor.'] },
  { k: 'vitc', use: 'Supports your immune system and skin, and helps your body absorb iron.', re: /\bvit(amin)?\s*-?\s*c\b|ascorb/i, food: 'any', meal: 'breakfast',
    why: 'Vitamin C works with or without food. Take it with food if it upsets your stomach.' },
  { k: 'magnesium', use: 'Helps your muscles, nerves and energy. Some types (like magnesium citrate) also ease constipation.', re: /magnes|\bmag\b/i, food: 'with', meal: 'dinner',
    alts: [['dinner', 'with'], ['lunch', 'with'], ['bed', 'any']],
    why: 'Taking magnesium with food helps avoid an upset stomach or loose stools. Many people take it in the evening, and magnesium glycinate is often taken before bed.',
    tips: ['Take it at a different meal from calcium.'] },
  { k: 'zinc', use: 'Supports your immune system, wound healing, skin and hair.', re: /\bzinc\b|\bzn\b/i, food: 'after2', meal: 'dinner',
    alts: [['dinner', 'after2'], ['lunch', 'after2'], ['breakfast', 'before']],
    why: 'Zinc works best 1 hour before or 2 hours after a meal. If it upsets your stomach, take it with a meal.',
    tips: ['Keep it about 2 hours away from iron and calcium.'] },
  { k: 'omega', use: 'Healthy fats (EPA and DHA) for your heart and brain.', re: /omega|fish\s*oil|cod\s*liver|\bepa\b|\bdha\b|krill/i, food: 'with', meal: 'lunch',
    why: 'Omega-3 absorbs better with a meal, and you get fewer fishy burps.' },
  { k: 'biotin', use: 'A B vitamin that’s often taken for hair, skin and nails.', re: /biotin|\bb\s*7\b/i, food: 'any', meal: 'breakfast',
    why: 'Biotin works with or without food. Pick a time you’ll remember.',
    tips: ['Important: biotin can change some blood test results (including thyroid and heart tests). Tell your doctor and the lab you take it, and ask whether to pause it before blood tests.'] },
  { k: 'k2', use: 'Helps your blood clot normally and helps build strong bones.', re: /\bk\s*2\b|\bvit(amin)?\s*-?\s*k\b|menaquinone|\bmk-?7\b/i, food: 'with', meal: 'lunch',
    why: 'Vitamin K dissolves in fat, so take it with a meal — it’s often taken together with vitamin D.',
    tips: ['If you take a blood thinner such as warfarin, check with your doctor before taking vitamin K.'] },
  { k: 'vitae', use: 'Vitamin A supports your eyesight, skin and immunity; vitamin E helps protect your cells from damage.', re: /\bvit(amin)?\s*-?\s*[ae]\b|retinol|tocopherol/i, food: 'with', meal: 'lunch',
    why: 'Vitamins A and E dissolve in fat, so take them with a meal.',
    tips: ['Don’t take more than your pack or doctor says — too much vitamin A can be harmful.'] },
  { k: 'probiotic', use: '‘Good’ bacteria that support your gut and digestion.', re: /probiotic|lactobac|bifido/i, food: 'any', meal: 'breakfast',
    why: 'Probiotics differ — some packs say empty stomach, others with food, so follow yours. Taking it at the same time every day matters most.' },
  { k: 'collagen', use: 'A protein that’s often taken for skin, hair, nails and joints.', re: /collagen/i, food: 'any', meal: 'breakfast', why: 'Collagen works with or without food. Pick a time you’ll remember.' }
];
const MED_QUICK = ['Vitamin D', 'Vitamin B12', 'Iron', 'Folic acid', 'Vitamin C', 'Calcium', 'Magnesium', 'Zinc', 'Omega-3', 'Multivitamin', 'Biotin'];
// minimum gap in hours between doses of these
const MED_SPACE = [['iron', 'calcium', 2], ['iron', 'zinc', 2], ['iron', 'multi', 2], ['calcium', 'zinc', 2], ['calcium', 'magnesium', 2], ['calcium', 'multi', 2],
  ['thyroid', 'iron', 4], ['thyroid', 'calcium', 4], ['thyroid', 'magnesium', 4], ['thyroid', 'multi', 4]];
const MED_FOOD = [['before', 'Before food'], ['with', 'With food'], ['after', 'After food'], ['after2', '2 h after food'], ['any', 'Any time']];
const MED_MEAL = [['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['dinner', 'Dinner'], ['bed', 'Bedtime'], ['custom', 'Pick a time']];
const MED_OFTEN = [['d1', 'Every day'], ['w', 'Every week'], ['m', 'Every month'], ['n', 'Every few days']];
const MEAL_ORDER = { breakfast: 0, lunch: 1, dinner: 2, bed: 3, custom: 4 };

/* ---------- my meal times (synced between phone and laptop) ---------- */
const Meals = (() => {
  const DEF = { breakfast: '07:30', lunch: '13:00', dinner: '19:30', bed: '23:00', am: '07:00', pm: '21:30' };
  let m = Object.assign({}, DEF);
  try { Object.assign(m, JSON.parse(localStorage.getItem('ls-meals') || '{}')); } catch (_) { }
  const keep = () => { try { localStorage.setItem('ls-meals', JSON.stringify(m)); } catch (_) { } };
  return {
    get: () => m,
    async load() {
      try {
        const { data } = await sb.from('life_docs').select('data').eq('path', 'meals').limit(1);
        const d = data && data[0] && data[0].data;
        if (d && typeof d === 'object') { for (const k of Object.keys(DEF)) if (/^\d\d:\d\d$/.test(d[k] || '')) m[k] = d[k]; keep(); }
      } catch (_) { }
    },
    async set(v) {
      Object.assign(m, v); keep();
      try { await sb.rpc('life_set_doc', { p_path: 'meals', p_data: m }); } catch (_) { }
    }
  };
})();

/* ---------- photos of the box or pill (kept with your account, so phone and laptop both show them) ---------- */
const Photos = (() => {
  const mem = new Map();
  const lk = g => 'ls-photo-' + g;
  function get(g) {
    if (!g) return null;
    if (mem.has(g)) return mem.get(g);
    try { const v = localStorage.getItem(lk(g)); if (v) { mem.set(g, v); return v; } } catch (_) { }
    return null;
  }
  async function load() {
    try {
      const { data, error } = await sb.from('life_docs').select('path,data').like('path', 'photo:%');
      if (error || !data) return;
      for (const d of data) {
        const g = String(d.path).slice(6), img = d.data && d.data.img;
        if (!g || typeof img !== 'string' || !/^data:image\//.test(img)) continue;
        mem.set(g, img); try { localStorage.setItem(lk(g), img); } catch (_) { }
      }
    } catch (_) { }
  }
  async function set(g, img) {
    mem.set(g, img); try { localStorage.setItem(lk(g), img); } catch (_) { }
    const { error } = await sb.rpc('life_set_doc', { p_path: 'photo:' + g, p_data: { img } });
    if (error) throw error;
  }
  async function remove(g) {
    mem.delete(g); try { localStorage.removeItem(lk(g)); } catch (_) { }
    try { await sb.from('life_docs').delete().eq('path', 'photo:' + g); } catch (_) { }
  }
  // shrink a phone photo to a small JPEG (about 50–100 KB) before saving it
  function shrink(file) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        const max = 720, sc = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.max(1, Math.round(img.naturalWidth * sc)), h = Math.max(1, Math.round(img.naturalHeight * sc));
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        let q = 0.75, out = c.toDataURL('image/jpeg', q);
        while (out.length > 150000 && q > 0.4) { q -= 0.1; out = c.toDataURL('image/jpeg', q); }
        res(out);
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('That photo couldn’t be opened. Try taking a new photo, or choose a JPG or PNG.')); };
      img.src = url;
    });
  }
  return { get, load, set, remove, shrink };
})();

/* ---------- shared by Meds and Skin & Hair ---------- */
// move a repeating reminder to a new time of day without changing which days it falls on
function retime(r, rule) {
  const now = Date.now(), cur = r.next_at ? Date.parse(r.next_at) : null;
  const doneToday = !!(r.rule && r.rule.lastDone && dkey(new Date(Date.parse(r.rule.lastDone))) === todayKey());
  if (!cur) return Sched.first(rule, now, doneToday ? Parse.at(addDays(todayKey(), 1), '00:00') : null);
  let t = Parse.at(dkey(new Date(cur)), rule.at);
  if (t <= now || (doneToday && dkey(new Date(t)) === todayKey())) t = Sched.next(rule, t, Math.max(now, doneToday ? Parse.at(todayKey(), '23:59') : now));
  return t;
}
// photo field used by both forms: take/choose a photo, find one online, or paste one (laptop)
const PhotoField = (() => {
  let target = null;
  function html(pre, st) {
    const q = String(st.name || '').trim();
    const find = q ? `<a class="btn small" href="https://www.google.com/search?tbm=isch&q=${encodeURIComponent(q)}" target="_blank" rel="noopener">🔎 Find a picture online</a>` : '';
    return st.photo
      ? `<div class="row wrap"><button type="button" class="thumb lg" data-sa="${pre}-view" aria-label="See photo"><img src="${st.photo}" alt=""></button><span class="grow"></span><label class="btn small" for="${pre}-file">Change</label><button type="button" class="btn small danger" data-sa="${pre}-rmph">Remove</button></div>`
      : `<div class="row wrap"><label class="btn photo-add" for="${pre}-file">📷 Take or choose a photo</label>${find}</div>
         <p class="sub" style="margin:6px 0 0">${find ? 'Found a nice picture online? Save it to your photos, then tap “Take or choose a photo”.' : ''}${Push.isIOS ? '' : (find ? ' ' : '') + 'On a laptop you can also copy a picture and press Ctrl+V here.'}</p>`;
  }
  function bind(st, redraw) { target = { st, redraw }; }
  function unbind() { target = null; }
  async function fromFile(f) {
    if (!target || !f) return;
    const { st, redraw } = target;
    try { st.photo = await Photos.shrink(f); st.photoChanged = true; } catch (x) { toast(errMsg(x)); }
    redraw();
  }
  document.addEventListener('paste', e => {
    if (!target || $('#sheet').classList.contains('hidden')) return;
    const items = [...((e.clipboardData && e.clipboardData.items) || [])];
    const img = items.find(i => i.kind === 'file' && /^image\//.test(i.type));
    if (!img) return;
    e.preventDefault();
    fromFile(img.getAsFile());
  });
  return { html, bind, unbind, fromFile };
})();
function viewPhoto(src, name, sub) {
  const v = document.createElement('div');
  v.className = 'viewer';
  v.innerHTML = `<div class="vbox"><img src="${src}" alt=""><div class="vcap"><b>${esc(name || '')}</b>${sub ? ' · ' + esc(sub) : ''}</div><button class="btn" style="width:100%">Close</button></div>`;
  v.onclick = e => { if (e.target === v || e.target.closest('button')) v.remove(); };
  document.body.appendChild(v);
}
// state of a repeating care/medicine reminder today: taken / due / snoozed / later (or null when not today)
function dayState(r, snoozes) {
  const tk = todayKey(), now = Date.now();
  const sent = r.last_sent_at ? Date.parse(r.last_sent_at) : 0, next = r.next_at ? Date.parse(r.next_at) : 0;
  let state, at;
  if (r.rule.lastDone && dkey(new Date(Date.parse(r.rule.lastDone))) === tk) { state = 'taken'; at = Date.parse(r.rule.lastDone); }
  else if (sent && dkey(new Date(sent)) === tk) { state = 'due'; at = sent; }
  else if (next && dkey(new Date(next)) === tk) { state = next <= now ? 'due' : 'later'; at = next; }
  else return null;
  const sz = (snoozes || []).find(x => x.rule.snoozeOf === r.id);
  if (sz && state === 'due') { state = 'snoozed'; at = Date.parse(sz.next_at); }
  return { state, at };
}

const Meds = (() => {
  const S2 = { m: null };
  const libOf = name => { const n = String(name || ''); return n.trim() ? MEDLIB.find(x => x.re.test(n)) || null : null; };
  const libByKey = k => MEDLIB.find(x => x.k === k) || null;
  const hmToMin = s => Sched.hm(s);
  const minToHm = v => { v = ((v % 1440) + 1440) % 1440; return pad(Math.floor(v / 60)) + ':' + pad(v % 60); };
  const T12 = s => Sched.t12(s);
  const showTitle = t => String(t || '').replace(/^(💊|🧴|💇)\s*/u, '');
  function doseTime(meal, food, custom) {
    if (meal === 'custom') return custom || '09:00';
    const M = Meals.get();
    let t = hmToMin(M[meal]);
    if (t == null) t = hmToMin({ breakfast: '07:30', lunch: '13:00', dinner: '19:30', bed: '23:00' }[meal]);
    if (meal === 'bed') t -= 30;
    else if (food === 'before') t -= 30;
    else if (food === 'after') t += 20;
    else if (food === 'after2') t += 120;
    return minToHm(t);
  }
  function doseLabel(meal, food, at) {
    if (meal === 'bed') return 'Before bed';
    if (meal === 'custom') return 'At ' + T12(at) + ({ before: ' · before food', with: ' · with food', after: ' · after food', after2: ' · empty stomach' }[food] || '');
    return { before: 'Before ' + meal + ' (empty stomach)', with: 'With ' + meal, after: 'After ' + meal, after2: '2 hours after ' + meal + ' (empty stomach)', any: 'At ' + meal + ' time' }[food] || ('At ' + meal + ' time');
  }
  const mealIcon = meal => ({ breakfast: '☀️', lunch: '🍽️', dinner: '🌆', bed: '🌙', custom: '⏰' }[meal] || '⏰');
  const rows = () => Rem.all().filter(r => r.rule && r.rule.med);
  const ms = v => v ? (Date.parse(v) || 0) : 0;
  function groupsOf() {
    const G = new Map();
    for (const r of rows()) {
      const g = r.rule.med.g || r.id;
      if (!G.has(g)) G.set(g, []);
      G.get(g).push(r);
    }
    for (const list of G.values()) list.sort((a, b) => (MEAL_ORDER[a.rule.med.meal] - MEAL_ORDER[b.rule.med.meal]) || ((a.rule.at || '') < (b.rule.at || '') ? -1 : 1));
    return [...G.entries()].map(([g, list]) => ({ g, list, med: list[0].rule.med, enabled: list.some(r => r.enabled !== false) }))
      .sort((a, b) => (a.list[0].rule.at || '') < (b.list[0].rule.at || '') ? -1 : 1);
  }
  function oftenText(rule) {
    if (!rule) return '';
    if (rule.kind === 'days') return (rule.every | 0) > 1 ? 'Every ' + rule.every + ' days' : 'Every day';
    if (rule.kind === 'weekly') { const d = (rule.days || []).slice().sort(); return d.length === 7 ? 'Every day' : 'Every week on ' + d.map(x => DN[x]).join(', '); }
    if (rule.kind === 'monthly') { const n = rule.dom || 1, s = ['th', 'st', 'nd', 'rd'], v = n % 100; return 'Every month on the ' + n + (s[(v - 20) % 10] || s[v] || s[0]); }
    return '';
  }
  const takenToday = r => !!(r.rule.lastDone && dkey(new Date(Date.parse(r.rule.lastDone))) === todayKey());
  function nextFor(rule, lastDone, start) {
    const tk = todayKey();
    const after = lastDone && dkey(new Date(Date.parse(lastDone))) === tk ? Parse.at(addDays(tk, 1), '00:00') : null;
    const s = Math.max(after || 0, start || 0) || null;
    return Sched.first(rule, Date.now(), s);
  }
  // spacing checks
  function gapNeeded(a, b) { for (const [x, y, h] of MED_SPACE) if ((a === x && b === y) || (a === y && b === x)) return h; return 0; }
  function clash(doses) {
    const out = [];
    for (let i = 0; i < doses.length; i++) for (let j = i + 1; j < doses.length; j++) {
      const a = doses[i], b = doses[j];
      if (a.g === b.g || !a.key || !b.key) continue;
      const h = gapNeeded(a.key, b.key); if (!h) continue;
      let d = Math.abs(a.min - b.min); d = Math.min(d, 1440 - d);
      if (d < h * 60) out.push({ a, b, h, d });
    }
    return out;
  }
  function existingDoses(exceptG) {
    const out = [];
    for (const r of rows()) {
      const med = r.rule.med; if (r.enabled === false || med.g === exceptG) continue;
      const key = med.key || (libOf(med.name) || {}).k;
      out.push({ g: med.g, key, name: med.name, min: hmToMin(r.rule.at), at: r.rule.at });
    }
    return out;
  }
  const gapText = d => d < 60 ? (d === 0 ? 'at the same time' : d + ' min apart') : (Math.round(d / 30) / 2) + ' h apart';

  /* ---------- suggestion for a new medicine ---------- */
  function suggest(lib, exceptG) {
    if (!lib) return null;
    const others = existingDoses(exceptG);
    if (lib.k === 'vitc') {
      const iron = rows().find(r => r.enabled !== false && (r.rule.med.key === 'iron' || /iron/i.test(r.rule.med.name)));
      if (iron) return { meal: iron.rule.med.meal, food: iron.rule.med.food, custom: iron.rule.med.meal === 'custom' ? iron.rule.at : null, withIron: true };
    }
    const cands = lib.alts || [[lib.meal, lib.food]];
    for (const [meal, food] of cands) {
      const min = hmToMin(doseTime(meal, food));
      if (!clash(others.concat([{ g: '_new', key: lib.k, name: '', min }])).length) return { meal, food, moved: meal !== lib.meal || food !== lib.food };
    }
    return { meal: lib.meal, food: lib.food };
  }

  /* ---------- the Meds screen ---------- */
  function todayList() {
    const tk = todayKey(), now = Date.now(), out = [];
    const snoozes = Rem.all().filter(x => x.rule && x.rule.snoozeOf && !x.done);
    for (const r of rows()) {
      if (r.enabled === false) continue;
      const d = dayState(r, snoozes); if (!d) continue;
      out.push({ r, state: d.state, at: d.at, sortKey: r.rule.at || '' });
    }
    return out.sort((a, b) => a.sortKey < b.sortKey ? -1 : a.sortKey > b.sortKey ? 1 : 0);
  }
  function todayItem(e) {
    const r = e.r, med = r.rule.med, taken = e.state === 'taken';
    const st = taken ? `<span class="pill good">✓ Taken ${esc(t12(new Date(e.at)))}</span>`
      : e.state === 'due' ? '<span class="pill bad">Due now</span>'
        : e.state === 'snoozed' ? `<span class="pill">Snoozed · ${esc(t12(new Date(e.at)))}</span>` : '';
    return `<div class="item ${taken ? 'isdone' : ''}"><button class="tick" data-a="${taken ? 'med-untake' : 'med-take'}" data-id="${r.id}" aria-label="${taken ? 'Not taken' : 'Taken'}">${CHECK}</button>
      <div class="mtime">${esc(T12(r.rule.at))}</div>${thumb(med.g, 'sm')}
      <div class="body" data-a="med-edit" data-g="${esc(med.g)}"><div class="t">${esc(med.name)}${med.dose ? ' <span class="dose">' + esc(med.dose) + '</span>' : ''}</div>
        <div class="m">${mealIcon(med.meal)} ${esc(doseLabel(med.meal, med.food, r.rule.at))}${med.note ? ' · ' + esc(med.note) : ''}</div>${st ? '<div style="margin-top:5px">' + st + '</div>' : ''}</div>
      ${e.state === 'due' ? `<button class="btn small" data-a="snooze" data-id="${r.id}" data-n="10">Snooze</button>` : ''}</div>`;
  }
  function dots(list) {
    const r = list[0]; if (!(r.rule.kind === 'days' && (r.rule.every | 0) <= 1)) return '';
    const created = Date.parse(r.created_at || 0) || Date.now(), tk = todayKey(), cells = [];
    for (let i = 7; i >= 1; i--) {
      const k = addDays(tk, -i); if (Parse.at(k, '23:59') < created) continue;
      const all = list.every(x => (x.rule.log || []).some(t => dkey(new Date(Date.parse(t))) === k));
      const some = list.some(x => (x.rule.log || []).some(t => dkey(new Date(Date.parse(t))) === k));
      cells.push(`<i class="${all ? 'y' : some ? 'h' : 'n'}" title="${esc(niceDay(k))}"></i>`);
    }
    return cells.length ? `<div class="dots" aria-label="Last ${cells.length} days">${cells.join('')}<span>last ${cells.length} day${cells.length > 1 ? 's' : ''}</span></div>` : '';
  }
  function thumb(g, size) {
    const src = Photos.get(g); if (!src) return '';
    return `<button class="thumb ${size || ''}" data-a="med-photo" data-g="${esc(g)}" aria-label="See photo"><img src="${src}" alt=""></button>`;
  }
  function groupItem(G) {
    const med = G.med, first = G.list[0];
    const when = G.list.map(r => esc(doseLabel(r.rule.med.meal, r.rule.med.food, r.rule.at)) + ' · ' + esc(T12(r.rule.at))).join('<br>');
    const nx = G.list.map(r => r.next_at ? Date.parse(r.next_at) : 0).filter(Boolean).sort((a, b) => a - b)[0];
    return `<div class="item">${thumb(G.g) || '<div class="ico">💊</div>'}<div class="body" data-a="med-edit" data-g="${esc(G.g)}">
        <div class="t">${esc(med.name)}${med.dose ? ' <span class="dose">' + esc(med.dose) + '</span>' : ''}</div>
        <div class="m">${when}<br>${esc(oftenText(first.rule))}${G.enabled ? (nx ? ' · next ' + esc(whenText(nx, true)) : '') : ' · paused'}${first.rule.nag ? ' · keeps reminding' : ''}</div>${G.enabled ? dots(G.list) : ''}</div>
      <button class="switch ${G.enabled ? 'on' : ''}" data-a="med-toggle" data-g="${esc(G.g)}" aria-label="On or off"></button></div>`;
  }
  function warningsHTML() {
    const c = clash(existingDoses(null));
    if (!c.length) return '';
    return `<div class="sec">⚠️ Good to know</div><div class="card pad">${c.map(x => `<p class="warnline"><b>${esc(x.a.name)}</b> (${esc(T12(x.a.at))}) and <b>${esc(x.b.name)}</b> (${esc(T12(x.b.at))}) are ${gapText(x.d)}. Keep them at least ${x.h} hours apart so they don’t block each other — tap one to change its time.</p>`).join('')}</div>`;
  }
  function summary() {
    const L = todayList(); if (!rows().length) return null;
    const taken = L.filter(e => e.state === 'taken').length, nxt = L.find(e => e.state !== 'taken');
    return { total: L.length, taken, next: nxt };
  }
  function html() {
    const G = groupsOf(), L = todayList(), M = Meals.get();
    const has = G.length > 0;
    const legacy = Rem.all().filter(r => !(r.rule && (r.rule.med || r.rule.snoozeOf)) && /\bmed(s|icine|ication)?\b|\bpills?\b|\btablets?\b/i.test(r.title) && isRepeat(r));
    const upcoming = G.filter(x => x.enabled && (x.list[0].rule.kind !== 'days' || (x.list[0].rule.every | 0) > 1)).map(x => {
      const nx = x.list.map(r => r.next_at ? Date.parse(r.next_at) : 0).filter(Boolean).sort((a, b) => a - b)[0];
      return { x, nx };
    }).filter(o => o.nx && dkey(new Date(o.nx)) !== todayKey()).sort((a, b) => a.nx - b.nx);
    const taken = L.filter(e => e.state === 'taken').length;
    return `<div id="pushBanner"></div>
      <button class="capture" data-a="med-add"><span class="plus">+</span>Add a vitamin or medicine</button>
      ${!has ? `<div class="card pad"><p style="margin:0 0 8px"><b>Your vitamins & medicines</b></p>
        <p class="sub" style="margin:0 0 12px">Add each one with your dose. I’ll suggest whether to take it before or after food and at what time, then remind you — every day, every week or on the same day every month.</p>
        <div class="chips">${MED_QUICK.map(n => `<button class="chip" data-a="med-quick" data-n="${esc(n)}">${esc(n)}</button>`).join('')}</div></div>` : ''}
      ${L.length ? `<div class="sec">Today <span class="n">${taken} of ${L.length} taken</span></div><div class="card">${L.map(todayItem).join('')}</div>` : (has ? '<div class="sec">Today</div><div class="card"><div class="empty">Nothing to take today.</div></div>' : '')}
      ${upcoming.length ? `<div class="sec">Coming up</div><div class="card">${upcoming.map(({ x, nx }) => `<div class="item"><div class="ico">📅</div><div class="body" data-a="med-edit" data-g="${esc(x.g)}"><div class="t">${esc(x.med.name)}${x.med.dose ? ' <span class="dose">' + esc(x.med.dose) + '</span>' : ''}</div><div class="m"><b>${esc(whenText(nx))}</b> · ${esc(oftenText(x.list[0].rule))}</div></div></div>`).join('')}</div>` : ''}
      ${warningsHTML()}
      ${has ? `<div class="sec">My vitamins & medicines <span class="n">${G.length}</span></div><div class="card">${G.map(groupItem).join('')}</div>` : ''}
      ${legacy.length && has ? `<div class="card pad sub" style="font-size:13.5px">You also have ${legacy.map(r => '“' + esc(r.title) + '”').join(', ')} in Reminders. Keep it as a general nudge, or delete it now that your medicines are here.</div>` : ''}
      <div class="sec">My meal times<span class="grow"></span><button data-a="med-meals">Change</button></div>
      <div class="card pad"><div class="mealrow"><span>☀️ Breakfast <b>${T12(M.breakfast)}</b></span><span>🍽️ Lunch <b>${T12(M.lunch)}</b></span><span>🌆 Dinner <b>${T12(M.dinner)}</b></span><span>🌙 Bed <b>${T12(M.bed)}</b></span></div>
        <p class="sub" style="margin:8px 0 0">Dose times are worked out from these. Change them and your doses move with them.</p></div>
      <p class="sub disclaimer">The food and timing tips are general guidance for vitamins and supplements, not medical advice. If your doctor, pharmacist or the pack says something different, follow them. Doses are always exactly what you enter.</p>`;
  }

  /* ---------- add / edit form ---------- */
  function stateFromGroup(g) {
    const list = rows().filter(r => r.rule.med.g === g); if (!list.length) return null;
    const r0 = list[0], med = r0.rule.med, rule = r0.rule;
    const often = rule.kind === 'weekly' ? 'w' : rule.kind === 'monthly' ? 'm' : (rule.every | 0) > 1 ? 'n' : 'd1';
    const custom = list.find(r => r.rule.med.meal === 'custom');
    return {
      g, name: med.name, dose: med.dose || '', food: med.food || 'any', meals: list.map(r => r.rule.med.meal), custom: custom ? custom.rule.at : '21:00',
      often, days: rule.days && rule.days.length ? rule.days.slice() : [new Date().getDay()], dom: rule.dom || new Date().getDate(), every: rule.every || 2,
      start: r0.next_at ? dkey(new Date(Date.parse(r0.next_at))) : todayKey(), nag: !!rule.nag, note: med.note || '', touched: true, key: med.key || null, rows: list,
      gid: g, photo: Photos.get(g), photoChanged: false
    };
  }
  function openForm(opt) {
    opt = opt || {};
    const st = opt.g ? stateFromGroup(opt.g) : null;
    S2.m = st || { g: null, name: opt.name || '', dose: '', food: null, meals: [], custom: '21:00', often: 'd1', oftenTouched: false, days: [new Date().getDay()], dom: new Date().getDate(), every: 2, start: todayKey(), nag: true, note: '', touched: false, key: null, rows: [], gid: 'g' + uid(), photo: null, photoChanged: false };
    const m = S2.m;
    openSheet(`<h3>${m.g ? 'Edit' : 'Add a vitamin or medicine'}<span class="grow"></span>${CLOSE}</h3>
      <div class="field"><label for="m-name">Name</label><input class="inp big" id="m-name" placeholder="e.g. Vitamin D3, Iron, B12" autocomplete="off" value="${esc(m.name)}"></div>
      <div class="chips quick ${m.name ? 'hidden' : ''}" id="m-quick">${MED_QUICK.map(n => `<button type="button" class="chip" data-n="${esc(n)}">${esc(n)}</button>`).join('')}</div>
      <div class="field" style="margin-top:12px"><label for="m-dose">Dose — exactly as on your pack or prescription</label><input class="inp" id="m-dose" placeholder="e.g. 50,000 IU · 1 tablet · 2 capsules" autocomplete="off" value="${esc(m.dose)}"></div>
      <div id="m-hint"></div>
      <div class="field"><label>Photo of the box or pill <span class="sub" style="font-weight:500">(optional — so you know which one it is)</span></label><div id="m-photo"></div>
        <input type="file" accept="image/*" id="m-file" class="visually-hidden"></div>
      <div id="m-tip"></div>
      <div class="lbl">Before or after food?</div><div class="chips" id="m-food"></div>
      <div class="lbl">When? <span class="sub" style="font-weight:500">— tap more than one if you take it more than once a day</span></div><div class="chips" id="m-meal"></div>
      <div class="field hidden" id="m-customf" style="margin-top:10px"><label for="m-custom">Time</label><input class="inp" type="time" id="m-custom" value="${esc(m.custom)}"></div>
      <div class="lbl">How often?</div><div class="chips" id="m-often"></div>
      <div id="m-oftenx" style="margin-top:10px"></div>
      <div id="m-warn"></div>
      <div class="toggle" data-k="nag"><button type="button" class="switch ${m.nag ? 'on' : ''}" id="m-nag"></button><div class="txt">Keep reminding me until I tap Taken<small>Again every ${Prefs.get().nag || 10} min, up to an hour</small></div></div>
      <div class="field"><label for="m-note">Note (optional)</label><input class="inp" id="m-note" placeholder="e.g. with orange juice" autocomplete="off" value="${esc(m.note)}"></div>
      <div class="preview" id="m-prev"></div>
      <div class="row" style="margin-top:12px">${m.g ? '<button class="btn danger" data-sa="m-del">Delete</button>' : ''}<span class="grow"></span><button class="btn primary" data-sa="m-save" id="m-save">${m.g ? 'Save' : 'Add & remind me'}</button></div>`);
    const box = $('#sheetBox');
    box.oninput = e => {
      const id = e.target.id;
      if (id === 'm-name') { m.name = e.target.value; $('#m-quick').classList.toggle('hidden', !!m.name.trim()); applyLib(); renderPhoto(); }
      else if (id === 'm-dose') { m.dose = e.target.value; autoOften(); }
      else if (id === 'm-note') m.note = e.target.value;
      else if (id === 'm-custom') m.custom = e.target.value;
      else if (id === 'm-every') m.every = Math.max(1, parseInt(e.target.value, 10) || 1);
      else if (id === 'm-start') m.start = e.target.value || todayKey();
      refresh();
    };
    box.onchange = async e => {
      if (e.target.id === 'm-dom') { m.dom = +e.target.value; refresh(); }
      if (e.target.id === 'm-file') {
        const f = e.target.files && e.target.files[0]; e.target.value = '';
        if (!f) return;
        $('#m-photo').innerHTML = '<span class="sub">Adding photo…</span>';
        await PhotoField.fromFile(f);
      }
    };
    box.onclick = async e => {
      if (e.target.closest('[data-sa=close]')) return closeSheet();
      const q = e.target.closest('#m-quick .chip');
      if (q) { m.name = q.dataset.n; $('#m-name').value = m.name; $('#m-quick').classList.add('hidden'); applyLib(); renderPhoto(); refresh(); $('#m-dose').focus(); return; }
      const f = e.target.closest('#m-food .chip'); if (f) { m.food = f.dataset.v; m.touched = true; return refresh(); }
      const ml = e.target.closest('#m-meal .chip');
      if (ml) { const v = ml.dataset.v; m.meals = m.meals.includes(v) ? m.meals.filter(x => x !== v) : m.meals.concat(v); m.touched = true; return refresh(); }
      const of = e.target.closest('#m-often .chip'); if (of) { m.often = of.dataset.v; m.oftenTouched = true; renderOftenX(); return refresh(); }
      const d = e.target.closest('#m-days button'); if (d) { const v = +d.dataset.d; m.days = m.days.includes(v) ? m.days.filter(x => x !== v) : m.days.concat(v); d.classList.toggle('on'); return refresh(); }
      const tg = e.target.closest('.toggle'); if (tg && tg.dataset.k === 'nag') { m.nag = !m.nag; $('#m-nag').classList.toggle('on', m.nag); return refresh(); }
      const a = e.target.closest('[data-sa]'); if (!a) return;
      if (a.dataset.sa === 'm-save') return save();
      if (a.dataset.sa === 'm-del') return del();
      if (a.dataset.sa === 'm-rmph') { m.photo = null; m.photoChanged = true; return renderPhoto(); }
      if (a.dataset.sa === 'm-view' && m.photo) return viewPhoto(m.photo, m.name, m.dose);
      if (a.dataset.sa === 'm-usealt') { const s = suggest(libOf(m.name), m.g); if (s) { m.meals = [s.meal]; m.food = s.food; m.touched = true; refresh(); } }
    };
    if (!m.g) applyLib();
    PhotoField.bind(m, renderPhoto);
    renderPhoto();
    renderOftenX();
    refresh();
    if (!m.name) $('#m-name').focus();
    else if (!m.g) $('#m-dose').focus();
  }
  function renderPhoto() {
    const m = S2.m, el = $('#m-photo'); if (!el) return;
    const h = PhotoField.html('m', m);
    if (el._h !== h) { el._h = h; el.innerHTML = h; }
  }
  function applyLib() {
    const m = S2.m, lib = libOf(m.name);
    m.key = lib ? lib.k : null;
    if (m.touched) return;
    const s = suggest(lib, m.g);
    if (s) { m.food = s.food; m.meals = [s.meal]; if (s.custom) m.custom = s.custom; m.sug = s; }
    else { m.food = null; m.meals = []; m.sug = null; }
    autoOften();
  }
  // high-dose vitamin D is prescribed weekly or monthly — don't assume "every day"; let her choose what her doctor said
  function autoOften() {
    const m = S2.m; if (!m || m.g || m.oftenTouched) return;
    const want = highDoseD() ? null : 'd1';
    if (m.often !== want) { m.often = want; renderOftenX(); }
  }
  function doseNumber() {
    const s = (S2.m.dose + ' ' + S2.m.name).replace(/(\d),(\d{3})/g, '$1$2');
    const all = [...s.matchAll(/(\d+(?:\.\d+)?)\s*(iu|mg|mcg|µg|ug|units?)?/gi)].map(x => ({ n: +x[1], u: (x[2] || '').toLowerCase() }));
    return all.sort((a, b) => b.n - a.n)[0] || null;
  }
  function highDoseD() { const m = S2.m; if (!m || m.key !== 'vitd') return false; const d = doseNumber(); return !!(d && d.n >= 10000 && d.u !== 'mg'); }
  function renderOftenX() {
    const m = S2.m, el = $('#m-oftenx'); if (!el) return;
    if (m.often === 'w') el.innerHTML = `<div class="field"><label>On</label><div class="days7" id="m-days">${DN.map((n, i) => `<button type="button" data-d="${i}" class="${m.days.includes(i) ? 'on' : ''}">${n}</button>`).join('')}</div></div>`;
    else if (m.often === 'm') el.innerHTML = `<div class="field"><label for="m-dom">On this day of every month</label><select class="inp" id="m-dom">${Array.from({ length: 31 }, (_, i) => i + 1).map(n => `<option value="${n}" ${n === m.dom ? 'selected' : ''}>${n}</option>`).join('')}</select><span class="sub">If a month is shorter (like February), you’ll be reminded on its last day.</span></div>`;
    else if (m.often === 'n') el.innerHTML = `<div class="grid2"><div class="field"><label for="m-every">Every … days</label><input class="inp" type="number" min="2" inputmode="numeric" id="m-every" value="${m.every}"></div><div class="field"><label for="m-start">Starting</label><input class="inp" type="date" id="m-start" value="${esc(m.start)}"></div></div>`;
    else el.innerHTML = '';
  }
  function build() {
    const m = S2.m, out = [];
    if (!m.often) return out;
    const meals = m.meals.slice().sort((a, b) => MEAL_ORDER[a] - MEAL_ORDER[b]);
    for (const meal of meals) {
      const food = m.food || 'any', at = doseTime(meal, food, m.custom);
      const rule = { tz: TZ, at };
      if (m.often === 'd1') Object.assign(rule, { kind: 'days', every: 1 });
      else if (m.often === 'n') Object.assign(rule, { kind: 'days', every: Math.max(2, m.every | 0 || 2) });
      else if (m.often === 'w') Object.assign(rule, { kind: 'weekly', days: m.days.slice().sort() });
      else if (m.often === 'm') Object.assign(rule, { kind: 'monthly', dom: m.dom });
      if (m.nag) { rule.nag = Prefs.get().nag || 10; rule.nagMax = 6; }
      rule.med = { g: m.gid, name: m.name.trim(), dose: m.dose.trim(), food, meal, key: m.key || null, note: m.note.trim() };
      const label = doseLabel(meal, food, at);
      out.push({ meal, at, rule, label, title: '💊 ' + rule.med.name + (rule.med.dose ? ' · ' + rule.med.dose : ''), note: label + (rule.med.note ? ' · ' + rule.med.note : '') });
    }
    return out;
  }
  function refresh() {
    const m = S2.m; if (!m || !$('#m-food')) return;
    const lib = libOf(m.name);
    // tip box
    let tip = '';
    if (lib) {
      const sug = m.sug && !m.g && !m.touched ? m.sug : null;
      tip = `<div class="tipbox"><b>💡 ${esc(m.name.trim())}</b>${lib.use ? '<p><b class="h">What it’s for</b>' + esc(lib.use) + '</p>' : ''}<p><b class="h">When to take it</b>${esc(lib.why)}</p>
        ${sug && sug.withIron ? '<p>You take iron, so I’ve put it with your iron — vitamin C helps iron absorb.</p>' : ''}
        ${sug && sug.moved ? '<p>I picked a time that keeps it apart from your other vitamins.</p>' : ''}
        ${lib.tips && lib.tips.length ? '<ul>' + lib.tips.map(t => '<li>' + esc(t) + '</li>').join('') + '</ul>' : ''}
        <small>General guidance. If your doctor, pharmacist or the pack says something different, follow them.</small></div>`;
    } else if (m.name.trim().length >= 3) {
      tip = `<div class="tipbox plain"><b>💊 ${esc(m.name.trim())}</b><p>I don’t have information on this one. Check the leaflet in the box, or ask your doctor or pharmacist what it’s for and when to take it — then choose below.</p></div>`;
    }
    $('#m-tip').innerHTML = tip;
    // dose hints
    let hint = '';
    const dn = doseNumber();
    if (m.key === 'vitd' && dn && dn.u === 'mg' && dn.n >= 1000) hint = '<div class="banner warn" style="margin:0 0 12px"><b>Check the unit</b>Vitamin D is usually written in IU — for example 50,000 IU. Please check the number and unit on your pack or prescription.</div>';
    else if (highDoseD() && !m.often) hint = '<div class="banner" style="margin:0 0 12px"><b>How often did your doctor say?</b>High-dose vitamin D like this is usually prescribed weekly or monthly. Choose the schedule your doctor gave you below.</div>';
    $('#m-hint').innerHTML = hint;
    // chips
    $('#m-food').innerHTML = MED_FOOD.map(([v, l]) => `<button type="button" class="chip ${m.food === v ? 'on' : ''}" data-v="${v}">${l}</button>`).join('');
    $('#m-meal').innerHTML = MED_MEAL.map(([v, l]) => `<button type="button" class="chip ${m.meals.includes(v) ? 'on' : ''}" data-v="${v}">${l}${v !== 'custom' ? ' <span class="ct">' + T12(doseTime(v, m.food || 'any')) + '</span>' : ''}</button>`).join('');
    $('#m-customf').classList.toggle('hidden', !m.meals.includes('custom'));
    $('#m-often').innerHTML = MED_OFTEN.map(([v, l]) => `<button type="button" class="chip ${m.often === v ? 'on' : ''}" data-v="${v}">${l}</button>`).join('');
    // spacing warning
    const doses = build();
    const mine = doses.map(d => ({ g: '_me', key: m.key, name: m.name.trim() || 'This', min: hmToMin(d.at), at: d.at }));
    const c = clash(existingDoses(m.g).concat(mine)).filter(x => x.a.g === '_me' || x.b.g === '_me');
    const s = suggest(lib, m.g);
    $('#m-warn').innerHTML = c.length ? `<div class="banner warn" style="margin:12px 0 0">${c.map(x => { const o = x.a.g === '_me' ? x.b : x.a, me = x.a.g === '_me' ? x.a : x.b; return `<b>${esc(T12(me.at))} is ${gapText(x.d)} from your ${esc(o.name)} (${esc(T12(o.at))})</b>Keep them at least ${x.h} hours apart so they don’t block each other.`; }).join('<br>')}
      ${s && lib && lib.alts ? '<div style="margin-top:8px"><button class="btn small" data-sa="m-usealt">Use a time that fits</button></div>' : ''}</div>` : '';
    // preview
    let prev;
    if (!m.name.trim()) prev = '<span>💊</span><span class="sub">Type the name, or tap one above. Then add your dose.</span>';
    else if (!m.meals.length) prev = '<span>⏰</span><span class="sub">Choose when you take it.</span>';
    else if (!m.often) prev = '<span>📅</span><span class="sub">Choose how often.</span>';
    else if (m.often === 'w' && !m.days.length) prev = '<span>📅</span><span class="sub">Pick at least one day.</span>';
    else {
      const start = m.often === 'n' ? Parse.at(m.start || todayKey(), '00:00') : null;
      const ex = id => (S2.m.rows || []).find(r => r.rule.med.meal === id);
      prev = `<span>💊</span><span><b>${esc(m.name.trim())}${m.dose.trim() ? ' · ' + esc(m.dose.trim()) : ''}</b><br>${doses.map(d => `<span class="sub">${mealIcon(d.meal)} ${esc(d.label)} · ${esc(T12(d.at))}</span><br>`).join('')}<span class="sub">${esc(oftenText(doses[0].rule))}${m.nag ? ' · keeps reminding until Taken' : ''}</span><br><span class="sub">First reminder: <b>${esc(whenText(Math.min(...doses.map(d => { const old = ex(d.meal); return nextFor(d.rule, old && old.rule.lastDone, start); }))))}</b></span></span>`;
    }
    $('#m-prev').innerHTML = prev;
    const ok = m.name.trim() && m.meals.length && m.often && !(m.often === 'w' && !m.days.length) && !(m.meals.includes('custom') && !m.custom);
    $('#m-save').disabled = !ok;
  }
  async function save() {
    const m = S2.m, doses = build();
    if (!m.name.trim()) return toast('Type the name first.');
    if (!doses.length) return toast(!m.meals.length ? 'Choose when you take it.' : 'Choose how often.');
    if (m.often === 'w' && !m.days.length) return toast('Pick at least one day.');
    $('#m-save').disabled = true;
    const start = m.often === 'n' ? Parse.at(m.start || todayKey(), '00:00') : null;
    const g = m.gid;
    try {
      const existing = (m.rows || []).slice();
      let firstNext = null;
      for (const d of doses) {
        d.rule.med.g = g;
        const old = existing.find(r => r.rule.med.meal === d.meal);
        if (old) {
          existing.splice(existing.indexOf(old), 1);
          const keep = {}; for (const k of ['lastDone', 'log', 'snoozedAt']) if (old.rule[k] != null) keep[k] = old.rule[k];
          const rule = Object.assign({}, d.rule, keep);
          const nx = nextFor(rule, keep.lastDone, start);
          await Rem.update(old.id, { title: d.title, note: d.note, rule, next_at: iso(nx), enabled: true, done: false });
          firstNext = firstNext ? Math.min(firstNext, nx) : nx;
        } else {
          const nx = nextFor(d.rule, null, start);
          await Rem.add({ title: d.title, note: d.note, rule: d.rule, next: nx });
          firstNext = firstNext ? Math.min(firstNext, nx) : nx;
        }
      }
      for (const r of existing) await Rem.remove(r.id);
      let photoErr = null;
      if (m.photoChanged) { try { if (m.photo) await Photos.set(g, m.photo); else await Photos.remove(g); } catch (x) { photoErr = x; } }
      closeSheet();
      if (photoErr) return toast('Saved, but the photo couldn’t be uploaded: ' + errMsg(photoErr), [], 8000);
      toast((m.g ? 'Saved' : m.name.trim() + ' added') + ' · next reminder ' + whenText(firstNext), S.push === 'on' ? [] : [{ label: 'Turn on pop-ups', fn: () => Push.enable().then(() => { toast('Pop-ups are on ✓'); render(); }).catch(e => toast(errMsg(e))) }]);
    } catch (e) { toast(errMsg(e)); const b = $('#m-save'); if (b) b.disabled = false; }
  }
  async function del() {
    const m = S2.m, list = (m.rows || []).slice(); if (!list.length) return closeSheet();
    try {
      for (const r of list) await Rem.remove(r.id);
      closeSheet();
      const g = m.gid;
      setTimeout(() => { if (!rows().some(r => r.rule.med.g === g)) Photos.remove(g); }, 9000);
      toast(m.name + ' deleted', [{ label: 'Undo', fn: async () => { try { for (const r of list) await Rem.add({ title: r.title, note: r.note, rule: r.rule, next: nextFor(r.rule, r.rule.lastDone) }); } catch (x) { toast(errMsg(x)); } } }]);
    } catch (x) { toast(errMsg(x)); }
  }
  async function toggle(g) {
    const list = rows().filter(r => r.rule.med.g === g); if (!list.length) return;
    const on = list.some(r => r.enabled !== false);
    for (const r of list) {
      if (on) await Rem.update(r.id, { enabled: false, rule: withoutNag(r.rule) });
      else await Rem.update(r.id, { enabled: true, next_at: iso(nextFor(r.rule, r.rule.lastDone)) });
    }
    toast(on ? 'Paused — no reminders until you switch it back on' : 'Back on ✓');
  }
  function openMeals() {
    const M = Meals.get();
    openSheet(`<h3>My meal times<span class="grow"></span>${CLOSE}</h3>
      <p class="sub" style="margin:0 0 12px">Roughly when you usually eat and go to bed. Your dose times are worked out from these.</p>
      <div class="grid2"><div class="field"><label for="ml-breakfast">☀️ Breakfast</label><input class="inp" type="time" id="ml-breakfast" value="${M.breakfast}"></div>
        <div class="field"><label for="ml-lunch">🍽️ Lunch</label><input class="inp" type="time" id="ml-lunch" value="${M.lunch}"></div>
        <div class="field"><label for="ml-dinner">🌆 Dinner</label><input class="inp" type="time" id="ml-dinner" value="${M.dinner}"></div>
        <div class="field"><label for="ml-bed">🌙 Bedtime</label><input class="inp" type="time" id="ml-bed" value="${M.bed}"></div></div>
      <button class="btn primary" style="width:100%;margin-top:6px" data-sa="ml-save">Save${rows().some(r => r.rule.med.meal !== 'custom') ? ' & move my doses' : ''}</button>`);
    $('#sheetBox').onclick = async e => {
      if (e.target.closest('[data-sa=close]')) return closeSheet();
      if (!e.target.closest('[data-sa=ml-save]')) return;
      const v = {}; for (const k of ['breakfast', 'lunch', 'dinner', 'bed']) { const x = $('#ml-' + k).value; if (/^\d\d:\d\d$/.test(x)) v[k] = x; }
      await Meals.set(v);
      let moved = 0;
      try {
        for (const r of rows()) {
          const med = r.rule.med; if (med.meal === 'custom') continue;
          const at = doseTime(med.meal, med.food);
          if (at === r.rule.at) continue;
          const label = doseLabel(med.meal, med.food, at), rule = Object.assign({}, r.rule, { at });
          const patch = { rule, note: label + (med.note ? ' · ' + med.note : '') };
          if (r.enabled !== false) patch.next_at = iso(retime(r, rule));
          await Rem.update(r.id, patch); moved++;
        }
        closeSheet(); toast(moved ? 'Saved · ' + moved + ' dose time' + (moved > 1 ? 's' : '') + ' moved' : 'Meal times saved');
      } catch (x) { toast(errMsg(x)); }
    };
  }
  async function handle(a, el) {
    if (a === 'tab') { S.tab = ['meds', 'care'].includes(el.dataset.t) ? el.dataset.t : 'rem'; render(); window.scrollTo(0, 0); return true; }
    if (a === 'med-add') { openForm(); return true; }
    if (a === 'med-quick') { openForm({ name: el.dataset.n }); return true; }
    if (a === 'med-edit') { openForm({ g: el.dataset.g }); return true; }
    if (a === 'med-take') { if (navigator.vibrate) navigator.vibrate(12); const id = el.dataset.id; await Rem.done(id); toast('Taken ✓', [{ label: 'Undo', fn: () => Rem.undone(id).catch(x => toast(errMsg(x))) }]); return true; }
    if (a === 'med-untake') { await Rem.undone(el.dataset.id); toast('Marked as not taken'); return true; }
    if (a === 'med-toggle') { await toggle(el.dataset.g); return true; }
    if (a === 'med-meals') { openMeals(); return true; }
    if (a === 'med-photo') { const g = el.dataset.g, r = rows().find(x => x.rule.med.g === g); const src = Photos.get(g); if (src) viewPhoto(src, r && r.rule.med.name, r && r.rule.med.dose); return true; }
    return false;
  }
  return { html, handle, openForm, summary, libOf, showTitle, loadPhotos: () => Photos.load(), isMed: r => !!(r && r.rule && r.rule.med), has: () => rows().length > 0 };
})();
