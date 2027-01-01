import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Map as MapLibreMap,
  NavigationControl,
  ScaleControl,
  AttributionControl,
  Popup,
  setWorkerUrl,
} from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import { LayerToggleControl } from './layerToggleControl'
import { EmpireOverlayMenuControl } from './empireOverlayMenuControl'
import { NodeTypeMenuControl } from './nodeTypeMenuControl'
import { DrawModeControl } from './DrawModeControl'
import { RecenterControl } from './recenterControl'
import { CITY_INTERACTION_LAYER_ID, enableCityInteractions } from './cityInteractions'
import { enableHistoricalHover, historicalLayerIds } from './historicalOverlayStyle'
import { focusLayer } from './layerFocus'
import { installBundledMapData } from './bundledMapData'
import { registerNodeIcons } from './nodeIcons'
import { fitNodePopupInView } from './nodePopupViewport'
import { viewLayerStyle } from './viewLayerStyle'
import { applyLayerLabelMode } from './layerLabelMode'
import { NODE_ICON_SIZE, NODE_BATTLE_RADIUS, NODE_CIRCLE_RADIUS, NODE_HIT_RADIUS, NODE_LABEL_OFFSET, zoomScaledSize } from './mapIconSizing'
import { HISTORICAL_ENTITIES } from '../data/historicalEntities'
import cities from '../data/cities.json'
import { buildViewData, getViewInstances, prepareContext, visibleViewNodes } from '../data/viewInstances'
import { isNodeTypeVisible, nodeTypeFilter } from '../data/nodeTypes'
import './MapView.css'

// MapLibre loads its own worker script at runtime by constructing a URL
// relative to its own module location. That resolves fine in dev (where
// the module graph is left un-bundled), but production builds bundle
// everything into a single file, so there's no `maplibre-gl-worker.mjs`
// sitting next to it to resolve against — the worker silently 404s and
// the map never renders. Importing the worker with Vite's `?url` suffix
// makes Vite copy it into the build output with a resolvable hashed path,
// and `setWorkerUrl` points MapLibre at that exact path instead of
// guessing.
setWorkerUrl(maplibreWorkerUrl)

// Style layer ids for the modern-day country borders & name labels overlay,
// toggled on/off via its LayerToggleControl in the top-right corner.
const COUNTRY_BORDER_LAYER_IDS = ['country-boundaries', 'country-labels']
const CITY_LAYER_IDS = ['city-circles', 'city-icons', 'city-battle-backgrounds', 'city-icon-hover-halos', 'city-icon-halos', 'city-labels', CITY_INTERACTION_LAYER_ID]

const EMPTY_NODES = { type: 'FeatureCollection', features: [] }
const EMPTY_LABEL_ENTITIES = []
const NODE_HOVER_PROGRESS = ['number', ['feature-state', 'hoverProgress'], 0]
const NODE_HALO_OPACITY = ['+', 0.45, ['*', 0.55, NODE_HOVER_PROGRESS]]

// Topographic basemap rendered client-side from raw elevation data (the
// free, public-domain "Terrarium" DEM tiles), rather than from pre-rendered
// map images. Unlike a raster tile service (e.g. OpenTopoMap), nothing here
// is baked in as pixels: elevation tinting (`color-relief`) and relief
// shading (`hillshade`) are both computed by MapLibre from the DEM source,
// so the basemap carries no place names or borders of its own — all
// labeling comes exclusively from the toggleable country-borders overlay
// below, making it fully removable.
const DEFAULT_STYLE = {
  version: 8,
  // Glyphs are required to render the country-labels symbol layer below.
  glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
  sources: {
    'terrain-dem': {
      type: 'raster-dem',
      tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
      tileSize: 256,
      encoding: 'terrarium',
      maxzoom: 15,
      attribution:
        'Terrain data &copy; <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">Mapzen, SRTM, and OpenStreetMap contributors</a>',
    },
    // Modern-day country boundaries/centroids, used for the toggleable
    // borders & labels overlay (see the first LayerToggleControl below).
    'country-borders': {
      type: 'vector',
      url: 'https://demotiles.maplibre.org/tiles/tiles.json',
    },
    cities: {
      type: 'geojson',
      data: EMPTY_NODES,
    },
  },
  layers: [
    {
      id: 'background',
      type: 'background',
      paint: { 'background-color': '#b6d6e8' },
    },
    {
      id: 'terrain-color',
      type: 'color-relief',
      source: 'terrain-dem',
      paint: {
        'color-relief-color': [
          'interpolate',
          ['linear'],
          ['elevation'],
          -1000, '#0a3d6b',
          0, '#2a8fd1',
          1, '#2f6627',
          200, '#4f8c3b',
          500, '#8cb34f',
          1000, '#d9c66b',
          1500, '#c9a05a',
          2000, '#b97b4b',
          3000, '#9c5a3c',
          4000, '#7a4a3a',
          5000, '#8a7266',
          6000, '#b0a99f',
          8849, '#ffffff',
        ],
      },
    },
    {
      id: 'terrain-hillshade',
      type: 'hillshade',
      source: 'terrain-dem',
      paint: {
        'hillshade-exaggeration': 0.35,
        'hillshade-illumination-direction': 315,
        'hillshade-shadow-color': '#1a1a1a',
        'hillshade-highlight-color': '#ffffff',
      },
    },
    {
      id: 'country-boundaries',
      type: 'line',
      source: 'country-borders',
      'source-layer': 'countries',
      paint: {
        'line-color': '#4a4a4a',
        'line-width': ['interpolate', ['linear'], ['zoom'], 1, 0.6, 6, 1.5, 14, 3],
        'line-opacity': 0.8,
      },
      layout: {
        'line-cap': 'round',
        'line-join': 'round',
        // Off by default; toggled on via the modern-borders control below.
        visibility: 'none',
      },
    },
    {
      id: 'country-labels',
      type: 'symbol',
      source: 'country-borders',
      'source-layer': 'centroids',
      minzoom: 1,
      layout: {
        'text-field': ['step', ['zoom'], ['get', 'ABBREV'], 4, ['get', 'NAME']],
        'text-font': ['Open Sans Semibold'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 2, 10, 4, 12, 6, 16],
        'text-max-width': 10,
        // Off by default; toggled on via the modern-borders control below.
        visibility: 'none',
      },
      paint: {
        'text-color': '#1a1a1a',
        'text-halo-color': 'rgba(255, 255, 255, 0.9)',
        'text-halo-width': 1.4,
      },
    },
    {
      id: 'city-battle-backgrounds',
      type: 'circle',
      source: 'cities',
      filter: ['==', ['get', 'node_type_slug'], 'battle'],
      paint: {
        'circle-radius': NODE_BATTLE_RADIUS,
        'circle-color': '#dc2626',
        'circle-opacity': 0.3,
      },
    },
    {
      id: 'city-circles',
      type: 'circle',
      source: 'cities',
      filter: ['!', ['has', 'icon']],
      paint: {
        'circle-radius': NODE_CIRCLE_RADIUS,
        'circle-color': '#1a1a1a',
        'circle-stroke-color': '#ffffff',
        'circle-stroke-width': zoomScaledSize(['+', 1, ['*', 1.5, NODE_HOVER_PROGRESS]]),
        'circle-stroke-opacity': NODE_HALO_OPACITY,
      },
    },
    {
      id: 'city-icon-hover-halos',
      type: 'symbol',
      source: 'cities',
      filter: ['all', ['has', 'icon'], ['!=', ['get', 'node_type_slug'], 'capital']],
      layout: {
        'icon-image': ['concat', 'hover-halo-', ['get', 'icon']],
        'icon-size': NODE_ICON_SIZE,
        'icon-allow-overlap': true,
        'icon-ignore-placement': true,
      },
      paint: { 'icon-opacity': NODE_HOVER_PROGRESS },
    },
    {
      id: 'city-icon-halos',
      type: 'symbol',
      source: 'cities',
      filter: ['has', 'icon'],
      layout: {
        'icon-image': [
          'case',
          ['==', ['get', 'node_type_slug'], 'capital'],
          ['concat', 'capital-halo-', ['get', 'icon']],
          ['concat', ['get', 'icon'], '-halo'],
        ],
        'icon-size': NODE_ICON_SIZE,
        'icon-allow-overlap': true,
        'icon-ignore-placement': true,
      },
      paint: { 'icon-opacity': NODE_HALO_OPACITY },
    },
    {
      id: 'city-icons',
      type: 'symbol',
      source: 'cities',
      filter: ['has', 'icon'],
      layout: {
        'icon-image': [
          'case',
          ['all', ['==', ['get', 'node_type_slug'], 'capital'], ['==', ['get', 'icon'], 'node-icon-star']],
          ['concat', 'capital-icon-', ['get', 'icon']],
          ['get', 'icon'],
        ],
        'icon-size': NODE_ICON_SIZE,
        'icon-allow-overlap': true,
        'icon-ignore-placement': true,
      },
    },
    {
      id: CITY_INTERACTION_LAYER_ID,
      type: 'circle',
      source: 'cities',
      paint: {
        'circle-radius': NODE_HIT_RADIUS,
        'circle-opacity': 0,
      },
    },
    {
      id: 'city-labels',
      type: 'symbol',
      source: 'cities',
      layout: {
        'text-field': ['get', 'name'],
        'text-font': ['Open Sans Semibold'],
        'text-size': 12,
        'text-anchor': 'top',
        'text-radial-offset': NODE_LABEL_OFFSET,
      },
      paint: {
        'text-color': '#1a1a1a',
        'text-halo-color': 'rgba(255, 255, 255, 0.9)',
        'text-halo-width': 1.4,
      },
    },
  ],
}
const DEFAULT_CENTER = [-98.5795, 39.8283] // geographic center of the contiguous US
const DEFAULT_ZOOM = 3

/**
 * Base MapLibre GL JS map.
 *
 * Renders the map canvas and an absolutely-positioned overlay layer on top
 * of it, so arbitrary React content (panels, markers, legends, etc.) can be
 * composed as `children` without interfering with map interactions. If
 * `children` is a function, it is called with the live `maplibregl.Map`
 * instance (or `null` before the map has loaded) so overlays can read map
 * state or register their own layers/markers.
 */
function MapView({
  style = DEFAULT_STYLE,
  center = DEFAULT_CENTER,
  zoom = DEFAULT_ZOOM,
  context,
  viewId,
  selectedLayerId,
  onSelectLayer,
  onLoad,
  children,
}) {
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const drawControlRef = useRef(null)
  const recenterControlRef = useRef(null)
  const cityInteractionsRef = useRef(null)
  const allNodesRef = useRef(new Map())
  const visibleNodesRef = useRef(new Map())
  const nodeTypeSelectionRef = useRef(null)
  const historicalHoverRef = useRef(null)
  const previousLayerCameraRef = useRef(null)
  const overlayRef = useRef(null)
  const isDrawingRef = useRef(false)
  const [map, setMap] = useState(null)
  const [isDrawMode, setIsDrawMode] = useState(false)
  const [viewStatus, setViewStatus] = useState(null)
  const [layerLabelMode, setLayerLabelMode] = useState('text')
  const [viewLabelData, setViewLabelData] = useState(null)
  const [labelStatus, setLabelStatus] = useState('')
  const labelEntities = !context ? HISTORICAL_ENTITIES
    : viewLabelData?.context === context && viewLabelData.viewId === viewId
      ? viewLabelData.entities : EMPTY_LABEL_ENTITIES
  const setup = useMemo(() => context ? prepareContext(context) : null, [context])
  const statusMessage = !setup ? '' : viewStatus?.context === context && viewStatus.viewId === viewId
    ? viewStatus.message
    : [...setup.warnings, ...(viewId ? ['Loading view...'] : [])].join(' ')

  useEffect(() => {
    const instance = new MapLibreMap({
      container: containerRef.current,
      style,
      center,
      zoom,
      // Managed manually below: MapLibre's default auto-added attribution
      // control starts expanded even with `compact: true` set (that option
      // only controls its *styling*, not its initial open/closed state).
      attributionControl: false,
    })

    const baseNodeFilters = new Map()
    const applyNodeTypeSelection = () => {
      const nodeTypeSelection = nodeTypeSelectionRef.current
      if (!nodeTypeSelection || !instance.getLayer(CITY_INTERACTION_LAYER_ID)) return
      cityInteractionsRef.current?.setEnabled(false)
      const filter = nodeTypeFilter(nodeTypeSelection.types, nodeTypeSelection.selected)
      for (const id of CITY_LAYER_IDS) {
        if (!instance.getLayer(id)) continue
        if (!baseNodeFilters.has(id)) baseNodeFilters.set(id, instance.getFilter(id))
        const base = baseNodeFilters.get(id)
        instance.setFilter(id, base ? ['all', base, filter] : filter)
      }
      cityInteractionsRef.current?.setEnabled(!isDrawingRef.current)
    }

    instance.addControl(new NavigationControl(), 'top-right')
    const recenterControl = new RecenterControl(() => cityInteractionsRef.current?.closeDetails())
    recenterControlRef.current = recenterControl
    instance.addControl(recenterControl, 'top-right')
    instance.addControl(
      new LayerToggleControl(COUNTRY_BORDER_LAYER_IDS, {
        initiallyVisible: false,
        label: 'Toggle Modern Borders',
        iconClassName: 'country-borders-ctrl',
        onAriaLabel: 'Hide modern country borders & names',
        offAriaLabel: 'Show modern country borders & names',
        iconSvg:
          '<svg viewBox="0 0 20 20" width="16" height="16" focusable="false" aria-hidden="true">' +
          '<rect x="3" y="3" width="14" height="14" rx="1" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="3 2" />' +
          '</svg>',
      }),
      'top-right',
    )
    instance.addControl(
      new LayerToggleControl([], {
        initiallyVisible: false,
        onLabel: 'Layer Label Mode: Icon',
        offLabel: 'Layer Label Mode: Text',
        iconClassName: 'layer-label-mode-ctrl',
        onAriaLabel: 'Layer Label Mode: Icon (switch to Text)',
        offAriaLabel: 'Layer Label Mode: Text (switch to Icon)',
        iconSvg:
          '<svg viewBox="0 0 20 20" width="16" height="16" focusable="false" aria-hidden="true">' +
          '<rect x="2.5" y="3" width="15" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.5" />' +
          '<circle cx="7" cy="7.5" r="1.5" fill="currentColor" />' +
          '<path d="m3 15 4-4 3 2 3-5 4 7" fill="none" stroke="currentColor" stroke-width="1.5" />' +
          '</svg>',
        onVisibilityChange: (iconMode) => setLayerLabelMode(iconMode ? 'icon' : 'text'),
      }),
      'top-right',
    )
    instance.addControl(
      new NodeTypeMenuControl((types, selected) => {
        nodeTypeSelectionRef.current = { types, selected }
        applyNodeTypeSelection()
      }),
      'top-right',
    )
    const drawControl = new DrawModeControl({
      onToggle: (active) => {
        isDrawingRef.current = active
        historicalHoverRef.current?.setEnabled(!active)
        cityInteractionsRef.current?.setEnabled(!active)
        setIsDrawMode(active)
      },
    })
    drawControlRef.current = drawControl
    instance.addControl(drawControl, 'top-right')
    instance.addControl(new ScaleControl(), 'bottom-left')
    instance.addControl(new AttributionControl({ compact: true }))

    instance.on('load', () => {
      if (instance.getLayer('city-circles')) {
        const popup = new Popup({
          closeOnClick: false,
          offset: 12,
          anchor: 'bottom',
          className: 'city-popup',
          maxWidth: 'min(420px, calc(100vw - 32px))',
        })
        const fitPopup = () => fitNodePopupInView(instance, popup, overlayRef.current?.querySelector('.context-panel'))
        popup.on('open', fitPopup)
        instance.on('resize', () => {
          if (popup.isOpen()) fitPopup()
        })
        const hoverPopup = new Popup({
          closeButton: false,
          closeOnClick: false,
          offset: 22,
          className: 'node-hover-popup',
          maxWidth: 'min(300px, calc(100vw - 32px))',
        })
        cityInteractionsRef.current = enableCityInteractions(instance, popup, hoverPopup, !isDrawingRef.current)
        applyNodeTypeSelection()
      }
      // Collapse the attribution control to its small icon on load; by
      // default it opens expanded even with `compact: true` (that option
      // only forces the compact *pill* styling, not a closed initial
      // state — this mirrors a user manually clicking it closed once).
      const attribContainer = instance.getContainer().querySelector('.maplibregl-ctrl-attrib')
      if (attribContainer?.classList.contains('maplibregl-compact-show')) {
        attribContainer.querySelector('.maplibregl-ctrl-attrib-button')?.click()
      }

      setMap(instance)
      onLoad?.(instance)
    })

    mapRef.current = instance

    return () => {
      cityInteractionsRef.current?.remove()
      cityInteractionsRef.current = null
      allNodesRef.current.clear()
      visibleNodesRef.current.clear()
      nodeTypeSelectionRef.current = null
      mapRef.current = null
      instance.remove()
      drawControlRef.current = null
      recenterControlRef.current = null
      setMap(null)
    }
    // Map is created once on mount; style/center/zoom changes are intentionally
    // not re-initializing the map here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!map || context) return

    const removeBundledData = installBundledMapData(map, HISTORICAL_ENTITIES, cities)
    const control = new EmpireOverlayMenuControl(HISTORICAL_ENTITIES.map((entity) => ({
      id: entity.id,
      label: `${entity.name} (${entity.yearLabel})`,
      layerIds: historicalLayerIds(entity.id),
      initiallyVisible: entity.initiallyVisible,
    })))
    map.addControl(control, 'top-right')
    const hover = enableHistoricalHover(map, HISTORICAL_ENTITIES, !isDrawingRef.current)
    historicalHoverRef.current = hover

    return () => {
      if (mapRef.current !== map) return
      hover.remove()
      if (historicalHoverRef.current === hover) historicalHoverRef.current = null
      map.removeControl(control)
      cityInteractionsRef.current?.setEnabled(false)
      removeBundledData()
      cityInteractionsRef.current?.setEnabled(!isDrawingRef.current)
    }
  }, [map, context])

  useEffect(() => {
    if (!map) return
    const camera = setup?.camera ? { ...setup.camera, zoom: setup.camera.zoom ?? map.getZoom() } : null
    recenterControlRef.current?.setCamera(camera)
  }, [map, setup])

  useEffect(() => {
    if (!map) return
    recenterControlRef.current?.recenter()
  }, [map, setup, viewId])

  useEffect(() => {
    historicalHoverRef.current?.setSelected(selectedLayerId)
  }, [map, selectedLayerId])

  useEffect(() => {
    if (!map) return
    const controller = new AbortController()
    applyLayerLabelMode(map, labelEntities, layerLabelMode, controller.signal)
      .then((failed) => {
        if (!controller.signal.aborted) {
          setLabelStatus(failed.length ? `${failed.length} layer label icon(s) could not be loaded. Check the image URLs and S3 CORS settings.` : '')
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          console.error('Unable to change layer label mode:', error)
          setLabelStatus(`Unable to change layer label mode: ${error.message}`)
        }
      })
    return () => controller.abort()
  }, [map, labelEntities, layerLabelMode])

  useEffect(() => {
    previousLayerCameraRef.current = null
    cityInteractionsRef.current?.closeDetails()
    if (!map || !context) return

    const controller = new AbortController()
    const addedLayers = []
    const addedSources = []
    let control = null
    let hover = null
    const warnings = [...setup.warnings]
    const clearView = () => {
      setViewLabelData(null)
      hover?.remove()
      if (historicalHoverRef.current === hover) historicalHoverRef.current = null
      hover = null
      if (control) map.removeControl(control)
      control = null
      cityInteractionsRef.current?.setEnabled(false)
      allNodesRef.current.clear()
      visibleNodesRef.current.clear()
      map.getSource('cities').setData(EMPTY_NODES)
      cityInteractionsRef.current?.setEnabled(!isDrawingRef.current)
      for (const id of addedLayers.reverse()) if (map.getLayer(id)) map.removeLayer(id)
      for (const id of addedSources.reverse()) if (map.getSource(id)) map.removeSource(id)
      addedLayers.length = 0
      addedSources.length = 0
    }

    if (!viewId) {
      console.error('Unable to select the initial view:', context.id, setup.warnings)
    } else {
      getViewInstances(context.id, viewId, controller.signal)
        .then(async (response) => {
          if (controller.signal.aborted) return
          const data = buildViewData(response)
          const withoutIcons = await registerNodeIcons(map, data.features, controller.signal)
          if (controller.signal.aborted) return
          allNodesRef.current = new Map(data.features.map((feature) => [feature.properties.node_instance_id, feature]))
          for (const entity of data.entities) {
            if (!entity.geojson) continue
            const style = viewLayerStyle(entity)
            map.addSource(style.sourceId, style.source)
            addedSources.push(style.sourceId)
            for (const layer of style.layers) {
              map.addLayer(layer, 'country-boundaries')
              addedLayers.push(layer.id)
            }
          }
          setViewLabelData({ context, viewId, entities: data.entities.filter((entity) => entity.geojson) })
          const updateNodes = (ids) => {
            cityInteractionsRef.current?.setEnabled(false)
            const nodes = visibleViewNodes(data, new Set(ids))
            visibleNodesRef.current = new Map(nodes.features.map((feature) => [feature.properties.node_instance_id, feature]))
            map.getSource('cities').setData(nodes)
            cityInteractionsRef.current?.setEnabled(!isDrawingRef.current)
          }
          updateNodes(data.entities.map((entity) => entity.id))
          if (data.entities.length) {
            control = new EmpireOverlayMenuControl(
              data.entities.map((entity) => ({
                id: entity.id,
                label: entity.name,
                layerIds: entity.geojson ? historicalLayerIds(entity.id) : [],
              })),
              updateNodes,
            )
            map.addControl(control, 'top-right')
            hover = enableHistoricalHover(map, data.entities.filter((entity) => entity.geojson), !isDrawingRef.current,
              (entity, event) => {
                try {
                  const panel = overlayRef.current?.querySelector('.context-panel')
                  const camera = focusLayer(map, entity, panel, event.lngLat.lng)
                  cityInteractionsRef.current?.closeDetails()
                  previousLayerCameraRef.current = {
                    ...(previousLayerCameraRef.current ?? camera),
                    contextId: context.id,
                    viewId,
                    layerId: entity.id,
                  }
                  onSelectLayer?.(entity)
                  setViewStatus({ context, viewId, message: warnings.join(' ') })
                } catch (error) {
                  console.error(`Unable to focus layer ${entity.name}:`, error)
                  setViewStatus({ context, viewId, message: [...warnings, `Unable to focus ${entity.name}: ${error.message}`].join(' ') })
                }
              })
            historicalHoverRef.current = hover
          }
          if (data.unavailable.length) {
            const message = `${data.unavailable.length} node(s) could not be displayed because their base coordinates or size are missing or invalid.`
            console.error(message, data.unavailable)
            warnings.push(message)
          }
          if (data.withoutGeometry.length) {
            const message = `${data.withoutGeometry.length} layer(s) have no boundary geometry.`
            console.error(message, data.withoutGeometry)
            warnings.push(message)
          }
          if (withoutIcons.length) {
            const message = `${withoutIcons.length} node(s) have no recognized Lucide icon and use the default marker.`
            console.warn(message, withoutIcons)
            warnings.push(message)
          }
          setViewStatus({ context, viewId, message: warnings.join(' ') })
        })
        .catch((error) => {
          if (!controller.signal.aborted) {
            clearView()
            console.error('Unable to load the selected view:', error)
            setViewStatus({ context, viewId, message: [...warnings, 'Unable to load the selected view.'].join(' ') })
          }
        })
    }

    return () => {
      controller.abort()
      if (mapRef.current !== map) return
      clearView()
    }
  }, [map, context, setup, viewId, onSelectLayer])

  const closeDrawMode = useCallback(() => drawControlRef.current?.setActive(false), [])

  const hoverSite = useCallback((id) => {
    const feature = visibleNodesRef.current.get(id)
    const selection = nodeTypeSelectionRef.current
    const visible = feature && (!selection ||
      isNodeTypeVisible(feature.properties.node_type_id, selection.types, selection.selected))
    cityInteractionsRef.current?.setSiteHover(visible ? feature : null, mapRef.current?.getCenter().lng)
  }, [])

  const selectSite = useCallback((site) => {
    const feature = allNodesRef.current.get(site.id)
    if (!map || !cityInteractionsRef.current || !feature) {
      const message = `Unable to focus ${site.name}: valid map data is unavailable.`
      console.error(message)
      setViewStatus({ context, viewId, message })
      return
    }
    try {
      cityInteractionsRef.current.focusSite(feature, overlayRef.current?.querySelector('.context-panel'))
    } catch (error) {
      console.error(`Unable to focus ${site.name}:`, error)
      setViewStatus({ context, viewId, message: `Unable to focus ${site.name}: ${error.message}` })
    }
  }, [map, context, viewId])

  const clearLayer = useCallback(() => {
    const previous = previousLayerCameraRef.current
    if (!map || !previous || previous.contextId !== context?.id ||
        previous.viewId !== viewId || previous.layerId !== selectedLayerId) {
      const message = 'Unable to return to context: the previous map camera is unavailable.'
      console.error(message)
      setViewStatus({ context, viewId, message })
      return
    }
    try {
      const { center, zoom, bearing, pitch, roll } = previous
      cityInteractionsRef.current?.closeDetails()
      map.easeTo({ center, zoom, bearing, pitch, roll, duration: 900 })
      previousLayerCameraRef.current = null
      onSelectLayer?.(null)
    } catch (error) {
      console.error('Unable to restore the previous map camera:', error)
      setViewStatus({ context, viewId, message: `Unable to return to context: ${error.message}` })
    }
  }, [map, context, viewId, selectedLayerId, onSelectLayer])

  return (
    <div className="map-view">
      <div ref={containerRef} className="map-view__canvas" />
      <div ref={overlayRef} className="map-view__overlay">
        {selectedLayerId && !isDrawMode && (
          <button type="button" className="map-view__zoom-out" onClick={clearLayer}>
            <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
              <circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.7" />
              <path d="m12 12 5 5M5 8h6" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
            </svg>
            Zoom Out
          </button>
        )}
        {(statusMessage || labelStatus) && (
          <div className="map-view__status" role="status">
            <span>{[statusMessage, labelStatus].filter(Boolean).join(' ')}</span>
            <button
              type="button"
              className="map-view__status-close"
              aria-label="Dismiss map message"
              onClick={() => {
                setLabelStatus('')
                setViewStatus({ context, viewId, message: '' })
              }}
            >
              <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
                <path d="m4 4 8 8M12 4l-8 8" fill="none" stroke="currentColor" strokeWidth="1.5" />
              </svg>
            </button>
          </div>
        )}
        {/* `closeDrawMode` only dereferences `drawControlRef.current` when
            the callback actually *runs* (from DrawPanel's close button),
            not while this render-prop call is being evaluated -- the
            linter can't see that distinction, hence the disable below. */}
        {/* eslint-disable-next-line react/refs */}
        {typeof children === 'function' ? children(map, { isDrawMode, closeDrawMode, clearLayer, hoverSite, selectSite }) : children}
      </div>
    </div>
  )
}

export default MapView
