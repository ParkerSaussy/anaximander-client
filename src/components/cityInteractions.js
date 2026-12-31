import { createMapPointerCursor } from './mapPointerCursor.js'
import { layerFocusPadding } from './layerFocus.js'

export const CITY_INTERACTION_LAYER_ID = 'city-hit-targets'
const HOVER_FADE_DURATION = 150

function coordinatesForLongitude(feature, lng) {
  const coordinates = feature.geometry.coordinates.slice()
  while (Math.abs(lng - coordinates[0]) > 180) {
    coordinates[0] += lng > coordinates[0] ? 360 : -360
  }
  return coordinates
}

export function enableCityInteractions(map, popup, hoverPopup, initiallyEnabled = true) {
  let enabled = initiallyEnabled
  let showingPointer = false
  let hoveredCityId = null
  let selectedCityId = null
  let touch = null
  let restoreZoomTimer = null
  let restoreZoom = false
  let lastTouch = null
  let hoverFrame = null
  let hoverOrigin = null
  let pendingSite = null
  const canvas = map.getCanvas()
  const pointer = createMapPointerCursor(map)
  const view = canvas.ownerDocument.defaultView

  function closestFeature(event) {
    if (event.features.length === 1) return event.features[0]
    let closest = event.features[0]
    let distance = Infinity
    for (const feature of event.features) {
      const point = map.project(coordinatesForLongitude(feature, event.lngLat.lng))
      const candidate = Math.hypot(event.point.x - point.x, event.point.y - point.y)
      if (candidate < distance) {
        closest = feature
        distance = candidate
      }
    }
    return closest
  }

  function restoreDoubleClickZoom() {
    clearTimeout(restoreZoomTimer)
    restoreZoomTimer = null
    if (restoreZoom) map.doubleClickZoom.enable()
    restoreZoom = false
  }

  function clearHoveredCity() {
    if (hoverFrame !== null) {
      view.cancelAnimationFrame(hoverFrame)
      hoverFrame = null
    }
    if (hoveredCityId !== null) {
      map.setFeatureState({ source: 'cities', id: hoveredCityId }, { hover: false, hoverProgress: 0 })
      hoveredCityId = null
    }
  }

  function clearPointer() {
    clearHoveredCity()
    hoverOrigin = null
    hoverPopup.remove()
    if (showingPointer) {
      pointer.set(false)
      showingPointer = false
    }
  }

  function showHover(feature, lng, origin) {
    hoverOrigin = origin
    if (feature.id === hoveredCityId) return
    clearHoveredCity()
    hoveredCityId = feature.id
    const reducedMotion = view.matchMedia('(prefers-reduced-motion: reduce)').matches
    map.setFeatureState({ source: 'cities', id: hoveredCityId }, { hover: true, hoverProgress: reducedMotion ? 1 : 0 })
    if (!reducedMotion) {
      const start = view.performance.now()
      function animateHover(time) {
        const progress = Math.max(0, Math.min((time - start) / HOVER_FADE_DURATION, 1))
        map.setFeatureState({ source: 'cities', id: hoveredCityId }, { hoverProgress: 1 - (1 - progress) ** 2 })
        hoverFrame = progress < 1 ? view.requestAnimationFrame(animateHover) : null
      }
      hoverFrame = view.requestAnimationFrame(animateHover)
    }
    const coordinates = coordinatesForLongitude(feature, lng)
    hoverPopup.setLngLat(coordinates).setText(feature.properties.name).addTo(map)
  }

  function onMove(event) {
    if (!enabled) return
    pointer.set(true)
    showingPointer = true
    showHover(closestFeature(event), event.lngLat.lng, 'map')
  }

  function onMapLeave() {
    if (hoverOrigin === 'map') clearPointer()
  }

  function cancelSiteFocus() {
    if (pendingSite) map.off('moveend', pendingSite)
    pendingSite = null
  }

  function activateCity(feature, lng, toggle = true) {
    cancelSiteFocus()
    if (toggle && popup.isOpen() && selectedCityId === feature.id) {
      popup.remove()
      return
    }
    selectedCityId = feature.id
    const coordinates = coordinatesForLongitude(feature, lng)
    const document = canvas.ownerDocument
    const content = document.createElement('div')
    const title = document.createElement('strong')
    title.className = 'city-popup__title'
    title.textContent = feature.properties.name
    const detailUrl = feature.properties.detail_url
    if (detailUrl) {
      if (URL.canParse(detailUrl) && ['https:', 'http:'].includes(new URL(detailUrl).protocol)) {
        const link = document.createElement('a')
        link.className = 'city-popup__detail-link'
        link.href = detailUrl
        link.target = '_blank'
        link.rel = 'noopener noreferrer'
        link.setAttribute('aria-label', `Open details for ${feature.properties.name} in a new tab`)
        link.title = 'Open in a new tab'
        const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
        icon.setAttribute('viewBox', '0 0 16 16')
        icon.setAttribute('aria-hidden', 'true')
        icon.setAttribute('focusable', 'false')
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
        path.setAttribute('d', 'M9 2h5v5M14 2 7 9M6 3H3v10h10v-3')
        path.setAttribute('fill', 'none')
        path.setAttribute('stroke', 'currentColor')
        path.setAttribute('stroke-width', '1.5')
        icon.append(path)
        link.append(icon)
        title.append(link)
      } else {
        console.warn(`Invalid detail URL for ${feature.properties.name}:`, detailUrl)
      }
    }
    content.append(title)
    if (feature.properties.image_url) {
      const frame = document.createElement('div')
      frame.className = 'city-popup__image-frame'
      frame.setAttribute('aria-busy', 'true')
      const loading = document.createElement('span')
      loading.className = 'city-popup__image-loading'
      loading.setAttribute('role', 'status')
      loading.setAttribute('aria-label', 'Loading node image')
      const spinner = document.createElement('span')
      spinner.className = 'loading-spinner__ring'
      spinner.setAttribute('aria-hidden', 'true')
      loading.append(spinner)
      const image = document.createElement('img')
      image.className = 'city-popup__image'
      image.alt = feature.properties.name
      image.hidden = true
      image.addEventListener('load', () => {
        if (image.naturalWidth > 0 && image.naturalHeight > 0) {
          frame.style.aspectRatio = String(Math.max(1.5, image.naturalWidth / image.naturalHeight))
        }
        loading.remove()
        image.hidden = false
        frame.setAttribute('aria-busy', 'false')
      }, { once: true })
      image.addEventListener('error', () => {
        console.error(`Unable to load image for ${feature.properties.name}:`, feature.properties.image_url)
        const message = document.createElement('p')
        message.textContent = 'Unable to load node image.'
        message.setAttribute('role', 'status')
        frame.replaceChildren(message)
        frame.setAttribute('aria-busy', 'false')
      }, { once: true })
      frame.append(loading, image)
      image.src = feature.properties.image_url
      content.append(frame)
    }
    if (feature.properties.founded != null) {
      const founded = document.createElement('p')
      founded.className = 'city-popup__founded'
      founded.textContent = `Founded ${feature.properties.founded}`
      content.append(founded)
    }
    const { nodeDescriptionLong, description } = feature.properties
    for (const [index, text] of [nodeDescriptionLong, description].entries()) {
      if (!text) continue
      if (index === 1 && nodeDescriptionLong) {
        const divider = document.createElement('hr')
        divider.className = 'city-popup__description-divider'
        content.append(divider)
      }
      const paragraph = document.createElement('p')
      paragraph.className = 'city-popup__description'
      paragraph.textContent = text
      content.append(paragraph)
    }
    popup.setLngLat(coordinates).setDOMContent(content).addTo(map)
  }

  function onClick(event) {
    if (!enabled) return
    const original = event.originalEvent
    if (
      lastTouch && original &&
      original.sourceCapabilities?.firesTouchEvents !== false &&
      original.timeStamp - lastTouch.time >= 0 && original.timeStamp - lastTouch.time < 800 &&
      Math.hypot(event.point.x - lastTouch.x, event.point.y - lastTouch.y) < 25
    ) return
    activateCity(closestFeature(event), event.lngLat.lng)
  }

  function onTouchStart(event) {
    if (!enabled || event.originalEvent.touches.length !== 1 || touch) return
    restoreDoubleClickZoom()
    touch = {
      feature: closestFeature(event),
      point: event.point,
      time: event.originalEvent.timeStamp,
      moved: false,
    }
    if (map.doubleClickZoom.isEnabled()) {
      map.doubleClickZoom.disable()
      restoreZoom = true
    }
  }

  function onTouchMove(event) {
    if (touch && (
      event.originalEvent.touches.length !== 1 ||
      Math.hypot(event.point.x - touch.point.x, event.point.y - touch.point.y) > 10
    )) touch.moved = true
  }

  function onAdditionalTouch(event) {
    if (touch && event.originalEvent.touches.length > 1) touch.moved = true
  }

  function onTouchEnd(event) {
    if (!touch || event.originalEvent.touches.length !== 0) return
    const wasTap = enabled && !touch.moved &&
      event.originalEvent.timeStamp - touch.time < 500 &&
      Math.hypot(event.point.x - touch.point.x, event.point.y - touch.point.y) <= 10
    if (wasTap) {
      if (event.originalEvent.cancelable) event.originalEvent.preventDefault()
      lastTouch = { x: event.point.x, y: event.point.y, time: event.originalEvent.timeStamp }
      activateCity(touch.feature, event.lngLat.lng)
    }
    touch = null
    // Let MapLibre finish processing this touchend before re-enabling tap zoom.
    restoreZoomTimer = setTimeout(restoreDoubleClickZoom, 0)
  }

  function onTouchCancel() {
    touch = null
    restoreDoubleClickZoom()
  }

  function onDoubleClick(event) {
    if (enabled) event.preventDefault()
  }

  map.on('mousemove', CITY_INTERACTION_LAYER_ID, onMove)
  map.on('mouseleave', CITY_INTERACTION_LAYER_ID, onMapLeave)
  map.on('click', CITY_INTERACTION_LAYER_ID, onClick)
  map.on('dblclick', CITY_INTERACTION_LAYER_ID, onDoubleClick)
  map.on('touchstart', CITY_INTERACTION_LAYER_ID, onTouchStart)
  map.on('touchstart', onAdditionalTouch)
  map.on('touchmove', onTouchMove)
  map.on('touchend', onTouchEnd)
  map.on('touchcancel', onTouchCancel)
  map.on('movestart', clearPointer)
  map.on('dragstart', cancelSiteFocus)

  return {
    focusSite(feature, panel) {
      if (!enabled) return
      const mapRect = map.getContainer().getBoundingClientRect()
      const panelRect = panel && !panel.hidden ? panel.getBoundingClientRect() : null
      const padding = layerFocusPadding(mapRect, panelRect)
      const coordinates = coordinatesForLongitude(feature, map.getCenter().lng)
      cancelSiteFocus()
      map.stop()
      popup.remove()
      selectedCityId = null
      pendingSite = () => {
        pendingSite = null
        activateCity(feature, coordinates[0], false)
      }
      map.once('moveend', pendingSite)
      try {
        map.easeTo({
          center: coordinates,
          zoom: Math.max(map.getZoom(), Math.min(10.5, map.getMaxZoom())),
          offset: [(padding.left - padding.right) / 2, (padding.top - padding.bottom) / 2],
          duration: 900,
        })
      } catch (error) {
        cancelSiteFocus()
        throw error
      }
    },
    setSiteHover(feature, lng) {
      if (!feature) {
        if (hoverOrigin === 'site') clearPointer()
        return
      }
      if (!enabled) return
      if (showingPointer) {
        pointer.set(false)
        showingPointer = false
      }
      showHover(feature, lng, 'site')
    },
    closeDetails() {
      cancelSiteFocus()
      popup.remove()
      selectedCityId = null
    },
    setEnabled(value) {
      enabled = value
      if (!enabled) {
        cancelSiteFocus()
        onTouchCancel()
        clearPointer()
        popup.remove()
      }
    },
    remove() {
      cancelSiteFocus()
      clearPointer()
      onTouchCancel()
      popup.remove()
      map.off('mousemove', CITY_INTERACTION_LAYER_ID, onMove)
      map.off('mouseleave', CITY_INTERACTION_LAYER_ID, onMapLeave)
      map.off('click', CITY_INTERACTION_LAYER_ID, onClick)
      map.off('dblclick', CITY_INTERACTION_LAYER_ID, onDoubleClick)
      map.off('touchstart', CITY_INTERACTION_LAYER_ID, onTouchStart)
      map.off('touchstart', onAdditionalTouch)
      map.off('touchmove', onTouchMove)
      map.off('touchend', onTouchEnd)
      map.off('touchcancel', onTouchCancel)
      map.off('movestart', clearPointer)
      map.off('dragstart', cancelSiteFocus)
    },
  }
}
