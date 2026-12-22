import { citiesToGeoJSON } from '../data/cities.js'
import { buildHistoricalSourcesAndLayers } from './historicalOverlayStyle.js'
import { BUNDLED_SETTLEMENT_TYPE } from '../data/nodeTypes.js'

export function installBundledMapData(map, entities, cities) {
  const { sources, layers } = buildHistoricalSourcesAndLayers(entities)
  const cityData = citiesToGeoJSON(cities)
  cityData.features.forEach((feature, index) => {
    feature.id = index
    feature.properties.node_type_id = BUNDLED_SETTLEMENT_TYPE
  })

  for (const [id, source] of Object.entries(sources)) map.addSource(id, source)
  for (const layer of layers) map.addLayer(layer, 'country-boundaries')
  map.getSource('cities').setData(cityData)

  return () => {
    map.getSource('cities').setData({ type: 'FeatureCollection', features: [] })
    for (const layer of [...layers].reverse()) if (map.getLayer(layer.id)) map.removeLayer(layer.id)
    for (const id of Object.keys(sources).reverse()) if (map.getSource(id)) map.removeSource(id)
  }
}
