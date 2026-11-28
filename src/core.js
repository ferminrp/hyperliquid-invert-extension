// Estado compartido, persistencia y helpers numéricos.
// Corre en el MAIN world a document_start (antes que los scripts de Hyperliquid).
(() => {
  if (window.__HLI) return;

  const KEY = 'hl-invert:v1';
  const DEFAULT_PARTS = { chart: true, book: true, trades: true, header: true };
  const listeners = new Set();
  let nativeTitle = '';

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) || '{}');
      return { pairs: s.pairs || {}, parts: { ...DEFAULT_PARTS, ...(s.parts || {}) } };
    } catch {
      return { pairs: {}, parts: { ...DEFAULT_PARTS } };
    }
  }

  const state = load();

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage bloqueado */ }
  }

  function emit() {
    for (const fn of listeners) { try { fn(); } catch (e) { console.error('[HLI]', e); } }
  }

  // Par actual a partir de la URL (/trade/WARS/USDC, /trade/BTC). Fallback: título nativo.
  function currentPair() {
    let base, quote;
    const m = location.pathname.match(/^\/trade\/([^?#]+)/);
    if (m) {
      const parts = decodeURIComponent(m[1]).split('/').filter(Boolean);
      [base, quote] = parts;
    } else if (location.pathname === '/trade' || location.pathname === '/') {
      const seg = (nativeTitle.split('|')[1] || '').trim();
      if (seg) [base, quote] = seg.split('/');
    }
    if (!base) return null;
    quote = quote || 'USD';
    return { base, quote, key: `${base}/${quote}` };
  }

  function pairOn() {
    const p = currentPair();
    return !!(p && state.pairs[p.key]);
  }

  function isOn(part) {
    return pairOn() && !!state.parts[part];
  }

  function setPair(key, value) {
    if (value) state.pairs[key] = true; else delete state.pairs[key];
    save(); emit();
  }

  function setPart(part, value) {
    state.parts[part] = !!value;
    save(); emit();
  }

  // Sincroniza entre pestañas.
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY) return;
    const s = load();
    state.pairs = s.pairs; state.parts = s.parts;
    emit();
  });

  // Detecta navegación SPA.
  for (const fn of ['pushState', 'replaceState']) {
    const orig = history[fn];
    history[fn] = function (...args) {
      const r = orig.apply(this, args);
      queueMicrotask(emit);
      return r;
    };
  }
  window.addEventListener('popstate', emit);

  // ---- Helpers numéricos ----
  function decimalsFor(x, sig = 6) {
    const a = Math.abs(x);
    if (!a || !isFinite(a)) return 2;
    const intDigits = Math.floor(Math.log10(a)) + 1;
    return Math.min(10, Math.max(0, sig - intDigits));
  }
  function fmtNum(x, dec) {
    return x.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  }
  function fmtPrice(x) {
    return isFinite(x) ? fmtNum(x, decimalsFor(x)) : '—';
  }
  function fmtSize(x) {
    if (!isFinite(x)) return '—';
    return fmtNum(x, Math.abs(x) >= 1 ? 2 : decimalsFor(x, 4));
  }
  function parseNum(s) {
    if (s == null) return NaN;
    s = String(s).replace(/[,\s$]/g, '').replace(/^\+/, '');
    const m = s.match(/^(-?\d*\.?\d+(?:e-?\d+)?)([KMB])?/i);
    if (!m) return NaN;
    const v = parseFloat(m[1]);
    const k = { K: 1e3, M: 1e6, B: 1e9 }[(m[2] || '').toUpperCase()];
    return k ? v * k : v;
  }

  window.__HLI = {
    state, save, currentPair, pairOn, isOn, setPair, setPart,
    on: (fn) => listeners.add(fn),
    emit,
    setNativeTitle: (t) => { nativeTitle = t; },
    fmt: { decimalsFor, fmtNum, fmtPrice, fmtSize, parseNum },
  };
})();
