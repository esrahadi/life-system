/* Routine Reminder — Cook mode: "show me how it's done". One step at a time in big text, a moving picture
   for what you're doing (chopping, frying, baking…), the grams of what goes in at that step,
   timers that also send you a pop-up, plus the original post / your screenshot and YouTube. */
'use strict';

const Cook = (() => {
  const ACTIONS = [
    [/\b(preheat|bake|roast|oven|grill|broil|air ?fry)/i, 'bake', '🔥', 'Bake'],
    [/\b(blend|blitz|process|pur[eé]e|smoothie)/i, 'blend', '🌀', 'Blend'],
    [/\b(boil|simmer|poach|cook the (?:pasta|rice|lentils|quinoa)|water to the boil)/i, 'boil', '🍲', 'Boil'],
    [/\b(fry|saut[eé]|sear|brown|stir[- ]fry|pan|skillet|toast|melt)/i, 'fry', '🍳', 'Fry'],
    [/\b(chop|slice|dice|cut|mince|grate|peel|halve|quarter|shred)/i, 'chop', '🔪', 'Chop'],
    [/\b(whisk|beat)/i, 'stir', '🥚', 'Whisk'],
    [/\b(mix|stir|combine|toss|fold|mash|massage|coat)/i, 'stir', '🥣', 'Mix'],
    [/\b(marinate|season|sprinkle|rub)/i, 'season', '🧂', 'Season'],
    [/\b(chill|refrigerate|fridge|freeze|set|overnight|rest|cool)/i, 'rest', '❄️', 'Rest'],
    [/\b(serve|plate|top|garnish|divide|assemble|enjoy|drizzle|spoon)/i, 'serve', '🍽️', 'Serve']
  ];
  const actionOf = s => { for (const [re, k, ic, l] of ACTIONS) if (re.test(s)) return { k, ic, l }; return { k: 'cook', ic: '👩‍🍳', l: 'Cook' }; };
  // "6-8 minutes", "1 hour", "30 secs", "overnight" → seconds
  function timesIn(s) {
    const out = [], re = /(\d+(?:[.,]\d+)?)(?:\s*(?:-|–|to)\s*(\d+(?:[.,]\d+)?))?\s*(hours?|hrs?|h\b|minutes?|mins?|m\b|seconds?|secs?)/gi;
    let m;
    while ((m = re.exec(s))) {
      const a = parseFloat(m[1].replace(',', '.')), b = m[2] ? parseFloat(m[2].replace(',', '.')) : null, u = m[3].toLowerCase();
      const mul = /^h/.test(u) ? 3600 : /^s/.test(u) ? 1 : 60;
      if (a > 0 && a * mul <= 24 * 3600) out.push({ label: m[0].replace(/\s+/g, ' '), sec: Math.round((b || a) * mul), low: Math.round(a * mul) });
    }
    return out;
  }
  // which ingredients this step uses, with grams for the portions being made
  function used(step, ingr, scale) {
    const s = ' ' + step.toLowerCase() + ' ';
    return ingr.filter(i => {
      const f = i.fid && Foods.byId(i.fid);
      const names = [f && f.name, i.name].filter(Boolean).map(n => n.toLowerCase().replace(/\(.*?\)/g, '').replace(/,.*$/, '').trim());
      return names.some(n => { const w = n.split(/\s+/).filter(x => x.length > 2 && !/^(raw|cooked|fresh|dry|large|small|medium|whole|with|skin|plain|full|fat|the)$/.test(x)); return w.length && w.some(x => s.includes(' ' + x.replace(/(es|s)$/, ''))); });
    }).map(i => { const f = i.fid && Foods.byId(i.fid), g = (i.g || 0) * scale; return { n: f ? f.name : i.name || i.text, g, f }; });
  }
  let T = null; // the cook overlay state
  function open(id, scale) {
    const r = Recipes.get(id); if (!r) return;
    T = { r, scale: scale || 1, i: 0, timers: [], lock: null };
    const v = document.createElement('div');
    v.className = 'cook'; v.id = 'cook';
    v.innerHTML = '<div class="ckbox" role="dialog" aria-modal="true" aria-label="Cook mode"></div>';
    document.body.appendChild(v);
    document.body.classList.add('cooking');
    try { if (navigator.wakeLock) navigator.wakeLock.request('screen').then(l => { if (T) T.lock = l; }).catch(() => { }); } catch (_) { }
    v.onclick = onClick;
    let sx = null;
    v.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
    v.addEventListener('touchend', e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 70 && !e.target.closest('input,button')) go(dx < 0 ? 1 : -1); });
    document.addEventListener('keydown', onKey);
    draw();
  }
  const onKey = e => { if (!T) return; if (e.key === 'ArrowRight') go(1); else if (e.key === 'ArrowLeft') go(-1); else if (e.key === 'Escape') close(); };
  function close() {
    if (!T) return;
    for (const t of T.timers) clearInterval(t.iv);
    try { T.lock && T.lock.release(); } catch (_) { }
    T = null; document.removeEventListener('keydown', onKey);
    const v = $('#cook'); if (v) v.remove();
    document.body.classList.remove('cooking');
  }
  function go(d) { if (!T) return; const n = (T.r.steps || []).length; T.i = Math.max(0, Math.min(n + 1, T.i + d)); draw(); }
  const fmtT = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + pad(m) : m) + ':' + pad(x); };
  const gtxt = (g, f) => g ? (g >= 1000 ? Math.round(g / 100) / 10 + ' kg' : (g < 10 ? Math.round(g * 10) / 10 : Math.round(g)) + ' g') + (f ? ' ' + approxCount(f, g) : '') : '';
  function timersHTML() {
    const live = T.timers.filter(t => !t.done || Date.now() - t.end < 60000);
    if (!live.length) return '';
    return `<div class="cktimers">${live.map(t => { const left = (t.end - Date.now()) / 1000; return `<div class="cktimer ${left <= 0 ? 'ring' : ''}" data-t="${t.id}"><span>⏱</span><b>${left > 0 ? fmtT(left) : 'Time!'}</b><span class="sub">${esc(t.what)}</span><button class="icon-btn xbtn" data-ck="tstop" data-t="${t.id}" aria-label="Stop timer" style="width:34px;height:34px"></button></div>`; }).join('')}</div>`;
  }
  function draw() {
    if (!T) return;
    const r = T.r, steps = r.steps || [], n = steps.length, i = T.i, box = $('#cook .ckbox'), serves = +r.serves || 1, portions = Math.round(serves * T.scale * 100) / 100;
    const top = `<div class="cktop"><button class="icon-btn xbtn" data-ck="close" aria-label="Close"></button><div class="grow"><b>${esc(r.name)}</b><div class="sub">${portions} portion${portions === 1 ? '' : 's'}</div></div><div class="ckdots">${Array.from({ length: n + 2 }, (_, k) => `<i class="${k === i ? 'on' : k < i ? 'past' : ''}"></i>`).join('')}</div></div>`;
    let mid;
    if (i === 0) {
      const imgs = (r.imgs || []).length, src = r.src;
      mid = `<div class="ckstage ready"><div class="anim"><span class="em a-bob">🧺</span></div><h2>Get everything ready</h2></div>
        <p class="sub" style="text-align:center;margin:0 0 6px">How many portions are you making?</p>
        <div class="chips ckscale">${[...new Set([0.5, 1, 2, 3, 4, 5, 6, 7, serves])].sort((a, b) => a - b).map(x => `<button class="chip ${Math.abs(portions - x) < 0.01 ? 'on' : ''}" data-ck="scale" data-x="${x / serves}">${x}${x === serves && serves > 7 ? ' (whole recipe)' : ''}</button>`).join('')}</div>
        ${portions >= 2 ? Keep.planHTML(r, portions, false) : ''}
        <div class="card ckingr">${(r.ingr || []).map((g, k) => { const f = g.fid && Foods.byId(g.fid); return `<label class="item"><input type="checkbox" class="cb"><div class="body"><div class="t">${esc(f ? f.name : g.name || g.text)}</div><div class="m">${esc(g.text)}</div></div><div class="kc">${esc(gtxt((g.g || 0) * T.scale))}${f && g.g ? '<small>' + esc(approxCount(f, g.g * T.scale)) + '</small>' : ''}</div></label>`; }).join('')}</div>
        <div class="row wrap" style="gap:8px;margin-top:12px">
          ${src ? `<a class="btn" href="${esc(src)}" target="_blank" rel="noopener">${RecipeLink.isIG(src) ? '📸 Open the Instagram post' : '🔗 Open the recipe page'}</a>` : ''}
          ${imgs ? `<button class="btn" data-ck="imgs">🖼 See your screenshot${imgs > 1 ? 's' : ''}</button>` : ''}
          <a class="btn" href="https://www.youtube.com/results?search_query=${encodeURIComponent(r.name + ' recipe')}" target="_blank" rel="noopener">▶ Watch on YouTube</a></div>`;
    } else if (i <= n) {
      const s = steps[i - 1], a = actionOf(s), tm = timesIn(s), u = used(s, r.ingr || [], T.scale);
      mid = `<div class="ckstage a-${a.k}"><div class="anim"><span class="em">${a.ic}</span>${a.k === 'boil' ? '<i class="bub"></i><i class="bub b2"></i><i class="bub b3"></i>' : ''}${a.k === 'fry' ? '<i class="sz"></i><i class="sz s2"></i>' : ''}${a.k === 'bake' ? '<i class="glow"></i>' : ''}</div><div class="cknum">Step ${i} of ${n} · ${esc(a.l)}</div></div>
        <p class="ckstep">${esc(s)}</p>
        ${u.length ? `<div class="ckuse">${u.map(x => `<span class="chip">${esc(x.n)}${x.g ? ' · <b>' + esc(gtxt(x.g)) + '</b>' : ''}</span>`).join('')}</div>` : ''}
        ${tm.length ? `<div class="row wrap" style="gap:8px;margin-top:12px">${tm.map((t, k) => `<button class="btn" data-ck="timer" data-k="${k}">⏱ Start ${esc(t.label)} timer</button>`).join('')}</div>` : ''}`;
    } else {
      mid = `<div class="ckstage a-serve"><div class="anim"><span class="em a-bob">🎉</span></div><h2>Enjoy!</h2></div>
        <p class="sub" style="text-align:center">Per portion: <b>${Math.round(Recipes.perPortion(r).kcal)} kcal</b> · ${Math.round(Recipes.perPortion(r).p)} g protein</p>
        ${T.kitchen ? `<div class="keepcard"><div class="t">🏠 Kitchen updated ✓</div><p class="sub" style="margin:6px 0 0">${portions} portion${portions === 1 ? '' : 's'} saved as cooked food. When you log one, it comes from these first.</p></div>`
          : `<div class="keepcard"><div class="t">🏠 Update my kitchen</div><p class="sub" style="margin:6px 0 8px">Take the ingredients for ${portions} portion${portions === 1 ? '' : 's'} out of your kitchen, and keep the portions as cooked food — so your shopping list knows what’s finished.</p><button class="btn primary" data-ck="kitchen" style="width:100%">✓ I made it — update my kitchen</button></div>`}
        ${Keep.planHTML(r, portions, true)}
        <div class="row wrap" style="gap:8px;justify-content:center;margin-top:12px"><button class="btn primary" data-ck="log">＋ Log 1 portion</button><button class="btn" data-ck="close">Close</button></div>`;
    }
    const nav = `<div class="cknav"><button class="btn" data-ck="prev" ${i === 0 ? 'disabled' : ''}>‹ Back</button><span class="grow"></span>${i <= n ? `<button class="btn primary" data-ck="next">${i === 0 ? 'Start cooking' : i === n ? 'Finish' : 'Next step ›'}</button>` : ''}</div>`;
    box.innerHTML = top + `<div class="ckbody">${timersHTML()}${mid}</div>` + nav;
  }
  function tickTimers() {
    if (!T) return;
    let ring = false;
    for (const t of T.timers) if (!t.done && Date.now() >= t.end) { t.done = true; ring = true; }
    if (ring) { try { navigator.vibrate && navigator.vibrate([300, 150, 300, 150, 300]); } catch (_) { } beep(); }
    const el = $('#cook .cktimers');
    if (el) el.outerHTML = timersHTML() || '<div class="cktimers"></div>';
    else if (T.timers.length) draw();
  }
  function beep() {
    try {
      const C = new (window.AudioContext || window.webkitAudioContext)();
      [0, 0.35, 0.7].forEach(t => { const o = C.createOscillator(), g = C.createGain(); o.frequency.value = 880; o.connect(g); g.connect(C.destination); g.gain.setValueAtTime(0.25, C.currentTime + t); g.gain.exponentialRampToValueAtTime(0.001, C.currentTime + t + 0.3); o.start(C.currentTime + t); o.stop(C.currentTime + t + 0.3); });
    } catch (_) { }
  }
  async function startTimer(t, stepText) {
    const id = uid(), end = Date.now() + t.sec * 1000, what = stepText.length > 40 ? stepText.slice(0, 38) + '…' : stepText;
    const tm = { id, end, what, done: false, remId: null, iv: setInterval(tickTimers, 1000) };
    T.timers.push(tm); draw();
    // a pop-up too, in case the phone is locked
    try { const row = await Rem.add({ title: '⏱ ' + T.r.name + ': time’s up', note: what, rule: { kind: 'none', tz: TZ }, next: end }); tm.remId = row && row.id; } catch (_) { }
  }
  async function onClick(e) {
    const b = e.target.closest('[data-ck]'); if (!b || !T) return;
    const a = b.dataset.ck;
    if (a === 'close') return close();
    if (a === 'next') return go(1);
    if (a === 'prev') return go(-1);
    if (a === 'scale') { T.scale = +b.dataset.x; return draw(); }
    if (a === 'imgs') { const im = await RecipeImg.get(T.r.imgs || []); if (im.length) im.forEach((src, k) => viewPhoto(src, T.r.name, im.length > 1 ? (k + 1) + ' of ' + im.length : '')); else toast('The screenshot isn’t available offline.'); return; }
    if (a === 'timer') { const s = T.r.steps[T.i - 1], t = timesIn(s)[+b.dataset.k]; if (t) startTimer(t, s); return; }
    if (a === 'tstop') {
      const t = T.timers.find(x => x.id === b.dataset.t); if (!t) return;
      clearInterval(t.iv); T.timers = T.timers.filter(x => x !== t);
      if (t.remId && !t.done) { try { await Rem.remove(t.remId); } catch (_) { } }
      return draw();
    }
    if (a === 'kitchen') {
      const r = T.r, portions = Math.round((+r.serves || 1) * T.scale * 100) / 100, res = Stock.takeRecipe(r, portions, r.name + ' (cooked)'), P = Keep.plan(r, portions);
      Stock.addPrepped(r.id, portions, P.keep || null); T.kitchen = true; draw(); Stock.alertOut(res.outs);
      if (!res.outs.length) toast('Kitchen updated' + (res.used.length ? ' — ' + res.used.length + ' ingredient' + (res.used.length === 1 ? '' : 's') + ' taken out' : ''));
      return;
    }
    if (a === 'log') { const r = T.r; close(); Food.openAdd(r.meal && r.meal !== 'x' ? r.meal : null); Food.pickRecipe(r.id); }
  }
  return { open, close, timesIn, actionOf, used };
})();
