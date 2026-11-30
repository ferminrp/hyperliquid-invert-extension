# Hyperliquid Invert Pair (extensión de Chrome)

Invierte la cotización de un par en [Hyperliquid](https://app.hyperliquid.xyz): por ejemplo,
`WARS/USDC` (0.000574) pasa a verse como `USDC/WARS` (1,742.16).

## Por qué existe

Para pares como WARS/USDC, el precio "natural" para leer es cuántos WARS vale 1 USDC, pero
Hyperliquid sólo muestra la cotización en el sentido del par listado. Esta extensión da vuelta la
interfaz de lectura sin tocar cómo se operan las órdenes.

## Instalación

1. Abrí `chrome://extensions` y activá **Developer mode**.
2. **Load unpacked** → elegí esta carpeta (`hyperliquid-invert-extension`).
3. Abrí (o recargá) `https://app.hyperliquid.xyz/trade/WARS/USDC`.

## Uso

En el engranaje del navbar (Settings) aparece una sección nueva **Invertir cotización**:

| Toggle | Qué hace |
|---|---|
| Invertir WARS/USDC → USDC/WARS | Activa la inversión **para el par actual** (se guarda por par). |
| ↳ Gráfico | Velas, eje de precios, leyenda y volumen (en USDC). |
| ↳ Order book | Precios, lados, tamaños, totales, profundidad y spread. |
| ↳ Trades | Precio, tamaño y color de cada trade. |
| ↳ Header y título | Nombre del par, precio, 24h change y título de la pestaña. |

Los sub-toggles son globales (aplican a todos los pares invertidos). El estado se guarda en
`localStorage` (`hl-invert:v1`), así que sobrevive recargas y se sincroniza entre pestañas.

## Cómo funciona

Tres content scripts en el **MAIN world** con `run_at: document_start`:

- `src/core.js` — estado, persistencia, detección del par desde la URL (`/trade/BASE/QUOTE`,
  perps → `BASE/USD`), detección de navegación SPA y helpers de formato.
- `src/chart-hook.js` — intercepta `TradingView.widget` antes de que Hyperliquid cree el gráfico
  y envuelve el datafeed:
  - `getBars` / `subscribeBars`: `o'=1/o`, `c'=1/c`, `h'=1/l`, `l'=1/h`, `volume' ≈ v·(o+c)/2`.
  - `resolveSymbol`: renombra el símbolo (`USDC/WARS-@367`).
  - `priceFormatterFactory`: formatea a 6 cifras significativas cuando está invertido.
  - `createOrderLine/PositionLine/ExecutionShape`: invierte `setPrice` de líneas nuevas.
  - Al togglear llama a los callbacks `onResetCacheNeeded` y `resetData()` para recargar velas sin recargar la página.
- `src/ui.js` — reescribe el DOM:
  - **Texto**: nunca toca los nodos de texto de React. Oculta el texto original con `font-size: 0`
    y muestra el invertido vía `::after { content: attr(data-hli-t) }`. Cada vez que React
    actualiza, un `MutationObserver` (agrupado por `requestAnimationFrame`) recalcula desde el
    valor original, que sigue en el DOM. Así todo se mantiene invertido aunque la página se actualice.
  - **Order book**: lee las filas nativas, oculta la grilla nativa y renderiza una propia
    (nodos reutilizados) con el libro dado vuelta: los bids nativos pasan a ser asks y viceversa,
    precio `1/p`, tamaño en el otro activo y totales recalculados desde el spread.
  - **Click en una fila** del book invertido → se reenvía a la fila nativa, por lo que el
    formulario recibe el **precio original** (ej. `0.000566`).
  - **Layout mobile/tablet** (menos de ~1024px de ancho): HL usa otros componentes. El header
    compacto se reescribe como texto; el book de dos columnas (`#mobile-order-book`) y el mini
    book de la tab Trade no se re-renderizan: se reescribe el texto y se reordenan/espejan las
    filas nativas con CSS (`order`, `scaleX(-1)`), así el click sigue siendo el nativo.
  - **Settings**: inserta la sección después de "Display" copiando las clases de Hyperliquid.

### Unidades de tamaño

El selector nativo de unidad se respeta: si HL muestra tamaños en `WARS` (base), la vista
invertida muestra `USDC` (nuevo base, `s·p`); si HL muestra `USDC`, la vista muestra `WARS` (`s/p`).

## Decisiones técnicas

- **No se tocan los datos de trading** (WebSocket/fetch): sólo el datafeed del gráfico y el DOM.
  Interceptar el feed global podría hacer que el formulario de órdenes use precios invertidos.
- **El formulario de órdenes queda en la cotización original** a propósito, para no
  colocar órdenes con precios mal interpretados.
- **CSP**: Hyperliquid bloquea `style` inline por atributo; se usa `adoptedStyleSheets` y
  `element.style` (CSSOM), que la CSP permite.
- **MAIN world** porque hace falta interceptar `window.TradingView` antes de que cargue
  `charting_library.js` (que hace `globalThis.TradingView = {}` y luego asigna `.widget`).

## Limitaciones conocidas

- Tablas inferiores (Positions, Open Orders, Trade History) y el formulario no se invierten.
- Líneas de órdenes/posiciones ya dibujadas en el gráfico no se reubican al togglear en vivo
  (se corrigen al recargar o cuando HL las redibuja).
- El selector de agrupación del book muestra el tick nativo convertido (`≈ 3.01`) como referencia;
  la agrupación real la sigue definiendo HL en la cotización original.
- En el mini book mobile (tab Trade) los botones "Show asks only / bids only" siguen refiriéndose
  a los lados nativos (muestran el lado opuesto en la vista invertida).
- Depende de la estructura del DOM de Hyperliquid (`#marketDataContent`, labels en inglés como
  `24h Change`, `Size (X)`, `Time`). Si HL cambia su UI, puede requerir ajustes.

## Chrome Web Store

[Hyperliquid Invert Pair](https://chromewebstore.google.com/detail/okfomnmlhcklmeobmifpdhpgfnkgfhog) (en revisión).
