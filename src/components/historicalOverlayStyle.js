import { CITY_INTERACTION_LAYER_ID } from './cityInteractions.js'
import { createMapPointerCursor } from './mapPointerCursor.js'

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
export const BASE_LINE_OPACITY = 0.8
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
const MUTED_OPACITY_FACTOR = 0.3
const MUTED_LABEL_OPACITY = 0.45

/**
 * Highlights the topmost visible historical entity under the pointer —
 * boosting its fill opacity and redrawing its border in black, while switching
 * the cursor to a pointer to signal it's clickable. Nodes take precedence
 * over layers when their interaction targets overlap. Selection keeps the
 * same highlight independently of hover and camera movement.
 */
export function enableHistoricalHover(map, entities, initiallyEnabled = true, onLayerClick) {
  const canvas = map.getCanvas()
  const pointer = createMapPointerCursor(map)
  const overlays = new Map(entities.map((entity) => {
    const [fill, line, label] = historicalLayerIds(entity.id)
    return [fill, { fill, line, label, style: entity.style, entity }]
  }))
  const clickTargets = new Map([...overlays.values()].flatMap((overlay) =>
    [[overlay.fill, overlay.entity], [overlay.line, overlay.entity]]))
  let hovered = null
  let selected = null
  let enabled = initiallyEnabled

  function paint(overlay, highlighted) {
    const muted = selected !== null && overlay !== selected
    highlighted = highlighted && !muted
    const opacityFactor = muted ? MUTED_OPACITY_FACTOR : 1
    if (map.getLayer(overlay.fill)) {
      map.setPaintProperty(overlay.fill, 'fill-opacity',
        highlighted ? Math.min(1, overlay.style.fillOpacity + 0.12) : overlay.style.fillOpacity * opacityFactor)
    }
    if (map.getLayer(overlay.line)) {
      map.setPaintProperty(overlay.line, 'line-width', overlay.style.lineWidth + (highlighted ? 0.6 : 0))
      map.setPaintProperty(overlay.line, 'line-color', highlighted ? HOVER_LINE_COLOR : overlay.style.lineColor)
      map.setPaintProperty(overlay.line, 'line-opacity', highlighted ? HOVERED_LINE_OPACITY : BASE_LINE_OPACITY * opacityFactor)
    }
  }

  function setHovered(next) {
    if (hovered === next) return
    if (hovered && hovered !== selected) paint(hovered, false)
    hovered = next
    if (hovered && hovered !== selected) paint(hovered, true)
  }

  function setSelected(id) {
    const next = id ? overlays.get(historicalLayerIds(id)[0]) ?? null : null
    if (selected === next) return
    selected = next
    for (const overlay of overlays.values()) {
      paint(overlay, overlay === selected || overlay === hovered)
      if (map.getLayer(overlay.label)) {
        map.setPaintProperty(overlay.label, 'text-opacity',
          selected && overlay !== selected ? MUTED_LABEL_OPACITY : 1)
        map.setPaintProperty(overlay.label, 'icon-opacity',
          selected && overlay !== selected ? MUTED_LABEL_OPACITY : 1)
      }
    }
  }

  function onMouseMove(event) {
    if (!enabled) return
    const layers = [...overlays.keys()].filter((id) => map.getLayer(id))
    if (map.getLayer(CITY_INTERACTION_LAYER_ID)) layers.push(CITY_INTERACTION_LAYER_ID)
    const features = layers.length ? map.queryRenderedFeatures(event.point, { layers }) : []
    const overNode = features.some((feature) => feature.layer.id === CITY_INTERACTION_LAYER_ID)
    const feature = overNode ? null : features[0]
    setHovered(feature ? overlays.get(feature.layer.id) : null)
    pointer.set(Boolean(feature))
  }

  function onClick(event) {
    if (!enabled) return
    const layers = [...clickTargets.keys()].filter((id) => map.getLayer(id))
    if (map.getLayer(CITY_INTERACTION_LAYER_ID)) layers.push(CITY_INTERACTION_LAYER_ID)
    const features = layers.length ? map.queryRenderedFeatures(event.point, { layers }) : []
    if (features.some((feature) => feature.layer.id === CITY_INTERACTION_LAYER_ID)) return
    const entity = features[0] && clickTargets.get(features[0].layer.id)
    if (entity) onLayerClick(entity, event)
  }

  const clear = () => {
    setHovered(null)
    pointer.set(false)
  }
  map.on('mousemove', onMouseMove)
  map.on('movestart', clear)
  if (onLayerClick) map.on('click', onClick)
  canvas.addEventListener('mouseleave', clear)

  return {
    setSelected,
    setEnabled(value) {
      enabled = value
      if (!enabled) clear()
    },
    remove() {
      setSelected(null)
      clear()
      map.off('mousemove', onMouseMove)
      map.off('movestart', clear)
      if (onLayerClick) map.off('click', onClick)
      canvas.removeEventListener('mouseleave', clear)
    },
  }
}
