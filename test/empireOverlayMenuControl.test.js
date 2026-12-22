import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EmpireOverlayMenuControl } from '../src/components/empireOverlayMenuControl.js'

test('removes pending map load listener when the layer menu is removed', () => {
  const previousDocument = globalThis.document
  const element = () => ({
    appendChild() {},
    addEventListener() {},
    removeEventListener() {},
    setAttribute() {},
    remove() {},
  })
  globalThis.document = { createElement: element, removeEventListener() {} }
  try {
    let pending
    let removed
    const map = {
      isStyleLoaded: () => false,
      once: (event, callback) => { pending = { event, callback } },
      off: (event, callback) => { removed = { event, callback } },
    }
    const control = new EmpireOverlayMenuControl([{ id: 'a', label: 'A', layerIds: [] }])
    control.onAdd(map)
    control.onRemove()
    assert.equal(pending.event, 'load')
    assert.deepEqual(removed, pending)
  } finally {
    if (previousDocument === undefined) delete globalThis.document
    else globalThis.document = previousDocument
  }
})
