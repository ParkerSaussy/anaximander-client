import { test } from 'node:test'
import assert from 'node:assert/strict'
import { NodeTypeMenuControl } from '../src/components/nodeTypeMenuControl.js'
import { UNCATEGORIZED_NODE_TYPE } from '../src/data/nodeTypes.js'

function fakeElement() {
  const listeners = new Map()
  return {
    children: [],
    attributes: {},
    classList: { add() {} },
    set textContent(value) { this.text = value; this.children = [] },
    get textContent() { return this.text },
    append(...children) { this.children.push(...children) },
    appendChild(child) { this.children.push(child) },
    setAttribute(name, value) { this.attributes[name] = value },
    addEventListener(name, callback) { listeners.set(name, callback) },
    removeEventListener(name) { listeners.delete(name) },
    emit(name) { listeners.get(name)?.({ stopPropagation() {} }) },
    contains(target) { return target === this || this.children.some((child) => child.contains?.(target)) },
    focus() { this.focused = true },
    remove() {},
  }
}

function fakeDocument(t) {
  const previous = globalThis.document
  const listeners = new Map()
  globalThis.document = {
    createElement: fakeElement,
    addEventListener: (name, callback) => listeners.set(name, callback),
    removeEventListener: (name) => listeners.delete(name),
  }
  t.after(() => {
    if (previous === undefined) delete globalThis.document
    else globalThis.document = previous
  })
  return listeners
}

const types = [
  { id: 'town', name: 'Settlement', slug: 'town-city-settlement', icon_name: 'building-2' },
  { id: 'fort', name: 'Fortification', slug: 'fortification', icon_name: 'castle' },
]
const loadIcons = async (items) => ({
  icons: new Map(items.map((item) => [item.id, fakeElement()])),
  missing: [],
})
const flush = () => new Promise((resolve) => setImmediate(resolve))

test('menu selects individual types, uncategorized, and all types', async (t) => {
  const listeners = fakeDocument(t)
  const changes = []
  const control = new NodeTypeMenuControl((catalog, selected) => changes.push([catalog, [...selected]]), {
    loadTypes: async () => types, loadIcons,
  })
  const container = control.onAdd()
  await flush()
  const [button, label, panel] = container.children
  assert.deepEqual(changes[0], [types, ['town', 'fort', UNCATEGORIZED_NODE_TYPE]])
  assert.equal(button.attributes['aria-label'], 'Toggle Node Types')
  assert.equal(label.textContent, 'Toggle Node Types')
  assert.equal(panel.attributes['aria-label'], 'Toggle Node Types')
  assert.equal(panel.children[0].textContent, 'Toggle Node Types')
  assert.equal(panel.hidden, true)
  button.emit('click')
  assert.equal(panel.hidden, false)
  assert.equal(button.attributes['aria-expanded'], 'true')

  const [, allRow, townRow, fortRow, untypedRow] = panel.children
  const all = allRow.children[0]
  const town = townRow.children[0]
  const fort = fortRow.children[0]
  const untyped = untypedRow.children[0]
  assert.equal(townRow.children[2].textContent, 'Settlement')
  town.checked = false
  town.emit('change')
  assert.deepEqual(changes.at(-1)[1], ['fort', UNCATEGORIZED_NODE_TYPE])
  assert.equal(all.indeterminate, true)
  assert.equal(all.checked, false)

  all.checked = false
  all.emit('change')
  assert.deepEqual(changes.at(-1)[1], [])
  assert.equal(fort.checked, false)
  assert.equal(untyped.checked, false)
  assert.equal(all.indeterminate, false)
  all.checked = true
  all.emit('change')
  assert.deepEqual(changes.at(-1)[1], ['town', 'fort', UNCATEGORIZED_NODE_TYPE])
  assert.equal(town.checked, true)
  assert.equal(untyped.checked, true)

  listeners.get('keydown')({ key: 'Escape' })
  assert.equal(panel.hidden, true)
  assert.equal(button.focused, true)
  button.emit('click')
  listeners.get('click')({ target: fakeElement() })
  assert.equal(panel.hidden, true)
  control.onRemove()
  assert.equal(listeners.size, 0)
})

test('battle types start unchecked while all other types remain selected', async (t) => {
  fakeDocument(t)
  const battle = { id: 'battle-id', name: 'Battle', slug: 'battle', icon_name: 'swords' }
  const catalog = [...types, battle]
  const changes = []
  const control = new NodeTypeMenuControl((_catalog, selected) => changes.push([...selected]), {
    loadTypes: async () => catalog, loadIcons,
  })
  const container = control.onAdd()
  await flush()
  const panel = container.children[2]
  const [, allRow, townRow, fortRow, battleRow, untypedRow] = panel.children
  const all = allRow.children[0]
  const battleCheckbox = battleRow.children[0]
  assert.deepEqual(changes[0], ['town', 'fort', UNCATEGORIZED_NODE_TYPE])
  assert.equal(townRow.children[0].checked, true)
  assert.equal(fortRow.children[0].checked, true)
  assert.equal(untypedRow.children[0].checked, true)
  assert.equal(battleCheckbox.checked, false)
  assert.equal(all.checked, false)
  assert.equal(all.indeterminate, true)

  battleCheckbox.checked = true
  battleCheckbox.emit('change')
  assert.ok(changes.at(-1).includes('battle-id'))
  assert.equal(all.checked, true)
  assert.equal(all.indeterminate, false)
  all.checked = false
  all.emit('change')
  assert.equal(battleCheckbox.checked, false)
  all.checked = true
  all.emit('change')
  assert.equal(battleCheckbox.checked, true)
  assert.ok(changes.at(-1).includes('battle-id'))
  control.onRemove()
})

test('reports loading failures and retries without filtering existing nodes', async (t) => {
  fakeDocument(t)
  t.mock.method(console, 'error', () => {})
  let attempts = 0
  let changes = 0
  const control = new NodeTypeMenuControl(() => { changes += 1 }, {
    loadTypes: async () => {
      if (++attempts === 1) throw new Error('unavailable')
      return types
    },
    loadIcons,
  })
  const container = control.onAdd()
  await flush()
  const [button, , panel] = container.children
  assert.equal(button.attributes['aria-label'], 'Node types unavailable')
  assert.match(panel.textContent, /Unable to load/)
  assert.equal(changes, 0)
  panel.children[0].emit('click')
  await flush()
  assert.equal(button.attributes['aria-label'], 'Toggle Node Types')
  assert.equal(changes, 1)
  control.onRemove()
})
