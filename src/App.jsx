import { useEffect, useState } from 'react'
import MapView from './components/MapView'
import DrawPanel from './components/DrawPanel'
import { checkServerStatus } from './data/serverStatus'
import './App.css'

// Computed once at module load (not during render) so oxlint's react
// purity rule doesn't flag calling `Date` as an impure render-time call.
const currentYear = new Date().getFullYear()

function App() {
  const [serverStatus, setServerStatus] = useState('checking')

  useEffect(() => {
    const controller = new AbortController()
    checkServerStatus(controller.signal)
      .then(() => {
        if (!controller.signal.aborted) setServerStatus('connected')
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          console.error('Unable to connect to the server:', error)
          setServerStatus('unavailable')
        }
      })

    return () => controller.abort()
  }, [])

  return (
    <div className="app">
      <header className="site-header">
        <a href="/" className="site-logo">
          <img src="/favicon.svg" className="site-logo__icon" alt="" />
          Anaximander
        </a>
        <small className="server-status" role="status">Server: {serverStatus}</small>
      </header>
      <MapView>
        {(map, { isDrawMode, closeDrawMode }) => (
          <>
            <footer className="site-footer">
              <small>&copy; Parker Saussy {currentYear}. Built with React, Vite &amp; MapLibre GL JS.</small>
            </footer>
            {isDrawMode && map && <DrawPanel map={map} onClose={closeDrawMode} />}
          </>
        )}
      </MapView>
    </div>
  )
}

export default App
