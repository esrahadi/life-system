/* Routine Reminder — product barcode reader (EAN-13, UPC-A, EAN-8) for food scanning.
   Uses the browser's own BarcodeDetector where there is one, otherwise reads camera frames itself. */
'use strict';

const Barcode = (() => {
  // widths (space, bar, space, bar) of the left-hand "L" digits; right-hand digits use the same widths starting with a bar
  const L = ['3211', '2221', '2122', '1411', '1132', '1231', '1114', '1312', '1213', '3112'].map(s => s.split('').map(Number));
  const G = L.map(p => p.slice().reverse());
  const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];

  function bestDigit(runs, i, sets) {
    const w = runs.slice(i, i + 4), sum = w[0] + w[1] + w[2] + w[3], u = sum / 7;
    let best = null;
    for (const [name, set] of sets) for (let d = 0; d < 10; d++) {
      const p = set[d];
      let err = 0; for (let k = 0; k < 4; k++) err += Math.abs(w[k] / u - p[k]);
      if (!best || err < best.err) best = { d, name, err };
    }
    return best && best.err < 1.75 ? best : null;
  }
  const guardOK = (runs, i, n, u) => { for (let k = 0; k < n; k++) { const r = runs[i + k] / u; if (r < 0.45 || r > 1.75) return false; } return true; };
  const checkEAN = digits => { const n = digits.length; let s = 0; for (let i = 0; i < n - 1; i++) s += digits[i] * ((n - 1 - i) % 2 === 1 ? 3 : 1); return (10 - s % 10) % 10 === digits[n - 1]; };

  // runs: run lengths starting with a bar (dark). Returns code string or null.
  function decodeRuns(runs, start) {
    // EAN-13 / UPC-A: 3 guard + 6×4 + 5 centre + 6×4 + 3 guard = 59 runs
    if (start + 59 <= runs.length) {
      let tot = 0; for (let k = 0; k < 59; k++) tot += runs[start + k];
      const u = tot / 95;
      const quiet = start === 0 || runs[start - 1] > u * 3;
      if (quiet && guardOK(runs, start, 3, u) && guardOK(runs, start + 27, 5, u) && guardOK(runs, start + 56, 3, u)) {
        const left = [], par = [];
        let ok = true;
        for (let k = 0; k < 6 && ok; k++) { const b = bestDigit(runs, start + 3 + k * 4, [['L', L], ['G', G]]); if (!b) ok = false; else { left.push(b.d); par.push(b.name); } }
        const right = [];
        for (let k = 0; k < 6 && ok; k++) { const b = bestDigit(runs, start + 32 + k * 4, [['R', L]]); if (!b) ok = false; else right.push(b.d); }
        if (ok) {
          const first = PARITY.indexOf(par.join(''));
          if (first >= 0) { const digits = [first].concat(left, right); if (checkEAN(digits)) return digits.join(''); }
        }
      }
    }
    // EAN-8: 3 + 4×4 + 5 + 4×4 + 3 = 43 runs
    if (start + 43 <= runs.length) {
      let tot = 0; for (let k = 0; k < 43; k++) tot += runs[start + k];
      const u = tot / 67;
      const quiet = start === 0 || runs[start - 1] > u * 3;
      if (quiet && guardOK(runs, start, 3, u) && guardOK(runs, start + 19, 5, u) && guardOK(runs, start + 40, 3, u)) {
        const digits = []; let ok = true;
        for (let k = 0; k < 4 && ok; k++) { const b = bestDigit(runs, start + 3 + k * 4, [['L', L]]); if (!b) ok = false; else digits.push(b.d); }
        for (let k = 0; k < 4 && ok; k++) { const b = bestDigit(runs, start + 24 + k * 4, [['R', L]]); if (!b) ok = false; else digits.push(b.d); }
        if (ok && checkEAN(digits)) return digits.join('');
      }
    }
    return null;
  }
  // run lengths at sub-pixel precision: where the signal crosses the threshold, interpolate the edge
  function runsAt(sm, thr) {
    const n = sm.length, pos = [0];
    let dark = sm[0] < thr[0];
    const firstDark = dark;
    for (let i = 1; i < n; i++) {
      const d = sm[i] < thr[i];
      if (d !== dark) {
        const a = sm[i - 1] - thr[i - 1], b = sm[i] - thr[i], t = a / (a - b);
        pos.push(i - 1 + (isFinite(t) ? Math.min(1, Math.max(0, t)) : 0.5));
        dark = d;
      }
    }
    pos.push(n);
    let runs = [];
    for (let k = 1; k < pos.length; k++) runs.push(pos[k] - pos[k - 1]);
    // a sliver under ~half a pixel is noise: fold it and its neighbour into the run before
    let fd = firstDark;
    for (let i = 0; i < runs.length; i++) {
      if (runs[i] >= 0.5 || runs.length < 3) continue;
      if (i === 0) { runs[1] += runs[0]; runs.splice(0, 1); fd = !fd; i = -1; continue; }
      if (i === runs.length - 1) { runs[i - 1] += runs[i]; runs.splice(i, 1); break; }
      runs[i - 1] += runs[i] + runs[i + 1]; runs.splice(i, 2); i -= 2;
    }
    return { runs, firstDark: fd };
  }
  function scanRuns(runs, firstDark) {
    for (let s = firstDark ? 0 : 1; s < runs.length - 42; s += 2) { const code = decodeRuns(runs, s); if (code) return code; }
    return null;
  }
  function scanSignal(sm, thr) {
    const fwd = runsAt(sm, thr);
    let code = scanRuns(fwd.runs, fwd.firstDark); if (code) return code;
    // upside down: read the same runs backwards
    const rev = fwd.runs.slice().reverse(), lastDark = (fwd.runs.length % 2 === 1) ? fwd.firstDark : !fwd.firstDark;
    return scanRuns(rev, lastDark);
  }
  // row: grey values 0..255
  function decodeRow(row) {
    const n = row.length;
    const sm = new Float32Array(n);
    for (let i = 0; i < n; i++) sm[i] = (row[Math.max(0, i - 1)] + 2 * row[i] + row[Math.min(n - 1, i + 1)]) / 4;
    let mn = 255, mx = 0; for (let i = 0; i < n; i++) { if (sm[i] < mn) mn = sm[i]; if (sm[i] > mx) mx = sm[i]; }
    if (mx - mn < 30) return null;
    const thr = new Float32Array(n);
    // 1) a few global thresholds
    for (const f of [0.5, 0.42, 0.58]) {
      thr.fill(mn + (mx - mn) * f);
      const code = scanSignal(sm, thr); if (code) return code;
    }
    // 2) local threshold (middle of the nearby darkest and lightest) for uneven light; flat areas count as light
    for (const div of [12, 7, 20]) {
      const win = Math.max(6, Math.round(n / div));
      for (let i = 0; i < n; i++) {
        let lo = 255, hi = 0;
        for (let j = Math.max(0, i - win), e = Math.min(n - 1, i + win); j <= e; j++) { const v = sm[j]; if (v < lo) lo = v; if (v > hi) hi = v; }
        thr[i] = hi - lo > (mx - mn) * 0.25 ? (lo + hi) / 2 : lo - 1;
      }
      const code = scanSignal(sm, thr); if (code) return code;
    }
    return null;
  }
  // grey: Uint8 array of width*height. Tries rows across the middle of the picture (each averaged with its neighbours).
  function decodeGrey(grey, width, height, rowsToTry) {
    const N = rowsToTry || 24, found = {}, row = new Float32Array(width);
    for (let k = 0; k < N; k++) {
      const y = Math.round(height * (0.2 + 0.6 * (k + 0.5) / N));
      for (const span of [2, 0]) {
        row.fill(0); let cnt = 0;
        for (let yy = Math.max(0, y - span); yy <= Math.min(height - 1, y + span); yy++, cnt++) { const o = yy * width; for (let x = 0; x < width; x++) row[x] += grey[o + x]; }
        for (let x = 0; x < width; x++) row[x] /= cnt;
        const c = decodeRow(row);
        if (c) { found[c] = (found[c] || 0) + 1; if (found[c] >= 2) return c; break; }
      }
    }
    const best = Object.entries(found).sort((a, b) => b[1] - a[1])[0];
    return best ? best[0] : null;
  }
  function greyFromImageData(d) {
    const g = new Uint8Array(d.width * d.height), p = d.data;
    for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = (p[j] * 77 + p[j + 1] * 150 + p[j + 2] * 29) >> 8;
    return g;
  }

  /* ---------- camera scanner ---------- */
  let stream = null, stop = false;
  async function scan(onCode, onStatus) {
    stop = false;
    const video = document.getElementById('bc-video');
    const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d', { willReadFrequently: true });
    let detector = null;
    try {
      if ('BarcodeDetector' in window) {
        const f = await window.BarcodeDetector.getSupportedFormats();
        const want = ['ean_13', 'ean_8', 'upc_a', 'upc_e'].filter(x => f.includes(x));
        if (want.length) detector = new window.BarcodeDetector({ formats: want });
      }
    } catch (_) { detector = null; }
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    video.srcObject = stream; video.setAttribute('playsinline', ''); video.muted = true;
    await video.play();
    onStatus && onStatus('Point the camera at the barcode');
    let last = null;
    const tick = async () => {
      if (stop) return;
      if (video.readyState >= 2 && video.videoWidth) {
        try {
          let code = null;
          if (detector) { const r = await detector.detect(video); if (r && r[0]) code = r[0].rawValue; }
          else {
            // the middle band of the picture, where the guide box is
            const vw = video.videoWidth, vh = video.videoHeight, cw = Math.round(vw * 0.9), ch = Math.round(vh * 0.4);
            canvas.width = cw; canvas.height = ch;
            ctx.drawImage(video, (vw - cw) / 2, (vh - ch) / 2, cw, ch, 0, 0, cw, ch);
            code = decodeGrey(greyFromImageData(ctx.getImageData(0, 0, cw, ch)), cw, ch, 20);
          }
          if (code) { if (/^\d{12}$/.test(code)) code = '0' + code; if (code === last || detector) { close(); return onCode(code); } last = code; }
        } catch (_) { }
      }
      setTimeout(tick, detector ? 120 : 90);
    };
    tick();
  }
  function close() { stop = true; if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; } }
  const valid = code => /^\d{8}$|^\d{12,14}$/.test(code) && (code.length === 12 ? checkEAN(('0' + code).split('').map(Number)) : checkEAN(code.split('').map(Number)));
  return { decodeRow, decodeGrey, scan, close, valid };
})();
if (typeof module !== 'undefined') module.exports = Barcode;
