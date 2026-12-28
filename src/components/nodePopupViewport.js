const POPUP_PADDING = 17
const POPUP_TIP_HEIGHT = 10

export function fitNodePopupInView(map, popup) {
  const container = map.getContainer()
  const view = container.ownerDocument.defaultView
  const mapRect = container.getBoundingClientRect()
  const left = Math.max(0, mapRect.left) + POPUP_PADDING
  const right = Math.min(view.innerWidth, mapRect.right) - POPUP_PADDING
  const top = Math.max(0, mapRect.top) + POPUP_PADDING
  const bottom = Math.min(view.innerHeight, mapRect.bottom) - POPUP_PADDING
  if (right <= left || bottom - top <= POPUP_TIP_HEIGHT) {
    console.warn('Not enough visible map space to fit the node detail popup.')
    return
  }

  const element = popup.getElement()
  element.style.width = `${Math.min(360, right - left)}px`
  element.style.setProperty('--city-popup-max-height', `${bottom - top - POPUP_TIP_HEIGHT}px`)
  // Reposition using the constrained dimensions before measuring the popup.
  popup.setLngLat(popup.getLngLat())
  const rect = element.getBoundingClientRect()
  const x = rect.left < left ? rect.left - left : Math.max(0, rect.right - right)
  const y = rect.top < top ? rect.top - top : Math.max(0, rect.bottom - bottom)
  if (x || y) {
    map.panBy([x, y], {
      duration: view.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 500,
    })
  }
}
