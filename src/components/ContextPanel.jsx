import { useId, useState } from 'react'
import { getOrderedViews } from '../data/viewInstances'
import './ContextPanel.css'

function ContextPanel({ context, selectedViewId, onSelectView, hidden }) {
  const [expanded, setExpanded] = useState(true)
  const contentId = useId()
  const views = getOrderedViews(context)
  const selectedView = views.find((view) => view.id === selectedViewId)

  return (
    <section className="context-panel" aria-label="Context details" hidden={hidden}>
      <div className="context-panel__header">
        <h2 className="context-panel__heading">
          <button
            type="button"
            className="context-panel__toggle"
            aria-expanded={expanded}
            aria-controls={contentId}
            onClick={() => setExpanded(!expanded)}
          >
            <span className="context-panel__title">
              <span>{context.name}</span>
              {context.time_range && <span className="context-panel__time-range">{context.time_range}</span>}
              {!expanded && selectedView && <span className="context-panel__time-range">Selected: {selectedView.name}</span>}
            </span>
            <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
              <path d="m3 6 5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" />
            </svg>
          </button>
        </h2>
      </div>
      <div
        id={contentId}
        className={`context-panel__body${expanded ? ' context-panel__body--expanded' : ''}`}
        aria-hidden={!expanded}
        inert={!expanded}
      >
        <div className="context-panel__body-inner">
          <div className="context-panel__content">
            {context.description_long && <p className="context-panel__description">{context.description_long}</p>}
            <h3 className="context-panel__timeline-heading">Timeline</h3>
            {views.length ? (
              <div className="context-panel__timeline-scroll" role="region" aria-label="View timeline" tabIndex={0}>
                <ol className="context-panel__timeline">
                  {views.map((view, index) => (
                    <li
                      key={view.id}
                      className={`context-panel__timeline-item${index % 2 === 0 ? ' context-panel__timeline-item--above' : ' context-panel__timeline-item--below'}`}
                    >
                      <button
                        type="button"
                        aria-label={view.name}
                        aria-pressed={view.id === selectedViewId}
                        onClick={() => onSelectView(view.id)}
                      >
                        {view.timeframe && <span className="context-panel__view-timeframe">{view.timeframe}</span>}
                        <span className="context-panel__timeline-marker" aria-hidden="true" />
                        <span className="context-panel__timeline-name" aria-hidden="true">{view.name}</span>
                      </button>
                    </li>
                  ))}
                </ol>
              </div>
            ) : <p className="context-panel__empty">No views available.</p>}
            {selectedView && (
              <section className="context-panel__selected-view" aria-label="Selected view">
                <h3 className="context-panel__view-heading">{selectedView.name}</h3>
                {selectedView.description_long && (
                  <p className="context-panel__description">{selectedView.description_long}</p>
                )}
              </section>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

export default ContextPanel
