/**
 * Generates MapLibre style sources/layers from HISTORICAL_ENTITIES
 * (src/data/historicalEntities.js), so MapView.jsx's style definition
 * doesn't need a hand-written source + fill/line/label block per entity —
 * adding a new historical overlay only means adding an entry to that
 * index (plus a geometry file), not editing this generation logic.
 */

/** The fill/line/label layer ids generated for a given entity id. */
export function historicalLayerIds(entityId) {
  return [`historical-${entityId}-fill`, `historical-${entityId}-line`, `historical-${entityId}-label`]
}

// Borders are dimmed at rest and brought to full opacity on hover (see
// enableHistoricalHover below), so the currently-hovered entity's outline
// reads clearly against the others.
const BASE_LINE_OPACITY = 0.6
const HOVERED_LINE_OPACITY = 1

/**
 * Builds the `sources` and `layers` MapLibre style fragments covering every
 * entity in `entities`. The caller is responsible for merging these into
 * the rest of the style (sources as an object spread, layers inserted at
 * the right position for draw order).
 */
export function buildHistoricalSourcesAndLayers(entities) {
  const sources = {}
  const layers = []

  for (const entity of entities) {
    const sourceId = `historical-${entity.id}`
    const [fillId, lineId, labelId] = historicalLayerIds(entity.id)
    // Layers for entities that start hidden get `visibility: 'none'` baked
    // into the style itself (not just set at runtime by the menu
    // control), so there's no flash of visible content before the
    // control's initial-state logic runs on load.
    const visibility = entity.initiallyVisible === false ? 'none' : 'visible'

    // Entities without a source URL (e.g. hand-traced data with no
    // canonical web source) render their credit as plain text instead of
    // a dead/empty link.
    const sourceCredit = entity.source.url
      ? `<a href="${entity.source.url}">${entity.source.name}</a>`
      : entity.source.name

    sources[sourceId] = {
      type: 'geojson',
      data: entity.file,
      attribution:
        `Historical boundaries (${entity.yearLabel}) &copy; ` +
        `${sourceCredit} contributors (${entity.source.license})`,
    }

    layers.push(
      {
        id: fillId,
        type: 'fill',
        source: sourceId,
        layout: { visibility },
        paint: {
          'fill-color': entity.style.fillColor,
          'fill-opacity': entity.style.fillOpacity,
        },
      },
      {
        id: lineId,
        type: 'line',
        source: sourceId,
        layout: { visibility },
        paint: {
          'line-color': entity.style.lineColor,
          'line-width': entity.style.lineWidth,
          // Dimmed by default so the hover highlight (full opacity, see
          // enableHistoricalHover) stands out against unhovered borders.
          'line-opacity': BASE_LINE_OPACITY,
        },
      },
      {
        id: labelId,
        type: 'symbol',
        source: sourceId,
        layout: {
          visibility,
          // MapLibre places one label per (multi)polygon feature at its
          // visual center by default, so this renders inside the shape.
          // A literal (rather than ['get', 'NAME']) keeps entity.name in
          // historicalEntities.js as the single source of truth for the
          // label, independent of whatever properties live in the
          // GeoJSON feature itself.
          'text-field': entity.name,
          'text-font': ['Open Sans Semibold'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 2, 12, 5, 16, 8, 20],
          'text-max-width': 8,
        },
        paint: {
          'text-color': entity.style.textColor,
          'text-halo-color': 'rgba(255, 255, 255, 0.85)',
          'text-halo-width': 1.4,
        },
      },
    )
  }

  return { sources, layers }
}

// Border color used to highlight whichever entity is currently hovered,
// overriding its own lineColor so the boundary reads clearly regardless
// of the entity's own fill/line colors.
const HOVER_LINE_COLOR = '#000000'
const HOVER_LABEL_SIZE = ['interpolate', ['linear'], ['zoom'], 2, 15, 5, 20, 8, 25]

/**
 * Highlights the topmost visible historical entity under the pointer —
 * boosting its fill opacity, redrawing its border in black, and emphasizing
 * its label — and switches the cursor to a pointer to signal it's clickable.
 */
export function enableHistoricalHover(map, entities, initiallyEnabled = true) {
  const canvas = map.getCanvas()
  const overlays = new Map(entities.map((entity) => {
    const [fill, line, label] = historicalLayerIds(entity.id)
    return [fill, { fill, line, label, style: entity.style }]
  }))
  let hovered = null
  let originalLabel = null
  let enabled = initiallyEnabled

  function setHovered(next) {
    if (hovered === next) return
    if (hovered) {
      if (map.getLayer(hovered.fill)) map.setPaintProperty(hovered.fill, 'fill-opacity', hovered.style.fillOpacity)
      if (map.getLayer(hovered.line)) {
        map.setPaintProperty(hovered.line, 'line-width', hovered.style.lineWidth)
        map.setPaintProperty(hovered.line, 'line-color', hovered.style.lineColor)
        map.setPaintProperty(hovered.line, 'line-opacity', BASE_LINE_OPACITY)
      }
      if (originalLabel && map.getLayer(hovered.label)) {
        map.setLayoutProperty(hovered.label, 'text-font', originalLabel.font)
        map.setLayoutProperty(hovered.label, 'text-size', originalLabel.size)
      }
      originalLabel = null
    }
    hovered = next
    if (hovered) {
      map.setPaintProperty(hovered.fill, 'fill-opacity', Math.min(1, hovered.style.fillOpacity + 0.12))
      if (map.getLayer(hovered.line)) {
        map.setPaintProperty(hovered.line, 'line-width', hovered.style.lineWidth + 0.6)
        map.setPaintProperty(hovered.line, 'line-color', HOVER_LINE_COLOR)
        map.setPaintProperty(hovered.line, 'line-opacity', HOVERED_LINE_OPACITY)
      }
      if (map.getLayer(hovered.label)) {
        originalLabel = {
          font: map.getLayoutProperty(hovered.label, 'text-font'),
          size: map.getLayoutProperty(hovered.label, 'text-size'),
        }
        map.setLayoutProperty(hovered.label, 'text-font', ['Noto Sans Bold'])
        map.setLayoutProperty(hovered.label, 'text-size', HOVER_LABEL_SIZE)
      }
    }
    canvas.style.cursor = hovered ? 'pointer' : ''
  }

  function onMouseMove(event) {
    if (!enabled) return
    const layers = [...overlays.keys()].filter((id) => map.getLayer(id))
    const feature = layers.length ? map.queryRenderedFeatures(event.point, { layers })[0] : null
    setHovered(feature ? overlays.get(feature.layer.id) : null)
  }

  const clear = () => setHovered(null)
  map.on('mousemove', onMouseMove)
  map.on('movestart', clear)
  canvas.addEventListener('mouseleave', clear)

  return {
    setEnabled(value) {
      enabled = value
      if (!enabled) clear()
    },
    remove() {
      clear()
      map.off('mousemove', onMouseMove)
      map.off('movestart', clear)
      canvas.removeEventListener('mouseleave', clear)
    },
  }
}
