import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import MapView from './components/MapView'
import DrawPanel from './components/DrawPanel'
import ContextSelector from './components/ContextSelector'
import ContextPanel from './components/ContextPanel'
import LoadingSpinner from './components/LoadingSpinner'
import { isLoading, subscribeToLoading } from './data/loading'
import { prepareContext } from './data/viewInstances'
import { apiClient } from './data/apiClient'
import './App.css'

// Computed once at module load (not during render) so oxlint's react
// purity rule doesn't flag calling `Date` as an impure render-time call.
const currentYear = new Date().getFullYear()

function App() {
  const appRef = useRef(null)
  const [selection, setSelection] = useState({ context: null, viewId: null, layer: null })
  const { context, viewId, layer } = selection
  const loading = useSyncExternalStore(subscribeToLoading, isLoading)
  const apiStatus = useSyncExternalStore(apiClient.subscribe, apiClient.getStatus)

  useEffect(() => {
    const app = appRef.current
    function preventPageZoom(event) {
      // Chrome reports trackpad pinch gestures as Ctrl-wheel events.
      if (event.ctrlKey && event.cancelable) event.preventDefault()
    }
    app.addEventListener('wheel', preventPageZoom, { passive: false })
    return () => app.removeEventListener('wheel', preventPageZoom)
  }, [])

  function selectContext(selected) {
    setSelection({ context: { ...selected }, viewId: prepareContext(selected).view?.id ?? null, layer: null })
  }

  function selectView(id) {
    setSelection((current) => current.viewId === id ? current : { ...current, viewId: id, layer: null })
  }

  const selectLayer = useCallback((selected) => {
    setSelection((current) => current.layer === selected ? current : { ...current, layer: selected })
  }, [])

  return (
    <div ref={appRef} className="app">
      <header className="site-header">
        <a href="/" className="site-logo">
          <img src="/favicon.svg" className="site-logo__icon" alt="" />
          Anaximander
        </a>
        <ContextSelector value={context?.id ?? ''} onChange={selectContext} />
      </header>
      {apiStatus.snapshotExportedAt && (
        <div className="offline-status" role="status" title={apiStatus.reason}>
          Offline data snapshot: {apiStatus.snapshotExportedAt}. Reload to retry the live server.
        </div>
      )}
      <MapView context={context} viewId={viewId} selectedLayerId={layer?.id ?? null} onSelectLayer={selectLayer}>
        {(map, { isDrawMode, closeDrawMode, clearLayer, hoverSite, selectSite }) => (
          <>
            {context && (
              <ContextPanel
                key={context.id}
                context={context}
                selectedViewId={viewId}
                selectedLayer={layer}
                onClearLayer={clearLayer}
                onSelectView={selectView}
                onSiteHover={hoverSite}
                onSiteSelect={selectSite}
                hidden={isDrawMode}
              />
            )}
            <footer className="site-footer">
              <small>&copy; Parker Saussy {currentYear}. Built with React, Vite &amp; MapLibre GL JS.</small>
            </footer>
            {isDrawMode && map && <DrawPanel map={map} onClose={closeDrawMode} />}
          </>
        )}
      </MapView>
      {loading && <LoadingSpinner />}
    </div>
  )
}

export default App
