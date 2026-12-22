import { beginLoading } from '../data/loading.js'

export function trackMapLoading(map) {
  let finish = beginLoading()

  function onLoading() {
    if (!finish) finish = beginLoading()
  }

  function onIdle() {
    finish?.()
    finish = null
  }

  function onError(event) {
    console.error('Unable to load map data:', event.error)
    // Failed sources do not always schedule the render that emits idle.
    map.triggerRepaint()
  }

  map.on('dataloading', onLoading)
  map.on('idle', onIdle)
  map.on('error', onError)
  return () => {
    map.off('dataloading', onLoading)
    map.off('idle', onIdle)
    map.off('error', onError)
    onIdle()
  }
}
