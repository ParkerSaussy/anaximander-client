import { test } from 'node:test'
import assert from 'node:assert/strict'
import { RecenterControl } from '../src/components/recenterControl.js'

test('recenter stays disabled without a context camera and returns to the latest context camera', (t) => {
  const previousDocument = globalThis.document
  globalThis.document = {
    createElement() {
      const listeners = new Map()
      return {
        children: [],
        attributes: {},
        appendChild(child) { this.children.push(child) },
        setAttribute(name, value) { this.attributes[name] = value },
        addEventListener(name, handler) { listeners.set(name, handler) },
        removeEventListener(name) { listeners.delete(name) },
        click() { listeners.get('click')?.() },
        remove() { this.removed = true },
      }
    },
  }
  t.after(() => {
    if (previousDocument === undefined) delete globalThis.document
    else globalThis.document = previousDocument
  })

  const calls = []
  const control = new RecenterControl()
  const container = control.onAdd({ easeTo: (options) => calls.push(options) })
  const [button] = container.children
  assert.equal(button.disabled, true)
  button.click()
  assert.deepEqual(calls, [])

  const first = { center: [130, 37.5], zoom: 4.4 }
  control.setCamera(first)
  assert.equal(button.disabled, false)
  button.click()
  button.click()
  assert.deepEqual(calls, [{ ...first, duration: 900 }, { ...first, duration: 900 }])

  const second = { center: [-100, 40], zoom: 3 }
  control.setCamera(second)
  button.click()
  assert.deepEqual(calls.at(-1), { ...second, duration: 900 })
  control.setCamera(null)
  assert.equal(button.disabled, true)
  button.click()
  assert.equal(calls.length, 3)
  control.onRemove()
  button.click()
  assert.equal(calls.length, 3)
  assert.equal(container.removed, true)
})

test('programmatic recenter closes node details before moving, but not without a camera', () => {
  const calls = []
  const control = new RecenterControl(() => calls.push('close details'))
  control._map = { easeTo: () => calls.push('recenter') }
  control.recenter()
  assert.deepEqual(calls, [])

  control.setCamera({ center: [130, 37.5], zoom: 4.4 })
  control.recenter()
  assert.deepEqual(calls, ['close details', 'recenter'])

  control.setCamera(null)
  control.recenter()
  assert.deepEqual(calls, ['close details', 'recenter'])
})
