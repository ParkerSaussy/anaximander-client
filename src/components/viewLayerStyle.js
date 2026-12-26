import { BASE_LINE_OPACITY, historicalLayerIds } from './historicalOverlayStyle.js'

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
      data: entity.geojson,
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
