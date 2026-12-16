/* Sched — recurrence rules for reminders. Shared by the app and the server (keep both copies identical).
   rule = { kind: 'none'|'minutes'|'hours'|'days'|'weekly'|'monthly', every: n, at: 'HH:MM',
            days: [0..6] (0 = Sunday), ws: 'HH:MM', we: 'HH:MM' (active hours), dom: 1..31, tz: 'Asia/Bahrain',
            cycle: { on: 10, off: 5, start: 'YYYY-MM-DD' } (with kind 'days': take for `on` days, pause `off` days, repeat) } */
const Sched = (() => {
  const MIN = 60000, HOUR = 3600000, DAY = 86400000;
  const WD = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const fmts = {};
  function fmt(tz) {
    return fmts[tz] || (fmts[tz] = new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', weekday: 'short'
    }));
  }
  function parts(t, tz) {
    const o = {};
    for (const p of fmt(tz).formatToParts(new Date(t))) o[p.type] = p.value;
    let h = +o.hour; if (h === 24) h = 0;
    return { y: +o.year, m: +o.month, d: +o.day, h, mi: +o.minute, wd: WD[o.weekday] };
  }
  function offset(t, tz) {
    const p = parts(t, tz);
    return Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi) - Math.floor(t / MIN) * MIN;
  }
  // local wall-clock time in tz -> UTC ms (month 1-12; day may overflow, e.g. d+1)
  function zoned(y, m, d, h, mi, tz) {
    const guess = Date.UTC(y, m - 1, d, h, mi);
    const t1 = guess - offset(guess, tz);
    return guess - offset(t1, tz);
  }
  const hm = s => {
    if (s == null || s === '') return null;
    const [h, m] = String(s).split(':').map(Number);
    return isNaN(h) ? null : h * 60 + (m || 0);
  };
  const isInterval = r => r.kind === 'minutes' || r.kind === 'hours';
  // on/off cycles: which day of the cycle a local date is (null before it starts)
  const dayNum = (y, m, d) => Math.round(Date.UTC(y, m - 1, d) / DAY);
  function cyclePos(r, y, m, d) {
    const c = r.cycle; if (!c || !c.start) return null;
    const [sy, sm, sd] = String(c.start).split('-').map(Number);
    const diff = dayNum(y, m, d) - dayNum(sy, sm, sd);
    if (diff < 0) return null;
    const on = Math.max(1, c.on | 0), off = Math.max(0, c.off | 0);
    const pos = diff % (on + off);
    return { pos, on, off, taking: pos < on };
  }
  const cycleDay = (r, t) => { if (!r.cycle) return true; const p = parts(t, r.tz || 'UTC'), c = cyclePos(r, p.y, p.m, p.d); return !!(c && c.taking); };
  function allowed(t, r) {
    const tz = r.tz || 'UTC';
    const p = parts(t, tz);
    if (isInterval(r) && r.days && r.days.length && !r.days.includes(p.wd)) return false;
    const ws = hm(r.ws), we = hm(r.we);
    if (isInterval(r) && ws != null && we != null && ws !== we) {
      const cur = p.h * 60 + p.mi;
      if (ws < we) { if (cur < ws || cur > we) return false; }
      else if (cur < ws && cur > we) return false; // window crosses midnight
    }
    return true;
  }
  // first allowed moment >= t (start of the active window on an allowed day)
  function nextAllowed(t, r) {
    if (allowed(t, r)) return t;
    const tz = r.tz || 'UTC';
    const p = parts(t, tz);
    const ws = hm(r.ws), we = hm(r.we);
    const s = (ws != null && we != null) ? ws : 0;
    for (let i = 0; i < 9; i++) {
      const c = zoned(p.y, p.m, p.d + i, Math.floor(s / 60), s % 60, tz);
      if (c >= t && allowed(c, r)) return c;
    }
    return t + 7 * DAY;
  }
  function atParts(r, ref) {
    const a = hm(r.at);
    if (a != null) return [Math.floor(a / 60), a % 60];
    const p = parts(ref, r.tz || 'UTC');
    return [p.h, p.mi];
  }
  // next occurrence strictly after `prev` and after `now`; null when the reminder doesn't repeat
  function next(r, prev, now) {
    now = now == null ? Date.now() : now;
    const tz = r.tz || 'UTC';
    const kind = r.kind || 'none';
    if (kind === 'none') return null;
    if (isInterval(r)) {
      const step = Math.max(1, r.every | 0 || 1) * (kind === 'minutes' ? MIN : HOUR);
      let t = prev + step;
      if (t <= now) t += Math.ceil((now - t + 1) / step) * step;
      return nextAllowed(t, r);
    }
    const [ah, am] = atParts(r, prev);
    const p = parts(prev, tz);
    if (kind === 'days') {
      const every = r.cycle ? 1 : Math.max(1, r.every | 0 || 1);
      for (let k = 1; k < 4000; k++) {
        const c = zoned(p.y, p.m, p.d + k * every, ah, am, tz);
        if (c > now && c > prev && cycleDay(r, c)) return c;
      }
      return null;
    }
    if (kind === 'weekly') {
      const days = (r.days && r.days.length) ? r.days : [p.wd];
      for (let k = 1; k < 3000; k++) {
        const c = zoned(p.y, p.m, p.d + k, ah, am, tz);
        if (c > now && c > prev && days.includes(parts(c, tz).wd)) return c;
      }
      return null;
    }
    if (kind === 'monthly') {
      const dom = r.dom || p.d;
      for (let k = 1; k < 600; k++) {
        const mm = p.m - 1 + k, y = p.y + Math.floor(mm / 12), m = (mm % 12) + 1;
        const dim = new Date(Date.UTC(y, m, 0)).getUTCDate();
        const c = zoned(y, m, Math.min(dom, dim), ah, am, tz);
        if (c > now && c > prev) return c;
      }
      return null;
    }
    return null;
  }
  // first occurrence for a new repeating reminder (start = optional earliest moment)
  function first(r, now, start) {
    now = now == null ? Date.now() : now;
    const tz = r.tz || 'UTC';
    if (isInterval(r)) {
      const step = Math.max(1, r.every | 0 || 1) * (r.kind === 'minutes' ? MIN : HOUR);
      const t = start && start > now ? start : now + step;
      return nextAllowed(t, r);
    }
    const base = start && start > now ? start : now;
    const p = parts(base, tz);
    const [ah, am] = atParts(r, base);
    if (r.kind === 'monthly') {
      const dom = r.dom || p.d;
      const dim = new Date(Date.UTC(p.y, p.m, 0)).getUTCDate();
      const c = zoned(p.y, p.m, Math.min(dom, dim), ah, am, tz);
      if (c > now && (!start || c >= start)) return c;
      return next(Object.assign({}, r, { dom }), c, now);
    }
    const today = zoned(p.y, p.m, p.d, ah, am, tz);
    if (today > now && (!start || today >= start)) {
      const wd = parts(today, tz).wd;
      if (r.kind === 'days' && cycleDay(r, today)) return today;
      if (r.kind === 'weekly' && (!(r.days && r.days.length) || r.days.includes(wd))) return today;
      if (r.kind === 'monthly' && (!r.dom || r.dom === p.d)) return today;
    }
    return next(r, today, Math.max(now, (start || 0) - 1));
  }
  const DN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  function t12(s) {
    const v = hm(s); if (v == null) return '';
    const h = Math.floor(v / 60), m = v % 60, ap = h < 12 ? 'AM' : 'PM', hh = h % 12 || 12;
    return hh + ':' + String(m).padStart(2, '0') + ' ' + ap;
  }
  function daysText(days) {
    if (!days || !days.length || days.length === 7) return '';
    const s = [...days].sort((a, b) => a - b).join(',');
    if (s === '0,1,2,3,4') return 'Sun–Thu';
    if (s === '1,2,3,4,5') return 'Mon–Fri';
    if (s === '5,6') return 'Fri & Sat';
    if (s === '0,6') return 'Sat & Sun';
    return [...days].sort((a, b) => a - b).map(d => DN[d]).join(', ');
  }
  function ordinal(n) { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
  function describe(r) {
    if (!r || !r.kind || r.kind === 'none') return 'Once';
    const n = Math.max(1, r.every | 0 || 1);
    const win = (r.ws && r.we && r.ws !== r.we) ? ' · ' + t12(r.ws) + '–' + t12(r.we) : '';
    const dd = daysText(r.days);
    if (r.kind === 'minutes') return (n === 1 ? 'Every minute' : 'Every ' + n + ' min') + win + (dd ? ' · ' + dd : '');
    if (r.kind === 'hours') return (n === 1 ? 'Every hour' : 'Every ' + n + ' hours') + win + (dd ? ' · ' + dd : '');
    if (r.kind === 'days' && r.cycle) return (r.cycle.on | 0) + ' days on, ' + (r.cycle.off | 0) + ' days off at ' + t12(r.at);
    if (r.kind === 'days') return (n === 1 ? 'Daily' : 'Every ' + n + ' days') + ' at ' + t12(r.at);
    if (r.kind === 'weekly') return (dd ? 'Every ' + dd : 'Weekly') + ' at ' + t12(r.at);
    if (r.kind === 'monthly') return 'Monthly on the ' + ordinal(r.dom || 1) + ' at ' + t12(r.at);
    return '';
  }
  return { parts, zoned, next, first, allowed, describe, t12, hm, cyclePos, MIN, HOUR, DAY };
})();
if (typeof module !== 'undefined') module.exports = Sched;
