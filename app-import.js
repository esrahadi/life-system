/* Routine Reminder — bring recipes in: read them from pictures (WeRise screenshots, photos of a cookbook)
   and from links (Instagram posts, recipe websites). The text is split into ingredients and steps,
   each ingredient is matched to a food with its grams, and the picture / link is kept with the recipe. */
'use strict';

/* ---------- turn recipe text into title, servings, ingredients and steps ---------- */
const RecipeText = (() => {
  const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2190}-\u{21FF}\u{2300}-\u{23FF}\u{2460}-\u{24FF}\u{2500}-\u{27BF}\u{2900}-\u{297F}\u{2B00}-\u{2BFF}\u{3030}\u{303D}\u{3297}\u{3299}\u{FE0F}\u{200D}\u{E0020}-\u{E007F}]/gu;
  const H_ING = /^(?:the\s+)?(ingredients?(?:\s+list)?|what you(?:'|’)?ll need|you(?:'|’)?ll need|you will need|shopping list|grocery list)\b\s*[:\-–]?\s*(.*)$/i;
  const H_STEP = /^(method|instructions?|directions?|steps?|preparation|how to (?:make|prepare|cook)(?: it| them| this)?|to make|let(?:'|’)?s make it|recipe steps)\b\s*[:\-–]?\s*(.*)$/i;
  const META = /^(per (?:serving|portion)|nutrition(?:al)?(?: info(?:rmation)?| facts)?|macros?(?: per [a-z ]+)?|calories|kcal|energy|protein|carbs?|carbohydrates?|fats?|fib(?:re|er)|sugars?|saturates|salt|sodium|prep(?:aration)? time|cook(?:ing)? time|total time|ready in|difficulty|level|serves|servings?|portions?|yield|makes)\b/i;
  const UNIT = '(?:kg|g|gr|grams?|mg|ml|l|lit(?:er|re)s?|tsp|teaspoons?|tbsp|tbs|tablespoons?|cups?|oz|ounces?|lbs?|pounds?|pieces?|pcs|slices?|cloves?|cans?|tins?|scoops?|handfuls?|pinch(?:es)?|sprigs?|stalks?|fillets?|breasts?|bunch(?:es)?|large|medium|small)';
  const QTY = '(?:\\d+\\s+\\d+\\/\\d+|\\d+\\s*[½⅓⅔¼¾⅛]|\\d+(?:[.,]\\d+)?(?:\\s*(?:-|–|to)\\s*\\d+(?:[.,]\\d+)?)?|\\d+\\/\\d+|[½⅓⅔¼¾⅛])';
  const STARTS_QTY = new RegExp('^(?:' + QTY + '|a\\s|an\\s|one\\s|two\\s|half\\s|a\\s*pinch|pinch|handful|juice of|zest of|' + UNIT + '\\b)', 'i');
  const TRAIL_QTY = new RegExp('^(.*?[a-z\\u00c0-\\u024f)%].*?)[\\s.:·•\\-–—(]*(?:x\\s*)?(' + QTY + ')\\s*(' + UNIT + ')?\\.?\\)?\\s*$', 'i');
  const COOK_VERB = /\b(add|bake|blend|boil|bring|chop|combine|cook|cool|cover|cut|dice|divide|drain|drizzle|enjoy|flip|fold|fry|garnish|grate|grill|heat|knead|layer|let|marinate|mash|melt|microwave|mix|place|pour|preheat|prepare|press|put|reduce|refrigerate|remove|rest|roast|roll|saut[eé]|scoop|season|sear|serve|simmer|slice|spoon|spread|sprinkle|squeeze|stir|store|strain|stuff|taste|toast|top|toss|transfer|wash|whisk|wrap)\b/i;
  const SOCIAL = /^(#|@|follow\b|save (?:this|it|for later)|share (?:this|with)|tag (?:a|someone|your)|comment\b|link in bio|full recipe|recipe below|like (?:this|for)|dm me|subscribe|turn on (?:post )?notifications|credit|via @|📌)/i;

  function clean(s) {
    return String(s || '')
      .replace(/(\d)\uFE0F?\u20E3/g, '$1. ')       // 1️⃣ → "1. "
      .replace(/\u{1F51F}/gu, '10. ')
      .replace(EMOJI, ' ')
      .replace(/[“”«»]/g, '"').replace(/[‘’`´]/g, "'")
      .replace(/\u00a0/g, ' ').replace(/[ \t]+/g, ' ').trim();
  }
  // OCR fixes: "300q"/"3009 chicken" (g read as q or 9), "l tbsp" (1 read as l), "O.5" (0 read as O)
  function ocrFix(s) {
    return s
      .replace(/^([lI|])(\s*(?:tbsp|tsp|cup|kg|g|ml)\b)/i, '1$2')
      .replace(/^([lI|])\s+(?=[a-z])/i, m => /^[lI|] (?:a |an )/i.test(s) ? m : '1 ')
      .replace(/^O(?=[.,]\d)/, '0')
      .replace(/^(\d{1,3}0|\d{1,3}5)[9q]\b(?=\s+[a-z])/i, '$1g')
      .replace(/\b(\d+)\s?q\b/g, '$1g')
      .replace(/(\d)\s?%(?=\s*(?:tbsp|tsp|cups?|kg|g|ml|l|oz|lbs?)\b)/i, '$1½')
      .replace(/^%(?=\s*(?:tbsp|tsp|cups?)\b)/i, '½')
      .replace(/\s[\]|]$/, ' 1').replace(/(\D)\s(?:l|I)$/, '$1 1');
  }
  function stripBullet(s) { return s.replace(/^[\s•·\-–—*▪◦○●✓✔+»«>~=¢°©®"'“”]+(?=\s*[\d½⅓⅔¼¾⅛a-zA-Z(])/, '').replace(/^[\s•·\-–—*▪◦○●✓✔+»«>~=¢°©®]+/, '').trim(); }
  // "Chicken breast ...... 300g" / "Chicken breast (300 g)" / "Lime x 1" → "300g Chicken breast"
  function amountFirst(s) {
    if (STARTS_QTY.test(s)) return s;
    const m = TRAIL_QTY.exec(s);
    if (!m) return s;
    const name = m[1].replace(/[\s,:(\-–—.]+$/, '').trim();
    if (!name || /\d\s*%$/.test(m[1].trim()) && !m[3]) return s;   // "Greek yogurt 0%" stays
    return (m[2] + (m[3] ? ' ' + m[3] : '') + ' ' + name).trim();
  }
  const isNoise = s => { const t = s.replace(/^[^a-z0-9\u0600-\u06ff]+/i, ''); return !t || t.length < 2 || !/[a-z\u0600-\u06ff]/i.test(t) || /^\d{1,2}[:.]\d{2}\b/.test(t) && t.length < 14 || /^(back|save|share|edit|done|close|cancel|menu|home|recipes?|log|add|more|x|favourite|favorite)$/i.test(t); };
  function servesOf(s) {
    let m = /\b(\d{1,2})\s*(?:servings?|portions?|serves)\b/i.exec(s) || /\b(?:serves|servings?|makes|portions?|yield(?:s)?)\b\s*:?\s*(\d{1,2})\b/i.exec(s);
    return m ? +m[1] : null;
  }
  // split "Ingredients: - 2 lb chicken - 1 tbsp oil - salt" into separate lines
  function splitInline(s) {
    if (/\s[-–•·]\s/.test(s) && (s.match(/\s[-–•·]\s/g) || []).length >= 2) return s.split(/\s[-–•·]\s/).map(x => x.trim()).filter(Boolean);
    if (/,/.test(s) && s.length > 40 && !COOK_VERB.test(s) && s.split(',').length >= 3 && s.split(',').every(p => p.trim().split(' ').length <= 6)) return s.split(',').map(x => x.trim()).filter(Boolean);
    return [s];
  }
  const looksIngr = s => s.length <= 80 && (STARTS_QTY.test(s) || TRAIL_QTY.test(s) || new RegExp('\\b' + QTY + '\\s*' + UNIT + '\\b', 'i').test(s)) && !(s.length > 45 && COOK_VERB.test(s.split(' ')[0]));
  const stepStart = s => /^(?:step\s*)?(\d{1,2})\s*[.):\-–]\s*(?=\S)/i.exec(s);

  function parse(raw) {
    const out = { title: '', serves: null, ingr: [], steps: [], notes: [] };
    let lines = String(raw || '').replace(/\r/g, '')
      .replace(/([^\n])[ \t]+(?=(?:ingredients?|method|instructions?|directions?|how to make it|steps)\s*:)/gi, '$1\n')
      .split('\n').map(clean);
    let mode = null, sawSection = false, lastStepOpen = false;
    const pushStep = s => { out.steps.push(s); lastStepOpen = !/[.!?)]$/.test(s); };
    const addStepText = s => {
      const ss = stepStart(s);
      if (ss) { pushStep(s.slice(ss[0].length).trim()); return; }
      if (out.steps.length && (lastStepOpen || /^[a-z(]/.test(s) && !/[.!?)]$/.test(out.steps[out.steps.length - 1]))) { out.steps[out.steps.length - 1] += ' ' + s; lastStepOpen = !/[.!?)]$/.test(s); return; }
      pushStep(s);
    };
    for (let i = 0; i < lines.length; i++) {
      let s = lines[i];
      if (!s) { lastStepOpen = false; continue; }
      if (isNoise(s)) continue;
      if (SOCIAL.test(s) || /^(#\w+\s*)+$/.test(s)) { if (/^#/.test(s) && sawSection) break; continue; }
      const sv = servesOf(s); if (sv && !out.serves) out.serves = sv;
      if (mode !== 'steps' && (sv || /^\d+\s*(?:mins?|minutes|hrs?|hours)\b/i.test(s) || /\b(?:prep|cook|total)\b.*\b\d+\s*(?:mins?|minutes|hrs?|hours)\b/i.test(s)) && s.length < 60 && !H_ING.test(s)) { if (/min|hour|hr/i.test(s)) out.notes.push(s); continue; }
      let m = H_ING.exec(s);
      if (m && (m[2] === '' || m[2].length > 2)) {
        mode = 'ingr'; sawSection = true;
        if (m[2]) for (const p of splitInline(m[2])) { const t = amountFirst(ocrFix(stripBullet(p))); if (t) out.ingr.push(t); }
        continue;
      }
      m = H_STEP.exec(s);
      if (m && (m[2] === '' || m[2].length > 8) && !(m[1].toLowerCase() === 'steps' && m[2] && !/^[:\-–]/.test(s.slice(5)))) {
        mode = 'steps'; sawSection = true; lastStepOpen = false;
        if (m[2]) addStepText(m[2]);
        continue;
      }
      if (META.test(s) || /\b\d+\s*(?:kcal|cal(?:ories)?)\b/i.test(s) || /\b[PCF]\s*:?\s*\d+\s*g\b.*\b[PCF]\s*:?\s*\d+\s*g\b/i.test(s)) {
        if (/time|ready in/i.test(s)) out.notes.push(s);
        continue;
      }
      if (mode === 'ingr') {
        const b = stripBullet(s);
        if (stepStart(b) && COOK_VERB.test(b)) { mode = 'steps'; addStepText(b); continue; }
        if (/:$/.test(b) && !/\d/.test(b)) { out.notes.push(b); continue; }          // "For the sauce:"
        if (!looksIngr(b) && b.length > 60 && COOK_VERB.test(b)) { mode = 'steps'; addStepText(b); continue; }
        // a wrapped ingredient line ("1 tbsp olive oil, plus extra" / "for drizzling")
        if (out.ingr.length && /^[a-z(]/.test(b) && !STARTS_QTY.test(b) && b.split(' ').length <= 4 && /[,(]$|\bor$|\band$/.test(out.ingr[out.ingr.length - 1])) { out.ingr[out.ingr.length - 1] += ' ' + b; continue; }
        for (const p of splitInline(b)) { const t = amountFirst(ocrFix(p)); if (t) out.ingr.push(t); }
        continue;
      }
      if (mode === 'steps') { addStepText(stripBullet(s).replace(/^[-–•]\s*/, '')); continue; }
      // before any section header: title, ingredient-looking or step-looking lines
      const b = stripBullet(s);
      if (!out.title && !looksIngr(b) && !stepStart(b) && b.length >= 3 && b.length <= 80 && b.split(' ').length <= 12 && !/[.!?]$/.test(b)) { out.title = b.replace(/\s*[:\-–|]+$/, ''); continue; }
      if (stepStart(b) && COOK_VERB.test(b)) { mode = 'steps'; addStepText(b); continue; }
      if (looksIngr(b)) { out.ingr.push(amountFirst(ocrFix(b))); continue; }
      if (COOK_VERB.test(b.split(' ').slice(0, 2).join(' ')) && b.length > 25) { addStepText(b); continue; }
      out.notes.push(b);
    }
    out.title = out.title.replace(/\s{2,}/g, ' ').replace(/^(recipe|title)\s*:\s*/i, '').replace(/^[a-z0-9._]{3,30}\s+(?=[A-Z])/, '');
    if (out.title && out.title === out.title.toUpperCase() && /[A-Z]{3}/.test(out.title)) out.title = out.title.charAt(0) + out.title.slice(1).toLowerCase();
    out.steps = out.steps.map(s => s.replace(/\s+/g, ' ').trim()).filter(s => s.length > 2);
    out.ingr = out.ingr.map(s => s.replace(/\s+/g, ' ').replace(/[,;.]$/, '').trim()).filter(s => s.length > 1);
    return out;
  }
  return { parse, amountFirst, ocrFix, clean };
})();

/* ---------- read text from pictures (on the phone, nothing is uploaded) ---------- */
const OCR = (() => {
  const SRC = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
  let loading = null, worker = null, cb = null;
  function load() {
    if (window.Tesseract) return Promise.resolve();
    if (!loading) loading = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = SRC; s.async = true; s.crossOrigin = 'anonymous';
      s.onload = () => res();
      s.onerror = () => { loading = null; s.remove(); rej(new Error('reader-offline')); };
      document.head.appendChild(s);
    });
    return loading;
  }
  // grey, big enough, dark text on light background (dark-mode screenshots are flipped)
  function prepare(file) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        let w = img.naturalWidth, h = img.naturalHeight;
        const sc = w < 1000 ? 1000 / w : w > 2000 ? 2000 / w : 1;
        w = Math.round(w * sc); h = Math.round(h * sc);
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const x = c.getContext('2d'); x.drawImage(img, 0, 0, w, h); URL.revokeObjectURL(url);
        const d = x.getImageData(0, 0, w, h), p = d.data; let sum = 0;
        for (let i = 0; i < p.length; i += 4) { const g = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2]; p[i] = p[i + 1] = p[i + 2] = g; sum += g; }
        if (sum / (p.length / 4) < 110) for (let i = 0; i < p.length; i += 4) p[i] = p[i + 1] = p[i + 2] = 255 - p[i];
        x.putImageData(d, 0, 0);
        res(c);
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('That picture couldn’t be opened. Try a screenshot (PNG or JPG).')); };
      img.src = url;
    });
  }
  async function read(file, onProgress) {
    cb = onProgress || null;
    await load();
    if (!worker) worker = await window.Tesseract.createWorker('eng', 1, { logger: m => { if (!cb) return; if (m.status === 'recognizing text') cb(m.progress || 0, 'Reading'); else cb(-1, 'Getting the reader ready') } });
    const { data } = await worker.recognize(await prepare(file));
    return (data && data.text) || '';
  }
  return { read, load };
})();

/* ---------- recipe pictures, kept with the recipe (loaded only when you open it) ---------- */
const RecipeImg = (() => {
  const mem = new Map();
  function shrink(file) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        const max = 1400, sc = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.round(img.naturalWidth * sc), h = Math.round(img.naturalHeight * sc);
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(img, 0, 0, w, h); URL.revokeObjectURL(url);
        let q = 0.72, out = c.toDataURL('image/jpeg', q);
        while (out.length > 420000 && q > 0.4) { q -= 0.08; out = c.toDataURL('image/jpeg', q); }
        res(out);
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('That picture couldn’t be opened.')); };
      img.src = url;
    });
  }
  async function save(key, dataUrl) {
    mem.set(key, dataUrl);
    const { error } = await sb.rpc('life_set_doc', { p_path: key, p_data: { img: dataUrl } });
    if (error) throw error;
  }
  async function get(keys) {
    const need = keys.filter(k => !mem.has(k));
    if (need.length && sb && USER) {
      try { const { data } = await sb.from('life_docs').select('path,data').in('path', need); for (const d of data || []) if (d.data && d.data.img) mem.set(d.path, d.data.img); } catch (_) { }
    }
    return keys.map(k => mem.get(k)).filter(Boolean);
  }
  async function remove(keys) { for (const k of keys) { mem.delete(k); try { await sb.from('life_docs').delete().eq('path', k); } catch (_) { } } }
  return { shrink, save, get, remove, peek: k => mem.get(k) };
})();

/* ---------- links: Instagram posts and recipe websites (read by your reminder service) ---------- */
const RecipeLink = (() => {
  const isIG = u => /(^|\.)instagram\.com$/i.test((() => { try { return new URL(u).hostname; } catch (_) { return ''; } })());
  function tidy(u) {
    u = String(u || '').trim();
    const m = u.match(/https?:\/\/[^\s<>"']+/i); if (m) u = m[0];
    if (!/^https?:\/\//i.test(u) && /^[\w.-]+\.[a-z]{2,}\//i.test(u)) u = 'https://' + u;
    try { const x = new URL(u); if (isIG(u)) { x.search = ''; x.hash = ''; } return x.href; } catch (_) { return ''; }
  }
  async function fetchPage(u) {
    const { data, error } = await sb.functions.invoke('life-remind', { body: { action: 'page', url: u } });
    if (error) {
      let msg = '';
      try { const b = error.context && (await error.context.json()); msg = b && b.error; } catch (_) { }
      if (/unknown action/i.test(msg)) throw new Error('needs-update');
      throw new Error(msg || 'The link couldn’t be opened right now.');
    }
    if (data && data.error) throw new Error(data.error);
    return data || {};
  }
  return { tidy, fetchPage, isIG };
})();

/* ---------- the "add a recipe" choices ---------- */
const Import = (() => {
  function openChooser() {
    openSheet(`<h3>Add a recipe<span class="grow"></span>${CLOSE}</h3>
      <div class="pickrow">
        <label class="pickbtn" for="im-file"><span>📷</span><b>From a picture</b><small>Screenshots from WeRise or Instagram, or a photo of a recipe. You can choose several.</small></label>
        <button type="button" class="pickbtn" data-sa="im-link"><span>🔗</span><b>From a link</b><small>An Instagram post or a recipe website</small></button>
        <button type="button" class="pickbtn" data-sa="im-type"><span>✏️</span><b>Type or paste it</b><small>Write the ingredients yourself</small></button>
      </div>
      <input type="file" id="im-file" accept="image/*" multiple class="visually-hidden">`);
    const box = $('#sheetBox');
    box.onclick = e => {
      if (e.target.closest('[data-sa=close]')) return closeSheet();
      if (e.target.closest('[data-sa=im-link]')) return openLink();
      if (e.target.closest('[data-sa=im-type]')) return Food.openEditor(null);
    };
    box.onchange = e => { if (e.target.id === 'im-file' && e.target.files && e.target.files.length) fromPictures([...e.target.files]); };
  }
  async function fromPictures(files, src) {
    files = files.slice(0, 6);
    openSheet(`<h3>Reading your recipe<span class="grow"></span>${CLOSE}</h3>
      <div class="thumbs">${files.map((_, i) => `<div class="thumb md" id="im-th${i}"></div>`).join('')}</div>
      <p id="im-st" class="sub" style="margin:12px 0 6px">Getting the reader ready… The first time takes up to a minute.</p>
      <div class="nbar main"><i id="im-bar" style="width:3%"></i></div>
      <p class="sub disclaimer">The text is read on your phone — the pictures aren’t sent anywhere to be read.</p>`);
    let stop = false;
    $('#sheetBox').onclick = e => { if (e.target.closest('[data-sa=close]')) { stop = true; closeSheet(); } };
    const imgs = [];
    for (let i = 0; i < files.length; i++) {
      try { imgs[i] = await RecipeImg.shrink(files[i]); const th = $('#im-th' + i); if (th) th.innerHTML = `<img src="${imgs[i]}" alt="">`; } catch (x) { toast(errMsg(x)); }
    }
    let text = '';
    try {
      for (let i = 0; i < files.length && !stop; i++) {
        const t = await OCR.read(files[i], (p, what) => {
          const st = $('#im-st'), bar = $('#im-bar'); if (!st) return;
          if (p < 0) { st.textContent = what + '…'; return; }
          st.textContent = `Reading picture ${i + 1} of ${files.length}…`;
          if (bar) bar.style.width = Math.round(((i + p) / files.length) * 100) + '%';
        });
        text += '\n' + t;
      }
    } catch (x) {
      if (stop) return;
      return showFallback(imgs, x && x.message === 'reader-offline' ? 'The picture reader needs the internet the first time. Connect and try again — or copy the text yourself:' : 'The picture couldn’t be read (' + errMsg(x) + '). You can copy the text yourself:', src);
    }
    if (stop) return;
    const R = RecipeText.parse(text);
    if (!R.ingr.length && !R.steps.length) return showFallback(imgs, 'I couldn’t find a recipe in that picture. Make sure the ingredients are in the screenshot, or copy the text yourself:', src);
    Food.openEditor(null, { name: R.title, serves: R.serves, lines: R.ingr, steps: R.steps, notes: R.notes.slice(0, 3).join(' · '), imgs, src: src || '', from: 'picture' });
  }
  function showFallback(imgs, msg, src) {
    openSheet(`<h3>Copy the text instead<span class="grow"></span>${CLOSE}</h3>
      <p class="sub" style="margin:0 0 10px">${esc(msg)}</p>
      <p class="sub" style="margin:0 0 10px">On iPhone: press and hold on the text in the picture below → <b>Select All</b> → <b>Copy</b>. Then tap <b>Paste the text</b>.</p>
      ${imgs.filter(Boolean).map(s => `<img class="fullimg" src="${s}" alt="">`).join('')}
      <button class="btn primary" style="width:100%;margin-top:10px" data-sa="fb-go">Paste the text</button>`);
    $('#sheetBox').onclick = e => {
      if (e.target.closest('[data-sa=close]')) return closeSheet();
      if (e.target.closest('[data-sa=fb-go]')) openPaste(imgs, src);
    };
  }
  function openPaste(imgs, src, preset) {
    openSheet(`<h3>Paste the recipe<span class="grow"></span>${CLOSE}</h3>
      <p class="sub" style="margin:0 0 10px">Paste everything — title, ingredients and method. I’ll sort it out.</p>
      <textarea class="inp" id="pt-text" rows="12" placeholder="High protein pasta&#10;&#10;Ingredients&#10;200 g chicken breast&#10;…&#10;&#10;Method&#10;1. …">${esc(preset || '')}</textarea>
      <button class="btn primary" style="width:100%;margin-top:10px" data-sa="pt-go">Continue</button>`);
    $('#sheetBox').onclick = e => {
      if (e.target.closest('[data-sa=close]')) return closeSheet();
      if (!e.target.closest('[data-sa=pt-go]')) return;
      const R = RecipeText.parse($('#pt-text').value);
      if (!R.ingr.length && !R.steps.length) return toast('I couldn’t find ingredients in that text.');
      Food.openEditor(null, { name: R.title, serves: R.serves, lines: R.ingr, steps: R.steps, notes: R.notes.slice(0, 3).join(' · '), imgs: imgs || [], src: src || '', from: 'text' });
    };
  }
  function openLink() {
    openSheet(`<h3>Recipe from a link<span class="grow"></span>${CLOSE}</h3>
      <div class="field"><label for="ln-url">Paste the link</label><input class="inp" id="ln-url" inputmode="url" autocomplete="off" placeholder="https://www.instagram.com/p/…"></div>
      <p class="sub" style="margin:-4px 0 12px">On Instagram: tap ⋯ or the paper-plane on the post → <b>Copy link</b>.</p>
      <button class="btn primary" style="width:100%" data-sa="ln-go">Get the recipe</button>
      <p class="sub" id="ln-st" style="margin-top:10px"></p>`);
    const box = $('#sheetBox');
    const go = async () => {
      const u = RecipeLink.tidy($('#ln-url').value);
      if (!u) return toast('That doesn’t look like a link.');
      const st = $('#ln-st'), b = box.querySelector('[data-sa=ln-go]');
      b.disabled = true; st.textContent = 'Opening the link…';
      try {
        const P = await RecipeLink.fetchPage(u);
        if (P.kind === 'recipe' && (P.ingredients || []).length) {
          return Food.openEditor(null, { name: P.title || '', serves: P.serves || null, lines: P.ingredients, steps: P.steps || [], notes: '', imgs: [], img: P.image || '', src: P.url || u, from: 'link' });
        }
        const R = RecipeText.parse((P.title ? P.title + '\n' : '') + (P.text || ''));
        if (R.ingr.length) return Food.openEditor(null, { name: R.title || P.title || '', serves: R.serves, lines: R.ingr, steps: R.steps, notes: R.notes.slice(0, 3).join(' · '), imgs: [], img: P.image || '', src: P.url || u, from: 'link' });
        noRecipe(u, P);
      } catch (x) {
        b.disabled = false;
        if (x.message === 'needs-update') { st.innerHTML = '<b>One more step needed:</b> update your reminder service with the new <b>life-remind.ts</b> (step 2 in the update steps), then try again.'; return; }
        st.textContent = errMsg(x);
      }
    };
    box.onclick = e => { if (e.target.closest('[data-sa=close]')) return closeSheet(); if (e.target.closest('[data-sa=ln-go]')) go(); };
    box.onkeydown = e => { if (e.target.id === 'ln-url' && e.key === 'Enter') { e.preventDefault(); go(); } };
    setTimeout(() => { const i = $('#ln-url'); if (i) i.focus(); }, 50);
  }
  function noRecipe(u, P) {
    const ig = RecipeLink.isIG(u);
    openSheet(`<h3>No recipe text found<span class="grow"></span>${CLOSE}</h3>
      <p class="sub" style="margin:0 0 10px">${ig ? 'Instagram didn’t share the text of this post (some posts are private, or the recipe is only in the video).' : 'That page doesn’t have a recipe I could read.'} Two easy ways:</p>
      <label class="pickbtn" for="nr-file"><span>📷</span><b>Use screenshots</b><small>${ig ? 'Screenshot the caption (tap “more” to open it fully) or the recipe in the video' : 'Screenshot the ingredients and method'} — I’ll read them and keep the link with the recipe.</small></label>
      <button type="button" class="pickbtn" data-sa="nr-paste"><span>📋</span><b>Paste the text</b><small>If you can copy the caption, paste it here.</small></button>
      <input type="file" id="nr-file" accept="image/*" multiple class="visually-hidden">
      ${P && P.text ? `<details style="margin-top:10px"><summary class="sub">What the link shared</summary><p class="sub" style="white-space:pre-line">${esc(String(P.text).slice(0, 600))}</p></details>` : ''}`);
    const box = $('#sheetBox');
    box.onclick = e => { if (e.target.closest('[data-sa=close]')) return closeSheet(); if (e.target.closest('[data-sa=nr-paste]')) openPaste([], u, P && P.text || ''); };
    box.onchange = e => { if (e.target.id === 'nr-file' && e.target.files && e.target.files.length) fromPictures([...e.target.files], u); };
  }
  return { openChooser, fromPictures, openLink, openPaste };
})();

if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('change', e => {
  const t = e.target;
  if (t && t.id === 'f-rfile' && t.files && t.files.length) { const files = [...t.files]; t.value = ''; Import.fromPictures(files); }
});
if (typeof module !== 'undefined') module.exports = { RecipeText };
