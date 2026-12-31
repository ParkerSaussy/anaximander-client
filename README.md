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
- **Historical layers and nodes** loaded from the selected context's view.
  The "Historical Layers" menu toggles each layer and its
  associated nodes; nodes shared with another visible layer remain visible.
  The right-side **Layer Label Mode** toggle switches between **Text** (the
  default layer names) and **Icon** (`label_icon_url`, instance first, then
  base layer). Icon mode shows neither name nor icon when no icon URL exists.
  The toggle's hover tooltip shows the currently selected mode.
  Map icons retain their aspect ratio and grow smoothly with zoom: 65% of
  their baseline size at zoom 2, baseline at zoom 5, and 150% at zoom 12.
  Layer icons are about 43px at baseline (28px zoomed out, 65px zoomed in).
  They follow layer visibility and
  selection dimming. The mode stays selected when changing context or view.
  SVG images are rasterized for MapLibre; external image hosts must allow
  cross-origin GET requests. Failed icon loads are reported on the map.
  Map messages have an X button to dismiss them; new failures are still reported.
  For the public image bucket, merge this read-only rule into its S3 CORS
  configuration (it does not change object permissions):

  ```json
  {
    "AllowedOrigins": ["*"],
    "AllowedMethods": ["GET", "HEAD"],
    "AllowedHeaders": ["*"],
    "MaxAgeSeconds": 3600
  }
  ```

  Nodes linked directly to the view remain visible regardless of layer toggles,
  even if they are also linked to a hidden layer.
  Layer fills use 60% opacity, increasing to 72% on hover or selection.
  Hovering a layer highlights its fill and boundary, except while hovering a
  node, when only the node is highlighted. Clicking a layer in a selected view
  smoothly fits its full boundary into the unobstructed map area and remembers
  the original camera for returning to context. Entering layer details closes
  any open node detail popup. The selected layer keeps its
  highlighted fill and black outline even when the pointer moves elsewhere.
  Other historical layers have their fills and borders muted to 30% of normal
  opacity and their labels dimmed, including while hovered. Clearing selection
  restores their normal styling.
  Selecting another layer replaces the selection; changing the context or view
  clears it. The focused map is top-down;
  its previous pitch and roll are saved along with its center, zoom, and bearing.
  On narrow screens, the context panel may need to be collapsed to leave enough
  room. The node menu filters
  types independently, including uncategorized nodes; bundled cities count as
  settlements. All types except battles start selected. Hovering a node shows its name and brightens its outline,
  widening the white highlight on non-capital nodes,
  and clicking one opens its details with a larger title opposite the close
  button. An external-link icon beside the title opens an available `detail_url`
  in a new tab (instance first, then base node; HTTP/HTTPS only). The context
  panel shows the same icon beside the context, selected view, and selected layer
  names (layer instance first, then base layer).
  If the popup would extend beyond the visible map, the map smoothly
  pans to bring it into view with about 16px of padding, also avoiding the
  ContextPanel's current footprint. Oversized popups scroll
  internally; reduced-motion preferences disable the pan animation.
  When available, an image appears below the title in a responsive
  3:2 frame reserved from the start to prevent loading-related resizing.
  A spinner appears while loading; images fit without cropping or distortion.
  After loading, shorter images shrink the frame to their actual aspect ratio.
  Instance images override base node images; failed images show an error message.
  Node details show the base node's
  `description_long` first, followed by a thin grey divider and the instance's
  `description_long`. If only one description is available, it appears without
  a divider. Settlement nodes use filled circle
  markers in both the map and node menu unless their type has a custom image URL;
  other context nodes use their type's Lucide icon or URL image, scaled nonlinearly from 24
  to 36 pixels for node sizes 1 to 5 at zoom 5. Node symbols, circle markers,
  halos, battle backdrops, and label spacing scale together with zoom.
  Nodes have a minimum 24-pixel-wide
  interaction area. Capital nodes have a bright yellow outline, and capital
  stars are filled with the same color; battle nodes have a subtle red backdrop.
- An **in-app "Draw a new map" mode** for sketching new historical
  boundaries directly on the live basemap and exporting their geometry — see
  "Drawing a new boundary in-app" below.
- In Chrome, trackpad pinch and Ctrl-scroll gestures within the app do not
  zoom the entire page. Normal scrolling, map zoom gestures, keyboard zoom
  shortcuts, and browser-menu zoom remain available.
- A **context selector** populated from the server. It starts with no
  selection and displays loading or error status in the selector's place;
  selecting a context smoothly pans and zooms the map to its
  configured camera and loads its initial view. Camera animations respect
  reduced-motion preferences.
  The right-side "Recenter on context" control smoothly restores that initial
  center and zoom without changing the selected view or layer. It is disabled
  until a context with a valid map center is selected.
  A collapsible panel shows the context's description, time range, and
  timeline of views and their available timeframes, followed by the selected
  view's name and description. Padded dividers separate the sections.
  The selected timeline date is emphasized without changing its layout.
  The timeline scrolls horizontally when its
  labels need more room; descriptions scroll independently and show a
  "More" button with a double-down chevron when there is more text below.
  When vertical space is limited, the selected view description gets more
  room than the context description.
  Clicking it smoothly scrolls that description to the bottom (instantly with
  reduced motion enabled). Selecting a timeline
  entry loads that view and recenters the map to the context's overview camera;
  views without an index appear last.
  Selecting a layer automatically expands the panel and replaces its content with its name, image centered
  in a black frame, and scrolling descriptions: the base layer's general
  description first, then a thin grey divider and the instance's view-specific
  description. If only one description is available, it appears without a
  divider. A fixed **Significant Sites** section lists linked node instances
  horizontally, sorted by node type and name, with their map icons. Long
  site names are truncated; hover to see the full name. Hovering or focusing
  a site highlights its visible map node and shows its map tooltip. Selecting
  a site smoothly focuses its location and opens its node details, even if
  the node is hidden by a map filter. Sites without valid map data report an error.
  Instance images override base layer images when provided.
  A clickable Context/View > Layer breadcrumb reflects the current detail
  hierarchy only while layer details are open; it is hidden at the top-level
  Context/View details. Clicking Context/View from layer details clears the layer
  selection, keeps the selected View, and restores the context and timeline, smoothly returning
  to the camera saved before entering layer details, including its zoom and
  orientation. Switching between layers keeps that original return camera;
  returning to context starts a fresh selection session.
  Clicking the current breadcrumb expands the panel without changing selection.
  A prominent "Zoom Out" button beside the right-side controls performs the
  same return action while layer details are selected (except in draw mode).
  Node detail popups close on Zoom Out, ancestor breadcrumb navigation,
  recentering, and context or View changes, but stay open during ordinary
  panning and zooming.
  On narrow screens, the details panel sits below it to avoid overlap.
  Missing or failed images are indicated in the frame.
  Until a context is selected, the map displays the bundled historical
  overlays and cities.
- A loading overlay appears while server API requests are loading.
  Map interaction remains available while it is displayed.

## Server API URLs

[src/data/api.js](./src/data/api.js) exports an `API` registry containing the
implemented server route URLs, including `nodeTypesUrl`, and a
`viewInstances(contextId, viewId)` builder.
Send API reads through `apiClient.request` from
[src/data/apiClient.js](./src/data/apiClient.js), rather than calling `fetch`
directly, to participate in offline routing. Wrap them with `withLoading` from
`src/data/loading.js` so they participate in the shared loading overlay.
The context selector fetches `API.contextsUrl` on startup. When a context is
selected, the map smoothly transitions to its `center_lng`, `center_lat`, and optional `zoom`
and fetches `API.viewInstances` for its unique view with index 1. Timeline
buttons fetch the same endpoint for the selected view and restore the context's
overview center and zoom. The server
must return linked base nodes, their node types, and layers in that response.
A node type's `icon_name` accepts either a Lucide name (such as `castle`) or an
absolute HTTP(S) image URL, including an S3 URL. URL icons appear on the map,
in the node-type menu, and in Significant Sites, with their original colors
and aspect ratio. Images must allow cross-origin browser access; transparent
backgrounds are recommended. Failed image loads are reported rather than
silently replaced.
Nodes with a missing or unknown icon name use a map pin and are reported. Missing views,
invalid centers, and loading failures are reported on the map. Nodes without
usable base coordinates and size cannot be displayed and are reported.

API URLs default to `http://localhost:3000`. Set `VITE_API_BASE_URL` to the
server root (without `/api`) when running or building Vite to use a different
backend. For example:

```sh
VITE_API_BASE_URL=https://example.com npm run build
```

The server currently allows credential-free cross-origin requests from any
origin. Use an HTTPS backend URL for a deployed HTTPS frontend.

### Offline API data

The app bundles a snapshot of every current backend route, including every
context's views, layers, linked nodes, and node types. A local backend is **not**
required: run `npm run dev` normally, even without internet.

On launch, one shared `/health` check waits at most 1.5 seconds, then selects the
live API or the bundled snapshot. If the browser already reports offline, it
skips the network entirely. Live API reads have a three-second deadline, including
response bodies. A network failure, timeout, or HTTP 5xx switches all subsequent
reads to the snapshot for the rest of the page session; it does not retry the live
server for each timeline selection. Canceled requests and HTTP 4xx responses do
not trigger fallback. Missing views in the snapshot still return errors.

A banner displays the snapshot's export timestamp, including when a local server
is itself serving offline data. Reload the page to retry the live server.
The snapshot can be older than live data; UUIDs are preserved rather than
replaced with seed IDs.

To refresh while online, run `npm run snapshot` from the adjacent
`anaximander-server` checkout with its database configured. That read-only export
updates the complete table snapshot in the server and
[src/data/offline-snapshot.json](./src/data/offline-snapshot.json) here in the
same run. Review both repositories' changes together. New backend endpoints must
be added to the server's exporter before their reads can work offline.

This supports offline **API data**, not a fully cached website or basemap.
You still need the local Vite server (or a locally served build) to load the app,
and externally hosted terrain tiles, fonts, and borders may be unavailable.

## Historical data

Historical layers and nodes come from the server's view instances after a
context is selected; the bundled city and historical-entity files are used
only when no context is selected. Add or associate context records on the server; see its
[endpoint map](https://github.com/ParkerSaussy/anaximander-server/blob/main/docs/ENDPOINT_MAP.md)
and database documentation. Layer-instance geometry and color override the
base layer's values when present.
Layer names are always rendered in black, regardless of the layer color.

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
- **Export** generates a GeoJSON file and a legacy metadata snippet. The
  snippet is not used by the server-backed map.

This is a drawing/export tool only, not a persistence layer. The exported
geometry must be added to the server's historical data separately.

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
