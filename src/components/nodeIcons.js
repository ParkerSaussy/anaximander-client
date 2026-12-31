import { isImageIcon, prepareNodeIcons, resolveSymbol } from '../data/nodeIconNames.js'
import { isSettlementType } from '../data/nodeTypes.js'

const ICON_SIZE = 24
const PIXEL_RATIO = 4
const CAPITAL_COLOR = '#f4ff00'
let symbols

async function getSymbols() {
  if (!symbols) {
    const { default: sprite } = await import('lucide-static/sprite.svg?raw')
    const document = new DOMParser().parseFromString(sprite, 'image/svg+xml')
    if (document.querySelector('parsererror')) throw new Error('Unable to parse the Lucide icon sprite')
    symbols = new Map([...document.querySelectorAll('symbol')].map((symbol) => [symbol.id, symbol]))
  }
  return symbols
}

export async function createNodeTypeIcons(types) {
  const available = types.some((type) => !isImageIcon(type.icon_name) && !isSettlementType(type))
    ? await getSymbols() : new Map()
  const missing = []
  const icons = new Map()
  for (const type of types) {
    if (isImageIcon(type.icon_name)) {
      const image = await loadImageIcon(type.icon_name)
      image.alt = ''
      image.setAttribute('aria-hidden', 'true')
      icons.set(type.id, image)
      continue
    }
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.setAttribute('aria-hidden', 'true')
    if (isSettlementType(type)) {
      svg.setAttribute('viewBox', '0 0 24 24')
      svg.setAttribute('fill', 'currentColor')
      const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
      circle.setAttribute('cx', '12')
      circle.setAttribute('cy', '12')
      circle.setAttribute('r', '6')
      svg.append(circle)
      icons.set(type.id, svg)
      continue
    }
    const name = available.has(type.icon_name) ? type.icon_name : 'map-pin'
    if (name !== type.icon_name) missing.push(type.name)
    const symbol = resolveSymbol(available, name)
    if (!symbol) throw new Error(`Lucide icon "${name}" is not available`)
    svg.setAttribute('viewBox', symbol.getAttribute('viewBox'))
    svg.setAttribute('fill', 'none')
    svg.setAttribute('stroke', 'currentColor')
    svg.setAttribute('stroke-width', '2')
    svg.setAttribute('stroke-linecap', 'round')
    svg.setAttribute('stroke-linejoin', 'round')
    for (const child of symbol.children) svg.append(child.cloneNode(true))
    icons.set(type.id, svg)
  }
  return { icons, missing }
}

function loadImageIcon(url, signal) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    const cleanup = () => {
      image.onload = image.onerror = null
      signal?.removeEventListener('abort', abort)
    }
    const abort = () => {
      cleanup()
      image.src = ''
      reject(new DOMException('Node icon loading aborted', 'AbortError'))
    }
    image.crossOrigin = 'anonymous'
    image.onload = () => {
      cleanup()
      resolve(image)
    }
    image.onerror = () => {
      cleanup()
      reject(new Error(`Unable to load node icon "${url}"; check its URL and image CORS policy`))
    }
    if (signal?.aborted) {
      abort()
      return
    }
    signal?.addEventListener('abort', abort, { once: true })
    image.src = url
  })
}

function rasterizeImage(image, color, width, padding = 0) {
  const size = (ICON_SIZE + padding * 2) * PIXEL_RATIO
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Unable to create a canvas for node icons')
  const scale = ICON_SIZE * PIXEL_RATIO / Math.max(image.naturalWidth, image.naturalHeight)
  const imageWidth = image.naturalWidth * scale
  const imageHeight = image.naturalHeight * scale
  const x = (size - imageWidth) / 2
  const y = (size - imageHeight) / 2
  if (color) {
    const radius = Number(width) * PIXEL_RATIO / 2
    for (let step = 0; step < 16; step++) {
      const angle = step * Math.PI / 8
      context.drawImage(image, x + Math.cos(angle) * radius, y + Math.sin(angle) * radius, imageWidth, imageHeight)
    }
  }
  context.drawImage(image, x, y, imageWidth, imageHeight)
  if (color) {
    context.globalCompositeOperation = 'source-in'
    context.fillStyle = color
    context.fillRect(0, 0, size, size)
  }
  return context.getImageData(0, 0, size, size)
}

async function rasterize(symbol, color, width, fill = 'none', padding = 0) {
  const namespace = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(namespace, 'svg')
  const imageSize = ICON_SIZE + padding * 2
  svg.setAttribute('xmlns', namespace)
  svg.setAttribute('viewBox', padding ? `${-padding} ${-padding} ${imageSize} ${imageSize}` : symbol.getAttribute('viewBox'))
  svg.setAttribute('width', imageSize)
  svg.setAttribute('height', imageSize)
  svg.setAttribute('fill', fill)
  svg.setAttribute('stroke', color)
  svg.setAttribute('stroke-width', width)
  svg.setAttribute('stroke-linecap', 'round')
  svg.setAttribute('stroke-linejoin', 'round')
  for (const child of symbol.children) svg.append(child.cloneNode(true))

  const image = new Image()
  const source = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' }))
  try {
    await new Promise((resolve, reject) => {
      image.onload = resolve
      image.onerror = () => reject(new Error(`Unable to render Lucide icon "${symbol.id}"`))
      image.src = source
    })
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = imageSize * PIXEL_RATIO
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Unable to create a canvas for node icons')
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    return context.getImageData(0, 0, canvas.width, canvas.height)
  } finally {
    URL.revokeObjectURL(source)
  }
}

export async function registerNodeIcons(map, features, signal) {
  const iconFeatures = features.filter((feature) => Object.hasOwn(feature.properties, 'icon'))
  if (!iconFeatures.length) return []
  const available = iconFeatures.some((feature) => !isImageIcon(feature.properties.icon))
    ? await getSymbols() : new Map()
  const { icons, missing } = prepareNodeIcons(iconFeatures, available)
  const capitalIcons = new Set(iconFeatures
    .filter((feature) => feature.properties.node_type_slug === 'capital')
    .map((feature) => feature.properties.icon))
  const nonCapitalIcons = new Set(iconFeatures
    .filter((feature) => feature.properties.node_type_slug !== 'capital')
    .map((feature) => feature.properties.icon))
  await Promise.all([...icons].map(async ([id, symbol]) => {
    const external = typeof symbol === 'string'
    const variants = [[id, external ? null : '#1a1a1a', '2'], [`${id}-halo`, '#ffffff', '4']]
    if (nonCapitalIcons.has(id)) variants.push([`hover-halo-${id}`, '#ffffff', '7', 'none', 2])
    if (capitalIcons.has(id)) {
      variants.push([`capital-halo-${id}`, CAPITAL_COLOR, '4'])
      if (id === 'node-icon-star') variants.push([`capital-icon-${id}`, '#1a1a1a', '2', CAPITAL_COLOR])
    }
    if (variants.every(([imageId]) => map.hasImage(imageId))) return
    const image = external ? await loadImageIcon(symbol, signal) : null
    await Promise.all(variants.map(async ([imageId, color, width, fill, padding]) => {
      if (map.hasImage(imageId)) return
      const pixels = external
        ? rasterizeImage(image, color, width, padding)
        : await rasterize(symbol, color, width, fill, padding)
      if (!signal.aborted && !map.hasImage(imageId)) map.addImage(imageId, pixels, { pixelRatio: PIXEL_RATIO })
    }))
  }))
  return missing
}
