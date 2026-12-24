const MAP_MARGIN = 24
const MIN_OPEN_SPACE = 32

export function layerBounds(geojson, clickLongitude) {
  let west = Infinity
  let south = Infinity
  let east = -Infinity
  let north = -Infinity
  const intervals = []

  function coordinates(value, interval) {
    if (!Array.isArray(value)) throw new Error('Invalid layer coordinates.')
    if (typeof value[0] === 'number') {
      const [lng, lat] = value
      if (!Number.isFinite(lng) || !Number.isFinite(lat) || Math.abs(lat) > 90) {
        throw new Error('Invalid layer coordinates.')
      }
      west = Math.min(west, lng)
      south = Math.min(south, lat)
      east = Math.max(east, lng)
      north = Math.max(north, lat)
      interval[0] = Math.min(interval[0], lng)
      interval[1] = Math.max(interval[1], lng)
    } else {
      value.forEach((part) => coordinates(part, interval))
    }
  }

  function component(value) {
    const interval = [Infinity, -Infinity]
    coordinates(value, interval)
    if (Number.isFinite(interval[0])) intervals.push(interval)
  }

  function visit(value) {
    if (!value) return
    if (value.type === 'FeatureCollection') value.features.forEach(visit)
    else if (value.type === 'Feature') visit(value.geometry)
    else if (value.type === 'GeometryCollection') value.geometries.forEach(visit)
    else if (['MultiPoint', 'MultiLineString', 'MultiPolygon'].includes(value.type)) {
      value.coordinates.forEach(component)
    } else component(value.coordinates)
  }

  visit(geojson)
  if (!Number.isFinite(west)) throw new Error('The layer has no boundary coordinates.')
  const anchor = Number.isFinite(clickLongitude) ? clickLongitude : (west + east) / 2

  // Keep each connected component intact, then cut the world at the largest empty longitude gap.
  if (intervals.every(([start, end]) => end - start < 360)) {
    const segments = intervals.flatMap(([start, end]) => {
      const normalized = ((start % 360) + 360) % 360
      const finish = normalized + end - start
      return finish <= 360 ? [[normalized, finish]] : [[normalized, 360], [0, finish - 360]]
    }).sort((a, b) => a[0] - b[0])
    const merged = []
    for (const [start, end] of segments) {
      const last = merged[merged.length - 1]
      if (last && start <= last[1]) last[1] = Math.max(last[1], end)
      else merged.push([start, end])
    }
    let largestGap = -1
    for (let i = 0; i < merged.length; i++) {
      const end = merged[i][1]
      const next = merged[(i + 1) % merged.length][0] + (i === merged.length - 1 ? 360 : 0)
      if (next - end > largestGap) {
        largestGap = next - end
        west = next
        east = end + 360
      }
    }
  }
  const offset = 360 * Math.round((anchor - (west + east) / 2) / 360)
  return [[west + offset, south], [east + offset, north]]
}

export function layerFocusPadding(mapRect, panelRect) {
  const { width, height } = mapRect
  const margin = MAP_MARGIN
  const candidates = []
  function add(left, top, right, bottom) {
    const padding = { left: left + margin, top: top + margin, right: right + margin, bottom: bottom + margin }
    const availableWidth = width - padding.left - padding.right
    const availableHeight = height - padding.top - padding.bottom
    if (availableWidth >= MIN_OPEN_SPACE && availableHeight >= MIN_OPEN_SPACE) {
      candidates.push({ padding, area: availableWidth * availableHeight })
    }
  }

  const left = panelRect && Math.max(0, panelRect.left - mapRect.left)
  const top = panelRect && Math.max(0, panelRect.top - mapRect.top)
  const right = panelRect && Math.min(width, panelRect.right - mapRect.left)
  const bottom = panelRect && Math.min(height, panelRect.bottom - mapRect.top)
  if (!panelRect || right <= left || bottom <= top) {
    add(0, 0, 0, 0)
  } else {
    add(right, 0, 0, 0)
    add(0, bottom, 0, 0)
    add(0, 0, width - left, 0)
    add(0, 0, 0, height - top)
  }
  if (!candidates.length) {
    throw new Error('Not enough open map space. Collapse the context panel or enlarge the window.')
  }
  return candidates.reduce((best, candidate) => candidate.area > best.area ? candidate : best).padding
}

export function focusLayer(map, entity, panel, clickLongitude) {
  const bounds = layerBounds(entity.geojson, clickLongitude)
  const mapRect = map.getContainer().getBoundingClientRect()
  const panelRect = panel && !panel.hidden ? panel.getBoundingClientRect() : null
  const padding = layerFocusPadding(mapRect, panelRect)
  const camera = map.cameraForBounds(bounds, { padding, bearing: map.getBearing(), maxZoom: Math.min(14, map.getMaxZoom()) })
  if (!camera || !Number.isFinite(camera.zoom) || camera.zoom < map.getMinZoom()) {
    throw new Error('The layer bounds cannot be fitted in the open map space.')
  }

  const center = map.getCenter()
  const previousCamera = {
    center: [center.lng, center.lat],
    zoom: map.getZoom(),
    bearing: map.getBearing(),
    pitch: map.getPitch(),
    roll: map.getRoll(),
  }
  map.easeTo({ ...camera, pitch: 0, roll: 0, duration: 900 })
  return previousCamera
}
