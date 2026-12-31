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
    description_long: 'Context description',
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
  assert.doesNotMatch(first, /aria-label="Detail breadcrumb"|context-panel__breadcrumbs/)
  assert.doesNotMatch(render(null), /aria-label="Detail breadcrumb"|context-panel__breadcrumbs/)
  assert.match(first, /aria-label="Context description" tabindex="0"/)
  assert.match(first, /aria-label="View description" tabindex="0"/)
  assert.equal((first.match(/class="context-panel__section-divider"/g) ?? []).length, 2)
  assert.match(first, /<\/ol><\/div><\/div><hr class="context-panel__section-divider" aria-hidden="true"\/><section[^>]*><h3[^>]*>First view<\/h3><div[^>]*aria-label="View description"[^>]*><p[^>]*>First description<\/p><button[^>]*aria-label="Scroll to bottom of view description"/)
  assert.doesNotMatch(first, /Second description/)

  const second = render('two')
  assert.match(second, /<\/ol><\/div><\/div><hr class="context-panel__section-divider" aria-hidden="true"\/><section[^>]*><h3[^>]*>Second view<\/h3><div[^>]*aria-label="View description"[^>]*><p[^>]*>Second description<\/p><button[^>]*aria-label="Scroll to bottom of view description"/)
  assert.doesNotMatch(second, /First description/)

  assert.match(render('three'), /<\/ol><\/div><\/div><hr class="context-panel__section-divider" aria-hidden="true"\/><section[^>]*><h3[^>]*>Third view<\/h3><\/section>/)
  assert.doesNotMatch(render(null), /aria-label="Selected view"/)
  assert.equal((render(null).match(/class="context-panel__section-divider"/g) ?? []).length, 1)
  const withoutContext = renderToStaticMarkup(createElement(ContextPanel, {
    context: { ...context, description_long: null }, selectedViewId: 'one',
  }))
  assert.equal((withoutContext.match(/class="context-panel__section-divider"/g) ?? []).length, 1)
  assert.match(first, /aria-label="Scroll to bottom of context description">More<svg[^>]*aria-hidden="true"/)

  const layer = {
    id: 'layer', name: 'Selected clan', image_url: 'https://example.com/clan.svg',
    image_caption: 'Historic depiction of the clan.',
    layerDescriptionLong: 'General layer history', description_long: 'Instance history\n\nMore history',
    sites: [
      { id: 'capital', name: 'Kyōto', type: { id: 'capital', name: 'Capital', slug: 'capital', icon_name: 'star' } },
      { id: 'castle', name: 'Castle', type: { id: 'castle', name: 'Castle', slug: 'castle', icon_name: 'castle' } },
    ],
  }
  const details = renderToStaticMarkup(createElement(ContextPanel, {
    context, selectedViewId: 'one', selectedLayer: layer, onClearLayer() {},
  }))
  assert.match(details, /aria-label="Layer details"/)
  assert.doesNotMatch(`${first}${details}`, /context-panel__detail-link/)

  const linkedContext = {
    ...context,
    detail_url: 'https://example.com/context',
    views: [{ ...context.views[0], detail_url: 'https://example.com/view' }],
  }
  const linked = renderToStaticMarkup(createElement(ContextPanel, { context: linkedContext, selectedViewId: 'one' }))
  assert.match(linked, /<span>Context<a[^>]*href="https:\/\/example.com\/context"[^>]*target="_blank"/)
  assert.match(linked, /<h3[^>]*>First view<a[^>]*href="https:\/\/example.com\/view"/)
  const linkedLayer = renderToStaticMarkup(createElement(ContextPanel, {
    context, selectedLayer: { ...layer, detail_url: 'https://example.com/layer' }, onClearLayer() {},
  }))
  assert.match(linkedLayer, /<span>Selected clan<a[^>]*href="https:\/\/example.com\/layer"/)
  const unsafe = renderToStaticMarkup(createElement(ContextPanel, {
    context: { ...context, detail_url: 'javascript:alert(1)' },
  }))
  assert.doesNotMatch(unsafe, /context-panel__detail-link/)
  assert.match(details, /<span>Selected clan<\/span>/)
  assert.match(details, /class="context-panel__layer-image"><img[^>]*src="https:\/\/example.com\/clan.svg"[^>]*alt="Selected clan"/)
  assert.match(details, /<\/div><p class="context-panel__image-caption">Historic depiction of the clan\.<\/p>/)
  assert.match(details, /aria-label="Layer description" tabindex="0"><div class="context-panel__layer-text"><p class="context-panel__description">General layer history<\/p><hr class="context-panel__description-divider"\/><p class="context-panel__description">Instance history\n\nMore history<\/p>/)
  assert.match(details, /<nav class="context-panel__breadcrumbs" aria-label="Detail breadcrumb"><ol><li><button type="button">Context \/ First view<\/button><\/li><li><span[^>]*aria-hidden="true">\/<\/span><button type="button" aria-current="page">Selected clan<\/button><\/li><\/ol><\/nav>/)
  assert.doesNotMatch(details, /Back to context|context-panel__back/)
  assert.match(details, /aria-label="Scroll to bottom of layer description">More<svg[^>]*aria-hidden="true"/)
  assert.doesNotMatch(details, /View timeline|Context description|First description|Selected view/)
  assert.match(details, /<hr class="context-panel__section-divider" aria-hidden="true"\/><section class="context-panel__sites" aria-label="Significant Sites"><h3[^>]*>Significant Sites:<\/h3>/)
  assert.match(details, /aria-label="Significant sites list" tabindex="0"/)
  assert.match(details, /<li class="context-panel__site"><button type="button" class="context-panel__site-button" title="Capital">/)
  assert.match(details, /<span class="context-panel__site-name" title="Kyōto">Kyōto<\/span><span class="context-panel__site-icon" aria-hidden="true"><\/span>/)
  assert.ok(details.indexOf('title="Kyōto"') < details.indexOf('title="Castle">Castle</span>'))
  assert.ok(details.indexOf('context-panel__layer-image') < details.indexOf('aria-label="Layer description"'))

  const missingImage = renderToStaticMarkup(createElement(ContextPanel, {
    context, selectedLayer: { ...layer, image_url: null, layerDescriptionLong: '', description_long: '' },
  }))
  assert.match(missingImage, /No image available\./)
  assert.match(missingImage, /class="context-panel__image-caption">Historic depiction of the clan\./)
  assert.doesNotMatch(missingImage, /aria-label="Layer description"/)
  assert.match(missingImage, /Significant Sites:/)

  const withoutCaption = renderToStaticMarkup(createElement(ContextPanel, {
    context, selectedLayer: { ...layer, image_caption: '' },
  }))
  assert.doesNotMatch(withoutCaption, /context-panel__image-caption/)

  const noSites = renderToStaticMarkup(createElement(ContextPanel, {
    context, selectedLayer: { ...layer, sites: [] },
  }))
  assert.match(noSites, /No significant sites\./)

  for (const descriptions of [
    { layerDescriptionLong: 'General only', description_long: null },
    { layerDescriptionLong: null, description_long: 'Instance only' },
  ]) {
    const singleDescription = renderToStaticMarkup(createElement(ContextPanel, {
      context, selectedLayer: { ...layer, ...descriptions },
    }))
    assert.match(singleDescription, /aria-label="Layer description"/)
    assert.match(singleDescription, /General only|Instance only/)
    assert.doesNotMatch(singleDescription, /context-panel__description-divider/)
  }
})
