import { layerFocusPadding } from './layerFocus.js'

const POPUP_PADDING = 17
const POPUP_TIP_HEIGHT = 10

export function fitNodePopupInView(map, popup, panel) {
  const container = map.getContainer()
  const view = container.ownerDocument.defaultView
  const mapRect = container.getBoundingClientRect()
  const visible = {
    left: Math.max(0, mapRect.left),
    right: Math.min(view.innerWidth, mapRect.right),
    top: Math.max(0, mapRect.top),
    bottom: Math.min(view.innerHeight, mapRect.bottom),
  }
  visible.width = visible.right - visible.left
  visible.height = visible.bottom - visible.top
  let left = visible.left + POPUP_PADDING
  let right = visible.right - POPUP_PADDING
  let top = visible.top + POPUP_PADDING
  let bottom = visible.bottom - POPUP_PADDING
  if (right <= left || bottom - top <= POPUP_TIP_HEIGHT) {
    console.warn('Not enough visible map space to fit the node detail popup.')
    return
  }

  const element = popup.getElement()
  const isCurrent = () => popup.isOpen() && popup.getElement() === element
  view.requestAnimationFrame(() => {
    if (!isCurrent()) return
    const initial = element.getBoundingClientRect()
    const panelRect = panel && !panel.hidden ? panel.getBoundingClientRect() : null
    const overlapsPanel = panelRect &&
      initial.right > panelRect.left - POPUP_PADDING && initial.left < panelRect.right + POPUP_PADDING &&
      initial.bottom > panelRect.top - POPUP_PADDING && initial.top < panelRect.bottom + POPUP_PADDING
    const exceedsViewport = initial.left < left || initial.right > right || initial.top < top || initial.bottom > bottom
    if (panelRect && (overlapsPanel || exceedsViewport)) {
      let padding
      try {
        padding = layerFocusPadding(visible, panelRect, POPUP_PADDING)
      } catch (error) {
        console.warn('Unable to fit the node detail popup:', error.message)
        return
      }
      left = visible.left + padding.left
      right = visible.right - padding.right
      top = visible.top + padding.top
      bottom = visible.bottom - padding.bottom
    }

    element.style.width = `${Math.min(420, right - left)}px`
    const maxHeight = Math.min(visible.height * 2 / 3, bottom - top) - POPUP_TIP_HEIGHT
    element.style.setProperty('--city-popup-max-height', `${maxHeight}px`)
    // Let the constrained popup finish layout before calculating the pan.
    popup.setLngLat(popup.getLngLat())
    view.requestAnimationFrame(() => {
      if (!isCurrent()) return
      const rect = element.getBoundingClientRect()
      const x = rect.left < left ? rect.left - left : Math.max(0, rect.right - right)
      const y = rect.top < top ? rect.top - top : Math.max(0, rect.bottom - bottom)
      if (x || y) {
        map.panBy([x, y], {
          duration: view.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 500,
        })
      }
    })
  })
}
