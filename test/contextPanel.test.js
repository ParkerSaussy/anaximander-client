import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

test('shows the selected view name and description below the timeline', async (t) => {
  const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
  t.after(() => server.close())
  const { default: ContextPanel } = await server.ssrLoadModule('/src/components/ContextPanel.jsx')
  const context = {
    name: 'Context',
    views: [
      { id: 'one', name: 'First view', index: 1, description_long: 'First description' },
      { id: 'two', name: 'Second view', index: 2, description_long: 'Second description' },
      { id: 'three', name: 'Third view', index: 3, description_long: null },
    ],
  }
  const render = (selectedViewId) => renderToStaticMarkup(createElement(ContextPanel, {
    context, selectedViewId, onSelectView() {}, hidden: false,
  }))

  const first = render('one')
  assert.match(first, /<\/ol><\/div><section[^>]*><h3[^>]*>First view<\/h3><p[^>]*>First description<\/p><\/section>/)
  assert.doesNotMatch(first, /Second description/)

  const second = render('two')
  assert.match(second, /<\/ol><\/div><section[^>]*><h3[^>]*>Second view<\/h3><p[^>]*>Second description<\/p><\/section>/)
  assert.doesNotMatch(second, /First description/)

  assert.match(render('three'), /<\/ol><\/div><section[^>]*><h3[^>]*>Third view<\/h3><\/section>/)
  assert.doesNotMatch(render(null), /aria-label="Selected view"/)
})
