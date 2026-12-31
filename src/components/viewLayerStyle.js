import { BASE_LINE_OPACITY, historicalLayerIds } from './historicalOverlayStyle.js'

// Pieces closer than this (in degrees) to a larger labelled piece share its label.
const LABEL_SPACING = 0.3

function bounds(ring) {
  const xs = ring.map(([x]) => x)
  const ys = ring.map(([, y]) => y)
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
}

function ringArea(ring) {
  return Math.abs(ring.reduce((sum, [x, y], i) => {
    const [nextX, nextY] = ring[(i + 1) % ring.length]
    return sum + x * nextY - nextX * y
  }, 0)) / 2
}

// MapLibre labels every polygon of a territory, so flag offshore islands to skip.
function flagUnlabelledPieces(geojson, features) {
  const pieces = features.flatMap((feature) => {
    if (feature.geometry?.type !== 'MultiPolygon') return [feature]
    return feature.geometry.coordinates.map((coordinates) => ({
      ...feature, geometry: { type: 'Polygon', coordinates },
    }))
  })
  if (pieces.length < 2 || pieces.some((piece) => piece.geometry?.type !== 'Polygon')) return geojson

  const labelled = []
  const unlabelled = new Set()
  const bySize = [...pieces].sort((a, b) => ringArea(b.geometry.coordinates[0]) - ringArea(a.geometry.coordinates[0]))
  for (const piece of bySize) {
    const [west, south, east, north] = bounds(piece.geometry.coordinates[0])
    const nearby = labelled.some(([w, s, e, n]) => (
      Math.hypot(Math.max(0, w - east, west - e), Math.max(0, s - north, south - n)) < LABEL_SPACING
    ))
    if (nearby) unlabelled.add(piece)
    else labelled.push([west, south, east, north])
  }
  return {
    type: 'FeatureCollection',
    features: pieces.map((piece) => (unlabelled.has(piece)
      ? { ...piece, properties: { ...piece.properties, unlabelled: true } }
      : piece)),
  }
}

export function viewLayerStyle(entity) {
  const [fillId, lineId, labelId] = historicalLayerIds(entity.id)
  const sourceId = `historical-${entity.id}`
  const features = entity.geojson.type === 'FeatureCollection'
    ? entity.geojson.features
    : entity.geojson.type === 'Feature' ? [entity.geojson] : []
  const credits = [...new Set(features.map((feature) => feature.properties?.source)
    .filter((source) => typeof source === 'string' && source.trim()))]
    .map((source) => source.replace(/[&<>"']/g, (character) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[character]))
  return {
    sourceId,
    source: {
      type: 'geojson',
      data: flagUnlabelledPieces(entity.geojson, features),
      ...(credits.length ? { attribution: credits.join('; ') } : {}),
    },
    layers: [
      {
        id: fillId, type: 'fill', source: sourceId,
        paint: { 'fill-color': entity.style.fillColor, 'fill-opacity': entity.style.fillOpacity },
      },
      {
        id: lineId, type: 'line', source: sourceId,
        paint: { 'line-color': entity.style.lineColor, 'line-width': entity.style.lineWidth, 'line-opacity': BASE_LINE_OPACITY },
      },
      {
        id: labelId, type: 'symbol', source: sourceId,
        filter: ['!', ['has', 'unlabelled']],
        layout: {
          'text-field': entity.name,
          'text-font': ['Open Sans Semibold'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 2, 12, 5, 16, 8, 20],
          'text-max-width': 8,
        },
        paint: {
          'text-color': '#1a1a1a',
          'text-halo-color': 'rgba(255, 255, 255, 0.85)',
          'text-halo-width': 1.4,
        },
      },
    ],
  }
}
