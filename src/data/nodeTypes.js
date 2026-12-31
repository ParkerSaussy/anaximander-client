import { API } from './api.js'
import { apiClient } from './apiClient.js'
import { withLoading } from './loading.js'

export const UNCATEGORIZED_NODE_TYPE = '__uncategorized__'
export const BUNDLED_SETTLEMENT_TYPE = '__bundled_settlement__'

export function isSettlementType(type) {
  return type?.slug === 'town-city-settlement'
}

export function getNodeTypes(signal) {
  return withLoading(async () => {
    const response = await apiClient.request(API.nodeTypesUrl, { signal })
    if (!response.ok) throw new Error(`Node types request failed: HTTP ${response.status}`)
    const data = await response.json()
    const ids = new Set()
    if (!Array.isArray(data?.node_types) || data.node_types.some((type) => {
      if (typeof type?.id !== 'string' || !type.id || ids.has(type.id) ||
          type.id === UNCATEGORIZED_NODE_TYPE || type.id === BUNDLED_SETTLEMENT_TYPE ||
          typeof type.name !== 'string' || !type.name.trim() ||
          typeof type.slug !== 'string' || !type.slug.trim() ||
          (type.icon_name != null && typeof type.icon_name !== 'string')) return true
      ids.add(type.id)
      return false
    })) {
      throw new Error('Node types request returned an unexpected response')
    }
    return data.node_types
  })
}

function nodeTypeIds(types, selected) {
  const known = types.map((type) => type.id)
  const selectedIds = types.filter((type) => selected.has(type.id)).map((type) => type.id)
  const settlements = types.filter(isSettlementType)
  if (settlements.length) {
    known.push(BUNDLED_SETTLEMENT_TYPE)
    if (settlements.some((type) => selected.has(type.id))) selectedIds.push(BUNDLED_SETTLEMENT_TYPE)
  }
  return { known, selectedIds }
}

export function isNodeTypeVisible(typeId, types, selected) {
  const { known, selectedIds } = nodeTypeIds(types, selected)
  return selectedIds.includes(typeId) || (selected.has(UNCATEGORIZED_NODE_TYPE) && !known.includes(typeId))
}

export function nodeTypeFilter(types, selected) {
  const { known, selectedIds } = nodeTypeIds(types, selected)
  const id = ['coalesce', ['get', 'node_type_id'], '']
  const included = ['in', id, ['literal', selectedIds]]
  return selected.has(UNCATEGORIZED_NODE_TYPE)
    ? ['any', included, ['!', ['in', id, ['literal', known]]]]
    : included
}
