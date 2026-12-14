import { test } from 'node:test'
import assert from 'node:assert/strict'
import { enableHistoricalHover } from './historicalOverlayStyle.js'

test('highlights only the topmost hovered entity, shows a pointer cursor, and restores both on exit or while drawing', () => {
  const handlers = {}
  const canvasHandlers = {}
  const changes = []
  let features = []
  const canvas = {
    style: { cursor: '' },
    addEventListener: (event, handler) => { canvasHandlers[event] = handler },
    removeEventListener: (event) => { delete canvasHandlers[event] },
  }
  const map = {
    on: (event, handler) => { handlers[event] = handler },
    off: (event) => { delete handlers[event] },
    getCanvas: () => canvas,
    getLayer: () => true,
    queryRenderedFeatures: () => features,
    setPaintProperty: (...args) => { changes.push(args) },
  }
  const entity = (id, lineColor) => ({ id, style: { fillOpacity: 0.5, lineWidth: 2, lineColor } })
  const hover = enableHistoricalHover(map, [entity('one', '#111111'), entity('two', '#222222')])

  features = [{ layer: { id: 'historical-two-fill' } }, { layer: { id: 'historical-one-fill' } }]
  handlers.mousemove({ point: [0, 0] })
  assert.deepEqual(changes, [
    ['historical-two-fill', 'fill-opacity', 0.62],
    ['historical-two-line', 'line-width', 2.6],
    ['historical-two-line', 'line-color', '#000000'],
  ])
  assert.equal(canvas.style.cursor, 'pointer')
  handlers.mousemove({ point: [0, 0] })
  assert.equal(changes.length, 3)

  features = [{ layer: { id: 'historical-one-fill' } }]
  handlers.mousemove({ point: [0, 0] })
  assert.deepEqual(changes.slice(3), [
    ['historical-two-fill', 'fill-opacity', 0.5],
    ['historical-two-line', 'line-width', 2],
    ['historical-two-line', 'line-color', '#222222'],
    ['historical-one-fill', 'fill-opacity', 0.62],
    ['historical-one-line', 'line-width', 2.6],
    ['historical-one-line', 'line-color', '#000000'],
  ])
  assert.equal(canvas.style.cursor, 'pointer')
  hover.setEnabled(false)
  assert.deepEqual(changes.slice(-3), [
    ['historical-one-fill', 'fill-opacity', 0.5],
    ['historical-one-line', 'line-width', 2],
    ['historical-one-line', 'line-color', '#111111'],
  ])
  assert.equal(canvas.style.cursor, '')
  handlers.mousemove({ point: [0, 0] })
  assert.equal(changes.length, 12)
  hover.setEnabled(true)
  handlers.mousemove({ point: [0, 0] })
  canvasHandlers.mouseleave()
  assert.deepEqual(changes.slice(-3), [
    ['historical-one-fill', 'fill-opacity', 0.5],
    ['historical-one-line', 'line-width', 2],
    ['historical-one-line', 'line-color', '#111111'],
  ])
  assert.equal(canvas.style.cursor, '')
  hover.remove()
  assert.deepEqual(handlers, {})
  assert.deepEqual(canvasHandlers, {})
})
