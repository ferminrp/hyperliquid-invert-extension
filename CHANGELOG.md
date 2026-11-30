# Changelog - Hyperliquid Invert Pair

Formato basado en [Keep a Changelog](https://keepachangelog.com/es/1.0.0/).

## [1.0.2] - 2026-11-30

### Corregido
- Layout mobile/tablet de Hyperliquid (ventanas de menos de ~1024px), que usa otros componentes
  y quedaba sin invertir:
  - Header compacto: precio grande y variación 24h, más el stat `Price` del panel desplegable.
  - Order book de dos columnas (tab **Order Book**): precios, totales acumulados, lados, barras
    de profundidad, tick y unidad.
  - Mini order book de la tab **Trade**: precios, tamaños, lados, precio medio y tick.
- 24h Change: se calcula desde el porcentaje nativo en vez del delta absoluto, que HL muestra
  redondeado (`+0.000003`) y daba variaciones invertidas erróneas (ej. -0.34% en vez de -0.52%).

## [1.0.1] - 2026-11-29

### Corregido
- Gráfico: el nombre del símbolo en la leyenda (`WARS/USDC-@367` ↔ `USDC/WARS-@367`) ahora sigue
  al toggle en vivo. TradingView no vuelve a llamar a `resolveSymbol` tras `resetData()`, así que
  se actualiza el `symbolInfo` ya entregado antes de recargar las velas.

## [1.0.0] - 2026-11-27

### Añadido
- Extensión MV3 para `app.hyperliquid.xyz` que invierte la cotización del par actual
  (ej. `WARS/USDC` → `USDC/WARS`).
- Sección **Invertir cotización** en el dropdown de Settings del navbar: toggle por par y
  sub-toggles para gráfico, order book, trades y header/título.
- Gráfico: hook de `TradingView.widget` que invierte velas históricas y en vivo, renombra el
  símbolo, formatea precios y convierte el volumen; refresco en vivo al togglear.
- Order book invertido (lados, precios, tamaños, totales, profundidad y spread) con click
  reenviado a la fila nativa.
- Trades invertidos (precio, tamaño y color).
- Header (par, precio, 24h change), título de la pestaña y leyenda del gráfico.
- Persistencia en `localStorage` y sincronización entre pestañas.

### Archivos
- `manifest.json`, `src/core.js`, `src/chart-hook.js`, `src/ui.js`, `README.md`, `CHANGELOG.md`.

### Decisiones técnicas
- Reescritura vía `::after` + `data-hli-t` para no pelear con React.
- CSSOM (`adoptedStyleSheets`) por la CSP de Hyperliquid.
- Formulario de órdenes intencionalmente sin invertir.

### Verificado
- Probado con Playwright (script inyectado a `document_start`) en `/trade/WARS/USDC`:
  activar/desactivar en vivo, recarga con estado persistido, click en el book → precio original
  en el form (1,766.78 → 0.000566).
