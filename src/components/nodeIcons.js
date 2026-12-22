import { prepareNodeIcons } from '../data/nodeIconNames.js'

const ICON_SIZE = 24
const PIXEL_RATIO = 4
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

async function rasterize(symbol, color, width) {
  const namespace = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(namespace, 'svg')
  svg.setAttribute('xmlns', namespace)
  svg.setAttribute('viewBox', symbol.getAttribute('viewBox'))
  svg.setAttribute('width', ICON_SIZE)
  svg.setAttribute('height', ICON_SIZE)
  svg.setAttribute('fill', 'none')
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
    canvas.width = canvas.height = ICON_SIZE * PIXEL_RATIO
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Unable to create a canvas for node icons')
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    return context.getImageData(0, 0, canvas.width, canvas.height)
  } finally {
    URL.revokeObjectURL(source)
  }
}

export async function registerNodeIcons(map, features, signal) {
  if (!features.length) return []
  const { icons, missing } = prepareNodeIcons(features, await getSymbols())
  const capitalIcons = new Set(features
    .filter((feature) => feature.properties.node_type_slug === 'capital')
    .map((feature) => feature.properties.icon))
  await Promise.all([...icons].map(async ([id, symbol]) => {
    const variants = [[id, '#1a1a1a', '2'], [`${id}-halo`, '#ffffff', '4']]
    if (capitalIcons.has(id)) variants.push([`capital-halo-${id}`, '#f4ff00', '4'])
    await Promise.all(variants.map(async ([imageId, color, width]) => {
      if (map.hasImage(imageId)) return
      const image = await rasterize(symbol, color, width)
      if (!signal.aborted && !map.hasImage(imageId)) map.addImage(imageId, image, { pixelRatio: PIXEL_RATIO })
    }))
  }))
  return missing
}
