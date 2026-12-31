export class RecenterControl {
  constructor(onBeforeRecenter) {
    this._camera = null
    this._onBeforeRecenter = onBeforeRecenter
    this._onClick = this._onClick.bind(this)
  }

  onAdd(map) {
    this._map = map
    this._container = document.createElement('div')
    this._container.className = 'maplibregl-ctrl maplibregl-ctrl-group layer-toggle-ctrl-group'

    this._button = document.createElement('button')
    this._button.type = 'button'
    this._button.className = 'maplibregl-ctrl-icon layer-toggle-ctrl recenter-ctrl'
    this._button.setAttribute('aria-label', 'Recenter on context')
    this._button.innerHTML =
      '<svg viewBox="0 0 20 20" width="16" height="16" focusable="false" aria-hidden="true">' +
      '<circle cx="10" cy="10" r="5" fill="none" stroke="currentColor" stroke-width="1.5" />' +
      '<path d="M10 2v4m0 8v4M2 10h4m8 0h4" stroke="currentColor" stroke-width="1.5" />' +
      '<circle cx="10" cy="10" r="1.5" fill="currentColor" />' +
      '</svg>'
    this._button.disabled = !this._camera
    this._button.addEventListener('click', this._onClick)
    this._container.appendChild(this._button)

    const label = document.createElement('span')
    label.className = 'layer-toggle-ctrl-label'
    label.textContent = 'Recenter on Context'
    this._container.appendChild(label)
    return this._container
  }

  setCamera(camera) {
    this._camera = camera
    if (this._button) this._button.disabled = !camera
  }

  _onClick() {
    this.recenter()
  }

  recenter() {
    if (!this._camera) return
    this._onBeforeRecenter?.()
    this._map.easeTo({ ...this._camera, duration: 900 })
  }

  onRemove() {
    this._button.removeEventListener('click', this._onClick)
    this._container.remove()
    this._map = undefined
  }
}
