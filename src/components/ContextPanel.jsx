import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { getOrderedViews } from '../data/viewInstances'
import { createNodeTypeIcons } from './nodeIcons'
import './ContextPanel.css'

function DetailLink({ name, url }) {
  if (!url || !URL.canParse(url) || !['https:', 'http:'].includes(new URL(url).protocol)) return null
  return (
    <a
      className="context-panel__detail-link"
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Open details for ${name} in a new tab`}
      title="Open in a new tab"
    >
      <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
        <path d="M9 2h5v5M14 2 7 9M6 3H3v10h10v-3" fill="none" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    </a>
  )
}

function ScrollMore({ section }) {
  return (
    <button
      type="button"
      className="context-panel__scroll-more"
      aria-label={`Scroll to bottom of ${section}`}
      onClick={(event) => {
        const area = event.currentTarget.parentElement
        area.focus({ preventScroll: true })
        area.scrollTo({
          top: area.scrollHeight,
          behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
        })
      }}
    >
      More
      <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
        <path d="m3 3 5 4 5-4M3 9l5 4 5-4" fill="none" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    </button>
  )
}

function LayerImage({ layer }) {
  const [failed, setFailed] = useState(false)
  return (
    <div className="context-panel__layer-visual">
      <div className="context-panel__layer-image">
        {layer.image_url && !failed ? (
          <img
            src={layer.image_url}
            alt={layer.name}
            onError={() => {
              console.error(`Unable to load image for ${layer.name}:`, layer.image_url)
              setFailed(true)
            }}
          />
        ) : <p role={failed ? 'status' : undefined}>{failed ? 'Unable to load layer image.' : 'No image available.'}</p>}
      </div>
      {layer.image_caption && <p className="context-panel__image-caption">{layer.image_caption}</p>}
    </div>
  )
}

function SignificantSites({ sites, onSiteHover, onSiteSelect }) {
  const [icons, setIcons] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => () => onSiteHover?.(null), [onSiteHover])

  useEffect(() => {
    if (!sites.length) return
    let active = true
    const types = [...new Map(sites.map((site) => [site.type.id, site.type])).values()]
    createNodeTypeIcons(types)
      .then(({ icons: loaded, missing }) => {
        if (!active) return
        if (missing.length) console.warn('Node types with missing or unknown icons use the default marker:', missing)
        setIcons(loaded)
      })
      .catch((cause) => {
        if (!active) return
        console.error('Unable to load significant site icons:', cause)
        setError('Unable to load site icons.')
      })
    return () => { active = false }
  }, [sites])

  return (
    <section className="context-panel__sites" aria-label="Significant Sites">
      <h3 className="context-panel__sites-heading">Significant Sites:</h3>
      {sites.length ? (
        <div className="context-panel__sites-scroll" role="region" aria-label="Significant sites list" tabIndex={0}>
          <ul className="context-panel__sites-list">
            {sites.map((site) => (
              <li key={site.id} className="context-panel__site">
                <button
                  type="button"
                  className="context-panel__site-button"
                  title={site.type.name}
                  onClick={() => onSiteSelect?.(site)}
                  onMouseEnter={() => onSiteHover?.(site.id)}
                  onMouseLeave={(event) => {
                    if (!event.currentTarget.matches(':focus')) onSiteHover?.(null)
                  }}
                  onFocus={() => onSiteHover?.(site.id)}
                  onBlur={(event) => {
                    if (!event.currentTarget.matches(':hover')) onSiteHover?.(null)
                  }}
                >
                  <span className="context-panel__site-name" title={site.name}>{site.name}</span>
                  <span
                    className="context-panel__site-icon"
                    aria-hidden="true"
                    ref={(element) => {
                      if (element && icons?.has(site.type.id)) {
                        element.replaceChildren(icons.get(site.type.id).cloneNode(true))
                      }
                    }}
                  />
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : <p className="context-panel__empty">No significant sites.</p>}
      {error && <p role="status" className="context-panel__sites-error">{error}</p>}
    </section>
  )
}

function ContextPanel({ context, selectedViewId, selectedLayer, onClearLayer, onSelectView, onSiteHover, onSiteSelect, hidden }) {
  const [expanded, setExpanded] = useState(true)
  const [previousLayer, setPreviousLayer] = useState(selectedLayer)
  const [overflowing, setOverflowing] = useState(false)
  const panelRef = useRef(null)
  const contentId = useId()
  const views = getOrderedViews(context)
  const selectedView = views.find((view) => view.id === selectedViewId)

  if (selectedLayer !== previousLayer) {
    setPreviousLayer(selectedLayer)
    if (selectedLayer) setExpanded(true)
  }

  useLayoutEffect(() => {
    if (!expanded || hidden) return
    const panel = panelRef.current
    const header = panel.querySelector('.context-panel__header')
    const content = panel.querySelector('.context-panel__content')
    const contextDescription = content.querySelector('.context-panel__context-description')
    const contextText = contextDescription?.querySelector('.context-panel__description')
    const sectionDividers = [...content.querySelectorAll('.context-panel__section-divider')]
    const timeline = content.querySelector('.context-panel__timeline-section')
    const view = content.querySelector('.context-panel__selected-view')
    const viewHeading = view?.querySelector('.context-panel__view-heading')
    const viewDescription = view?.querySelector('.context-panel__view-description')
    const viewText = view?.querySelector('.context-panel__description')
    const layerDescription = content.querySelector('.context-panel__layer-description')
    const layerText = layerDescription?.querySelector('.context-panel__layer-text')
    const layerImage = content.querySelector('.context-panel__layer-visual')
    const sitesSection = content.querySelector('.context-panel__sites')
    const scrollAreas = [contextDescription, viewDescription, layerDescription].filter(Boolean)

    const updateScrollIndicators = () => {
      scrollAreas.forEach((element) => {
        element.dataset.scrollBelow = element.scrollHeight - element.clientHeight - element.scrollTop > 1
      })
    }

    const margins = (element) => {
      if (!element) return 0
      const style = getComputedStyle(element)
      return parseFloat(style.marginTop) + parseFloat(style.marginBottom)
    }

    const updateOverflow = () => {
      const panelStyle = getComputedStyle(panel)
      const contentStyle = getComputedStyle(content)
      const minimumViewHeight = view
        ? viewHeading.getBoundingClientRect().height + margins(viewHeading) +
          (viewDescription ? parseFloat(getComputedStyle(viewDescription).minHeight) : 0)
        : 0
      const contextHeight = contextText?.getBoundingClientRect().height ?? 0
      panel.style.setProperty('--context-panel-view-min-height', `${minimumViewHeight}px`)
      panel.style.setProperty('--context-panel-context-max-height', `${contextHeight}px`)
      const viewHeight = view
        ? viewHeading.getBoundingClientRect().height + margins(viewHeading) +
          Math.max(viewDescription ? parseFloat(getComputedStyle(viewDescription).minHeight) : 0,
            viewText?.getBoundingClientRect().height ?? 0)
        : 0
      // Scroll containers conceal their content height after the panel is constrained.
      const naturalHeight =
        header.getBoundingClientRect().height + parseFloat(panelStyle.borderTopWidth) + parseFloat(panelStyle.borderBottomWidth) +
        parseFloat(contentStyle.paddingTop) + parseFloat(contentStyle.paddingBottom) +
        contextHeight + margins(contextDescription) +
        (timeline?.getBoundingClientRect().height ?? 0) + margins(view) + viewHeight +
        sectionDividers.reduce((height, divider) => height + divider.getBoundingClientRect().height + margins(divider), 0) +
        (layerImage?.getBoundingClientRect().height ?? 0) + margins(layerImage) +
        (layerText?.getBoundingClientRect().height ?? 0) +
        (sitesSection?.getBoundingClientRect().height ?? 0) + margins(sitesSection)
      const availableHeight = panel.parentElement.clientHeight - parseFloat(panelStyle.top) - 16
      setOverflowing(naturalHeight > availableHeight)
      updateScrollIndicators()
    }

    const observer = new ResizeObserver(updateOverflow)
    const observedElements = [panel.parentElement, header, timeline, viewHeading, contextText, viewText, layerImage, layerText, sitesSection, ...sectionDividers, ...scrollAreas]
    observedElements.filter(Boolean).forEach((element) => observer.observe(element))
    scrollAreas.forEach((element) => element.addEventListener('scroll', updateScrollIndicators))
    updateOverflow()
    return () => {
      observer.disconnect()
      scrollAreas.forEach((element) => element.removeEventListener('scroll', updateScrollIndicators))
    }
  }, [context, selectedViewId, selectedLayer, expanded, hidden])

  return (
    <section
      ref={panelRef}
      className={`context-panel${selectedLayer ? ' context-panel--layer' : ''}${overflowing && expanded ? ' context-panel--overflowing' : ''}`}
      aria-label={selectedLayer ? 'Layer details' : 'Context details'}
      hidden={hidden}
    >
      <div className="context-panel__header">
        <h2 className="context-panel__heading">
          <button
            type="button"
            className="context-panel__toggle"
            aria-label="Toggle details"
            aria-expanded={expanded}
            aria-controls={contentId}
            onClick={() => setExpanded(!expanded)}
          >
            <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
              <path d="m3 6 5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" />
            </svg>
          </button>
          <span className="context-panel__title">
            <span>
              {selectedLayer ? selectedLayer.name : context.name}
              <DetailLink
                name={selectedLayer ? selectedLayer.name : context.name}
                url={selectedLayer ? selectedLayer.detail_url : context.detail_url}
              />
            </span>
            {!selectedLayer && context.time_range && <span className="context-panel__time-range">{context.time_range}</span>}
            {!selectedLayer && !expanded && selectedView && <span className="context-panel__time-range">Selected: {selectedView.name}</span>}
          </span>
        </h2>
        {selectedLayer && (
          <nav className="context-panel__breadcrumbs" aria-label="Detail breadcrumb">
            <ol>
              {[
                { name: selectedView ? `${context.name} / ${selectedView.name}` : context.name, ancestor: true },
                { name: selectedLayer.name, ancestor: false },
              ].map((step, index, steps) => (
                <li key={index}>
                  {index > 0 && <span className="context-panel__breadcrumb-separator" aria-hidden="true">/</span>}
                  <button
                    type="button"
                    aria-current={index === steps.length - 1 ? 'page' : undefined}
                    onClick={() => {
                      if (step.ancestor) onClearLayer()
                      setExpanded(true)
                    }}
                  >
                    {step.name}
                  </button>
                </li>
              ))}
            </ol>
          </nav>
        )}
      </div>
      <div
        id={contentId}
        className={`context-panel__body${expanded ? ' context-panel__body--expanded' : ''}`}
        aria-hidden={!expanded}
        inert={!expanded}
      >
        <div className="context-panel__body-inner">
          <div className="context-panel__content">
            {selectedLayer ? (
              <>
                <LayerImage key={`${selectedLayer.id}:${selectedLayer.image_url}`} layer={selectedLayer} />
                {(selectedLayer.layerDescriptionLong || selectedLayer.description_long) && (
                  <div key={selectedLayer.id} className="context-panel__layer-description" role="region" aria-label="Layer description" tabIndex={0}>
                    <div className="context-panel__layer-text">
                      {selectedLayer.layerDescriptionLong && (
                        <p className="context-panel__description">{selectedLayer.layerDescriptionLong}</p>
                      )}
                      {selectedLayer.layerDescriptionLong && selectedLayer.description_long && (
                        <hr className="context-panel__description-divider" />
                      )}
                      {selectedLayer.description_long && (
                        <p className="context-panel__description">{selectedLayer.description_long}</p>
                      )}
                    </div>
                    <ScrollMore section="layer description" />
                  </div>
                )}
                <hr className="context-panel__section-divider" aria-hidden="true" />
                <SignificantSites key={`sites:${selectedLayer.id}`} sites={selectedLayer.sites ?? []} onSiteHover={onSiteHover} onSiteSelect={onSiteSelect} />
              </>
            ) : (
              <>
                {context.description_long && (
                  <div className="context-panel__context-description" role="region" aria-label="Context description" tabIndex={0}>
                    <p className="context-panel__description">{context.description_long}</p>
                    <ScrollMore section="context description" />
                  </div>
                )}
                {context.description_long && <hr className="context-panel__section-divider" aria-hidden="true" />}
                <div className="context-panel__timeline-section">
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
                </div>
                {selectedView && (
                  <>
                    <hr className="context-panel__section-divider" aria-hidden="true" />
                    <section key={selectedView.id} className="context-panel__selected-view" aria-label="Selected view">
                      <h3 className="context-panel__view-heading">
                        {selectedView.name}
                        <DetailLink name={selectedView.name} url={selectedView.detail_url} />
                      </h3>
                      {selectedView.description_long && (
                        <div className="context-panel__view-description" role="region" aria-label="View description" tabIndex={0}>
                          <p className="context-panel__description">{selectedView.description_long}</p>
                          <ScrollMore section="view description" />
                        </div>
                      )}
                    </section>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

export default ContextPanel
