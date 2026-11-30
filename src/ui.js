// Reescritura de la interfaz de Hyperliquid: toggles en Settings, header, título, order book y trades.
// No modifica los nodos de texto de React: oculta el texto original (font-size: 0) y muestra
// el valor invertido con ::after { content: attr(data-hli-t) }. Así React puede seguir
// actualizando el DOM y nosotros recalculamos desde el valor original en cada cambio.
(() => {
  const H = window.__HLI;
  if (!H || H.uiLoaded) return;
  H.uiLoaded = true;
  const { fmtPrice, fmtSize, fmtNum, decimalsFor, parseNum } = H.fmt;

  const CSS = `
    [data-hli-t] { font-size: 0 !important; letter-spacing: 0 !important; }
    [data-hli-t]::after { content: attr(data-hli-t); font-size: var(--hli-fs, 12px); }
    [data-hli-c="green"]::after { color: var(--color-accent-green); }
    [data-hli-c="red"]::after { color: var(--color-accent-red); }
    [data-hli-hidden] { display: none !important; }
    [data-hli-bar="green"] { background-color: var(--color-accent-green) !important; }
    [data-hli-bar="red"] { background-color: var(--color-accent-red) !important; }
    [data-hli-w] { width: var(--hli-w) !important; left: var(--hli-l, auto) !important; }
    [data-hli-ord] { order: var(--hli-ord) !important; }
    [data-hli-mirror] { transform: scaleX(-1); }
    [data-hli-unmirror]::after { display: inline-block; transform: scaleX(-1); }
    [data-hli-settings] .hli-sw { position: relative; width: 30px; height: 16px; border-radius: 16px; cursor: pointer; flex-shrink: 0; transition: background-color .15s; }
    [data-hli-settings] .hli-sw > div { position: absolute; top: 2px; width: 12px; height: 12px; border-radius: 50%; transition: left .15s; }
    [data-hli-settings] .hli-sw[aria-checked="true"] { background: rgb(80,210,193); }
    [data-hli-settings] .hli-sw[aria-checked="true"] > div { left: 15px; background: rgb(4,6,12); }
    [data-hli-settings] .hli-sw[aria-checked="false"] { background: rgb(38,47,51); }
    [data-hli-settings] .hli-sw[aria-checked="false"] > div { left: 1px; background: rgb(246,254,253); }
    [data-hli-settings] .hli-disabled { opacity: .45; pointer-events: none; }
    [data-hli-own] .hli-row { position: relative; }
    [data-hli-own] .hli-grid { position: relative; display: grid; grid-template-columns: 20% 40% 40%; cursor: pointer; }
    [data-hli-own] .hli-bar { position: absolute; opacity: .15; height: 23px; z-index: 1; }
    [data-hli-own] .hli-cell { z-index: 3; }
    [data-hli-own] .hli-cell > div { line-height: 23px; }
    [data-hli-own] .hli-num { color: var(--color-text-secondary); text-align: right; }
    [data-hli-own] .hli-spread { height: 23px; background: var(--color-bg-elevated-high); display: flex; gap: 32px; justify-content: center; align-items: center; }
    [data-hli-own] .hli-spread > div { color: var(--color-text-primary); line-height: 23px; }
  `;

  // ---------- Reescritura de texto ----------
  const touched = new Set();

  function setText(el, text, color) {
    if (!el) return;
    color = color || '';
    if (el.getAttribute('data-hli-t') === text && (el.getAttribute('data-hli-c') || '') === color) return;
    if (!el.hasAttribute('data-hli-t')) el.style.setProperty('--hli-fs', getComputedStyle(el).fontSize);
    el.setAttribute('data-hli-t', text);
    if (color) el.setAttribute('data-hli-c', color); else el.removeAttribute('data-hli-c');
    touched.add(el);
  }

  function clearText(el) {
    el.removeAttribute('data-hli-t');
    el.removeAttribute('data-hli-c');
    el.style.removeProperty('--hli-fs');
    touched.delete(el);
  }

  // Lo que no se marca en una pasada se restaura (filas que desaparecieron, partes apagadas).
  let seen = new Set();
  const mark = (el, text, color) => { if (el) { setText(el, text, color); seen.add(el); } };

  // Atributos y variables CSS propios sobre nodos de React (barras, orden, espejado). React no
  // los pisa porque no los conoce; igual que el texto, lo que no se marca en una pasada se limpia.
  const flags = new Map();
  let seenFlags = new Map();
  const FLAG_VARS = { 'data-hli-w': ['--hli-w', '--hli-l'], 'data-hli-ord': ['--hli-ord'] };

  function flag(el, attr, value, vars) {
    if (!el) return;
    value = value == null ? '' : String(value);
    if (el.getAttribute(attr) !== value) el.setAttribute(attr, value);
    for (const [k, v] of Object.entries(vars || {})) {
      if (el.style.getPropertyValue(k) !== v) el.style.setProperty(k, v);
    }
    for (const m of [flags, seenFlags]) {
      let set = m.get(el);
      if (!set) m.set(el, set = new Set());
      set.add(attr);
    }
  }

  function clearFlags() {
    for (const [el, attrs] of flags) {
      const keep = seenFlags.get(el);
      for (const a of attrs) {
        if (keep && keep.has(a)) continue;
        el.removeAttribute(a);
        for (const v of FLAG_VARS[a] || []) el.style.removeProperty(v);
        attrs.delete(a);
      }
      if (!attrs.size) flags.delete(el);
    }
  }

  // ---------- Helpers DOM ----------
  function xpathAll(expr, root) {
    const r = document.evaluate(expr, root || document.body, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
    const out = [];
    for (let i = 0; i < r.snapshotLength; i++) out.push(r.snapshotItem(i));
    return out;
  }
  const byText = (t, root) => xpathAll(`.//*[normalize-space(text())=${JSON.stringify(t)}]`, root);
  function leaf(el) {
    while (el && el.children.length === 1) el = el.children[0];
    return el;
  }
  // Primer elemento con texto propio (evita marcar contenedores que también tienen íconos).
  function textEl(el) {
    if (!el) return null;
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) if (n.nodeValue.trim()) return n.parentElement;
    return null;
  }
  const colorOf = (el) => {
    const s = (el && el.getAttribute('style')) || '';
    return /green/.test(s) ? 'green' : /red/.test(s) ? 'red' : '';
  };
  const swap = (c) => (c === 'green' ? 'red' : c === 'red' ? 'green' : c);
  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'style') el.style.cssText = v; // CSSOM: permitido por la CSP de HL
      else el.setAttribute(k, v);
    }
    for (const k of kids) if (k) el.appendChild(k);
    return el;
  }
  const setIf = (el, prop, v) => { if (el[prop] !== v) el[prop] = v; };

  const isMiss = (v) => !v || (Array.isArray(v) && !v.length);
  let recheckTimer = 0;
  function recheck(ms) {
    if (recheckTimer) return;
    recheckTimer = setTimeout(() => { recheckTimer = 0; schedule(); }, ms + 20);
  }

  // Cache con TTL para búsquedas caras (XPath sobre todo el documento).
  const cache = {};
  function cached(key, ttl, find) {
    const c = cache[key];
    const now = performance.now();
    const alive = (v) => !v || (Array.isArray(v) ? v.every((e) => e.isConnected) : v.isConnected);
    if (c && now - c.t < ttl && alive(c.v)) {
      // Un "no encontrado" cacheado puede tapar algo que acaba de montarse (panel desplegable,
      // cambio de tab). Si no hay más mutaciones nadie volvería a buscar: reintentamos al vencer.
      if (isMiss(c.v)) recheck(ttl - (now - c.t));
      return c.v;
    }
    const v = find();
    cache[key] = { v, t: now };
    return v;
  }

  // ---------- Header (precio, 24h change, nombre del par) ----------
  const PRICE_LABELS = new Set(['Price', 'Mark', 'Oracle']);

  // "+0.000003 / +0.52%" → variación del precio invertido. Se calcula desde el porcentaje: el
  // delta absoluto nativo viene redondeado a 1 cifra significativa y arrastra mucho error.
  function invChange(text, price) {
    const [abs, pctTxt] = text.split('/');
    const pct = parseNum(pctTxt) / 100;
    const d = parseNum(abs);
    const prev = isFinite(pct) && pct > -1 ? price / (1 + pct) : price - d;
    if (!(prev > 0)) return null;
    const nowInv = 1 / price, prevInv = 1 / prev;
    const diff = nowInv - prevInv;
    const sign = diff >= 0 ? '+' : '-';
    return {
      txt: `${sign}${fmtNum(Math.abs(diff), decimalsFor(nowInv))} / ${sign}${Math.abs((nowInv / prevInv - 1) * 100).toFixed(2)}%`,
      color: diff >= 0 ? 'green' : 'red',
    };
  }

  const CHANGE_RE = /^[+-]?\s*[\d.,]+\s*\/\s*[+-]?\s*[\d.,]+\s*%$/;

  function applyHeader(pair) {
    const bar = cached('headerBar', 2000, () => {
      const lbl = byText('24h Change')[0];
      return lbl ? lbl.closest('[style*="grid-template-columns"]') : null;
    });
    if (bar) {
      let price = NaN;
      const cells = [...bar.children].map((cell) => ({
        label: (cell.children[0] && cell.children[0].textContent.trim()) || '',
        value: cell.children[1],
      }));
      for (const { label, value } of cells) {
        if (!value || !PRICE_LABELS.has(label)) continue;
        const el = leaf(value);
        const p = parseNum(el.textContent);
        if (!(p > 0)) continue;
        if (isNaN(price) || label === 'Price' || label === 'Mark') price = p;
        mark(el, fmtPrice(1 / p));
      }
      const chg = cells.find((c) => c.label === '24h Change');
      if (chg && chg.value && price > 0) {
        const el = leaf(chg.value);
        const c = invChange(el.textContent, price);
        if (c) mark(el, c.txt, c.color);
      }
    }

    // Layout mobile/tablet (< 1024px): el header es compacto, sin la grilla de "24h Change".
    // Precio grande con la variación debajo, y stats (Price/Mark/Oracle) en un panel desplegable.
    const changes = cached('mobileChange', 1500, () => {
      const out = []; // pares [variación, precio]
      const expr = './/span[contains(text(),"/") or (span and contains(.,"/") and contains(.,"%"))]';
      for (const el of xpathAll(expr)) {
        if (!CHANGE_RE.test(el.textContent.trim())) continue;
        if ((bar && bar.contains(el)) || el.closest('[data-hli-own],[data-hli-settings]')) continue;
        // El precio es el hermano anterior de alguno de los contenedores de la variación.
        let box = el, priceEl = null;
        for (let i = 0; i < 4 && box && !priceEl; i++, box = box.parentElement) {
          const prev = box.previousElementSibling;
          if (prev && parseNum(prev.textContent) > 0) priceEl = textEl(prev);
        }
        if (priceEl) out.push(el, priceEl);
      }
      return out;
    });
    for (let i = 0; i < changes.length; i += 2) {
      const p = parseNum(changes[i + 1].textContent);
      if (!(p > 0)) continue;
      mark(changes[i + 1], fmtPrice(1 / p));
      const c = invChange(changes[i].textContent, p);
      if (c) mark(changes[i], c.txt, c.color);
    }
    const stats = cached('mobileStats', 1500, () => {
      const out = [];
      for (const label of PRICE_LABELS) {
        for (const lbl of byText(label)) {
          const cell = lbl.closest('[style*="grid-template-rows"]');
          if (!cell || cell.children.length !== 2 || !cell.children[0].contains(lbl)) continue;
          if (bar && bar.contains(cell)) continue;
          out.push(cell.children[1]);
        }
      }
      return out;
    });
    for (const value of stats) {
      const el = textEl(value);
      const p = parseNum(el && el.textContent);
      if (p > 0) mark(el, fmtPrice(1 / p));
    }

    // Nombre del par (selector del header, listas de mercados).
    const pairEls = cached('pairEls:' + pair.key, 1500, () => byText(`${pair.base}/${pair.quote}`)
      .filter((e) => !e.closest('[data-hli-own],[data-hli-settings]')));
    for (const el of pairEls) mark(el, `${pair.quote}/${pair.base}`);
  }

  // ---------- Título de la pestaña ----------
  let writtenTitle = '', nativeTitle = '';
  function applyTitle(pair, on) {
    const t = document.title;
    if (t !== writtenTitle) { nativeTitle = t; H.setNativeTitle(t); }
    if (!on || !pair) {
      if (writtenTitle && t === writtenTitle) { writtenTitle = ''; document.title = nativeTitle; }
      return;
    }
    const parts = nativeTitle.split('|').map((s) => s.trim());
    const p = parseNum(parts[0]);
    if (p > 0) parts[0] = fmtPrice(1 / p);
    if (parts[1] === pair.key) parts[1] = `${pair.quote}/${pair.base}`;
    const next = parts.join(' | ');
    if (next !== t) { writtenTitle = next; document.title = next; }
  }

  // ---------- Unidades ----------
  // Si HL muestra tamaños en el base (WARS) mostramos el nuevo base (USDC = s*p).
  // Si HL muestra en el quote (USDC) mostramos el nuevo quote (WARS = s/p).
  function unitInfo(nativeUnit, pair) {
    const inBase = nativeUnit === pair.base;
    return { outUnit: inBase ? pair.quote : pair.base, conv: (s, p) => (inBase ? s * p : s / p) };
  }

  function relabelSizeHeaders(root, pair) {
    let unit = null;
    const expr = './/*[starts-with(normalize-space(text()),"Size (") or starts-with(normalize-space(text()),"Total (")]';
    for (const el of xpathAll(expr, root)) {
      const m = el.textContent.trim().match(/^(Size|Total) \((.+)\)$/);
      if (!m) continue;
      unit = unit || m[2];
      mark(el, `${m[1]} (${unitInfo(m[2], pair).outUnit})`);
    }
    return unit;
  }

  // ---------- Order book ----------
  let bookRows = [];

  function makeBookRow(cellCls) {
    const price = h('div', { class: cellCls });
    const size = h('div', { class: `${cellCls} hli-num` });
    const total = h('div', { class: `${cellCls} hli-num` });
    const bar = h('div', { class: 'hli-bar' });
    const row = h('div', { class: 'hli-row' },
      h('div', { class: 'hli-grid' },
        bar,
        h('div', { class: 'hli-cell', style: 'padding-left:10px;height:23px;' }, price),
        h('div', { class: 'hli-cell', style: 'padding-right:3px;' }, size),
        h('div', { class: 'hli-cell', style: 'padding-right:10px;' }, total)));
    const spreadLabel = h('div', { class: cellCls, text: 'Spread' });
    const spreadVal = h('div', { class: cellCls });
    const spreadPct = h('div', { class: cellCls });
    const spread = h('div', { class: 'hli-spread' }, spreadLabel, spreadVal, spreadPct);
    const wrap = h('div', {}, row, spread);
    return { wrap, row, spread, bar, price, size, total, spreadVal, spreadPct };
  }

  function applyBook(pair, on) {
    const md = document.getElementById('marketDataContent');
    if (!md) return;
    const native = [...md.children].find((c) => !c.hasAttribute('data-hli-own'));
    let own = md.querySelector(':scope > [data-hli-own]');
    if (!on || !native || !pair) {
      if (own) own.remove();
      if (native) native.removeAttribute('data-hli-hidden');
      return;
    }
    const panel = md.parentElement;
    const u = unitInfo(relabelSizeHeaders(panel, pair) || pair.base, pair);

    // Filas nativas en orden: asks arriba, spread, bids abajo.
    const items = [];
    let cellCls = '';
    for (const ch of native.children) {
      if (ch.hasAttribute('data-order-book-row')) {
        const cells = ch.querySelectorAll('.monospaced');
        cellCls = cellCls || (cells[0] && cells[0].className) || '';
        items.push({
          type: 'row',
          side: colorOf(cells[0]) === 'green' ? 'bid' : 'ask',
          p: parseNum(cells[0] && cells[0].textContent),
          s: parseNum(cells[1] && cells[1].textContent),
          el: ch.firstElementChild,
        });
      } else {
        items.push({ type: 'spread' });
      }
    }
    const nBids = items.filter((i) => i.type === 'row' && i.side === 'bid' && i.p > 0).map((i) => i.p);
    const nAsks = items.filter((i) => i.type === 'row' && i.side === 'ask' && i.p > 0).map((i) => i.p);

    // Invertido: el libro entero se da vuelta y se intercambian los lados.
    const rows = items.slice().reverse().map((i) => {
      if (i.type !== 'row') return i;
      const ok = i.p > 0 && isFinite(i.s);
      return { type: 'row', side: i.side === 'bid' ? 'ask' : 'bid', P: ok ? 1 / i.p : NaN, S: ok ? u.conv(i.s, i.p) : NaN, el: i.el };
    });

    // Totales acumulados desde el spread hacia afuera.
    const si = rows.findIndex((r) => r.type === 'spread');
    const asks = si >= 0 ? rows.slice(0, si) : [];
    const bids = si >= 0 ? rows.slice(si + 1) : rows;
    let acc = 0;
    for (let k = asks.length - 1; k >= 0; k--) { if (isFinite(asks[k].S)) acc += asks[k].S; asks[k].T = acc; }
    acc = 0;
    for (const r of bids) { if (isFinite(r.S)) acc += r.S; r.T = acc; }
    const maxT = Math.max(1e-18, ...rows.filter((r) => r.type === 'row' && isFinite(r.T)).map((r) => r.T));

    let spreadTxt = '', spreadPct = '';
    if (nBids.length && nAsks.length) {
      const bestAsk = 1 / Math.max(...nBids);
      const bestBid = 1 / Math.min(...nAsks);
      const sp = bestAsk - bestBid;
      spreadTxt = fmtNum(sp, decimalsFor(bestAsk));
      spreadPct = `${((sp / ((bestAsk + bestBid) / 2)) * 100).toFixed(3)}%`;

      // Selectores de agrupación y unidad del header del book.
      const header = panel.children[0];
      if (header && header.children.length >= 2) {
        markTick(textEl(header.children[0]), (Math.max(...nBids) + Math.min(...nAsks)) / 2);
        mark(textEl(header.children[1]), u.outUnit);
      }
    }

    if (!own) {
      own = h('div', { 'data-hli-own': 'book' });
      own.__pool = [];
      // Click en una fila invertida => click en la fila nativa (el form recibe el precio original).
      own.addEventListener('click', (e) => {
        const r = e.target.closest('[data-hli-idx]');
        const row = r && bookRows[+r.getAttribute('data-hli-idx')];
        if (row && row.el) row.el.click();
      });
      md.appendChild(own);
    }
    const style = native.getAttribute('style') || '';
    if (own.__style !== style) { own.style.cssText = style; own.__style = style; }

    const pool = own.__pool;
    while (pool.length < rows.length) { const n = makeBookRow(cellCls); pool.push(n); own.appendChild(n.wrap); }
    while (pool.length > rows.length) pool.pop().wrap.remove();

    rows.forEach((r, idx) => {
      const n = pool[idx];
      const isSpread = r.type === 'spread';
      n.row.style.display = isSpread ? 'none' : '';
      n.spread.style.display = isSpread ? '' : 'none';
      if (isSpread) {
        setIf(n.spreadVal, 'textContent', spreadTxt);
        setIf(n.spreadPct, 'textContent', spreadPct);
        return;
      }
      n.wrap.setAttribute('data-hli-idx', idx);
      const valid = isFinite(r.P);
      n.row.style.visibility = valid ? '' : 'hidden';
      const color = `var(--color-accent-${r.side === 'bid' ? 'green' : 'red'})`;
      if (n.price.style.color !== color) n.price.style.color = color;
      if (n.bar.style.backgroundColor !== color) n.bar.style.backgroundColor = color;
      const w = valid ? `${((r.T / maxT) * 100).toFixed(3)}%` : '0%';
      if (n.bar.style.width !== w) n.bar.style.width = w;
      setIf(n.price, 'textContent', valid ? fmtPrice(r.P) : '');
      setIf(n.size, 'textContent', valid ? fmtSize(r.S) : '');
      setIf(n.total, 'textContent', valid ? fmtSize(r.T) : '');
    });
    bookRows = rows;
    native.setAttribute('data-hli-hidden', '');
  }

  // Selectores de agrupación (tick) y unidad: [tick ⌄] ... [unidad ⌄].
  function markTick(tickEl, mid) {
    const tick = parseNum(tickEl && tickEl.textContent);
    if (!(tick > 0) || !(mid > 0)) return;
    const invTick = tick / (mid * mid);
    mark(tickEl, `≈ ${fmtNum(invTick, decimalsFor(invTick, 3))}`);
  }

  // ---------- Order book mobile/tablet (< 1024px, tab "Order Book") ----------
  // Dos columnas: bids [total | precio] a la izquierda y asks [precio | total] a la derecha, sólo
  // con totales acumulados. No se re-renderiza: se reescribe el texto y, por CSS, se intercambian
  // las columnas y se espeja cada fila para que los bids invertidos (asks nativos) queden a la
  // izquierda con la barra creciendo desde el centro. El click sigue
  // siendo el nativo, así que el formulario recibe el precio original.
  function applyMobileBook(pair) {
    const mob = document.getElementById('mobile-order-book');
    const grid = mob && mob.children[0];
    if (!grid || grid.children.length !== 2) return;
    const panel = mob.parentElement;
    const u = unitInfo(relabelSizeHeaders(panel, pair) || pair.base, pair);

    const sides = [...grid.children].map((col) => {
      let prevT = 0;
      return [...col.children].map((row) => {
        const cells = [...row.querySelectorAll('.monospaced')];
        const priceEl = cells.find((c) => colorOf(c));
        const totalEl = cells.find((c) => c !== priceEl);
        const p = parseNum(priceEl && priceEl.textContent);
        const t = parseNum(totalEl && totalEl.textContent);
        const ok = p > 0 && isFinite(t);
        const S = ok ? u.conv(Math.max(0, t - prevT), p) : 0;
        if (ok) prevT = t;
        return { row, priceEl, totalEl, p, ok, S, color: colorOf(priceEl) };
      });
    });
    let maxT = 1e-18;
    for (const rows of sides) {
      let acc = 0;
      for (const r of rows) { acc += r.S; r.T = acc; }
      maxT = Math.max(maxT, acc);
    }

    sides.forEach((rows, ci) => {
      flag(grid.children[ci], 'data-hli-ord', '', { '--hli-ord': String(1 - ci) });
      for (const r of rows) {
        if (!r.ok) continue;
        const c = swap(r.color);
        mark(r.priceEl, fmtPrice(1 / r.p), c);
        mark(r.totalEl, fmtSize(r.T));
        // La fila se espeja entera (celdas y barra); el texto se des-espeja en su ::after, así
        // la alineación también queda espejada.
        flag(r.row, 'data-hli-mirror', '');
        flag(r.priceEl, 'data-hli-unmirror', '');
        flag(r.totalEl, 'data-hli-unmirror', '');
        for (const ch of r.row.children) {
          if (ch.style.position === 'absolute') {
            const w = (r.T / maxT) * 100;
            // La barra de los bids nativos está anclada a la derecha con `left`.
            flag(ch, 'data-hli-w', '', { '--hli-w': `${w.toFixed(3)}%`, '--hli-l': ch.style.left ? `${(100 - w).toFixed(3)}%` : 'auto' });
            flag(ch, 'data-hli-bar', c);
          }
        }
      }
    });

    const header = panel.children[0];
    const best = sides.map((rows) => rows.find((r) => r.ok));
    if (header && header.children.length >= 2 && best[0] && best[1]) {
      markTick(textEl(header.children[0]), (best[0].p + best[1].p) / 2);
      mark(textEl(header.children[1]), u.outUnit);
    }
  }

  // ---------- Mini order book mobile (tab "Trade", al lado del formulario) ----------
  // Columna única: asks, precio medio, bids y un footer con el tick. Se invierte el orden visual
  // con `order` (sin tocar el footer) y se intercambian los colores.
  function applyMiniBook(pair) {
    const panel = cached('miniBook', 1500, () => {
      for (const el of xpathAll('.//*[starts-with(normalize-space(text()),"Size (")]')) {
        const grid = el.parentElement;
        if (!grid || grid.children.length !== 2 || grid.children[1] !== el) continue;
        if ((grid.children[0].textContent || '').trim() !== 'Price') continue;
        const p = grid.parentElement && grid.parentElement.parentElement;
        if (p && p.children.length === 2 && !p.closest('[data-hli-own]')) return p;
      }
      return null;
    });
    const list = panel && panel.children[1];
    if (!list) return;
    const u = unitInfo(relabelSizeHeaders(panel.children[0], pair) || pair.base, pair);
    const kids = [...list.children];
    const prices = [];
    kids.forEach((row, idx) => {
      const cells = row.querySelectorAll('.monospaced');
      if (cells.length === 2) {
        const p = parseNum(cells[0].textContent);
        const s = parseNum(cells[1].textContent);
        if (!(p > 0)) return;
        const c = swap(colorOf(cells[0]));
        prices.push(p);
        mark(cells[0], fmtPrice(1 / p), c);
        if (isFinite(s)) mark(cells[1], fmtSize(u.conv(s, p)));
        const bar = row.firstElementChild;
        if (bar && bar.style.position === 'absolute') flag(bar, 'data-hli-bar', c);
      } else if (cells.length === 1 && !row.querySelector('button')) {
        // Precio medio ("$0.000582"): sin "$", ya no está expresado en dólares.
        const el = textEl(cells[0]);
        const p = parseNum(el && el.textContent);
        if (!(p > 0)) return;
        mark(el, fmtPrice(1 / p), swap(colorOf(cells[0])));
      } else {
        if (prices.length) markTick(textEl(row), prices.reduce((a, b) => a + b, 0) / prices.length);
        return; // footer: queda último
      }
      flag(row, 'data-hli-ord', '', { '--hli-ord': String(-idx - 1) });
    });
  }

  // ---------- Trades ----------
  function applyTrades(pair) {
    const panel = cached('tradesPanel', 2000, () => {
      for (const t of byText('Time')) {
        const grid = t.parentElement;
        if (!grid || grid.children.length !== 3) continue;
        if ((grid.children[0].textContent || '').trim() !== 'Price') continue;
        if (!/^Size \(/.test((grid.children[1].textContent || '').trim())) continue;
        return grid.parentElement && grid.parentElement.parentElement;
      }
      return null;
    });
    if (!panel || !panel.children[1]) return;
    const u = unitInfo(relabelSizeHeaders(panel.children[0], pair) || pair.base, pair);
    for (const row of panel.children[1].querySelectorAll('[style*="grid-template-columns"]')) {
      const cells = row.querySelectorAll('.monospaced');
      if (cells.length < 2) continue;
      const p = parseNum(cells[0].textContent);
      const s = parseNum(cells[1].textContent);
      if (!(p > 0)) continue;
      mark(cells[0], fmtPrice(1 / p), swap(colorOf(cells[0])));
      if (isFinite(s)) mark(cells[1], fmtSize(u.conv(s, p)));
    }
  }

  // ---------- Leyenda del gráfico (iframe same-origin de TradingView) ----------
  // Al cargar invertido, resolveSymbol ya devuelve el nombre invertido. Al togglear en vivo
  // TradingView no vuelve a resolver el símbolo, así que reescribimos el título de la leyenda.
  function applyChartLegend(pair) {
    const frame = document.querySelector('iframe[id^="tradingview_"]');
    const doc = frame && frame.contentDocument;
    if (!doc || !doc.body) return;
    if (!doc.__hliSheet) {
      const sheet = new frame.contentWindow.CSSStyleSheet();
      sheet.replaceSync(CSS);
      doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, sheet];
      doc.__hliSheet = sheet;
    }
    const needle = `${pair.base}/${pair.quote}`;
    const els = cached('legend:' + pair.key, 1000, () => {
      const r = doc.evaluate(`//*[contains(text(), ${JSON.stringify(needle)})]`, doc.body, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
      const out = [];
      for (let i = 0; i < r.snapshotLength; i++) out.push(r.snapshotItem(i));
      return out;
    });
    for (const el of els) mark(el, el.textContent.split(needle).join(`${pair.quote}/${pair.base}`));
  }

  // ---------- Toggles en el dropdown de Settings ----------
  const KNOWN_SWITCHES = ['Show PNL', 'Show Buys and Sells on Chart', 'Animate Order Book', 'Set Order Book Size on Click', 'Persist Trading Connection'];
  const PARTS = [['chart', 'Gráfico'], ['book', 'Order book'], ['trades', 'Trades'], ['header', 'Header y título']];

  function buildSettings(section) {
    const titleCls = section.children[0] ? section.children[0].className : '';
    const box = h('div', { 'data-hli-settings': '', style: section.getAttribute('style') || 'display:flex;flex-direction:column;gap:8px;' });
    box.appendChild(h('div', { class: titleCls, style: 'color:var(--color-text-secondary);display:block;', text: 'Invertir cotización' }));
    const row = (key, label) => h('div', { style: 'display:flex;flex-direction:row;gap:10px;justify-content:space-between;align-items:center;' },
      h('div', { class: titleCls, 'data-hli-label': key, style: 'color:var(--color-text-tertiary);display:block;', text: label }),
      h('div', { role: 'switch', class: 'hli-sw', 'data-hli-key': key, 'aria-checked': 'false', 'aria-label': label }, h('div')));
    box.appendChild(row('pair', 'Invertir par'));
    for (const [k, l] of PARTS) box.appendChild(row(k, `↳ ${l}`));
    box.addEventListener('click', (e) => {
      const sw = e.target.closest('[data-hli-key]');
      if (!sw) return;
      e.preventDefault();
      e.stopPropagation();
      const key = sw.getAttribute('data-hli-key');
      const p = H.currentPair();
      if (key === 'pair') { if (p) H.setPair(p.key, !H.state.pairs[p.key]); }
      else H.setPart(key, !H.state.parts[key]);
    }, true);
    return box;
  }

  function applySettings(pair) {
    let anchor = null;
    for (const l of KNOWN_SWITCHES) {
      anchor = document.querySelector(`[role=switch][aria-label="${l}"]`);
      if (anchor) break;
    }
    const section = anchor && anchor.parentElement && anchor.parentElement.parentElement;
    if (!section || !section.parentElement) return;

    let box = section.parentElement.querySelector(':scope > [data-hli-settings]');
    if (!box) { box = buildSettings(section); section.after(box); }

    const pairOn = !!(pair && H.state.pairs[pair.key]);
    const txt = pair ? `Invertir ${pair.base}/${pair.quote} → ${pair.quote}/${pair.base}` : 'Invertir par (abrí un mercado)';
    setIf(box.querySelector('[data-hli-label="pair"]'), 'textContent', txt);
    for (const sw of box.querySelectorAll('[data-hli-key]')) {
      const key = sw.getAttribute('data-hli-key');
      const val = String(key === 'pair' ? pairOn : !!H.state.parts[key]);
      if (sw.getAttribute('aria-checked') !== val) sw.setAttribute('aria-checked', val);
      sw.parentElement.classList.toggle('hli-disabled', key === 'pair' ? !pair : !pairOn);
    }
  }

  // ---------- Loop principal ----------
  function applyAll() {
    const pair = H.currentPair();
    seen = new Set();
    seenFlags = new Map();
    try { applySettings(pair); } catch (e) { console.error('[HLI] settings', e); }
    try { if (pair && H.isOn('header')) applyHeader(pair); } catch (e) { console.error('[HLI] header', e); }
    try { applyBook(pair, H.isOn('book')); } catch (e) { console.error('[HLI] book', e); }
    try { if (pair && H.isOn('book')) applyMobileBook(pair); } catch (e) { console.error('[HLI] mobile book', e); }
    try { if (pair && H.isOn('book')) applyMiniBook(pair); } catch (e) { console.error('[HLI] mini book', e); }
    try { if (pair && H.isOn('trades')) applyTrades(pair); } catch (e) { console.error('[HLI] trades', e); }
    try { if (pair && H.isOn('chart')) applyChartLegend(pair); } catch (e) { console.error('[HLI] legend', e); }
    try { applyTitle(pair, pair && H.isOn('header')); } catch (e) { console.error('[HLI] title', e); }
    for (const el of [...touched]) if (!seen.has(el)) clearText(el);
    clearFlags();
  }

  let scheduled = false;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => { scheduled = false; applyAll(); });
  }

  function start() {
    // La CSP de HL bloquea <style> inline: usamos una hoja construible (CSSOM).
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(CSS);
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
    const mo = new MutationObserver((muts) => {
      let relevant = false, mounted = false;
      for (const m of muts) {
        const t = m.target.nodeType === 1 ? m.target : m.target.parentElement;
        if (t && t.closest && t.closest('[data-hli-own],[data-hli-settings]')) continue;
        relevant = true;
        if (!mounted) for (const n of m.addedNodes) if (n.nodeType === 1) { mounted = true; break; }
        if (mounted) break;
      }
      // Si se montó algo nuevo, los "no encontrado" cacheados ya no valen (evita que un panel
      // recién abierto se vea un rato con valores nativos).
      if (mounted) for (const k of Object.keys(cache)) if (isMiss(cache[k].v)) delete cache[k];
      if (relevant) schedule();
    });
    mo.observe(document.documentElement, { subtree: true, childList: true, characterData: true });
    H.on(() => {
      for (const k of Object.keys(cache)) delete cache[k];
      schedule();
    });
    schedule();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
