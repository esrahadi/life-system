/* Routine Reminder — Body: height, weight and body measurements, with a picture that shows exactly
   where to put the tape for each one. Guided "measure now" steps, history, changes and a weight chart.
   Waist method: NICE / WHO (midway between the bottom rib and the top of the hip bone, after breathing out).
   Arm and thigh: NHANES landmarks. Waist-to-height and BMI bands: NICE (2022). */
'use strict';

const Body = (() => {
  const CX = 160;
  /* ---------- where to measure ---------- */
  const PARTS = [
    { k: 'neck', t: 'Neck', y: 70, hw: 10, ry: 3, side: 'L', box: [95, 8, 130, 110], how: ['Stand straight and look ahead, shoulders relaxed.', 'Wrap the tape around your neck just below the bump of your voice box.', 'Keep the tape level all the way round.'] },
    { k: 'shoulders', t: 'Shoulders', y: 100, hw: 50, ry: 7, side: 'R', box: [60, 40, 200, 130], how: ['Stand with your arms relaxed at your sides.', 'Wrap the tape around the widest part of your shoulders, over the top of your upper arms.', 'This one is easier with a helper.'] },
    { k: 'bust', t: 'Bust', y: 126, hw: 39, ry: 6, side: 'L', box: [70, 70, 180, 120], how: ['Wear a non-padded bra (or none), arms relaxed down.', 'Wrap the tape around the fullest part of your bust.', 'Keep it level across your back — check in a mirror.'] },
    { k: 'underbust', t: 'Under-bust', y: 143, hw: 36, ry: 5, side: 'L', box: [70, 80, 180, 120], how: ['Wrap the tape around your ribcage directly under your bust, where a bra band sits.', 'Breathe out normally, then read the tape.', 'Snug, but not digging in.'] },
    { k: 'arm', t: 'Upper arm', cx: 49, y: 133, hw: 8, ry: 3, rot: -12, side: 'R', box: [118, 68, 170, 132], marks: 'arm', how: ['Use the same arm every time (your right arm, for example).', 'Find the middle of your upper arm: halfway between the bony tip of your shoulder and the tip of your elbow (bend your elbow to find it, then let the arm hang).', 'Let the arm hang relaxed and wrap the tape around that point.'] },
    { k: 'forearm', t: 'Forearm', cx: 58, y: 186, hw: 6, ry: 2.5, rot: -13, side: 'R', box: [150, 150, 110, 110], how: ['Same arm every time, hanging relaxed.', 'Wrap the tape around the widest part of your forearm, just below the elbow.'] },
    { k: 'wrist', t: 'Wrist', cx: 70, y: 233, hw: 4.6, ry: 2, rot: -13, side: 'R', box: [160, 190, 100, 90], how: ['Wrap the tape around your wrist just below the round wrist bone, on the hand side.'] },
    { k: 'waist', t: 'Waist', y: 180, hw: 31, ry: 5, side: 'L', box: [52, 122, 240, 128], marks: 'waist', how: ['Stand up straight, feet together, arms relaxed, on bare skin.', 'Find the bottom of your ribs and the top of your hip bone at your side. Put the tape midway between them — usually just above your belly button.', 'Breathe out normally, then read the tape. Don’t pull your tummy in.'] },
    { k: 'belly', t: 'Belly', y: 196, hw: 34, ry: 5, side: 'L', box: [62, 130, 200, 120], how: ['Wrap the tape around the widest part of your lower belly, at or just below the belly button.', 'Breathe out normally and keep the tape level.'] },
    { k: 'hips', t: 'Hips', y: 227, hw: 47, ry: 7, side: 'L', box: [62, 170, 200, 120], how: ['Stand with your feet together.', 'Wrap the tape around the widest part of your bottom.', 'Keep the tape level all the way round — check from the side in a mirror.'] },
    { k: 'thigh', t: 'Thigh', cx: 24, y: 293, hw: 17.5, ry: 4, side: 'R', box: [118, 238, 172, 138], marks: 'thigh', how: ['Stand with your weight on both legs. Use the same leg every time.', 'Find the middle of your thigh: halfway between the crease at the top of your leg and the top of your kneecap.', 'Wrap the tape around the thigh at that point, level and snug.'] },
    { k: 'calf', t: 'Calf', cx: 24, y: 377, hw: 12.5, ry: 3.5, side: 'R', box: [140, 320, 120, 120], how: ['Stand with your weight on both feet. Use the same leg every time.', 'Wrap the tape around the widest part of your calf.'] }
  ];
  const PK = Object.fromEntries(PARTS.map(p => [p.k, p]));
  const DEFAULT_ON = ['neck', 'bust', 'underbust', 'arm', 'waist', 'belly', 'hips', 'thigh', 'calf'];
  const TIPS = ['Use a soft tape that doesn’t stretch.', 'Measure on bare skin or thin clothes, at the same time of day — mornings, before eating, are best.', 'Tape snug against the skin, not pressing in, and level all the way round.', 'Measure twice. If the numbers differ, take the middle.'];
  const HOW_W = ['Weigh yourself in the morning after using the toilet, before eating or drinking.', 'Light clothes or none, the same scale, on a hard flat floor.', 'Once a week is enough — day-to-day changes are mostly water.'];
  const HOW_H = ['Take off your shoes and stand with your back against a wall, heels together and touching the wall.', 'Look straight ahead. Put a flat book on your head, against the wall, and mark the wall under it.', 'Measure from the floor to the mark. You only need to do this once.'];

  /* ---------- data ---------- */
  const doc = () => Object.assign({ units: { len: 'cm', wt: 'kg' }, height: null, parts: DEFAULT_ON.slice(), custom: [], entries: {} }, Docs.get('body', {}));
  const save = part => Docs.set('body', Object.assign(doc(), part));
  const entries = () => Object.entries(doc().entries || {}).filter(([, e]) => e).map(([id, e]) => Object.assign({ id }, e)).sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0);
  const partsOn = () => { const D = doc(); return D.parts.map(k => PK[k] || (D.custom || []).find(c => c.k === k)).filter(Boolean); };
  const allParts = () => PARTS.concat(doc().custom || []);
  const nameOf = k => (PK[k] || (doc().custom || []).find(c => c.k === k) || { t: k }).t;
  function series(k) { return entries().filter(e => k === 'w' ? e.w > 0 : e.m && e.m[k] > 0).map(e => ({ d: e.d, v: k === 'w' ? e.w : e.m[k] })); }
  const latest = k => { const s = series(k); return s.length ? s[s.length - 1] : null; };

  /* ---------- units ---------- */
  const U = () => doc().units || { len: 'cm', wt: 'kg' };
  const round1 = v => Math.round(v * 10) / 10;
  const lenOut = cm => U().len === 'in' ? round1(cm / 2.54) : round1(cm);
  const lenIn = v => U().len === 'in' ? v * 2.54 : v;
  const wtOut = kg => U().wt === 'lb' ? round1(kg * 2.20462) : round1(kg);
  const wtIn = v => U().wt === 'lb' ? v / 2.20462 : v;
  const lenU = () => U().len, wtU = () => U().wt;
  const fmtLen = cm => cm == null ? '—' : lenOut(cm).toLocaleString('en') + ' ' + lenU();
  const fmtWt = kg => kg == null ? '—' : wtOut(kg).toLocaleString('en') + ' ' + wtU();
  function fmtHeight(cm) {
    if (!cm) return '—';
    if (U().len === 'in') { const t = cm / 2.54, ft = Math.floor(t / 12), inch = Math.round(t - ft * 12); return inch === 12 ? (ft + 1) + ' ft 0 in' : ft + ' ft ' + inch + ' in'; }
    return Math.round(cm) + ' cm';
  }
  const num = v => { const x = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(x) ? x : null; };
  const shortDate = d => { const x = keyDate(d); return x.getDate() + ' ' + MN[x.getMonth()].slice(0, 3) + (x.getFullYear() !== new Date().getFullYear() ? ' ' + x.getFullYear() : ''); };
  function change(k, fmt) {
    const s = series(k); if (s.length < 2) return '';
    const d = s[s.length - 1].v - s[0].v, out = k === 'w' ? wtOut(Math.abs(d)) : lenOut(Math.abs(d));
    if (Math.abs(out) < 0.05) return '<span class="chg">no change</span>';
    return `<span class="chg">${d < 0 ? '▼' : '▲'} ${out} ${k === 'w' ? wtU() : lenU()} <small>since ${esc(shortDate(s[0].d))}</small></span>`;
  }

  /* ---------- the picture ---------- */
  function smooth(pts, closed) {
    const P = closed ? pts.concat(pts.slice(0, 3)) : pts;
    let d = 'M' + P[0][0].toFixed(1) + ',' + P[0][1].toFixed(1);
    const n = closed ? pts.length : P.length - 1;
    for (let i = 0; i < n; i++) {
      const p0 = P[i === 0 ? (closed ? pts.length - 1 : 0) : i - 1], p1 = P[i], p2 = P[(i + 1) % P.length], p3 = P[Math.min(i + 2, P.length - 1)] || p2;
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += 'C' + c1.map(v => v.toFixed(1)).join(',') + ' ' + c2.map(v => v.toFixed(1)).join(',') + ' ' + p2.map(v => v.toFixed(1)).join(',');
    }
    return d + (closed ? 'Z' : '');
  }
  const R_ = pts => pts.map(([x, y]) => [CX + x, y]), L_ = pts => pts.map(([x, y]) => [CX - x, y]);
  const TORSO = [[9, 77], [25, 84], [40, 90], [47, 99], [44, 110], [38, 118], [38, 126], [37, 142], [32, 160], [29.5, 172], [31, 185], [34, 198], [41, 212], [46, 227], [45, 244], [39, 258], [22, 266], [0, 268]];
  const ARM = [[44, 92], [51, 104], [55, 122], [58, 142], [61, 168], [65, 190], [70, 212], [74, 232], [77, 244], [78.5, 256], [74, 266], [69, 262], [67, 248], [66, 236], [61, 212], [55, 190], [50.5, 172], [45, 150], [41, 130], [38, 116]];
  const LEG = [[46, 228], [46.5, 248], [44, 270], [40.5, 294], [36, 316], [33.5, 330], [33.5, 345], [35.5, 362], [36, 378], [33, 400], [28, 421], [26, 433], [29, 441], [29.5, 448], [11.5, 448], [11.5, 438], [13, 421], [12, 400], [11, 378], [12.5, 356], [14, 340], [11.5, 318], [7, 296], [4, 276], [1.5, 266], [20, 250], [38, 235]];
  function figure() {
    const torsoPts = R_(TORSO).concat(L_(TORSO.slice(0, -1)).reverse());
    return `<g class="bfig-b">
      <path class="h" d="M${CX - 25},50 C${CX - 28},20 ${CX - 14},8 ${CX},8 C${CX + 14},8 ${CX + 28},20 ${CX + 25},50 C${CX + 26},62 ${CX + 22},72 ${CX + 18},76 L${CX - 18},76 C${CX - 22},72 ${CX - 26},62 ${CX - 25},50 Z"/>
      <path d="${smooth(R_(LEG), true)}"/><path d="${smooth(L_(LEG), true)}"/>
      <path d="${smooth(R_(ARM), true)}"/><path d="${smooth(L_(ARM), true)}"/>
      <path d="${smooth(torsoPts, true)}"/>
      <rect x="${CX - 9.5}" y="58" width="19" height="26" rx="6"/>
      <ellipse cx="${CX}" cy="40" rx="18" ry="22.5"/>
      <path class="h" d="M${CX - 18},34 C${CX - 16},16 ${CX + 16},16 ${CX + 18},34 C${CX + 10},24 ${CX - 6},22 ${CX - 18},34 Z"/>
      <path class="ln" d="M${CX - 33},129 Q${CX - 19},143 ${CX - 5},131 M${CX + 5},131 Q${CX + 19},143 ${CX + 33},129"/>
      <circle class="nv" cx="${CX}" cy="192" r="1.5"/>
      <path class="ln" d="M${CX + 18},331 q6,8 12,0 M${CX - 18},331 q-6,8 -12,0"/>
    </g>`;
  }
  function tape(p, cls, attrs) {
    const cx = CX + (p.cx || 0), y = p.y, rx = p.hw, ry = p.ry;
    const rot = p.rot ? ` transform="rotate(${p.rot} ${cx} ${y})"` : '';
    return `<g class="tape ${cls || ''}"${rot} ${attrs || ''}><ellipse class="back" cx="${cx}" cy="${y}" rx="${rx}" ry="${ry}"/><path class="front" d="M${cx - rx},${y} A${rx},${ry} 0 0 0 ${cx + rx},${y}"/><rect class="hit" x="${cx - rx - 4}" y="${y - ry - 6}" width="${2 * rx + 8}" height="${2 * ry + 12}"/></g>`;
  }
  function marks(p, fs) {
    const dot = (x, y) => `<circle class="mk" cx="${x}" cy="${y}" r="${fs * 0.28}"/>`;
    const lab = (x, y, t, anchor) => `<text class="ml" x="${x}" y="${y}" font-size="${fs}" text-anchor="${anchor || 'start'}">${t}</text>`;
    if (p.marks === 'waist') {
      const x = CX + 33, x2 = CX + 50;
      return `<path class="br" d="M${CX + 27},160 H${x2} M${CX + 37},202 H${x2} M${x2},160 V202"/>${dot(CX + 28, 160)}${dot(CX + 37, 202)}<path class="br mid" d="M${x2},181 H${x2 + 6}"/>
        ${lab(x2 + 4, 158, 'lowest rib')}${lab(x2 + 4, 206 + fs * 0.4, 'top of hip')}${lab(x2 + 9, 184, '½ way')}`;
    }
    if (p.marks === 'arm') {
      const sx = CX + 47, sy = 93, ex = CX + 58, ey = 173, mx = (sx + ex) / 2 + 1.5, my = (sy + ey) / 2;
      return `${dot(sx, sy)}${dot(ex, ey)}<path class="br" d="M${sx + 9},${sy} L${ex + 9},${ey}"/>${lab(sx + 12, sy + 2, 'shoulder tip')}${lab(ex + 12, ey + 4, 'elbow tip')}${lab(mx + 18, my + 2, '½ way')}`;
    }
    if (p.marks === 'thigh') {
      const x = CX + 24, a = 263, b = 323, xr = CX + 48;
      return `${dot(x, a)}${dot(x, b)}<path class="br" d="M${x + 4},${a} H${xr} M${x + 12},${b} H${xr} M${xr},${a} V${b} M${xr},${(a + b) / 2} H${xr + 5}"/>${lab(xr + 4, a + 2, 'top of leg')}${lab(xr + 4, b + 3, 'top of kneecap')}${lab(xr + 8, (a + b) / 2 + 3, '½ way')}`;
    }
    return '';
  }
  // mode: 'all' (every chosen part, labelled with your numbers) · a part key · 'height' · 'weight'
  function svg(mode) {
    const D = doc();
    if (mode === 'all') {
      const on = partsOn().filter(p => PK[p.k]);
      const L = on.filter(p => p.side === 'L').sort((a, b) => a.y - b.y), Rr = on.filter(p => p.side === 'R').sort((a, b) => a.y - b.y);
      const place = (list) => { let last = -99; return list.map(p => { const ly = Math.max(p.y, last + 31); last = ly; return [p, ly]; }); };
      const label = ([p, ly], side) => {
        const v = latest(p.k), endX = CX + (p.cx || 0) + (side === 'L' ? -p.hw : p.hw), tx = side === 'L' ? 6 : 314, anchor = side === 'L' ? 'start' : 'end';
        return `<g class="lab" data-a="bd-part" data-k="${p.k}"><path class="lead" d="M${side === 'L' ? 62 : 258},${ly - 4} L${endX},${p.y}"/><text x="${tx}" y="${ly - 6}" text-anchor="${anchor}" class="lt">${esc(p.t)}</text><text x="${tx}" y="${ly + 8}" text-anchor="${anchor}" class="lv">${v ? esc(fmtLen(v.v)) : 'tap to add'}</text></g>`;
      };
      return `<svg class="bfig" viewBox="0 0 320 456" role="img" aria-label="Where to measure">${figure()}${on.map(p => tape(p, '', `data-a="bd-part" data-k="${p.k}"`)).join('')}${place(L).map(x => label(x, 'L')).join('')}${place(Rr).map(x => label(x, 'R')).join('')}</svg>`;
    }
    if (mode === 'height' || mode === 'weight') {
      const extra = mode === 'height'
        ? `<rect class="book" x="${CX - 24}" y="2" width="74" height="7" rx="1.5"/><path class="arrow" d="M${CX + 62},10 V446 M${CX + 56},18 L${CX + 62},9 L${CX + 68},18 M${CX + 56},438 L${CX + 62},447 L${CX + 68},438"/><text class="ml" x="${CX + 70}" y="232" font-size="12">height</text><path class="wall" d="M${CX + 90},0 V456"/>`
        : `<rect class="scale" x="${CX - 46}" y="448" width="92" height="8" rx="3"/><rect class="scale2" x="${CX - 12}" y="449.5" width="24" height="5" rx="1.5"/>`;
      return `<svg class="bfig" viewBox="0 0 320 460" role="img" aria-label="How to measure your ${mode}">${figure()}${extra}</svg>`;
    }
    const p = PK[mode];
    if (!p) return '';
    const [bx, by, bw, bh] = p.box, fs = Math.max(6, bh / 15);
    return `<svg class="bfig zoom" viewBox="${bx} ${by} ${bw} ${bh}" role="img" aria-label="Where to measure your ${esc(p.t)}">${figure()}${tape(p, 'sel')}${marks(p, fs)}</svg>`;
  }

  /* ---------- charts ---------- */
  function chart(k) {
    const s = series(k); if (s.length < 2) return '';
    const W = 320, H = 130, pl = 34, pr = 10, pt = 12, pb = 22;
    const t0 = keyDate(s[0].d).getTime(), t1 = keyDate(s[s.length - 1].d).getTime() || t0 + 1;
    const vals = s.map(x => k === 'w' ? wtOut(x.v) : lenOut(x.v)), lo = Math.min(...vals), hi = Math.max(...vals), pad = Math.max(0.5, (hi - lo) * 0.15);
    const y0 = lo - pad, y1 = hi + pad;
    const X = t => pl + (t1 === t0 ? 0.5 : (t - t0) / (t1 - t0)) * (W - pl - pr), Y = v => pt + (1 - (v - y0) / (y1 - y0)) * (H - pt - pb);
    const pts = s.map((x, i) => [X(keyDate(x.d).getTime()), Y(vals[i])]);
    const grid = [y0 + (y1 - y0) * 0.15, (y0 + y1) / 2, y1 - (y1 - y0) * 0.15].map(v => `<path class="gl" d="M${pl},${Y(v).toFixed(1)} H${W - pr}"/><text class="gt" x="${pl - 4}" y="${(Y(v) + 3.5).toFixed(1)}" text-anchor="end">${round1(v)}</text>`).join('');
    return `<svg class="bchart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(k === 'w' ? 'Weight' : nameOf(k))} over time">${grid}
      <path class="ln2" d="${pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('')}"/>
      ${pts.map((p, i) => `<circle class="dt" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${i === pts.length - 1 ? 4 : 2.6}"/>`).join('')}
      <text class="gt" x="${pl}" y="${H - 6}">${esc(shortDate(s[0].d))}</text><text class="gt" x="${W - pr}" y="${H - 6}" text-anchor="end">${esc(shortDate(s[s.length - 1].d))}</text></svg>`;
  }

  /* ---------- health numbers (NICE 2022) ---------- */
  function ratios() {
    const D = doc(), h = D.height, w = latest('w'), wa = latest('waist'), out = [];
    if (h && w) {
      const bmi = w.v / Math.pow(h / 100, 2);
      const band = bmi < 18.5 ? 'below the healthy range' : bmi < 25 ? 'healthy range (18.5–24.9)' : bmi < 30 ? 'overweight range (25–29.9)' : 'obesity range (30 or more)';
      out.push(`<div class="ratio"><div><b>BMI</b> <span class="big2">${round1(bmi)}</span></div><div class="sub">${band}</div></div>`);
    }
    if (h && wa) {
      const r = wa.v / h, band = r < 0.4 ? 'below 0.4' : r < 0.5 ? 'healthy (0.4–0.49)' : r < 0.6 ? 'increased health risk (0.5–0.59)' : 'high health risk (0.6 or more)';
      out.push(`<div class="ratio"><div><b>Waist ÷ height</b> <span class="big2">${(Math.round(r * 100) / 100).toFixed(2)}</span></div><div class="sub">${band} · aim to keep your waist under half your height</div></div>`);
    }
    if (!out.length) return '';
    return `<div class="sec">Health check</div><div class="card pad">${out.join('')}
      <p class="sub" style="margin:10px 0 0">General guides, not a diagnosis. For people with a Middle Eastern, South Asian, Chinese, other Asian, Black African or African-Caribbean family background, NICE uses lower BMI bands: overweight from 23, obesity from 27.5. Waist ÷ height uses your latest waist and is the same for everyone.</p></div>`;
  }

  /* ---------- screen (Food → Body) ---------- */
  function reminderRow() {
    const r = Rem.all().find(x => !x.done && x.rule && x.rule.routine && x.rule.routine.k === 'weigh');
    if (r) return `<div class="card pad row"><span>⏰</span><span class="grow sub">Weigh-in reminder: ${esc(Sched.describe(r.rule))}</span><button class="btn small" data-a="rt-edit" data-id="${r.id}">Change</button></div>`;
    return `<button class="btn" style="width:100%;margin-bottom:14px" data-a="bd-remind">⏰ Remind me to weigh in & measure</button>`;
  }
  function html(tabs) {
    const D = doc(), w = latest('w'), E = entries();
    const on = partsOn();
    const rows = on.map(p => { const v = latest(p.k); return `<div class="item" data-a="bd-part" data-k="${p.k}"><div class="body"><div class="t">${esc(p.t)}</div><div class="m">${change(p.k) || (v ? 'measured ' + esc(shortDate(v.d)) : 'not measured yet')}</div></div><div class="kc">${v ? esc(fmtLen(v.v)) : '—'}</div><span class="chev">›</span></div>`; }).join('');
    return `${tabs}
      <div class="card pad me">
        <div class="mecol" data-a="bd-height"><div class="sub">Height</div><div class="big2">${D.height ? esc(fmtHeight(D.height)) : '<span class="addv">＋ Add</span>'}</div></div>
        <div class="mecol" data-a="bd-weight"><div class="sub">Weight${w ? ' · ' + esc(shortDate(w.d)) : ''}</div><div class="big2">${w ? esc(fmtWt(w.v)) : '<span class="addv">＋ Add</span>'}</div></div>
      </div>
      <div class="row" style="gap:8px;margin:0 0 14px"><button class="btn primary grow" data-a="bd-measure">📏 Measure now</button><button class="btn" data-a="bd-weight">⚖️ Log weight</button></div>
      ${series('w').length >= 2 ? `<div class="sec">Weight<span class="grow"></span>${change('w')}</div><div class="card pad">${chart('w')}</div>` : ''}
      <div class="sec">Measurements<span class="grow"></span><button data-a="bd-choose">Choose</button></div>
      <div class="card pad figcard"><p class="sub" style="margin:0 0 6px;text-align:center">Tap a tape to see exactly how to measure it.</p>${svg('all')}</div>
      <div class="card">${rows || '<div class="empty">No measurements chosen.</div>'}</div>
      ${ratios()}
      ${reminderRow()}
      ${E.length ? `<div class="sec">History</div><div class="card">${E.slice().reverse().slice(0, 30).map(e => `<div class="item" data-a="bd-entry" data-id="${e.id}"><div class="body"><div class="t">${esc(niceDay(e.d))}</div><div class="m">${[e.w ? fmtWt(e.w) : '', Object.keys(e.m || {}).filter(k => e.m[k] > 0).length ? Object.keys(e.m).filter(k => e.m[k] > 0).length + ' measurements' : ''].filter(Boolean).join(' · ')}</div></div><span class="chev">›</span></div>`).join('')}</div>` : ''}
      <div class="sec">Units</div>
      <div class="chips"><button class="chip ${lenU() === 'cm' ? 'on' : ''}" data-a="bd-unit" data-u="len:cm">cm</button><button class="chip ${lenU() === 'in' ? 'on' : ''}" data-a="bd-unit" data-u="len:in">inches</button><span style="width:14px"></span><button class="chip ${wtU() === 'kg' ? 'on' : ''}" data-a="bd-unit" data-u="wt:kg">kg</button><button class="chip ${wtU() === 'lb' ? 'on' : ''}" data-a="bd-unit" data-u="wt:lb">lb</button></div>`;
  }

  /* ---------- saving one day's numbers ---------- */
  function upsert(d, part) {
    const ex = entries().find(e => e.d === d);
    const id = ex ? ex.id : 'b' + uid();
    const cur = ex ? { d: ex.d, w: ex.w, m: Object.assign({}, ex.m) } : { d, m: {} };
    if (part.w !== undefined) cur.w = part.w;
    if (part.m) for (const [k, v] of Object.entries(part.m)) { if (v == null) delete cur.m[k]; else cur.m[k] = v; }
    if (part.d && part.d !== d) cur.d = part.d;
    const D = doc(); D.entries = Object.assign({}, D.entries, { [id]: cur });
    Docs.set('body', D);
    return id;
  }
  const howList = arr => `<ol class="how">${arr.map(s => `<li>${esc(s)}</li>`).join('')}</ol>`;
  const lastLine = (k, fmt) => { const v = latest(k); return v ? `<p class="sub" style="margin:6px 0 0">Last time: <b>${esc(fmt(v.v))}</b> on ${esc(shortDate(v.d))}</p>` : ''; };

  /* ---------- one part: how to measure, your history, add today's ---------- */
  function openPart(k) {
    const p = PK[k] || (doc().custom || []).find(c => c.k === k); if (!p) return;
    const s = series(k).slice().reverse();
    openSheet(`<h3>${esc(p.t)}<span class="grow"></span>${CLOSE}</h3>
      ${PK[k] ? `<div class="figwrap">${svg(k)}</div>` : ''}
      ${howList(p.how || ['Measure at the same place every time, with the tape level and snug.'])}
      <div class="field"><label for="bp-v">Today’s ${esc(p.t.toLowerCase())} (${lenU()})</label><input class="inp big" id="bp-v" type="number" inputmode="decimal" step="0.1" min="1"></div>
      ${lastLine(k, fmtLen)}
      <button class="btn primary" style="width:100%;margin-top:12px" data-sa="bp-save">Save</button>
      ${series(k).length >= 2 ? `<div class="card pad" style="margin-top:14px">${chart(k)}</div>` : ''}
      ${s.length ? `<div class="lbl">History</div><div class="card">${s.map(x => `<div class="item"><div class="body"><div class="t">${esc(niceDay(x.d))}</div></div><div class="kc">${esc(fmtLen(x.v))}</div></div>`).join('')}</div>` : ''}`);
    $('#sheetBox').onclick = e => {
      if (e.target.closest('[data-sa=close]')) return closeSheet();
      if (!e.target.closest('[data-sa=bp-save]')) return;
      const v = num($('#bp-v').value);
      if (!v || lenIn(v) < 5 || lenIn(v) > 250) return toast('Type the number from the tape in ' + lenU() + '.');
      upsert(todayKey(), { m: { [k]: round1(lenIn(v)) } });
      closeSheet(); toast(p.t + ' saved');
    };
  }
  function openWeight() {
    const w = latest('w');
    openSheet(`<h3>Log weight<span class="grow"></span>${CLOSE}</h3>
      <div class="figwrap small">${svg('weight')}</div>
      ${howList(HOW_W)}
      <div class="grid2"><div class="field"><label for="bw-v">Weight (${wtU()})</label><input class="inp big" id="bw-v" type="number" inputmode="decimal" step="0.1"></div>
      <div class="field"><label for="bw-d">Date</label><input class="inp big" id="bw-d" type="date" value="${todayKey()}" max="${todayKey()}"></div></div>
      ${w ? `<p class="sub" style="margin:0">Last time: <b>${esc(fmtWt(w.v))}</b> on ${esc(shortDate(w.d))}</p>` : ''}
      <button class="btn primary" style="width:100%;margin-top:12px" data-sa="bw-save">Save</button>`);
    $('#sheetBox').onclick = e => {
      if (e.target.closest('[data-sa=close]')) return closeSheet();
      if (!e.target.closest('[data-sa=bw-save]')) return;
      const v = num($('#bw-v').value), d = $('#bw-d').value || todayKey();
      if (!v || wtIn(v) < 25 || wtIn(v) > 300) return toast('Type your weight in ' + wtU() + '.');
      upsert(d, { w: round1(wtIn(v)) });
      closeSheet(); toast('Weight saved');
    };
  }
  function openHeight() {
    const D = doc(), inch = lenU() === 'in';
    const ft = D.height ? Math.floor(D.height / 2.54 / 12) : '', ins = D.height ? Math.round(D.height / 2.54 - ft * 12) : '';
    openSheet(`<h3>Height<span class="grow"></span>${CLOSE}</h3>
      <div class="figwrap small">${svg('height')}</div>
      ${howList(HOW_H)}
      ${inch ? `<div class="grid2"><div class="field"><label for="bh-ft">Feet</label><input class="inp big" id="bh-ft" type="number" inputmode="numeric" value="${ft}"></div><div class="field"><label for="bh-in">Inches</label><input class="inp big" id="bh-in" type="number" inputmode="decimal" value="${ins}"></div></div>`
        : `<div class="field"><label for="bh-cm">Height (cm)</label><input class="inp big" id="bh-cm" type="number" inputmode="decimal" step="0.5" value="${D.height ? round1(D.height) : ''}"></div>`}
      <button class="btn primary" style="width:100%;margin-top:8px" data-sa="bh-save">Save</button>`);
    $('#sheetBox').onclick = e => {
      if (e.target.closest('[data-sa=close]')) return closeSheet();
      if (!e.target.closest('[data-sa=bh-save]')) return;
      const cm = inch ? ((num($('#bh-ft').value) || 0) * 12 + (num($('#bh-in').value) || 0)) * 2.54 : num($('#bh-cm').value);
      if (!cm || cm < 100 || cm > 230) return toast(inch ? 'Type your height in feet and inches.' : 'Type your height in cm, for example 165.');
      save({ height: round1(cm) }); closeSheet(); toast('Height saved');
    };
  }

  /* ---------- guided: measure everything, one step at a time ---------- */
  function openMeasure() {
    const D = doc(), on = partsOn();
    const steps = [{ k: 'intro' }].concat(D.height ? [] : [{ k: 'height' }], [{ k: 'w' }], on.map(p => ({ k: p.k, p })), [{ k: 'done' }]);
    const V = { d: todayKey(), w: null, h: null, m: {} };
    const ex = entries().find(e => e.d === V.d);
    if (ex) { V.w = ex.w || null; Object.assign(V.m, ex.m || {}); }
    let i = 0;
    openSheet(`<div id="ms"></div>`);
    const draw = () => {
      const st = steps[i], n = steps.length - 2, pos = i, box = $('#ms');
      const head = (t, sub) => `<h3>${t}<span class="grow"></span>${CLOSE}</h3>${sub ? `<p class="sub" style="margin:-6px 0 10px">${sub}</p>` : ''}<div class="nbar main" style="margin-bottom:14px"><i style="width:${Math.round(pos / (steps.length - 1) * 100)}%"></i></div>`;
      const nav = (next, skip) => `<div class="row" style="margin-top:14px;gap:8px">${i > 0 ? '<button class="btn ghost" data-sa="ms-back">‹ Back</button>' : ''}<span class="grow"></span>${skip ? '<button class="btn" data-sa="ms-skip">Skip</button>' : ''}<button class="btn primary" data-sa="ms-next">${next}</button></div>`;
      if (st.k === 'intro') {
        box.innerHTML = head('Measure now', 'Takes about 5 minutes. You can skip any of them.') + `<div class="tipbox"><b>Before you start</b>${howList(TIPS)}</div><p class="sub">You’ll need a soft tape measure and your scale. ${on.length} measurements: ${on.map(p => esc(p.t)).join(', ')}.</p>` + nav('Start');
      } else if (st.k === 'height') {
        box.innerHTML = head('Height', 'Step ' + pos + ' of ' + n + ' · only needed once') + `<div class="figwrap small">${svg('height')}</div>${howList(HOW_H)}<div class="field"><label for="ms-v">Height (cm)</label><input class="inp big" id="ms-v" type="number" inputmode="decimal" step="0.5" value="${V.h || ''}"></div>` + nav('Next', true);
      } else if (st.k === 'w') {
        box.innerHTML = head('Weight', 'Step ' + pos + ' of ' + n) + `<div class="figwrap small">${svg('weight')}</div>${howList(HOW_W)}<div class="field"><label for="ms-v">Weight (${wtU()})</label><input class="inp big" id="ms-v" type="number" inputmode="decimal" step="0.1" value="${V.w ? wtOut(V.w) : ''}"></div>${lastLine('w', fmtWt)}` + nav('Next', true);
      } else if (st.k === 'done') {
        const rowsH = [['Weight', V.w, 'w']].concat(on.map(p => [p.t, V.m[p.k], p.k])).filter(r => r[1]);
        box.innerHTML = head('All done', 'Check your numbers, then save.') + (rowsH.length ? `<div class="card">${rowsH.map(([t, v, k]) => { const prev = latest(k), d = prev && prev.d !== V.d ? v - prev.v : null; const big = d != null && Math.abs(d) / prev.v > 0.1; return `<div class="item"><div class="body"><div class="t">${esc(t)}</div><div class="m">${d != null ? (d < 0 ? '▼ ' : d > 0 ? '▲ ' : '') + (k === 'w' ? fmtWt(Math.abs(d)) : fmtLen(Math.abs(d))) + ' since ' + esc(shortDate(prev.d)) : 'first time'}${big ? ' · <b>big change — double-check</b>' : ''}</div></div><div class="kc">${esc(k === 'w' ? fmtWt(v) : fmtLen(v))}</div></div>`; }).join('')}</div>` : '<div class="card"><div class="empty">You skipped everything.</div></div>') +
          `<div class="field" style="margin-top:12px"><label for="ms-d">Date</label><input class="inp" id="ms-d" type="date" value="${V.d}" max="${todayKey()}"></div>` + nav('Save');
      } else {
        const p = st.p, v = V.m[p.k];
        box.innerHTML = head(esc(p.t), 'Step ' + pos + ' of ' + n) + (PK[p.k] ? `<div class="figwrap">${svg(p.k)}</div>` : '') + howList(p.how || ['Same place every time, tape level and snug.']) +
          `<div class="field"><label for="ms-v">${esc(p.t)} (${lenU()})</label><input class="inp big" id="ms-v" type="number" inputmode="decimal" step="0.1" value="${v ? lenOut(v) : ''}"></div>${lastLine(p.k, fmtLen)}` + nav(i === steps.length - 2 ? 'Finish' : 'Next', true);
      }
      const inp = $('#ms-v'); if (inp) inp.focus({ preventScroll: true });
      $('#sheetBox').scrollTop = 0;
    };
    const take = () => {
      const st = steps[i], inp = $('#ms-v'); if (!inp) return true;
      const v = num(inp.value);
      if (st.k === 'height') { if (v == null) return true; if (v < 100 || v > 230) { toast('Height in cm, for example 165.'); return false; } V.h = v; return true; }
      if (st.k === 'w') { if (v == null) { V.w = null; return true; } if (wtIn(v) < 25 || wtIn(v) > 300) { toast('Type your weight in ' + wtU() + '.'); return false; } V.w = round1(wtIn(v)); return true; }
      if (v == null) { delete V.m[st.k]; return true; }
      if (lenIn(v) < 5 || lenIn(v) > 250) { toast('Type the number on the tape in ' + lenU() + '.'); return false; }
      V.m[st.k] = round1(lenIn(v)); return true;
    };
    $('#sheetBox').onclick = e => {
      if (e.target.closest('[data-sa=close]')) return closeSheet();
      const a = e.target.closest('[data-sa]'); if (!a) return;
      if (a.dataset.sa === 'ms-back') { take(); i--; return draw(); }
      if (a.dataset.sa === 'ms-skip') { const st = steps[i]; if (st.k === 'w') V.w = null; else if (st.k !== 'height') delete V.m[st.k]; i++; return draw(); }
      if (a.dataset.sa === 'ms-next') {
        if (steps[i].k === 'done') {
          const d = $('#ms-d').value || todayKey();
          if (V.h) save({ height: round1(V.h) });
          const m = {}; for (const p of on) m[p.k] = V.m[p.k] != null ? V.m[p.k] : null;
          if (V.w || Object.values(m).some(x => x != null)) upsert(d, { w: V.w || undefined, m });
          closeSheet(); toast('Measurements saved ✓'); return;
        }
        if (!take()) return; i++; draw();
      }
    };
    $('#sheetBox').onkeydown = e => { if (e.key === 'Enter' && e.target.id === 'ms-v') { e.preventDefault(); const b = $('#sheetBox [data-sa=ms-next]'); if (b) b.click(); } };
    draw();
  }

  /* ---------- edit a day ---------- */
  function openEntry(id) {
    const e = entries().find(x => x.id === id); if (!e) return;
    const ks = [...new Set(doc().parts.concat(Object.keys(e.m || {})))];
    openSheet(`<h3>${esc(niceDay(e.d))}<span class="grow"></span>${CLOSE}</h3>
      <div class="grid2"><div class="field"><label for="be-d">Date</label><input class="inp" id="be-d" type="date" value="${e.d}" max="${todayKey()}"></div>
      <div class="field"><label for="be-w">Weight (${wtU()})</label><input class="inp" id="be-w" type="number" step="0.1" inputmode="decimal" value="${e.w ? wtOut(e.w) : ''}"></div></div>
      <div class="grid2">${ks.map(k => `<div class="field"><label for="be-${k}">${esc(nameOf(k))} (${lenU()})</label><input class="inp" id="be-${k}" data-k="${k}" type="number" step="0.1" inputmode="decimal" value="${e.m && e.m[k] ? lenOut(e.m[k]) : ''}"></div>`).join('')}</div>
      <div class="row" style="margin-top:8px"><button class="btn danger" data-sa="be-del">Delete</button><span class="grow"></span><button class="btn primary" data-sa="be-save">Save</button></div>`);
    $('#sheetBox').onclick = ev => {
      if (ev.target.closest('[data-sa=close]')) return closeSheet();
      const D = doc();
      if (ev.target.closest('[data-sa=be-del]')) { D.entries = Object.assign({}, D.entries, { [id]: null }); Docs.set('body', D); closeSheet(); toast('Deleted'); return; }
      if (!ev.target.closest('[data-sa=be-save]')) return;
      const w = num($('#be-w').value), m = {};
      for (const inp of $$('#sheetBox [data-k]')) { const v = num(inp.value); if (v) m[inp.dataset.k] = round1(lenIn(v)); }
      D.entries = Object.assign({}, D.entries, { [id]: { d: $('#be-d').value || e.d, w: w ? round1(wtIn(w)) : null, m } });
      Docs.set('body', D); closeSheet(); toast('Saved');
    };
  }
  function openChoose() {
    const D = doc(); let on = D.parts.slice(), custom = (D.custom || []).slice();
    openSheet(`<h3>Choose measurements<span class="grow"></span>${CLOSE}</h3>
      <div class="card" id="bc-list"></div>
      <div class="row" style="gap:8px;margin-top:10px"><input class="inp" id="bc-new" placeholder="Add your own, e.g. Knee" autocomplete="off"><button class="btn" data-sa="bc-add">Add</button></div>
      <button class="btn primary" style="width:100%;margin-top:12px" data-sa="bc-save">Save</button>`);
    const draw = () => { $('#bc-list').innerHTML = PARTS.concat(custom).map(p => `<div class="toggle" data-t="${p.k}"><span class="txt">${esc(p.t)}${PK[p.k] ? '' : '<small>your own · no picture</small>'}</span><button type="button" class="switch ${on.includes(p.k) ? 'on' : ''}" aria-label="${esc(p.t)}"></button></div>`).join(''); };
    draw();
    $('#sheetBox').onclick = e => {
      if (e.target.closest('[data-sa=close]')) return closeSheet();
      const t = e.target.closest('[data-t]');
      if (t) { const k = t.dataset.t; on = on.includes(k) ? on.filter(x => x !== k) : on.concat(k); return draw(); }
      if (e.target.closest('[data-sa=bc-add]')) { const v = ($('#bc-new').value || '').trim(); if (!v) return; const k = 'c' + uid(); custom.push({ k, t: v }); on.push(k); $('#bc-new').value = ''; return draw(); }
      if (e.target.closest('[data-sa=bc-save]')) {
        const order = PARTS.map(p => p.k).concat(custom.map(c => c.k));
        save({ parts: order.filter(k => on.includes(k)), custom }); closeSheet(); toast('Saved');
      }
    };
  }

  async function handle(a, el) {
    if (a === 'bd-part') { openPart(el.dataset.k); return true; }
    if (a === 'bd-weight') { openWeight(); return true; }
    if (a === 'bd-height') { openHeight(); return true; }
    if (a === 'bd-measure') { openMeasure(); return true; }
    if (a === 'bd-entry') { openEntry(el.dataset.id); return true; }
    if (a === 'bd-choose') { openChoose(); return true; }
    if (a === 'bd-unit') { const [k, v] = el.dataset.u.split(':'); save({ units: Object.assign({}, U(), { [k]: v }) }); return true; }
    if (a === 'bd-remind') { Routine.openItem(null, { k: 'weigh', t: '⚖️ Weigh in & measure', note: 'Morning, after the toilet, before eating. Then open Food → Body → Measure now.', at: '07:00', days: [6] }); return true; }
    return false;
  }
  return { html, handle, openMeasure, svg, PARTS, doc, latest };
})();
