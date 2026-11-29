// Intercepta TradingView.widget para invertir las velas que entrega el datafeed de Hyperliquid.
// Debe correr antes que charting_library.js (document_start, MAIN world).
(() => {
  const H = window.__HLI;
  if (!H || H.chartHooked) return;
  H.chartHooked = true;

  const widgets = new Set();
  const resetCallbacks = new Map();
  // symbolInfo entregados a TradingView → nombres originales, para renombrarlos al togglear.
  const resolvedSymbols = new Map();
  const chartOn = () => H.isOn('chart');

  // USDC/WARS: o'=1/o, c'=1/c, h'=1/l, l'=1/h. El volumen pasa de WARS a USDC (≈ v * precio medio).
  function invBar(b) {
    if (!b || !b.open) return b;
    return {
      ...b,
      open: 1 / b.open,
      close: 1 / b.close,
      high: 1 / b.low,
      low: 1 / b.high,
      volume: b.volume != null ? b.volume * (b.open + b.close) / 2 : b.volume,
    };
  }

  function swapName(name) {
    const p = H.currentPair();
    if (!p || typeof name !== 'string') return name;
    return name.split(`${p.base}/${p.quote}`).join(`${p.quote}/${p.base}`);
  }

  // TradingView no vuelve a llamar a resolveSymbol tras resetData(): mutamos el objeto que ya tiene.
  function applySymbolNames(si) {
    const o = resolvedSymbols.get(si);
    if (!o) return;
    const on = chartOn();
    si.name = on ? swapName(o.name) : o.name;
    si.description = on ? swapName(o.description) : o.description;
  }

  function wrapDatafeed(df) {
    const resolve = df.resolveSymbol.bind(df);
    df.resolveSymbol = (name, onResolve, onError, ext) =>
      resolve(name, (orig) => {
        const si = { ...orig };
        resolvedSymbols.set(si, { name: orig.name, description: orig.description });
        applySymbolNames(si);
        onResolve(si);
      }, onError, ext);

    const getBars = df.getBars.bind(df);
    df.getBars = (si, res, period, onResult, onError) =>
      getBars(si, res, period, (bars, meta) => {
        onResult(chartOn() && Array.isArray(bars) ? bars.map(invBar) : bars, meta);
      }, onError);

    // TradingView sólo vuelve a pedir velas tras resetData() si antes se llamó a onResetCacheNeeded.
    const subscribe = df.subscribeBars.bind(df);
    df.subscribeBars = (si, res, onTick, uid, onReset) => {
      if (typeof onReset === 'function') resetCallbacks.set(uid, onReset);
      return subscribe(si, res, (bar) => onTick(chartOn() ? invBar(bar) : bar), uid, onReset);
    };
    if (typeof df.unsubscribeBars === 'function') {
      const unsubscribe = df.unsubscribeBars.bind(df);
      df.unsubscribeBars = (uid) => { resetCallbacks.delete(uid); return unsubscribe(uid); };
    }
  }

  function wrapFormatters(opts) {
    opts.custom_formatters = opts.custom_formatters || {};
    const origFactory = opts.custom_formatters.priceFormatterFactory;
    opts.custom_formatters.priceFormatterFactory = (symbolInfo, minTick) => {
      const base = origFactory ? origFactory(symbolInfo, minTick) : null;
      const f = Object.create(base || null);
      f.format = (price, o) => {
        if (chartOn()) return H.fmt.fmtPrice(price);
        return base ? base.format(price, o) : String(price);
      };
      return f;
    };
  }

  // Líneas de órdenes/posiciones/ejecuciones: el precio que manda HL está en la cotización original.
  function wrapChartApi(chart) {
    if (!chart || chart.__hli) return chart;
    chart.__hli = true;
    for (const m of ['createOrderLine', 'createPositionLine', 'createExecutionShape']) {
      if (typeof chart[m] !== 'function') continue;
      const orig = chart[m].bind(chart);
      chart[m] = (...args) => {
        const adapter = orig(...args);
        if (adapter && typeof adapter.setPrice === 'function') {
          const setPrice = adapter.setPrice.bind(adapter);
          adapter.setPrice = (p) => setPrice(chartOn() && p ? 1 / p : p);
        }
        return adapter;
      };
    }
    return chart;
  }

  function wrapWidgetClass(Orig) {
    if (Orig.__hli) return Orig;
    const Wrapped = function (opts) {
      try {
        if (opts && opts.datafeed) wrapDatafeed(opts.datafeed);
        if (opts) wrapFormatters(opts);
      } catch (e) { console.error('[HLI] no se pudo envolver el datafeed', e); }
      const w = new Orig(opts);
      for (const m of ['activeChart', 'chart']) {
        if (typeof w[m] === 'function') {
          const orig = w[m].bind(w);
          w[m] = (...a) => wrapChartApi(orig(...a));
        }
      }
      widgets.add(w);
      H.markChartState && H.markChartState();
      return w;
    };
    Wrapped.prototype = Orig.prototype;
    Wrapped.__hli = true;
    return Wrapped;
  }

  // charting_library.js hace `globalThis.TradingView = {}` y después `e.widget = ...`.
  let tv = window.TradingView;
  function trapWidget(obj) {
    if (!obj || typeof obj !== 'object') return;
    let current = obj.widget ? wrapWidgetClass(obj.widget) : undefined;
    Object.defineProperty(obj, 'widget', {
      configurable: true,
      enumerable: true,
      get: () => current,
      set: (v) => { current = typeof v === 'function' ? wrapWidgetClass(v) : v; },
    });
  }
  if (tv) trapWidget(tv);
  Object.defineProperty(window, 'TradingView', {
    configurable: true,
    get: () => tv,
    set: (v) => { tv = v; trapWidget(v); },
  });

  // Recarga datos del gráfico cuando cambia el estado efectivo.
  let last = null;
  function refresh() {
    const now = chartOn();
    if (last === null) { last = now; return; }
    if (now === last) return;
    last = now;
    for (const w of widgets) {
      try {
        w.onChartReady(() => {
          const chart = w.activeChart();
          for (const si of resolvedSymbols.keys()) applySymbolNames(si);
          for (const cb of resetCallbacks.values()) { try { cb(); } catch { /* noop */ } }
          chart.resetData();
        });
      } catch (e) { console.error('[HLI] refresh chart', e); }
    }
  }
  H.on(refresh);
  H.markChartState = () => { last = chartOn(); };
})();
