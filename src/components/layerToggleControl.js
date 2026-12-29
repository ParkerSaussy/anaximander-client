/**
 * MapLibre `IControl` that toggles the visibility of a set of style layers
 * and renders as a single button, styled to match the built-in
 * NavigationControl/ScaleControl so it stacks correctly when added via
 * `map.addControl(control, 'top-right')`.
 *
 * Generic over which layers it toggles and how the button looks, so the
 * same control powers both the modern-day country borders overlay and
 * historical-boundary overlays (e.g. the Achaemenid Empire) without
 * duplicating the show/hide + hover-label + accessibility wiring.
 */
export class LayerToggleControl {
  constructor(
    layerIds,
    {
      initiallyVisible = true,
      label,
      onLabel = label,
      offLabel = label,
      iconSvg,
      iconClassName,
      onAriaLabel,
      offAriaLabel,
      onVisibilityChange,
    } = {},
  ) {
    this._layerIds = layerIds
    this._visible = initiallyVisible
    this._onLabel = onLabel
    this._offLabel = offLabel
    this._iconSvg = iconSvg
    this._iconClassName = iconClassName
    this._onAriaLabel = onAriaLabel
    this._offAriaLabel = offAriaLabel
    this._onVisibilityChange = onVisibilityChange
    this._onClick = this._onClick.bind(this)
  }

  onAdd(map) {
    this._map = map

    this._container = document.createElement('div')
    this._container.className = `maplibregl-ctrl maplibregl-ctrl-group layer-toggle-ctrl-group ${this._iconClassName}-group`

    this._button = document.createElement('button')
    this._button.type = 'button'
    this._button.className = `maplibregl-ctrl-icon layer-toggle-ctrl ${this._iconClassName}`
    // Rendered as an inline SVG (colored via `currentColor`/the `color`
    // property) rather than a CSS mask painted through `background-color`,
    // since MapLibre's own `.maplibregl-ctrl button:hover` rule sets
    // `background-color` with higher specificity and would otherwise wash
    // out the icon's color while hovered.
    this._button.innerHTML = this._iconSvg
    this._button.addEventListener('click', this._onClick)
    this._container.appendChild(this._button)

    this._labelEl = document.createElement('span')
    this._labelEl.className = 'layer-toggle-ctrl-label'
    this._container.appendChild(this._labelEl)
    this._updateButton()

    if (map.isStyleLoaded()) {
      this._applyVisibility()
      this._onVisibilityChange?.(this._visible)
    } else {
      map.once('load', () => this._applyVisibility())
    }

    return this._container
  }

  onRemove() {
    this._button.removeEventListener('click', this._onClick)
    this._container.remove()
    this._map = undefined
  }

  _onClick() {
    this._visible = !this._visible
    this._updateButton()
    this._applyVisibility()
    this._onVisibilityChange?.(this._visible)
  }

  _applyVisibility() {
    const visibility = this._visible ? 'visible' : 'none'
    for (const id of this._layerIds) {
      if (this._map.getLayer(id)) {
        this._map.setLayoutProperty(id, 'visibility', visibility)
      }
    }
  }

  _updateButton() {
    // No `title` attribute: the always-present hover label already
    // functions as the tooltip, and stacking a native title tooltip on top
    // of it would be redundant.
    const ariaLabel = this._visible ? this._onAriaLabel : this._offAriaLabel
    this._button.setAttribute('aria-label', ariaLabel)
    this._button.setAttribute('aria-pressed', String(this._visible))
    this._labelEl.textContent = this._visible ? this._onLabel : this._offLabel
  }
}
