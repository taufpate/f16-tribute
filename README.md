# F-16 Fighting Falcon, tributo interactivo

Sitio en español (`/`) e inglés (`/en/`) con el avión en 3D, 56 libreas de 31 países, fichas por variante, galería, 18 videos, simulador de vuelo sobre 14 lugares reales, armamento, 45 acrobacias de los Thunderbirds en 3D y un fondo de escritorio para Mac.

Idea y dirección: [taufpate](https://github.com/taufpate). Diseño, programación, investigación y textos: [Claude](https://claude.com/claude-code), de Anthropic.

## Uso

```bash
pnpm install
pnpm dev        # http://localhost:4316
pnpm build      # sitio estático en out/
pnpm test       # modelo de vuelo, acrobacias, datos y créditos
desktop/build.sh  # compila «F-16 Desktop.app» en desktop/build
```

Publicado en https://f16.taufpate.com. Para actualizar un servidor propio por SSH:

```bash
deploy/publicar.sh https://f16.ejemplo.com usuario@servidor
```

Compila, sube a `~/f16` y reinicia el servicio de usuario `f16` (`deploy/serve.py` en `127.0.0.1:8416`), pensado para quedar detrás de un túnel o proxy. El servidor habitual puede guardarse en `deploy/.destino`, que no se versiona.

## Páginas

Las rutas en los dos idiomas están en `src/i18n.ts`. Cada capítulo tiene su página: avión, libreas, cabina, cifras, evolución, historia, operadores, armamento, galería, videos, simulador y créditos. Los Thunderbirds tienen su propio minisitio bajo `/thunderbirds/`.

- `/volar/?lugar=rio`: simulador en un escenario real. Los identificadores están en `src/data/lugares.ts`.
- `/thunderbirds/espectaculo/?lugar=sidney#high-burst`: una acrobacia concreta sobre un lugar concreto.

## Dónde está cada cosa

- `src/engine`: motor three.js, sin React. `stage.ts` escenarios y cámara, `jet.ts` avión y libreas, `cockpit.ts` cabina, `sim/` simulador, `show/` acrobacias (`maneuvers.ts` traza cada figura, `airshow.ts` la dibuja).
- `src/engine/intro.ts`: intro de la portada, plano a plano. Sale sola en la primera visita; `/?intro` la fuerza.
- `src/components`, `src/views`: interfaz. Los textos van con `t('español', 'inglés')`.
- `research/facts.json` y `facts.en.json`: datos históricos y técnicos con su fuente. `v: null` significa que no hay cifra fiable.
- `research/world-liveries.json`: libreas de fuera de Estados Unidos. `own: true` marca las pintadas para este sitio.
- `src/data/show.ts` y `videos.json`: textos de las figuras y autoría de los videos.
- `src/data/tb.json`: historia, equipo y aviones de los Thunderbirds, con sus fuentes.
- `public/lugares`: relieve, imagen de satélite y edificios de cada escenario. Se generan con `tools/lugares` (`bajar.py`, `sentinel.py`, `overture.py`, `alturas.py`, `empaquetar.py`), que necesita Python con rasterio, numpy, pillow y duckdb.
- `src/engine/armas.ts` y `sim/stores.ts`: modelos de armamento y su lanzamiento, solo visual.
- `tools`: conversión del modelo, texturas, fotos y planos. `paint-world.mjs` pinta las libreas propias.
- `desktop`: aplicación de macOS.

## Fidelidad

El modelo es un F-16C monoplaza: los F-16A, los biplazas y el YF-16 se muestran con su pintura, no con su forma exacta. Los coeficientes aerodinámicos del simulador son una aproximación propia y el desierto con cañón es inventado. Los demás escenarios usan relieve, imagen aérea y edificios reales; los monumentos están modelados a mano y simplificados. Las acrobacias siguen el orden y la forma del documento oficial; radios, alturas exactas y tiempos son una aproximación propia.

## Licencias

Código, modelo y libreas: GPL-2.0-only, derivados del [F-16 de FlightGear](https://github.com/NikolaiVChr/f16) (autores en `public/licencias`). HDRI: Poly Haven, CC0. Mapa: Natural Earth. Diagramas de acrobacias: [USAF Air Demonstration Squadron, 2021](https://www.faa.gov/sites/faa.gov/files/about/initiatives/airshow/Thunderbirds_Maneuvers_Package.pdf), dominio público. Sonido (`public/audio`): motor F110 en banco (Andrew Moseley, USAF), despegue en Misawa (Jessel Fabara, USAF), exhibición en Oulu (MKFI) y pasada (Leighton Lucero, USAF), dominio público, recortados y ecualizados; la intro se monta con `tools/audio-intro.sh` y el motor con `tools/audio-vuelo.sh`. Escenarios: Copernicus DEM, Terrain Tiles de AWS, Copernicus Sentinel-2, USGS, IGN (Licence Ouverte), GSI de Japón, ESA WorldCover (CC BY 4.0), Google Open Buildings (CC BY 4.0) y edificios de Overture Maps y © colaboradores de OpenStreetMap (ODbL). Las fotografías y los videos conservan la licencia y el autor que muestra el sitio; todos enlazan al original.

Para revisar el fondo de escritorio sin mirarlo: `"desktop/build/F-16 Desktop.app/Contents/MacOS/f16" -shot /ruta/imagen.jpg`.
