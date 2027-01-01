export function zoomScaledSize(base, minimum) {
  const scaled = (factor) => {
    const value = factor === 1 ? base : ['*', base, factor]
    return minimum === undefined ? value : ['max', minimum, value]
  }
  return ['interpolate', ['linear'], ['zoom'], 2, scaled(0.5), 5, scaled(1), 12, scaled(1.15)]
}

const NODE_ICON_PIXELS = ['interpolate', ['linear'], ['get', 'size'], 1, 24, 2, 28, 3, 31, 4, 34, 5, 36]
const NODE_ICON_FACTOR = ['case', ['==', ['get', 'node_type_slug'], 'japanese-castle'], 0.85, 1]
export const NODE_ICON_SIZE = zoomScaledSize(['*', ['/', NODE_ICON_PIXELS, 24], NODE_ICON_FACTOR])
export const NODE_BATTLE_RADIUS = zoomScaledSize(['*', NODE_ICON_PIXELS, 0.5])
export const NODE_CIRCLE_RADIUS = zoomScaledSize(['interpolate', ['linear'], ['get', 'size'], 1, 4, 2, 5.5, 3, 7, 4, 8, 5, 9])
export const NODE_HIT_RADIUS = zoomScaledSize(['case', ['has', 'icon'], ['*', NODE_ICON_PIXELS, 0.71], 12], 12)
export const NODE_LABEL_OFFSET = zoomScaledSize(['case', ['has', 'icon'], ['*', 1.75, NODE_ICON_FACTOR], 0.8])
export const LAYER_ICON_SIZE = zoomScaledSize(0.9)
