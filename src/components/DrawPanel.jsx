import { useEffect, useRef, useState } from 'react'
import { TerraDraw, TerraDrawPolygonMode } from 'terra-draw'
import { TerraDrawMapLibreGLAdapter } from 'terra-draw-maplibre-gl-adapter'
import './DrawPanel.css'

const DEFAULT_FILL_COLOR = '#8a5a17'
const DEFAULT_LINE_COLOR = '#5c3a0f'

function slugify(name) {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

function yearLabelFor(year) {
  if (!Number.isFinite(year)) return ''
  return year < 0 ? `c. ${Math.abs(year)} BCE` : `c. ${year} CE`
}

function suggestedFileName(slug, year) {
  const yearPart = Number.isFinite(year) ? (year < 0 ? `bc${Math.abs(year)}` : `ce${year}`) : 'draft'
  return `${slug || 'untitled'}-${yearPart}.geojson`
}

/**
 * Guards against stray/degenerate shapes. Finishing a polygon with a
 * double-click fires two `click` events before the `dblclick` (true for
 * both real mouse input and scripted test input) — Terra Draw treats that
 * second click as the first point of a *new* shape, which then sits
 * "finished" with 3-4 identical coordinates and zero area. A real polygon
 * needs at least 3 distinct vertices.
 */
function hasRealArea(feature) {
  const ring = feature.geometry.coordinates?.[0] ?? []
  const uniquePoints = new Set(ring.map(([lng, lat]) => `${lng},${lat}`))
  return uniquePoints.size >= 3
}

/** Combines every drawn polygon part into one MultiPolygon Feature, so the
 * result matches how multi-part historical boundaries (e.g. islands) are
 * represented elsewhere in this app — one feature per entity, so the
 * label layer renders exactly one name instead of one per part. */
function toMultiPolygonFeature(polygonFeatures, name) {
  return {
    type: 'Feature',
    properties: {
      NAME: name,
      ABBREVN: name,
      SUBJECTO: name,
      BORDERPRECISION: 1,
      PARTOF: name,
    },
    geometry: {
      type: 'MultiPolygon',
      coordinates: polygonFeatures.map((feature) => feature.geometry.coordinates),
    },
  }
}

function buildEntitySnippet({ id, name, year, yearLabel, file, fillColor, lineColor }) {
  return `{
  id: '${id}',
  name: '${name}',
  year: ${Number.isFinite(year) ? year : 0},
  yearLabel: '${yearLabel}',
  file: '${file}',
  initiallyVisible: true,
  borderPrecision: 'approximate',
  style: {
    fillColor: '${fillColor}',
    fillOpacity: 0.5,
    lineColor: '${lineColor}',
    lineWidth: 2.2,
    lineDasharray: [2, 1.5],
    textColor: '${lineColor}',
  },
  source: {
    name: 'Hand-drawn',
    url: '',
    license: 'CC0',
  },
},`
}

/**
 * The "draw a new map" authoring panel: sketch a polygon (or several, for
 * multi-part shapes like island chains) directly on the live basemap
 * using Terra Draw, then export the GeoJSON geometry and a legacy metadata
 * snippet. The server-backed map does not read the snippet.
 */
function DrawPanel({ map, onClose }) {
  const [name, setName] = useState('')
  const [year, setYear] = useState('')
  const [fillColor, setFillColor] = useState(DEFAULT_FILL_COLOR)
  const [lineColor, setLineColor] = useState(DEFAULT_LINE_COLOR)
  const [shapeCount, setShapeCount] = useState(0)
  const [exported, setExported] = useState(null)
  const [copied, setCopied] = useState(false)

  const drawRef = useRef(null)

  // Create/tear down the Terra Draw instance alongside the panel itself.
  useEffect(() => {
    const draw = new TerraDraw({
      adapter: new TerraDrawMapLibreGLAdapter({ map }),
      modes: [
        new TerraDrawPolygonMode({
          styles: {
            fillColor: DEFAULT_FILL_COLOR,
            fillOpacity: 0.5,
            outlineColor: DEFAULT_LINE_COLOR,
            outlineWidth: 2,
          },
        }),
      ],
    })
    draw.start()
    draw.setMode('polygon')

    const updateCount = () =>
      setShapeCount(draw.getSnapshot().filter((f) => f.geometry.type === 'Polygon' && hasRealArea(f)).length)
    draw.on('finish', updateCount)
    draw.on('change', updateCount)

    drawRef.current = draw

    return () => {
      draw.stop()
      drawRef.current = null
    }
  }, [map])

  // Keep the in-progress drawing styled with whatever colors are currently
  // selected, so the preview matches what will actually be exported.
  useEffect(() => {
    drawRef.current?.setModeStyles('polygon', {
      fillColor,
      fillOpacity: 0.5,
      outlineColor: lineColor,
      outlineWidth: 2,
    })
  }, [fillColor, lineColor])

  const yearNumber = year === '' ? NaN : Number(year)
  const slug = slugify(name)
  const canExport = name.trim().length > 0 && shapeCount > 0

  const handleClear = () => {
    drawRef.current?.clear()
    setShapeCount(0)
    setExported(null)
  }

  const handleExport = () => {
    const draw = drawRef.current
    if (!draw) return
    const polygonFeatures = draw.getSnapshot().filter((f) => f.geometry.type === 'Polygon' && hasRealArea(f))
    if (polygonFeatures.length === 0) return

    const trimmedName = name.trim()
    const feature = toMultiPolygonFeature(polygonFeatures, trimmedName)
    const geojsonText = JSON.stringify({ type: 'FeatureCollection', features: [feature] }, null, 2)
    const fileName = suggestedFileName(slug, yearNumber)
    const entryText = buildEntitySnippet({
      id: slug || 'untitled',
      name: trimmedName,
      year: yearNumber,
      yearLabel: yearLabelFor(yearNumber) || 'undated',
      file: `/data/${fileName}`,
      fillColor,
      lineColor,
    })

    setExported({ geojsonText, entryText, fileName })
    setCopied(false)
  }

  const handleDownload = () => {
    if (!exported) return
    const blob = new Blob([exported.geojsonText], { type: 'application/geo+json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = exported.fileName
    link.click()
    URL.revokeObjectURL(url)
  }

  const handleCopyEntry = async () => {
    if (!exported) return
    await navigator.clipboard.writeText(exported.entryText)
    setCopied(true)
  }

  return (
    <div className="draw-panel">
      <div className="draw-panel__header">
        <h2>Draw a New Map</h2>
        <button type="button" className="draw-panel__close" onClick={onClose} aria-label="Close draw mode">
          &times;
        </button>
      </div>

      <p className="draw-panel__hint">
        Click the map to place points; double-click (or press Enter) to finish a shape. Draw more than one shape
        for a multi-part boundary (e.g. islands) — they'll be combined into one entity on export.
      </p>

      <label className="draw-panel__field">
        Name
        <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Kingdom of Kush" />
      </label>

      <label className="draw-panel__field">
        Year (negative for BCE)
        <input type="number" value={year} onChange={(e) => setYear(e.target.value)} placeholder="e.g. -700" />
      </label>

      <div className="draw-panel__colors">
        <label className="draw-panel__field draw-panel__field--color">
          Fill
          <input type="color" value={fillColor} onChange={(e) => setFillColor(e.target.value)} />
        </label>
        <label className="draw-panel__field draw-panel__field--color">
          Border
          <input type="color" value={lineColor} onChange={(e) => setLineColor(e.target.value)} />
        </label>
      </div>

      <p className="draw-panel__status">
        {shapeCount === 0 ? 'No shapes drawn yet.' : `${shapeCount} shape${shapeCount === 1 ? '' : 's'} drawn.`}
      </p>

      <div className="draw-panel__actions">
        <button type="button" onClick={handleClear} disabled={shapeCount === 0}>
          Clear
        </button>
        <button type="button" className="draw-panel__primary" onClick={handleExport} disabled={!canExport}>
          Export
        </button>
      </div>

      {exported && (
        <div className="draw-panel__export">
          <div className="draw-panel__export-row">
            <strong>{exported.fileName}</strong>
            <button type="button" onClick={handleDownload}>
              Download
            </button>
          </div>
          <p className="draw-panel__export-hint">
            Add the downloaded geometry to the server separately. The legacy entry below is not used by the current map:
          </p>
          <textarea className="draw-panel__code" readOnly value={exported.entryText} onFocus={(e) => e.target.select()} />
          <button type="button" onClick={handleCopyEntry}>
            {copied ? 'Copied!' : 'Copy entry'}
          </button>
        </div>
      )}
    </div>
  )
}

export default DrawPanel
