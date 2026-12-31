import { getNodeTypes, UNCATEGORIZED_NODE_TYPE } from '../data/nodeTypes.js'
import { createNodeTypeIcons } from './nodeIcons.js'

export class NodeTypeMenuControl {
  constructor(onChange, { loadTypes = getNodeTypes, loadIcons = createNodeTypeIcons } = {}) {
    this._onChange = onChange
    this._loadTypes = loadTypes
    this._loadIcons = loadIcons
    this._open = false
    this._onButtonClick = this._onButtonClick.bind(this)
    this._onDocumentClick = this._onDocumentClick.bind(this)
    this._onDocumentKeydown = this._onDocumentKeydown.bind(this)
  }

  onAdd() {
    this._controller = new AbortController()
    this._container = document.createElement('div')
    this._container.className = 'maplibregl-ctrl maplibregl-ctrl-group layer-toggle-ctrl-group node-menu-ctrl-group'
    this._button = document.createElement('button')
    this._button.type = 'button'
    this._button.className = 'maplibregl-ctrl-icon layer-toggle-ctrl node-menu-ctrl'
    this._button.setAttribute('aria-haspopup', 'true')
    this._button.setAttribute('aria-expanded', 'false')
    this._button.setAttribute('aria-label', 'Toggle Node Types')
    this._button.innerHTML =
      '<svg viewBox="0 0 20 20" width="16" height="16" focusable="false" aria-hidden="true">' +
      '<circle cx="10" cy="10" r="5" fill="none" stroke="currentColor" stroke-width="1.6" />' +
      '<circle cx="10" cy="10" r="1.5" fill="currentColor" />' +
      '</svg>'
    this._button.addEventListener('click', this._onButtonClick)

    this._label = document.createElement('span')
    this._label.className = 'layer-toggle-ctrl-label'
    this._label.textContent = 'Toggle Node Types'
    this._panel = document.createElement('div')
    this._panel.className = 'empire-menu-panel node-menu-panel'
    this._panel.hidden = true
    this._panel.setAttribute('role', 'group')
    this._panel.setAttribute('aria-label', 'Toggle Node Types')
    this._container.append(this._button, this._label, this._panel)
    this._load()
    return this._container
  }

  onRemove() {
    this._controller.abort()
    this._button.removeEventListener('click', this._onButtonClick)
    document.removeEventListener('click', this._onDocumentClick)
    document.removeEventListener('keydown', this._onDocumentKeydown)
    this._container.remove()
  }

  async _load() {
    this._panel.textContent = 'Loading node types...'
    try {
      const types = await this._loadTypes(this._controller.signal)
      if (this._controller.signal.aborted) return
      const uncategorized = { id: UNCATEGORIZED_NODE_TYPE, name: 'Uncategorized', icon_name: 'map-pin' }
      const { icons, missing } = await this._loadIcons([...types, uncategorized])
      if (this._controller.signal.aborted) return
      if (missing.length) console.warn('Node types with missing or unknown icons use the default marker:', missing)
      this._button.setAttribute('aria-label', 'Toggle Node Types')
      this._types = types
      this._items = [...types, uncategorized]
      this._selected = new Set(this._items.filter((item) => item.slug !== 'battle').map((item) => item.id))
      this._renderItems(icons)
      this._onChange(this._types, new Set(this._selected))
    } catch (error) {
      if (this._controller.signal.aborted) return
      console.error('Unable to load node types:', error)
      this._button.setAttribute('aria-label', 'Node types unavailable')
      this._panel.textContent = 'Unable to load node types. '
      const retry = document.createElement('button')
      retry.type = 'button'
      retry.className = 'node-menu-panel__retry'
      retry.textContent = 'Retry'
      retry.addEventListener('click', () => this._load())
      this._panel.appendChild(retry)
    }
  }

  _renderItems(icons) {
    this._panel.textContent = ''
    const heading = document.createElement('div')
    heading.className = 'empire-menu-panel__heading'
    heading.textContent = 'Toggle Node Types'
    this._panel.appendChild(heading)

    const allRow = document.createElement('label')
    allRow.className = 'empire-menu-panel__item'
    this._all = document.createElement('input')
    this._all.type = 'checkbox'
    this._all.addEventListener('change', () => {
      this._selected = new Set(this._all.checked ? this._items.map((item) => item.id) : [])
      for (const [id, checkbox] of this._checkboxes) checkbox.checked = this._selected.has(id)
      this._syncAll()
      this._notify()
    })
    const allText = document.createElement('span')
    allText.textContent = 'Select All'
    allRow.append(this._all, allText)
    this._panel.appendChild(allRow)

    this._checkboxes = new Map()
    for (const item of this._items) {
      const row = document.createElement('label')
      row.className = 'empire-menu-panel__item node-menu-panel__item'
      const checkbox = document.createElement('input')
      checkbox.type = 'checkbox'
      checkbox.checked = this._selected.has(item.id)
      checkbox.addEventListener('change', () => {
        if (checkbox.checked) this._selected.add(item.id)
        else this._selected.delete(item.id)
        this._syncAll()
        this._notify()
      })
      this._checkboxes.set(item.id, checkbox)
      const icon = icons.get(item.id)
      icon.classList.add('node-menu-panel__icon')
      const text = document.createElement('span')
      text.textContent = item.name
      row.append(checkbox, icon, text)
      this._panel.appendChild(row)
    }
    this._syncAll()
  }

  _syncAll() {
    this._all.checked = this._selected.size === this._items.length
    this._all.indeterminate = this._selected.size > 0 && !this._all.checked
  }

  _notify() {
    this._onChange(this._types, new Set(this._selected))
  }

  _onButtonClick() {
    this._setOpen(!this._open)
  }

  _onDocumentClick(event) {
    if (!this._container.contains(event.target)) this._setOpen(false)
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
}
