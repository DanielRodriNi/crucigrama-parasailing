# 🪂 Crucigrama en las alturas

Un crucigrama interactivo, mobile-first, con mecánicas de troleo. Tiene 11 palabras entrelazadas y 11 casillas doradas que, ordenadas como anagrama, forman la palabra final. Está hecho con HTML, CSS y JavaScript puro (módulos ES), sin dependencias ni paso de build, y se puede publicar tal cual en GitHub Pages.

## Cómo jugar
- **Móvil:** toca una casilla para seleccionarla (otro toque cambia la dirección) y usa el teclado de la propia página.
- **Escritorio:** teclado físico. Flechas para moverse, `Tab`/`Enter` para pasar a la siguiente palabra, `Espacio` para cambiar de dirección.
- **💡** pide la pista extra de la palabra activa (con confirmación).
- Al completar el crucigrama se abre el **anagrama** con las letras doradas. Las fichas se colocan tocándolas, arrastrándolas o tecleando. Al resolverlo aparece la **pantalla final**.

## Mecánicas de troleo
| Palabra | Mecánica |
|---|---|
| POKEMON | La primera letra de cada casilla **se cae**: atrápala con un toque o escríbela otra vez. |
| ATTACKONTITAN | **Pista inestable**: desenfocada salvo con el ratón encima o manteniendo pulsado «🪂». Tras 20 s acumulados queda fija. |
| JULIOCESAR | **Pista bajo llave**: hay que resolver un acertijo. |
| RAFFAELLA | **Conejo hambriento**: la primera vez que se completa bien, aparece un conejo que convierte las dos L en zanahorias, se las come y se va. Hay que reescribirlas. |
| SOTAVENTO | **Teclado traicionero**: tras escribir una vocal, el cursor salta a otra casilla vacía (6 veces como máximo). |
| Todo el tablero | **Ráfagas de viento** cada 8–20 s que mueven las casillas no resueltas. |

Con `prefers-reduced-motion` las animaciones se suavizan.

## Editar contenido
Todo está en [`data/puzzle.json`](data/puzzle.json):
- `words[].clue` / `words[].extraHint`: pista principal y pista extra.
- `riddles.caida`: el acertijo de JULIOCESAR (`q`, `options`, `correct` = índice de la opción buena, `fail`).
- `intro`: el texto de bienvenida.
- `finale`: la pantalla final. Para añadir el vídeo:
  1. Copia el archivo a `assets/finale/` (por ejemplo `assets/finale/video.mp4`, en MP4 H.264 para que funcione en iPhone).
  2. Pon `"videoSrc": "assets/finale/video.mp4"` y, si quieres, un `"poster"`.
  3. Escribe el texto en `html`.
- `global.wind`: frecuencia e intensidad del viento.

Si cambias palabras o posiciones, ejecuta el test de tablero (comprueba cruces, adyacencias y que las doradas formen PARASAILING):
```bash
node tests/layout.test.cjs
```

> Si cambias el `id` del puzzle, se descarta el progreso guardado en los navegadores (localStorage).

## Desarrollo local
Los módulos ES no funcionan abriendo el archivo con `file://`; hace falta un servidor:
```bash
npx serve .
```
Añade `?debug` a la URL para exponer `window.__parasailing` (por ejemplo `__parasailing.gust(true)` o `__parasailing.solve('pokemon')`).

Pruebas end-to-end (Playwright con Chromium; emula iPhone 13, Pixel 7 y escritorio):
```bash
node tests/e2e.cjs
```

## Publicar en GitHub Pages
Settings → Pages → *Deploy from a branch* → `main` / `(root)`.
