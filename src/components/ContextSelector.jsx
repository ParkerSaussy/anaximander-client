import { useEffect, useId, useRef, useState } from 'react'
import { getContexts } from '../data/contexts'

function ContextSelector({ value, onChange }) {
  const [contexts, setContexts] = useState([])
  const [status, setStatus] = useState('loading')
  const [isOpen, setIsOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const containerRef = useRef(null)
  const listRef = useRef(null)
  const typeaheadRef = useRef({ text: '', time: 0 })
  const listId = useId()
  const statusId = useId()
  const selectedIndex = contexts.findIndex((context) => context.id === value)
  const unavailable = status !== 'ready' || contexts.length === 0
  const statusText = status === 'loading' ? 'Loading contexts...' : status === 'error'
    ? 'Unable to load contexts.' : 'No contexts available.'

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

  useEffect(() => {
    if (!isOpen) return

    function closeOutside(event) {
      if (!containerRef.current?.contains(event.target)) setIsOpen(false)
    }

    document.addEventListener('pointerdown', closeOutside)
    document.addEventListener('focusin', closeOutside)
    return () => {
      document.removeEventListener('pointerdown', closeOutside)
      document.removeEventListener('focusin', closeOutside)
    }
  }, [isOpen])

  useEffect(() => {
    if (isOpen) listRef.current?.children[activeIndex]?.scrollIntoView({ block: 'nearest' })
  }, [isOpen, activeIndex])

  function openList() {
    typeaheadRef.current = { text: '', time: 0 }
    setActiveIndex(Math.max(0, selectedIndex))
    setIsOpen(true)
  }

  function selectOption(index) {
    onChange(contexts[index])
    setIsOpen(false)
  }

  function handleKeyDown(event) {
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp':
        event.preventDefault()
        if (!isOpen) {
          openList()
        } else {
          const direction = event.key === 'ArrowDown' ? 1 : -1
          setActiveIndex((index) => Math.max(0, Math.min(contexts.length - 1, index + direction)))
        }
        break
      case 'Home':
      case 'End':
        event.preventDefault()
        setIsOpen(true)
        setActiveIndex(event.key === 'Home' ? 0 : contexts.length - 1)
        break
      case 'Enter':
      case ' ':
        event.preventDefault()
        if (isOpen) selectOption(activeIndex)
        else openList()
        break
      case 'Escape':
        if (isOpen) {
          event.preventDefault()
          setIsOpen(false)
        }
        break
      case 'Tab':
        setIsOpen(false)
        break
      default:
        if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
          const now = Date.now()
          const previous = typeaheadRef.current
          const character = event.key.toLocaleLowerCase()
          const text = isOpen && now - previous.time < 700 ? previous.text + character : character
          typeaheadRef.current = { text, time: now }
          const match = contexts.findIndex((context) => context.name.toLocaleLowerCase().startsWith(text))
          if (match !== -1) {
            setActiveIndex(match)
            setIsOpen(true)
          }
        }
    }
  }

  return (
    <div className="context-selector" ref={containerRef}>
      <div className="context-selector__control">
        <button
          type="button"
          className="context-selector__trigger"
          role="combobox"
          aria-label="Context"
          aria-expanded={isOpen}
          aria-controls={isOpen ? listId : undefined}
          aria-activedescendant={isOpen ? `${listId}-${activeIndex}` : undefined}
          aria-describedby={unavailable ? statusId : undefined}
          onClick={() => isOpen ? setIsOpen(false) : openList()}
          onKeyDown={handleKeyDown}
          disabled={unavailable}
        >
          {unavailable ? (
            <span id={statusId} role={status === 'error' ? 'alert' : 'status'}>{statusText}</span>
          ) : (
            <span>{selectedIndex === -1 ? 'Select a Context...' : contexts[selectedIndex].name}</span>
          )}
          <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
            <path d="m3 6 5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" />
          </svg>
        </button>
        {isOpen && (
          <ul
            className="context-selector__list"
            id={listId}
            role="listbox"
            aria-label="Contexts"
            ref={listRef}
            onMouseDown={(event) => event.preventDefault()}
          >
            {contexts.map((option, index) => (
              <li
                id={`${listId}-${index}`}
                className={index === activeIndex ? 'is-active' : undefined}
                key={option.id}
                role="option"
                aria-selected={option.id === value}
                onMouseMove={() => setActiveIndex(index)}
                onClick={() => selectOption(index)}
              >
                {option.name}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

export default ContextSelector
