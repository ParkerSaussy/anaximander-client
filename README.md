# Anaximander

> Named for [Anaximander of Miletus](https://en.wikipedia.org/wiki/Anaximander),
> the 6th-century BCE Greek philosopher traditionally credited as the first
> person to draw a map of the known world.

Anaximander is a map for exploring how political borders have shifted over
human history. The goal is to plot the historical boundaries of as many
empires, cities, kingdoms, and other historical political bodies as there is
usable data for, and — more importantly — to make it easy to view several of
them **at the same time**, layered over one another, so you can directly
compare how different powers' territories overlapped, bordered, or
superseded each other across time.

It's built on a modern, label-free topographic basemap so that historical
overlays are never fighting modern place names and borders baked into the
map tiles themselves; every border and label you see — modern or historical
— is an independent, toggleable layer.

## Current state

The map currently supports:

- **A topographic basemap with no borders or labels of its own.** Terrain
  shading and elevation tinting are computed client-side from raw elevation
  data (MapLibre's `hillshade` + `color-relief` layers), rather than from
  pre-rendered map tiles, so there's nothing baked in for historical overlays
  to compete with.
- **A modern-day country borders & labels overlay**, toggleable
  independently of everything else, for orienting against today's political
  map.
- **City markers and names**, initially visible and independently toggleable,
  currently including Rome and Ctesiphon. Click a city marker to open its
  name, known founding date, and historical description in a popup; click
  the marker again or use the close button to dismiss it.
- **One historical overlay so far**: the Achaemenid (Persian) Empire at its
  approximate extent around 500 BCE, shown as a filled, labeled region with
  a dashed border (dashed to flag that the underlying data marks this
  boundary as approximate, not precise). Hovering over a visible historical
  boundary subtly highlights it.
- A **"Historical Empires" dropdown menu** with one checkable item per
  entity, generated from a small metadata index rather than hand-written
  per entity — see "Adding a new historical entity" below.
- An **in-app "Draw a new map" mode** for sketching new historical
  boundaries directly on the live basemap and exporting them in the exact
  format this app expects — see "Drawing a new boundary in-app" below.

## Server API URLs

[src/data/api.js](./src/data/api.js) exports an `API` registry containing the
implemented server route URLs and a `viewInstances(contextId, viewId)` builder.
On startup, `App` calls `checkServerStatus` in
[src/data/serverStatus.js](./src/data/serverStatus.js), which fetches
`API.testUrl`. The header reports whether the server is connected or
unavailable; failures are also logged in the browser console. This checks only
the test route, not database health. The map still uses bundled data.

The server base URL
defaults to `http://localhost:3000`. Set `VITE_API_BASE_URL` to the server root
(without `/api`) when running or building Vite to use another backend. For
example:

```sh
VITE_API_BASE_URL=https://example.com npm run build
```

Only the server's `/api/test` route currently allows cross-origin browser
requests. Other routes need a same-origin proxy or appropriate server CORS
configuration before the browser can access them. Use HTTPS for a deployed
HTTPS frontend.

## Adding a new historical entity

Adding another empire/city/polity to the map takes two steps, no other
file needs to change:

1. Add its GeoJSON geometry file to [public/data/](./public/data/). You can
   source this from an existing historical dataset, trace it yourself in an
   external tool like [geojson.io](https://geojson.io/) or
   [QGIS](https://qgis.org/), or draw it directly in the app — see
   "Drawing a new boundary in-app" below.
2. Add one entry to
   [src/data/historicalEntities.js](./src/data/historicalEntities.js) —
   name, approximate year, colors, and source/license — pointing at that
   file.

[src/components/historicalOverlayStyle.js](./src/components/historicalOverlayStyle.js)
generates the matching MapLibre source and fill/line/label layers, and
`MapView.jsx` generates the dropdown's checkbox, for every entry in that
index automatically.

## Adding a city

Add a record to [src/data/cities.json](./src/data/cities.json) with a name,
a brief historical `description`, a `founded` date, numeric `lat` and `long`
fields in degrees, and an integer `size` from 1 to 5. Express founding dates
as a year (for example, `331 BCE`), an approximate range in chronological
order (for example, `800 BCE - 701 BCE`), a century (for example,
`12th century BCE`), or JSON `null` when unknown. A range or century represents an estimate,
not an exact founding date. For archaeological sites and regions rather than
individual cities, dates may describe early occupation or construction;
natural features without a meaningful founding date are marked `null`.
Keep descriptions to roughly four sentences or fewer, mentioning rulers or
communities, the place's role, and a distinctive historical detail where
known. Avoid repeating a founding date already shown in the popup.
The size controls the circle's radius, from 1.8 to 9 pixels. City
locations are approximate; verify coordinates against your sources.

## Drawing a new boundary in-app

Click the pencil ("Draw a new map") control at the top right to sketch a
shape directly on the basemap instead of using an external tool:

- Click the map to place vertices; double-click (or press Enter) to finish
  the current shape.
- Draw more than one shape in the same session for a multi-part boundary
  (e.g. an empire with islands or exclaves) — they're combined into a
  single `MultiPolygon` feature on export.
- Set a name, an approximate year (negative for BCE), and fill/border
  colors; both update the live preview as you draw.
- **Export** generates a GeoJSON file (download it straight into
  [public/data/](./public/data/)) and a ready-to-paste entry for
  [src/data/historicalEntities.js](./src/data/historicalEntities.js) — copy
  it in and the new entity shows up in the "Historical Empires" dropdown.

This is a drawing/export tool only, not a persistence layer: there's no
backend, so "saving" means downloading a file and committing it like any
other historical entity.

## Roadmap

The near-term goal is breadth and comparability, roughly in this order:

1. **Add more historical entities** — more empires, city-states, kingdoms,
   and cultural regions across different eras, as data becomes available.
2. **Make many overlays comparable at once** — move beyond one-off toggle
   buttons (a dropdown or multi-select for choosing which entities to
   display) so multiple historical borders can be shown simultaneously, each
   visually distinguishable (fill color, hatching, etc.), to compare extent
   and overlap directly on the map.
3. **Time awareness** — since most historical boundaries are tied to a
   specific year or range, a time slider/filter is a likely next step for
   comparing "what existed in year X" across many polities at once, rather
   than toggling them one at a time.

## Tech stack

- [React](https://react.dev/) + [Vite](https://vite.dev/)
- [MapLibre GL JS](https://maplibre.org/maplibre-gl-js/docs/) for the map
  itself — basemap rendering, vector/GeoJSON overlays, and custom controls
- [Terra Draw](https://terradraw.io/) for in-app shape drawing (the "Draw a
  new map" mode)
- [Oxlint](https://oxc.rs/) for linting

## Getting started

```bash
npm install
npm run dev      # start the dev server
npm run build    # production build
npm run lint     # lint
npm test         # run tests in test/
npm run preview  # preview a production build locally
```

## Project structure

- [src/components/MapView.jsx](./src/components/MapView.jsx) — the map
  itself: basemap style, overlay sources/layers, and controls. Also exposes
  an overlay slot (`children`, optionally a render-prop that receives the
  live MapLibre `Map` instance) for composing arbitrary React content on top
  of the map.
- [src/data/historicalEntities.js](./src/data/historicalEntities.js) — the
  metadata index for historical overlays (see "Adding a new historical
  entity" above).
- [src/components/historicalOverlayStyle.js](./src/components/historicalOverlayStyle.js)
  — generates MapLibre sources/layers from that index.
- [src/components/layerToggleControl.js](./src/components/layerToggleControl.js)
  — a generic MapLibre control that shows/hides a given set of style layers;
  powers the modern-borders toggle button.
- [src/components/empireOverlayMenuControl.js](./src/components/empireOverlayMenuControl.js)
  — the "Historical Empires" dropdown, with one checkable item per entity.
- [public/data/](./public/data/) — bundled historical boundary data (GeoJSON)
  and its attribution/licensing notes.

## Data sources & attribution

- **Terrain**: AWS's public "Terrarium" elevation tiles (Mapzen/SRTM-derived,
  free, no API key).
- **Modern country borders & labels**: MapLibre's public demo vector tiles
  (Natural Earth data).
- **Historical boundaries**: the community-maintained
  [historical-basemaps](https://github.com/aourednik/historical-basemaps)
  project. **Note:** this dataset is GPLv3-licensed — a copyleft license,
  distinct from the permissive/attribution-only sources above. See
  [public/data/ATTRIBUTION.md](./public/data/ATTRIBUTION.md) before adding
  more data from it or redistributing this app.
- **Favicon**: the "globe-alt" icon from
  [Heroicons](https://heroicons.com/) (MIT License), recolored to a dark
  navy.

### City and site history

The city descriptions and founding dates are brief historical summaries, not
transcriptions. Dates may be traditional, approximate, or based on the earliest
known settlement rather than the beginning of a later city. In particular,
Göbekli Tepe's range dates its monumental structures, Mesa Verde's dates early
Pueblo dwellings, and Constantinople's dates Constantine's development of an
imperial capital at the earlier site of Byzantium. The following references
were consulted for this data; they do not individually verify every record.
Additional source review is needed for entries not covered below.

- **UNESCO World Heritage Centre**: [Göbekli Tepe](https://whc.unesco.org/en/list/1572/),
  [Mesa Verde](https://whc.unesco.org/en/list/27/),
  [L'Anse aux Meadows](https://whc.unesco.org/en/list/4/),
  [Cahokia Mounds](https://whc.unesco.org/en/list/198/),
  [Timbuktu](https://whc.unesco.org/en/list/119/),
  [Byblos](https://whc.unesco.org/en/list/295/),
  [Tyre](https://whc.unesco.org/en/list/299/),
  [Ephesus](https://whc.unesco.org/en/list/1018/),
  [Mycenae](https://whc.unesco.org/en/list/941/),
  [Longmen Grottoes near Luoyang](https://whc.unesco.org/en/list/1003/),
  [Mérida](https://whc.unesco.org/en/list/664/),
  [Troy](https://whc.unesco.org/en/list/849/), and
  [Teotihuacán](https://whc.unesco.org/en/list/414/).
- **Encyclopaedia Britannica**: [Alexandria](https://www.britannica.com/place/Alexandria-Egypt/History),
  [Aquileia](https://www.britannica.com/place/Aquileia),
  [Baghdad](https://www.britannica.com/place/Baghdad/History),
  [Khartoum](https://www.britannica.com/place/Khartoum),
  [Kyōto](https://www.britannica.com/place/Kyoto-Japan/History),
  [Melilla (Rusadir)](https://www.britannica.com/place/Melilla),
  [Nineveh](https://www.britannica.com/place/Nineveh-ancient-city-Iraq),
  [Persepolis](https://www.britannica.com/place/Persepolis),
  [Rhodes](https://www.britannica.com/place/Rhodes-Greece),
  [Teotihuacán](https://www.britannica.com/place/Teotihuacan), and
  [Timbuktu](https://www.britannica.com/place/Timbuktu-Mali).
- **Wikipedia** (including its cited references): [Artaxata](https://en.wikipedia.org/wiki/Artaxata),
  [Camulodunum](https://en.wikipedia.org/wiki/Camulodunum),
  [Carthago Nova](https://en.wikipedia.org/wiki/Cartagena,_Spain),
  [Constantinople](https://en.wikipedia.org/wiki/Constantinople),
  [Cuzco](https://en.wikipedia.org/wiki/Cusco),
  [Dublin](https://en.wikipedia.org/wiki/Dublin),
  [Dyrhachium](https://en.wikipedia.org/wiki/Durr%C3%ABs),
  [Gwynedd](https://en.wikipedia.org/wiki/Kingdom_of_Gwynedd),
  [Karakorum](https://en.wikipedia.org/wiki/Karakorum),
  [Knossos](https://en.wikipedia.org/wiki/Knossos),
  [Londinium](https://en.wikipedia.org/wiki/Londinium),
  [Lugdunum](https://en.wikipedia.org/wiki/Lugdunum),
  [Lutetia](https://en.wikipedia.org/wiki/Lutetia),
  [Mohenjo-daro](https://en.wikipedia.org/wiki/Mohenjo-daro),
  [Reykjavík](https://en.wikipedia.org/wiki/Reykjav%C3%ADk),
  [Salona](https://en.wikipedia.org/wiki/Salona),
  [Samarkand](https://en.wikipedia.org/wiki/Samarkand),
  [Timbuktu's history](https://en.wikipedia.org/wiki/History_of_Timbuktu),
  [Trapezus](https://en.wikipedia.org/wiki/Trabzon),
  [Troy](https://en.wikipedia.org/wiki/Troy),
  [Ur](https://en.wikipedia.org/wiki/Ur), and
  [Volubilis](https://en.wikipedia.org/wiki/Volubilis).
- **Additional Wikipedia articles**: [Bibracte](https://en.wikipedia.org/wiki/Bibracte),
  [Corinth](https://en.wikipedia.org/wiki/Ancient_Corinth),
  [Ephesus](https://en.wikipedia.org/wiki/Ephesus),
  [Medina](https://en.wikipedia.org/wiki/Medina),
  [Meroë](https://en.wikipedia.org/wiki/Mero%C3%AB),
  [Mycenae](https://en.wikipedia.org/wiki/Mycenae),
  [Napata](https://en.wikipedia.org/wiki/Napata),
  [Naxos](https://en.wikipedia.org/wiki/Naxos_%28city%29),
  [Oran](https://en.wikipedia.org/wiki/Oran),
  [Rusadir](https://en.wikipedia.org/wiki/Rusadir),
  [Smyrna](https://en.wikipedia.org/wiki/Smyrna),
  [Utica](https://en.wikipedia.org/wiki/Utica,_Tunisia), and
  [Xi'an](https://en.wikipedia.org/wiki/Xi%27an).

As more historical entities are added, prefer sourcing them the same way
(an open dataset where possible, with its license and attribution recorded
alongside the extracted data) so provenance stays clear as the map grows.

## Copyright

© Parker Saussy 2026. Built with React, Vite & MapLibre GL JS.
