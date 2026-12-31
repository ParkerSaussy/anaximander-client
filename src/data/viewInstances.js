import { API } from './api.js'
import { apiClient } from './apiClient.js'
import { withLoading } from './loading.js'
import { isSettlementType } from './nodeTypes.js'
import { isImageIcon } from './nodeIconNames.js'

export function getViewInstances(contextId, viewId, signal) {
  return withLoading(async () => {
    const response = await apiClient.request(API.viewInstances(contextId, viewId), { signal })
    if (!response.ok) {
      throw new Error(`View instances request failed: HTTP ${response.status}`)
    }
    const data = await response.json()
    if (!Array.isArray(data?.layer_instances) || !Array.isArray(data?.node_instances) ||
        (data.direct_node_instance_ids !== undefined &&
          (!Array.isArray(data.direct_node_instance_ids) ||
            data.direct_node_instance_ids.some((id) => typeof id !== 'string' || !id)))) {
      throw new Error('View instances request returned an unexpected response')
    }
    return data
  })
}

export function getInitialView(context) {
  const views = Array.isArray(context.views) ? context.views.filter((view) => view?.index === 1) : []
  if (views.length !== 1 || typeof views[0].id !== 'string' || !views[0].id) {
    throw new Error('This context must have exactly one view with index 1.')
  }
  return views[0]
}

export function getOrderedViews(context) {
  return [...context.views].sort((a, b) => {
    if (a.index == null) return b.index == null ? 0 : 1
    if (b.index == null) return -1
    return a.index - b.index
  })
}

export function prepareContext(context) {
  const warnings = []
  let camera = null
  if (Number.isFinite(context.center_lat) && Math.abs(context.center_lat) <= 90 &&
      Number.isFinite(context.center_lng) && Math.abs(context.center_lng) <= 180) {
    camera = { center: [context.center_lng, context.center_lat] }
    if (context.zoom != null) {
      if (Number.isFinite(context.zoom) && context.zoom >= 0 && context.zoom <= 24) camera.zoom = context.zoom
      else warnings.push('This context has an invalid zoom level.')
    }
  } else {
    warnings.push('This context has no valid map center.')
  }
  let view = null
  try {
    view = getInitialView(context)
  } catch (error) {
    warnings.push(error.message)
  }
  return { camera, view, warnings }
}

function isGeoJSON(value) {
  if (!value || typeof value !== 'object') return false
  if (value.type === 'FeatureCollection') {
    return Array.isArray(value.features) && value.features.every((feature) => feature?.type === 'Feature' && isGeoJSON(feature))
  }
  if (value.type === 'Feature') return value.geometry === null || isGeoJSON(value.geometry)
  if (value.type === 'GeometryCollection') {
    return Array.isArray(value.geometries) && value.geometries.every(isGeoJSON)
  }
  return ['Polygon', 'MultiPolygon', 'LineString', 'MultiLineString', 'Point', 'MultiPoint'].includes(value.type) &&
    Array.isArray(value.coordinates)
}

export function buildViewData({ layer_instances: layers, node_instances: nodes, direct_node_instance_ids: directNodeIds = [] }) {
  if (!Array.isArray(directNodeIds) || directNodeIds.some((id) => typeof id !== 'string' || !id)) {
    throw new Error('Invalid direct node instance IDs in view response')
  }
  const nodeIds = new Set(directNodeIds)
  const layerIds = new Set()
  const entities = layers.map((instance) => {
    if (typeof instance?.id !== 'string' || !instance.id ||
        typeof instance.name !== 'string' || !instance.name.trim() ||
        !Array.isArray(instance.node_instance_ids) ||
        instance.node_instance_ids.some((id) => typeof id !== 'string' || !id)) {
      throw new Error('Invalid layer instance in view response')
    }
    if (layerIds.has(instance.id)) throw new Error(`Duplicate layer instance: ${instance.id}`)
    layerIds.add(instance.id)
    instance.node_instance_ids.forEach((id) => nodeIds.add(id))
    const color = instance.color ?? instance.layer?.color ?? '#8a5a17'
    if (!/^#[0-9a-f]{6}$/i.test(color)) throw new Error(`Invalid color for layer ${instance.name}`)
    const geojson = instance.geojson ?? instance.layer?.geojson ?? null
    if (geojson !== null && !isGeoJSON(geojson)) {
      throw new Error(`Invalid geometry for layer ${instance.name}`)
    }
    return {
      id: instance.id,
      name: instance.name,
      layerDescriptionLong: instance.layer?.description_long ?? '',
      description_long: instance.description_long ?? '',
      detail_url: instance.detail_url ?? instance.layer?.detail_url ?? null,
      image_url: instance.image_url ?? instance.layer?.image_url ?? null,
      image_caption: instance.image_caption ?? instance.layer?.image_caption ?? '',
      label_icon_url: instance.label_icon_url ?? instance.layer?.label_icon_url ?? null,
      nodeIds: instance.node_instance_ids,
      geojson,
      style: { fillColor: color, fillOpacity: 0.6, lineColor: color, lineWidth: 2 },
    }
  })

  const features = []
  const unavailable = []
  const seen = new Set()
  const sitesById = new Map()
  for (const instance of nodes) {
    if (!instance || typeof instance.id !== 'string' || !instance.id) {
      throw new Error('Invalid node instance in view response')
    }
    if (!nodeIds.has(instance.id) || seen.has(instance.id)) continue
    seen.add(instance.id)
    const node = instance.node
    const nodeType = node?.node_type
    sitesById.set(instance.id, {
      id: instance.id,
      name: typeof instance.name === 'string' && instance.name.trim() ? instance.name : instance.id,
      type: {
        id: nodeType?.id ?? node?.node_type_id ?? nodeType?.slug ?? '__uncategorized__',
        name: nodeType?.name || 'Uncategorized',
        slug: nodeType?.slug ?? null,
        icon_name: nodeType?.icon_name ?? null,
      },
    })
    if (!node || !Number.isFinite(node.lat) || Math.abs(node.lat) > 90 ||
        !Number.isFinite(node.long) || Math.abs(node.long) > 180 ||
        !Number.isInteger(node.size) || node.size < 1 || node.size > 5) {
      unavailable.push(instance.name || instance.id)
      continue
    }
    if (typeof instance.name !== 'string' || !instance.name.trim()) {
      throw new Error('Invalid node instance name in view response')
    }
    features.push({
      type: 'Feature',
      id: features.length,
      properties: {
        node_instance_id: instance.id,
        name: instance.name,
        nodeDescriptionLong: node.description_long ?? '',
        description: instance.description_long ?? '',
        image_url: instance.image_url ?? node.image_url ?? null,
        detail_url: instance.detail_url ?? node.detail_url ?? null,
        founded: node.founded ?? null,
        size: node.size,
        ...(isSettlementType(node.node_type) && !isImageIcon(node.node_type?.icon_name)
          ? {}
          : { icon: typeof node.node_type?.icon_name === 'string' ? node.node_type.icon_name : '' }),
        node_type_slug: node.node_type?.slug ?? null,
        node_type_id: node.node_type?.id ?? node.node_type_id ?? null,
      },
      geometry: { type: 'Point', coordinates: [node.long, node.lat] },
    })
  }
  for (const id of nodeIds) {
    if (!seen.has(id)) unavailable.push(id)
  }
  for (const entity of entities) {
    entity.sites = [...new Set(entity.nodeIds)]
      .map((id) => sitesById.get(id))
      .filter(Boolean)
      .sort((a, b) => {
        const unknownA = a.type.name === 'Uncategorized'
        const unknownB = b.type.name === 'Uncategorized'
        return Number(unknownA) - Number(unknownB) ||
          a.type.name.localeCompare(b.type.name) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id)
      })
  }
  return { entities, features, unavailable, directNodeIds, withoutGeometry: entities.filter((entity) => entity.geojson === null).map((entity) => entity.name) }
}

export function visibleViewNodes(viewData, visibleLayerIds) {
  const ids = new Set([
    ...(viewData.directNodeIds ?? []),
    ...viewData.entities.filter((entity) => visibleLayerIds.has(entity.id)).flatMap((entity) => entity.nodeIds),
  ])
  return { type: 'FeatureCollection', features: viewData.features.filter((feature) => ids.has(feature.properties.node_instance_id)) }
}
