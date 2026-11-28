# Chrome Web Store listing — Hyperliquid Invert Pair v1.0.0

Use this copy when filling in the Developer Dashboard. The packaged zip is
`hyperliquid-invert-pair-1.0.0.zip` in this folder.

The 1280×800 image is a **promo graphic** (not a live capture of the extension on
app.hyperliquid.xyz). A real screenshot would need the Settings panel toggled on a
loaded trade page; that was not captured here to keep the listing simple and
reproducible.

## Category

**Tools**

(Workflow & Planning is a weaker fit: this is a single-purpose utility for one site,
not a planner or project tool.)

## Short description

Max 132 characters. The Spanish text matches `manifest.json`.

- **Spanish (116):** Invierte la cotización de un par en Hyperliquid (ej. WARS/USDC → USDC/WARS) en gráfico, order book, trades y header.
- **English (108):** Invert a Hyperliquid pair's quote (e.g. WARS/USDC → USDC/WARS) on the chart, order book, trades, and header.

## Detailed description

### Spanish

Hyperliquid Invert Pair invierte la cotización de un par en app.hyperliquid.xyz. Si el mercado está listado como WARS/USDC (por ejemplo 0,000574), podés verlo como USDC/WARS (1.742,16): cuántas unidades del activo valen 1 USDC.

No es un producto oficial de Hyperliquid.

Cómo usarla
1. Abrí un mercado en https://app.hyperliquid.xyz (por ejemplo /trade/WARS/USDC).
2. En el engranaje de Settings del navbar, buscá la sección «Invertir cotización».
3. Activá «Invertir WARS/USDC → USDC/WARS» (el toggle es por par).
4. Con los sub-toggles podés elegir qué partes se invierten: gráfico, order book, trades, y header/título.

Qué se invierte
- Gráfico: velas, eje de precios, leyenda y volumen.
- Order book: precios, lados, tamaños, totales, profundidad y spread.
- Trades: precio, tamaño y color.
- Header y título de la pestaña: nombre del par, precio y cambio 24h.

Qué no se toca (a propósito)
El formulario de órdenes queda en la cotización original. Si hacés clic en una fila del book invertido, el formulario recibe el precio nativo (por ejemplo 0,000566), para no colocar una orden con el precio mal interpretado. Las tablas inferiores (Positions, Open Orders, Trade History) tampoco se invierten.

Preferencias
El estado se guarda en localStorage de la página (qué pares están invertidos y qué partes mostrar). Sobrevive recargas y se sincroniza entre pestañas. No se envía a ningún servidor.

### English

Hyperliquid Invert Pair inverts a market’s quote on app.hyperliquid.xyz. If a pair is listed as WARS/USDC (for example 0.000574), you can view it as USDC/WARS (1,742.16): how many units of the asset one USDC is worth.

This is not an official Hyperliquid product.

How to use it
1. Open a market on https://app.hyperliquid.xyz (for example /trade/WARS/USDC).
2. Open the Settings gear in the navbar and find the «Invertir cotización» section.
3. Turn on «Invertir WARS/USDC → USDC/WARS» (the toggle is per pair).
4. Sub-toggles choose what is inverted: chart, order book, trades, and header/title.

What is inverted
- Chart: candles, price axis, legend, and volume.
- Order book: prices, sides, sizes, totals, depth, and spread.
- Trades: price, size, and color.
- Header and tab title: pair name, price, and 24h change.

What is left alone (on purpose)
The order ticket stays on the native quote. Clicking a row in the inverted book forwards the click to the native row, so the form receives the original price (for example 0.000566) and you do not place an order at a misread price. The lower tables (Positions, Open Orders, Trade History) are also left unchanged.

Preferences
State is stored in the page’s localStorage (which pairs are inverted and which parts to show). It survives reloads and syncs across tabs. Nothing is sent to a server.

## Single-purpose statement

This extension inverts the displayed quote of a trading pair on app.hyperliquid.xyz (for example WARS/USDC → USDC/WARS) in the chart, order book, trades, and header, without changing how orders are placed.

Esta extensión invierte la cotización mostrada de un par en app.hyperliquid.xyz (por ejemplo WARS/USDC → USDC/WARS) en el gráfico, el order book, los trades y el header, sin cambiar cómo se colocan las órdenes.

## Permissions and justification

The extension declares **no** `permissions` and **no** `host_permissions` in the manifest. The only access is the content-script match:

- Host: `https://app.hyperliquid.xyz/*`

Justification: the extension injects three content scripts (`src/core.js`, `src/chart-hook.js`, `src/ui.js`) so it can rewrite the on-page display of the current pair (chart datafeed, order book, trades, header) and add the Settings toggles. It does not need access to any other site, does not use storage/tabs/scripting APIs, and has no popup or background service worker.

The scripts run in the MAIN world at `document_start` so they can wrap `TradingView.widget` before Hyperliquid’s charting library assigns it. That is required for live and historical candles; it is not used to load remote code.

## Privacy questionnaire (suggested answers)

- Does this item collect or use any user data? **No.**
- Personally identifiable information, health, financial, authentication, personal communications, location, web history, user activity, website content: **none collected.**
- Remote code: **No.** All logic is in the packaged `src/*.js` files. The extension does not fetch, eval, or inject scripts from the network.
- Sale of data / use for credit or lending purposes: **No.**
- How data is used: not applicable; nothing is collected or transmitted.
- Preferences (which pairs are inverted, and which UI parts) are saved in the page’s `localStorage` under `hl-invert:v1`. That data never leaves the user’s browser and is not accessible to the developer.

## Privacy policy URL

**Not required**, as long as you certify in the dashboard that the item does not collect user data. Chrome Web Store asks for a privacy policy URL when a product handles personal or sensitive user data. This extension does not.

If a reviewer later asks for a policy page anyway, host a short page that restates the answers above. Do not invent a URL or stand up hosting just to publish.

## Store assets in this folder

| File | Use |
|---|---|
| `store-icon-128x128.png` | Store listing icon (128×128, opaque RGB PNG) |
| `screenshot-1280x800.png` | Screenshot slot (promo graphic, 1280×800, opaque RGB PNG) |
| `promo-tile-440x280.png` | Small promotional tile (optional, 440×280, opaque RGB PNG) |
| `hyperliquid-invert-pair-1.0.0.zip` | Package to upload |

You can add more screenshots later (up to 5), including a live capture of Settings → Invertir cotización on a trade page.

## Review notes (for you, not for the listing form)

- Manifest description is 116 characters (limit 132). Version is 1.0.0. No extra permissions.
- JS was checked for store-rejected patterns: no `eval`, no `new Function`, no remote script loading, no obfuscation, no `innerHTML` / `document.write`. DOM is built with `createElement` and `textContent`. `document.evaluate` is the XPath API, not JavaScript eval.
- Known product limits (order form and lower tables not inverted, existing chart order lines may not move until redraw) are described in the README and in the listing text; they are intentional, not hidden.
