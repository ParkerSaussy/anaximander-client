import { historicalLayerIds } from './historicalOverlayStyle.js'
import { LAYER_ICON_SIZE } from './mapIconSizing.js'

async function loadLabelIcon(url, signal) {
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const source = URL.createObjectURL(await response.blob())
  try {
    const image = new Image()
    await new Promise((resolve, reject) => {
      image.onload = resolve
      image.onerror = () => reject(new Error('Unable to decode layer label image'))
      image.src = source
    })
    if (!image.naturalWidth || !image.naturalHeight) throw new Error('Layer label image has no valid dimensions')
    const scale = 96 / Math.max(image.naturalWidth, image.naturalHeight)
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Unable to create a canvas for layer label icons')
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    return context.getImageData(0, 0, canvas.width, canvas.height)
  } finally {
    URL.revokeObjectURL(source)
  }
}

export async function applyLayerLabelMode(map, entities, mode, signal, loadIcon = loadLabelIcon) {
  if (signal.aborted) return []
  const labels = entities.map((entity) => ({ entity, id: historicalLayerIds(entity.id)[2] }))
    .filter(({ id }) => map.getLayer(id))
  for (const { entity, id } of labels) {
    map.setLayoutProperty(id, 'text-field', mode === 'text' ? entity.name : '')
    map.setLayoutProperty(id, 'icon-image', '')
  }
  if (mode === 'text' || signal.aborted) return []

  const failed = await Promise.all(labels.map(async ({ entity, id }) => {
    if (!entity.label_icon_url) return null
    const imageId = `layer-label-icon:${entity.label_icon_url}`
    try {
      if (!map.hasImage(imageId)) {
        const image = await loadIcon(entity.label_icon_url, signal)
        if (signal.aborted) return null
        if (!map.hasImage(imageId)) map.addImage(imageId, image, { pixelRatio: 2 })
      }
      if (!signal.aborted && map.getLayer(id)) {
        map.setLayoutProperty(id, 'icon-image', imageId)
        map.setLayoutProperty(id, 'icon-size', LAYER_ICON_SIZE)
        map.setLayoutProperty(id, 'icon-padding', 4)
      }
      return null
    } catch (error) {
      if (signal.aborted) return null
      console.error(`Unable to load label icon for ${entity.name}:`, error)
      return entity.name
    }
  }))
  return failed.filter(Boolean)
}
