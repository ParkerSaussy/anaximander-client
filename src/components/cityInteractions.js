export const CITY_MARKER_LAYER_IDS = ['city-circles', 'city-icons']
const HOVER_FADE_DURATION = 150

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
  const canvas = map.getCanvas()
  const view = canvas.ownerDocument.defaultView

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
    hoverPopup.remove()
    if (showingPointer) {
      canvas.style.cursor = ''
      showingPointer = false
    }
  }

  function onMove(event) {
    if (!enabled) return
    canvas.style.cursor = 'pointer'
    showingPointer = true
    const feature = event.features[0]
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
    const coordinates = feature.geometry.coordinates.slice()
    while (Math.abs(event.lngLat.lng - coordinates[0]) > 180) {
      coordinates[0] += event.lngLat.lng > coordinates[0] ? 360 : -360
    }
    hoverPopup.setLngLat(coordinates).setText(feature.properties.name).addTo(map)
  }

  function activateCity(feature, lng) {
    if (popup.isOpen() && selectedCityId === feature.id) {
      popup.remove()
      return
    }
    selectedCityId = feature.id
    const coordinates = feature.geometry.coordinates.slice()
    // Place the popup on the copy of the world that was clicked.
    while (Math.abs(lng - coordinates[0]) > 180) {
      coordinates[0] += lng > coordinates[0] ? 360 : -360
    }
    const document = canvas.ownerDocument
    const content = document.createElement('div')
    const title = document.createElement('strong')
    title.className = 'city-popup__title'
    title.textContent = feature.properties.name
    content.append(title)
    if (feature.properties.founded != null) {
      const founded = document.createElement('p')
      founded.className = 'city-popup__founded'
      founded.textContent = `Founded ${feature.properties.founded}`
      content.append(founded)
    }
    const description = document.createElement('p')
    description.className = 'city-popup__description'
    description.textContent = feature.properties.description
    content.append(description)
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
    activateCity(event.features[0], event.lngLat.lng)
  }

  function onTouchStart(event) {
    if (!enabled || event.originalEvent.touches.length !== 1 || touch) return
    restoreDoubleClickZoom()
    touch = {
      feature: event.features[0],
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

  for (const layer of CITY_MARKER_LAYER_IDS) {
    map.on('mousemove', layer, onMove)
    map.on('mouseleave', layer, clearPointer)
    map.on('click', layer, onClick)
    map.on('dblclick', layer, onDoubleClick)
    map.on('touchstart', layer, onTouchStart)
  }
  map.on('touchstart', onAdditionalTouch)
  map.on('touchmove', onTouchMove)
  map.on('touchend', onTouchEnd)
  map.on('touchcancel', onTouchCancel)
  map.on('movestart', clearPointer)

  return {
    setEnabled(value) {
      enabled = value
      if (!enabled) {
        onTouchCancel()
        clearPointer()
        popup.remove()
      }
    },
    remove() {
      clearPointer()
      onTouchCancel()
      popup.remove()
      for (const layer of CITY_MARKER_LAYER_IDS) {
        map.off('mousemove', layer, onMove)
        map.off('mouseleave', layer, clearPointer)
        map.off('click', layer, onClick)
        map.off('dblclick', layer, onDoubleClick)
        map.off('touchstart', layer, onTouchStart)
      }
      map.off('touchstart', onAdditionalTouch)
      map.off('touchmove', onTouchMove)
      map.off('touchend', onTouchEnd)
      map.off('touchcancel', onTouchCancel)
      map.off('movestart', clearPointer)
    },
  }
}
