const cursors = new WeakMap()

export function createMapPointerCursor(map) {
  let state = cursors.get(map)
  if (!state) {
    state = { canvas: map.getCanvas(), owners: new Set() }
    cursors.set(map, state)
  }
  const owner = Symbol('map pointer')
  return {
    set(active) {
      if (active) {
        state.owners.add(owner)
        state.canvas.style.cursor = 'pointer'
      } else if (state.owners.delete(owner)) {
        state.canvas.style.cursor = state.owners.size ? 'pointer' : ''
      }
    },
  }
}
