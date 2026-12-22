/**
 * MapLibre `IControl` that renders a single button which opens a dropdown
 * of checkable items — one per historical overlay (empire, city, etc.) —
 * each independently toggling its own set of style layers. Reuses the
 * `.layer-toggle-ctrl`/`.layer-toggle-ctrl-group`/`.layer-toggle-ctrl-label`
 * styling shared with the simpler single-purpose toggle buttons, so it
 * looks and stacks consistently with them in the map's top-right corner
 * (via `map.addControl(control, 'top-right')`), without any manual
 * positioning math.
 *
 * This exists so that as more historical overlays are added over time,
 * they become additional checkable rows in this one menu rather than more
 * standalone buttons competing for space.
 */
export class EmpireOverlayMenuControl {
  constructor(items, onVisibilityChange) {
    // items: Array<{ id, label, layerIds, initiallyVisible? }>
    this._items = items.map((item) => ({
      ...item,
      visible: item.initiallyVisible ?? true,
    }))
    this._open = false
    this._onVisibilityChange = onVisibilityChange
    this._onButtonClick = this._onButtonClick.bind(this)
    this._onDocumentClick = this._onDocumentClick.bind(this)
    this._onDocumentKeydown = this._onDocumentKeydown.bind(this)
    this._applyAll = this._applyAll.bind(this)
  }

  onAdd(map) {
    this._map = map

    this._container = document.createElement('div')
    this._container.className = 'maplibregl-ctrl maplibregl-ctrl-group layer-toggle-ctrl-group empire-menu-ctrl-group'

    this._button = document.createElement('button')
    this._button.type = 'button'
    this._button.className = 'maplibregl-ctrl-icon layer-toggle-ctrl empire-menu-ctrl'
    this._button.setAttribute('aria-haspopup', 'true')
    this._button.setAttribute('aria-expanded', 'false')
    this._button.setAttribute('aria-label', 'Historical layers')
    this._button.innerHTML =
      '<svg viewBox="0 0 20 20" width="16" height="16" focusable="false" aria-hidden="true">' +
      '<path d="M10 3.5 17 8l-7 4.5L3 8z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" />' +
      '<path d="M3 12.5 10 17l7-4.5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" />' +
      '</svg>'
    this._button.addEventListener('click', this._onButtonClick)

    this._label = document.createElement('span')
    this._label.className = 'layer-toggle-ctrl-label'
    this._label.textContent = 'Historical Layers'

    this._panel = document.createElement('div')
    this._panel.className = 'empire-menu-panel'
    this._panel.hidden = true

    const heading = document.createElement('div')
    heading.className = 'empire-menu-panel__heading'
    heading.textContent = 'Historical layers'
    this._panel.appendChild(heading)

    for (const item of this._items) {
      const row = document.createElement('label')
      row.className = 'empire-menu-panel__item'

      const checkbox = document.createElement('input')
      checkbox.type = 'checkbox'
      checkbox.checked = item.visible
      checkbox.addEventListener('change', () => {
        item.visible = checkbox.checked
        this._applyVisibility(item)
        this._onVisibilityChange?.(this._items.filter((entry) => entry.visible).map((entry) => entry.id))
      })

      const text = document.createElement('span')
      text.textContent = item.label

      row.appendChild(checkbox)
      row.appendChild(text)
      this._panel.appendChild(row)
    }

    this._container.appendChild(this._button)
    this._container.appendChild(this._label)
    this._container.appendChild(this._panel)

    if (map.isStyleLoaded()) {
      this._applyAll()
    } else {
      map.once('load', this._applyAll)
    }

    return this._container
  }

  onRemove() {
    this._map.off('load', this._applyAll)
    this._button.removeEventListener('click', this._onButtonClick)
    document.removeEventListener('click', this._onDocumentClick)
    document.removeEventListener('keydown', this._onDocumentKeydown)
    this._container.remove()
    this._map = undefined
  }

  _onButtonClick(event) {
    event.stopPropagation()
    this._setOpen(!this._open)
  }

  _onDocumentClick(event) {
    if (!this._container.contains(event.target)) {
      this._setOpen(false)
    }
  }

  _onDocumentKeydown(event) {
    if (event.key === 'Escape') {
      this._setOpen(false)
      this._button.focus()
    }
  }

  _setOpen(open) {
    this._open = open
    this._panel.hidden = !open
    this._button.setAttribute('aria-expanded', String(open))

    if (open) {
      document.addEventListener('click', this._onDocumentClick)
      document.addEventListener('keydown', this._onDocumentKeydown)
    } else {
      document.removeEventListener('click', this._onDocumentClick)
      document.removeEventListener('keydown', this._onDocumentKeydown)
    }
  }

  _applyVisibility(item) {
    const visibility = item.visible ? 'visible' : 'none'
    for (const id of item.layerIds) {
      if (this._map.getLayer(id)) {
        this._map.setLayoutProperty(id, 'visibility', visibility)
      }
    }
  }

  _applyAll() {
    for (const item of this._items) this._applyVisibility(item)
  }
}
