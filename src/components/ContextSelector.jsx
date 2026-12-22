import { useEffect, useState } from 'react'
import { getContexts } from '../data/contexts'

function ContextSelector({ value, onChange }) {
  const [contexts, setContexts] = useState([])
  const [status, setStatus] = useState('loading')

  useEffect(() => {
    const controller = new AbortController()
    getContexts(controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setContexts(result)
          setStatus('ready')
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          console.error('Unable to load contexts:', error)
          setStatus('error')
        }
      })

    return () => controller.abort()
  }, [])

  return (
    <div className="context-selector">
      <select
        aria-label="Context"
        aria-describedby={status === 'ready' && contexts.length ? undefined : 'context-selector-status'}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={status !== 'ready'}
      >
        <option value="">Select a Context...</option>
        {contexts.map((context) => <option key={context.id} value={context.id}>{context.name}</option>)}
      </select>
      {status !== 'ready' || contexts.length === 0 ? (
        <small id="context-selector-status" role={status === 'error' ? 'alert' : 'status'}>
          {status === 'loading' ? 'Loading contexts...' : status === 'error' ? 'Unable to load contexts.' : 'No contexts available.'}
        </small>
      ) : null}
    </div>
  )
}

export default ContextSelector
