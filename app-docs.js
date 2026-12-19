/* Routine Reminder — small synced documents (food log, recipes, routine lists …) kept in life_docs.
   Each document is cached on the device, so the app works offline; changes are saved in the background.
   Documents that collect entries (like the food log) are saved as merges, so the phone and laptop don't overwrite each other. */
'use strict';

const Docs = (() => {
  const mem = {}, dirty = new Map(), subs = new Set();
  const lk = p => 'ls-doc-' + p;
  const clone = v => v === undefined ? undefined : JSON.parse(JSON.stringify(v));
  const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
  const merge = (a, b) => { if (!isObj(a) || !isObj(b)) return clone(b); const o = Object.assign({}, a); for (const k of Object.keys(b)) { if (b[k] === undefined) continue; o[k] = k in a ? merge(a[k], b[k]) : clone(b[k]); } return o; };
  function readLocal(p) { try { const v = localStorage.getItem(lk(p)); return v ? JSON.parse(v) : undefined; } catch (_) { return undefined; } }
  function writeLocal(p) { try { localStorage.setItem(lk(p), JSON.stringify(mem[p])); } catch (_) { } }
  function get(p, def) {
    if (!(p in mem)) { const v = readLocal(p); if (v !== undefined) mem[p] = v; }
    return p in mem && mem[p] != null ? mem[p] : def;
  }
  const emit = p => subs.forEach(f => { try { f(p); } catch (_) { } });
  // replace the whole document
  function set(p, data) { mem[p] = data; writeLocal(p); queue(p, { mode: 'set' }); emit(p); }
  // merge a patch into the document (null values mean "deleted")
  function patch(p, part) {
    mem[p] = merge(get(p, {}), part); writeLocal(p);
    const d = dirty.get(p);
    if (d && d.mode === 'set') { /* a full save is already queued */ } else dirty.set(p, { mode: 'merge', part: d ? merge(d.part, part) : clone(part) });
    schedule(); emit(p);
  }
  function queue(p, how) { dirty.set(p, how); schedule(); }
  let timer = null, saving = false;
  function schedule() { clearTimeout(timer); timer = setTimeout(flush, 700); }
  async function flush() {
    if (saving || !dirty.size || typeof sb === 'undefined' || !USER) return;
    saving = true;
    try {
      for (const [p, how] of [...dirty.entries()]) {
        const r = how.mode === 'set' ? await sb.rpc('life_set_doc', { p_path: p, p_data: mem[p] }) : await sb.rpc('life_merge_doc', { p_path: p, p_data: how.part });
        if (r && r.error) throw r.error;
        if (dirty.get(p) === how) dirty.delete(p);
      }
    } catch (_) { setTimeout(schedule, 15000); } finally { saving = false; if (dirty.size) schedule(); }
  }
  // fetch fresh copies; a pending local change wins over the server copy until it's saved
  async function load(paths) {
    try {
      const { data, error } = await sb.from('life_docs').select('path,data').in('path', paths);
      if (error || !data) return false;
      for (const d of data) {
        const pend = dirty.get(d.path);
        mem[d.path] = pend && pend.mode === 'set' ? mem[d.path] : pend ? merge(d.data, pend.part) : d.data;
        writeLocal(d.path); emit(d.path);
      }
      return true;
    } catch (_) { return false; }
  }
  window.addEventListener('online', () => schedule());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
  return { get, set, patch, load, flush, on: f => subs.add(f), pending: () => dirty.size };
})();
