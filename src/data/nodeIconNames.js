export function isImageIcon(value) {
  if (typeof value !== 'string') return false
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:'
  } catch {
    return false
  }
}

export function resolveSymbol(symbols, name) {
  const seen = new Set()
  let symbol = symbols.get(name)
  while (symbol?.children.length === 1 && symbol.children[0].localName === 'use') {
    if (seen.has(symbol.id)) throw new Error(`Cyclic Lucide icon alias "${name}"`)
    seen.add(symbol.id)
    const reference = symbol.children[0].getAttribute('href')
    if (!reference?.startsWith('#')) throw new Error(`Invalid Lucide icon alias "${name}"`)
    symbol = symbols.get(reference.slice(1))
    if (!symbol) throw new Error(`Missing Lucide icon alias target for "${name}"`)
  }
  return symbol
}

export function prepareNodeIcons(features, symbols) {
  const missing = []
  const icons = new Map()
  for (const feature of features) {
    const requested = feature.properties.icon
    if (isImageIcon(requested)) {
      const id = `node-icon-url-${encodeURIComponent(requested)}`
      feature.properties.icon = id
      icons.set(id, requested)
      continue
    }
    const name = symbols.has(requested) ? requested : 'map-pin'
    if (name !== requested) missing.push(feature.properties.name)
    const symbol = resolveSymbol(symbols, name)
    if (!symbol) throw new Error(`Lucide icon "${name}" is not available`)
    const id = `node-icon-${name}`
    feature.properties.icon = id
    icons.set(id, symbol)
  }
  return { icons, missing }
}
