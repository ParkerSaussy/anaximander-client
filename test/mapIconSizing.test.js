import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createPropertyExpression, latest } from '@maplibre/maplibre-gl-style-spec'
import {
  NODE_ICON_SIZE, NODE_BATTLE_RADIUS, NODE_CIRCLE_RADIUS,
  NODE_HIT_RADIUS, NODE_LABEL_OFFSET, LAYER_ICON_SIZE,
} from '../src/components/mapIconSizing.js'

function compile(expression, specification) {
  const result = createPropertyExpression(expression, 'test', specification)
  assert.equal(result.result, 'success', JSON.stringify(result.value))
  return (zoom, properties = {}) => result.value.evaluate({ zoom }, { type: 1, properties })
}

function close(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} should equal ${expected}`)
}

test('layer and node symbols keep baseline sizes at zoom 5 and scale down and up around it', () => {
  const layer = compile(LAYER_ICON_SIZE, latest.layout_symbol['icon-size'])
  const node = compile(NODE_ICON_SIZE, latest.layout_symbol['icon-size'])
  for (const [zoom, factor] of [[0, 0.5], [2, 0.5], [3.5, 0.75], [5, 1], [8.5, 1.075], [12, 1.15], [22, 1.15]]) {
    close(layer(zoom) * 48, 43.2 * factor)
    for (const [index, pixels] of [24, 28, 31, 34, 36].entries()) {
      close(node(zoom, { size: index + 1 }) * 24, pixels * factor)
    }
  }
})

test('settlements, battle backdrops, and label spacing scale with node symbols', () => {
  const circle = compile(NODE_CIRCLE_RADIUS, latest.paint_circle['circle-radius'])
  const battle = compile(NODE_BATTLE_RADIUS, latest.paint_circle['circle-radius'])
  const offset = compile(NODE_LABEL_OFFSET, latest.layout_symbol['text-radial-offset'])
  for (const [zoom, factor] of [[2, 0.5], [5, 1], [12, 1.15]]) {
    close(circle(zoom, { size: 5 }), 9 * factor)
    close(battle(zoom, { size: 5 }), 18 * factor)
    close(offset(zoom, { icon: 'castle' }), 1.75 * factor)
    close(offset(zoom), 0.8 * factor)
  }
})

test('Japanese castle icons and their label spacing are smaller at every zoom', () => {
  const node = compile(NODE_ICON_SIZE, latest.layout_symbol['icon-size'])
  const offset = compile(NODE_LABEL_OFFSET, latest.layout_symbol['text-radial-offset'])
  for (const zoom of [2, 5, 8.5, 12, 22]) {
    const castle = { size: 5, icon: 'castle', node_type_slug: 'japanese-castle' }
    const other = { ...castle, node_type_slug: 'fortification' }
    close(node(zoom, castle), node(zoom, other) * 0.85)
    close(offset(zoom, castle), offset(zoom, other) * 0.85)
  }
})

test('node click targets never shrink below 24px wide and grow to cover larger markers', () => {
  const hit = compile(NODE_HIT_RADIUS, latest.paint_circle['circle-radius'])
  const node = compile(NODE_ICON_SIZE, latest.layout_symbol['icon-size'])
  const circle = compile(NODE_CIRCLE_RADIUS, latest.paint_circle['circle-radius'])
  for (let zoom = 0; zoom <= 22; zoom += 0.5) {
    for (let size = 1; size <= 5; size++) {
      const properties = { size, icon: 'castle' }
      assert.ok(hit(zoom, properties) >= 12)
      assert.ok(hit(zoom, properties) >= node(zoom, properties) * 24 * Math.SQRT2 / 2)
      const japaneseCastle = { ...properties, node_type_slug: 'japanese-castle' }
      assert.ok(hit(zoom, japaneseCastle) >= node(zoom, japaneseCastle) * 24 * Math.SQRT2 / 2)
      assert.ok(hit(zoom, { size }) >= Math.max(12, circle(zoom, { size })))
    }
  }
})
