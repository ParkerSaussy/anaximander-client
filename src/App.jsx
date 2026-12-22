import { useState, useSyncExternalStore } from 'react'
import MapView from './components/MapView'
import DrawPanel from './components/DrawPanel'
import ContextSelector from './components/ContextSelector'
import LoadingSpinner from './components/LoadingSpinner'
import { isLoading, subscribeToLoading } from './data/loading'
import './App.css'

// Computed once at module load (not during render) so oxlint's react
// purity rule doesn't flag calling `Date` as an impure render-time call.
const currentYear = new Date().getFullYear()

function App() {
  const [context, setContext] = useState(null)
  const loading = useSyncExternalStore(subscribeToLoading, isLoading)

  return (
    <div className="app">
      <header className="site-header">
        <a href="/" className="site-logo">
          <img src="/favicon.svg" className="site-logo__icon" alt="" />
          Anaximander
        </a>
        <ContextSelector value={context?.id ?? ''} onChange={(selected) => setContext({ ...selected })} />
      </header>
      <MapView context={context}>
        {(map, { isDrawMode, closeDrawMode }) => (
          <>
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
