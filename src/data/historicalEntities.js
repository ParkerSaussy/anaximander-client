/**
 * Index of historical boundary overlays (empires, cities, kingdoms, etc.).
 * Each entry points at a GeoJSON geometry file in public/data/ plus the
 * metadata needed to render and attribute it — name, approximate year,
 * per-entity colors, and source/license.
 *
 * Adding a new historical entity to the map means: add its GeoJSON file to
 * public/data/, add one entry here, done. MapView.jsx (via
 * historicalOverlayStyle.js) generates the matching style source, the
 * fill/line/label layers, and the "Historical Empires" dropdown menu item
 * for every entry automatically — no other file needs to change.
 */
export const HISTORICAL_ENTITIES = [
  // --- Achaemenid Empire (c. 500 BCE) ---
  {
    id: 'achaemenid',
    name: 'Achaemenid Empire',
    year: -500,
    yearLabel: 'c. 500 BCE',
    file: '/data/achaemenid-empire-bc500.geojson',
    // Shown by default when the app loads.
    initiallyVisible: true,
    // Matches this feature's BORDERPRECISION: 1 ("approximate") in the
    // source dataset; rendered as a dashed line rather than solid.
    borderPrecision: 'approximate',
    style: {
      fillColor: '#8a5a17',
      fillOpacity: 0.5,
      lineColor: '#5c3a0f',
      lineWidth: 2.2,
      lineDasharray: [2, 1.5],
      textColor: '#4a2e0c',
    },
    source: {
      name: 'historical-basemaps',
      url: 'https://github.com/aourednik/historical-basemaps',
      license: 'GPLv3',
    },
  },

  // --- Onin War (1467) Sengoku-era Japanese clans ---
  // Traced from a 'Japan in the Year 1467 - Onin War' map image (source
  // image via Reddit, no formal license); approximate borders.
  {
    id: 'clan-ando',
    name: 'Ando Clan',
    year: 1467,
    yearLabel: '1467 CE',
    file: '/data/onin-war-1467-clans/ando.geojson',
    initiallyVisible: true,
    // Clan territories traced from a map image rather than a surveyed
    // source, so (like the Achaemenid Empire entry) they render with a
    // dashed "approximate" border.
    borderPrecision: 'approximate',
    style: {
      fillColor: '#d26ee8',
      fillOpacity: 0.5,
      lineColor: '#884897',
      lineWidth: 2.2,
      lineDasharray: [2, 1.5],
      textColor: '#6d3979',
    },
    source: {
      name: "Traced from a 'Japan in the Year 1467 – Onin War' map image",
      url: '',
      license: 'Personal/traced data, no formal license',
    },
  },
  {
    id: 'clan-ashikaga',
    name: 'Ashikaga Clan',
    year: 1467,
    yearLabel: '1467 CE',
    file: '/data/onin-war-1467-clans/ashikaga.geojson',
    initiallyVisible: true,
    // Clan territories traced from a map image rather than a surveyed
    // source, so (like the Achaemenid Empire entry) they render with a
    // dashed "approximate" border.
    borderPrecision: 'approximate',
    style: {
      fillColor: '#f7931c',
      fillOpacity: 0.5,
      lineColor: '#a16012',
      lineWidth: 2.2,
      lineDasharray: [2, 1.5],
      textColor: '#804c0f',
    },
    source: {
      name: "Traced from a 'Japan in the Year 1467 – Onin War' map image",
      url: '',
      license: 'Personal/traced data, no formal license',
    },
  },
  {
    id: 'clan-ashina',
    name: 'Ashina Clan',
    year: 1467,
    yearLabel: '1467 CE',
    file: '/data/onin-war-1467-clans/ashina.geojson',
    initiallyVisible: true,
    // Clan territories traced from a map image rather than a surveyed
    // source, so (like the Achaemenid Empire entry) they render with a
    // dashed "approximate" border.
    borderPrecision: 'approximate',
    style: {
      fillColor: '#e6c41e',
      fillOpacity: 0.5,
      lineColor: '#967f14',
      lineWidth: 2.2,
      lineDasharray: [2, 1.5],
      textColor: '#786610',
    },
    source: {
      name: "Traced from a 'Japan in the Year 1467 – Onin War' map image",
      url: '',
      license: 'Personal/traced data, no formal license',
    },
  },
  {
    id: 'clan-date',
    name: 'Date Clan',
    year: 1467,
    yearLabel: '1467 CE',
    file: '/data/onin-war-1467-clans/date.geojson',
    initiallyVisible: true,
    // Clan territories traced from a map image rather than a surveyed
    // source, so (like the Achaemenid Empire entry) they render with a
    // dashed "approximate" border.
    borderPrecision: 'approximate',
    style: {
      fillColor: '#383cde',
      fillOpacity: 0.5,
      lineColor: '#242790',
      lineWidth: 2.2,
      lineDasharray: [2, 1.5],
      textColor: '#1d1f73',
    },
    source: {
      name: "Traced from a 'Japan in the Year 1467 – Onin War' map image",
      url: '',
      license: 'Personal/traced data, no formal license',
    },
  },
  {
    id: 'clan-hatakeyama',
    name: 'Hatakeyama Clan',
    year: 1467,
    yearLabel: '1467 CE',
    file: '/data/onin-war-1467-clans/hatakeyama.geojson',
    initiallyVisible: true,
    // Clan territories traced from a map image rather than a surveyed
    // source, so (like the Achaemenid Empire entry) they render with a
    // dashed "approximate" border.
    borderPrecision: 'approximate',
    style: {
      fillColor: '#868278',
      fillOpacity: 0.5,
      lineColor: '#57544e',
      lineWidth: 2.2,
      lineDasharray: [2, 1.5],
      textColor: '#46443e',
    },
    source: {
      name: "Traced from a 'Japan in the Year 1467 – Onin War' map image",
      url: '',
      license: 'Personal/traced data, no formal license',
    },
  },
  {
    id: 'clan-hosokawa',
    name: 'Hosokawa Clan',
    year: 1467,
    yearLabel: '1467 CE',
    file: '/data/onin-war-1467-clans/hosokawa.geojson',
    initiallyVisible: true,
    // Clan territories traced from a map image rather than a surveyed
    // source, so (like the Achaemenid Empire entry) they render with a
    // dashed "approximate" border.
    borderPrecision: 'approximate',
    style: {
      fillColor: '#b7cd32',
      fillOpacity: 0.5,
      lineColor: '#778520',
      lineWidth: 2.2,
      lineDasharray: [2, 1.5],
      textColor: '#5f6b1a',
    },
    source: {
      name: "Traced from a 'Japan in the Year 1467 – Onin War' map image",
      url: '',
      license: 'Personal/traced data, no formal license',
    },
  },
  {
    id: 'clan-imagawa',
    name: 'Imagawa Clan',
    year: 1467,
    yearLabel: '1467 CE',
    file: '/data/onin-war-1467-clans/imagawa.geojson',
    initiallyVisible: true,
    // Clan territories traced from a map image rather than a surveyed
    // source, so (like the Achaemenid Empire entry) they render with a
    // dashed "approximate" border.
    borderPrecision: 'approximate',
    style: {
      fillColor: '#808937',
      fillOpacity: 0.5,
      lineColor: '#535924',
      lineWidth: 2.2,
      lineDasharray: [2, 1.5],
      textColor: '#43471d',
    },
    source: {
      name: "Traced from a 'Japan in the Year 1467 – Onin War' map image",
      url: '',
      license: 'Personal/traced data, no formal license',
    },
  },
  {
    id: 'clan-isshiki',
    name: 'Isshiki Clan',
    year: 1467,
    yearLabel: '1467 CE',
    file: '/data/onin-war-1467-clans/isshiki.geojson',
    initiallyVisible: true,
    // Clan territories traced from a map image rather than a surveyed
    // source, so (like the Achaemenid Empire entry) they render with a
    // dashed "approximate" border.
    borderPrecision: 'approximate',
    style: {
      fillColor: '#fff81e',
      fillOpacity: 0.5,
      lineColor: '#a6a114',
      lineWidth: 2.2,
      lineDasharray: [2, 1.5],
      textColor: '#858110',
    },
    source: {
      name: "Traced from a 'Japan in the Year 1467 – Onin War' map image",
      url: '',
      license: 'Personal/traced data, no formal license',
    },
  },
  {
    id: 'clan-kikuchi',
    name: 'Kikuchi Clan',
    year: 1467,
    yearLabel: '1467 CE',
    file: '/data/onin-war-1467-clans/kikuchi.geojson',
    initiallyVisible: true,
    // Clan territories traced from a map image rather than a surveyed
    // source, so (like the Achaemenid Empire entry) they render with a
    // dashed "approximate" border.
    borderPrecision: 'approximate',
    style: {
      fillColor: '#557154',
      fillOpacity: 0.5,
      lineColor: '#374937',
      lineWidth: 2.2,
      lineDasharray: [2, 1.5],
      textColor: '#2c3b2c',
    },
    source: {
      name: "Traced from a 'Japan in the Year 1467 – Onin War' map image",
      url: '',
      license: 'Personal/traced data, no formal license',
    },
  },
  {
    id: 'clan-kono',
    name: 'Kono Clan',
    year: 1467,
    yearLabel: '1467 CE',
    file: '/data/onin-war-1467-clans/kono.geojson',
    initiallyVisible: true,
    // Clan territories traced from a map image rather than a surveyed
    // source, so (like the Achaemenid Empire entry) they render with a
    // dashed "approximate" border.
    borderPrecision: 'approximate',
    style: {
      fillColor: '#964b64',
      fillOpacity: 0.5,
      lineColor: '#623141',
      lineWidth: 2.2,
      lineDasharray: [2, 1.5],
      textColor: '#4e2734',
    },
    source: {
      name: "Traced from a 'Japan in the Year 1467 – Onin War' map image",
      url: '',
      license: 'Personal/traced data, no formal license',
    },
  },
  {
    id: 'clan-kyogoku',
    name: 'Kyogoku Clan',
    year: 1467,
    yearLabel: '1467 CE',
    file: '/data/onin-war-1467-clans/kyogoku.geojson',
    initiallyVisible: true,
    // Clan territories traced from a map image rather than a surveyed
    // source, so (like the Achaemenid Empire entry) they render with a
    // dashed "approximate" border.
    borderPrecision: 'approximate',
    style: {
      fillColor: '#806828',
      fillOpacity: 0.5,
      lineColor: '#53441a',
      lineWidth: 2.2,
      lineDasharray: [2, 1.5],
      textColor: '#433615',
    },
    source: {
      name: "Traced from a 'Japan in the Year 1467 – Onin War' map image",
      url: '',
      license: 'Personal/traced data, no formal license',
    },
  },
  {
    id: 'clan-mogami',
    name: 'Mogami Clan',
    year: 1467,
    yearLabel: '1467 CE',
    file: '/data/onin-war-1467-clans/mogami.geojson',
    initiallyVisible: true,
    // Clan territories traced from a map image rather than a surveyed
    // source, so (like the Achaemenid Empire entry) they render with a
    // dashed "approximate" border.
    borderPrecision: 'approximate',
    style: {
      fillColor: '#eaac3e',
      fillOpacity: 0.5,
      lineColor: '#987028',
      lineWidth: 2.2,
      lineDasharray: [2, 1.5],
      textColor: '#7a5920',
    },
    source: {
      name: "Traced from a 'Japan in the Year 1467 – Onin War' map image",
      url: '',
      license: 'Personal/traced data, no formal license',
    },
  },
  {
    id: 'clan-namioka',
    name: 'Namioka Clan',
    year: 1467,
    yearLabel: '1467 CE',
    file: '/data/onin-war-1467-clans/namioka.geojson',
    initiallyVisible: true,
    // Clan territories traced from a map image rather than a surveyed
    // source, so (like the Achaemenid Empire entry) they render with a
    // dashed "approximate" border.
    borderPrecision: 'approximate',
    style: {
      fillColor: '#526440',
      fillOpacity: 0.5,
      lineColor: '#35412a',
      lineWidth: 2.2,
      lineDasharray: [2, 1.5],
      textColor: '#2b3421',
    },
    source: {
      name: "Traced from a 'Japan in the Year 1467 – Onin War' map image",
      url: '',
      license: 'Personal/traced data, no formal license',
    },
  },
  {
    id: 'clan-nanbu',
    name: 'Nanbu Clan',
    year: 1467,
    yearLabel: '1467 CE',
    file: '/data/onin-war-1467-clans/nanbu.geojson',
    initiallyVisible: true,
    // Clan territories traced from a map image rather than a surveyed
    // source, so (like the Achaemenid Empire entry) they render with a
    // dashed "approximate" border.
    borderPrecision: 'approximate',
    style: {
      fillColor: '#5a0f0f',
      fillOpacity: 0.5,
      lineColor: '#3a0a0a',
      lineWidth: 2.2,
      lineDasharray: [2, 1.5],
      textColor: '#2f0808',
    },
    source: {
      name: "Traced from a 'Japan in the Year 1467 – Onin War' map image",
      url: '',
      license: 'Personal/traced data, no formal license',
    },
  },
  {
    id: 'clan-ochi',
    name: 'Ochi Clan',
    year: 1467,
    yearLabel: '1467 CE',
    file: '/data/onin-war-1467-clans/ochi.geojson',
    initiallyVisible: true,
    // Clan territories traced from a map image rather than a surveyed
    // source, so (like the Achaemenid Empire entry) they render with a
    // dashed "approximate" border.
    borderPrecision: 'approximate',
    style: {
      fillColor: '#eb9ba5',
      fillOpacity: 0.5,
      lineColor: '#99656b',
      lineWidth: 2.2,
      lineDasharray: [2, 1.5],
      textColor: '#7a5156',
    },
    source: {
      name: "Traced from a 'Japan in the Year 1467 – Onin War' map image",
      url: '',
      license: 'Personal/traced data, no formal license',
    },
  },
  {
    id: 'clan-ogasawara',
    name: 'Ogasawara Clan',
    year: 1467,
    yearLabel: '1467 CE',
    file: '/data/onin-war-1467-clans/ogasawara.geojson',
    initiallyVisible: true,
    // Clan territories traced from a map image rather than a surveyed
    // source, so (like the Achaemenid Empire entry) they render with a
    // dashed "approximate" border.
    borderPrecision: 'approximate',
    style: {
      fillColor: '#d76434',
      fillOpacity: 0.5,
      lineColor: '#8c4122',
      lineWidth: 2.2,
      lineDasharray: [2, 1.5],
      textColor: '#70341b',
    },
    source: {
      name: "Traced from a 'Japan in the Year 1467 – Onin War' map image",
      url: '',
      license: 'Personal/traced data, no formal license',
    },
  },
  {
    id: 'clan-otomo',
    name: 'Otomo Clan',
    year: 1467,
    yearLabel: '1467 CE',
    file: '/data/onin-war-1467-clans/otomo.geojson',
    initiallyVisible: true,
    // Clan territories traced from a map image rather than a surveyed
    // source, so (like the Achaemenid Empire entry) they render with a
    // dashed "approximate" border.
    borderPrecision: 'approximate',
    style: {
      fillColor: '#412d18',
      fillOpacity: 0.5,
      lineColor: '#2a1d10',
      lineWidth: 2.2,
      lineDasharray: [2, 1.5],
      textColor: '#22170c',
    },
    source: {
      name: "Traced from a 'Japan in the Year 1467 – Onin War' map image",
      url: '',
      license: 'Personal/traced data, no formal license',
    },
  },
  {
    id: 'clan-ouchi',
    name: 'Ouchi Clan',
    year: 1467,
    yearLabel: '1467 CE',
    file: '/data/onin-war-1467-clans/ouchi.geojson',
    initiallyVisible: true,
    // Clan territories traced from a map image rather than a surveyed
    // source, so (like the Achaemenid Empire entry) they render with a
    // dashed "approximate" border.
    borderPrecision: 'approximate',
    style: {
      fillColor: '#85e848',
      fillOpacity: 0.5,
      lineColor: '#56972f',
      lineWidth: 2.2,
      lineDasharray: [2, 1.5],
      textColor: '#457925',
    },
    source: {
      name: "Traced from a 'Japan in the Year 1467 – Onin War' map image",
      url: '',
      license: 'Personal/traced data, no formal license',
    },
  },
  {
    id: 'clan-satake',
    name: 'Satake Clan',
    year: 1467,
    yearLabel: '1467 CE',
    file: '/data/onin-war-1467-clans/satake.geojson',
    initiallyVisible: true,
    // Clan territories traced from a map image rather than a surveyed
    // source, so (like the Achaemenid Empire entry) they render with a
    // dashed "approximate" border.
    borderPrecision: 'approximate',
    style: {
      fillColor: '#44991a',
      fillOpacity: 0.5,
      lineColor: '#2c6311',
      lineWidth: 2.2,
      lineDasharray: [2, 1.5],
      textColor: '#23500e',
    },
    source: {
      name: "Traced from a 'Japan in the Year 1467 – Onin War' map image",
      url: '',
      license: 'Personal/traced data, no formal license',
    },
  },
  {
    id: 'clan-satomi',
    name: 'Satomi Clan',
    year: 1467,
    yearLabel: '1467 CE',
    file: '/data/onin-war-1467-clans/satomi.geojson',
    initiallyVisible: true,
    // Clan territories traced from a map image rather than a surveyed
    // source, so (like the Achaemenid Empire entry) they render with a
    // dashed "approximate" border.
    borderPrecision: 'approximate',
    style: {
      fillColor: '#f553a1',
      fillOpacity: 0.5,
      lineColor: '#9f3669',
      lineWidth: 2.2,
      lineDasharray: [2, 1.5],
      textColor: '#7f2b54',
    },
    source: {
      name: "Traced from a 'Japan in the Year 1467 – Onin War' map image",
      url: '',
      license: 'Personal/traced data, no formal license',
    },
  },
  {
    id: 'clan-shiba',
    name: 'Shiba Clan',
    year: 1467,
    yearLabel: '1467 CE',
    file: '/data/onin-war-1467-clans/shiba.geojson',
    initiallyVisible: true,
    // Clan territories traced from a map image rather than a surveyed
    // source, so (like the Achaemenid Empire entry) they render with a
    // dashed "approximate" border.
    borderPrecision: 'approximate',
    style: {
      fillColor: '#5fd7d2',
      fillOpacity: 0.5,
      lineColor: '#3e8c88',
      lineWidth: 2.2,
      lineDasharray: [2, 1.5],
      textColor: '#31706d',
    },
    source: {
      name: "Traced from a 'Japan in the Year 1467 – Onin War' map image",
      url: '',
      license: 'Personal/traced data, no formal license',
    },
  },
  {
    id: 'clan-shimazu',
    name: 'Shimazu Clan',
    year: 1467,
    yearLabel: '1467 CE',
    file: '/data/onin-war-1467-clans/shimazu.geojson',
    initiallyVisible: true,
    // Clan territories traced from a map image rather than a surveyed
    // source, so (like the Achaemenid Empire entry) they render with a
    // dashed "approximate" border.
    borderPrecision: 'approximate',
    style: {
      fillColor: '#9b0c0e',
      fillOpacity: 0.5,
      lineColor: '#650809',
      lineWidth: 2.2,
      lineDasharray: [2, 1.5],
      textColor: '#510607',
    },
    source: {
      name: "Traced from a 'Japan in the Year 1467 – Onin War' map image",
      url: '',
      license: 'Personal/traced data, no formal license',
    },
  },
  {
    id: 'clan-shoni',
    name: 'Shoni Clan',
    year: 1467,
    yearLabel: '1467 CE',
    file: '/data/onin-war-1467-clans/shoni.geojson',
    initiallyVisible: true,
    // Clan territories traced from a map image rather than a surveyed
    // source, so (like the Achaemenid Empire entry) they render with a
    // dashed "approximate" border.
    borderPrecision: 'approximate',
    style: {
      fillColor: '#e5cc1c',
      fillOpacity: 0.5,
      lineColor: '#958512',
      lineWidth: 2.2,
      lineDasharray: [2, 1.5],
      textColor: '#776a0f',
    },
    source: {
      name: "Traced from a 'Japan in the Year 1467 – Onin War' map image",
      url: '',
      license: 'Personal/traced data, no formal license',
    },
  },
  {
    id: 'clan-takeda',
    name: 'Takeda Clan',
    year: 1467,
    yearLabel: '1467 CE',
    file: '/data/onin-war-1467-clans/takeda.geojson',
    initiallyVisible: true,
    // Clan territories traced from a map image rather than a surveyed
    // source, so (like the Achaemenid Empire entry) they render with a
    // dashed "approximate" border.
    borderPrecision: 'approximate',
    style: {
      fillColor: '#fa0a0a',
      fillOpacity: 0.5,
      lineColor: '#a20606',
      lineWidth: 2.2,
      lineDasharray: [2, 1.5],
      textColor: '#820505',
    },
    source: {
      name: "Traced from a 'Japan in the Year 1467 – Onin War' map image",
      url: '',
      license: 'Personal/traced data, no formal license',
    },
  },
  {
    id: 'clan-toki',
    name: 'Toki Clan',
    year: 1467,
    yearLabel: '1467 CE',
    file: '/data/onin-war-1467-clans/toki.geojson',
    initiallyVisible: true,
    // Clan territories traced from a map image rather than a surveyed
    // source, so (like the Achaemenid Empire entry) they render with a
    // dashed "approximate" border.
    borderPrecision: 'approximate',
    style: {
      fillColor: '#690f9b',
      fillOpacity: 0.5,
      lineColor: '#440a65',
      lineWidth: 2.2,
      lineDasharray: [2, 1.5],
      textColor: '#370851',
    },
    source: {
      name: "Traced from a 'Japan in the Year 1467 – Onin War' map image",
      url: '',
      license: 'Personal/traced data, no formal license',
    },
  },
  {
    id: 'clan-uesugi',
    name: 'Uesugi Clan',
    year: 1467,
    yearLabel: '1467 CE',
    file: '/data/onin-war-1467-clans/uesugi.geojson',
    initiallyVisible: true,
    // Clan territories traced from a map image rather than a surveyed
    // source, so (like the Achaemenid Empire entry) they render with a
    // dashed "approximate" border.
    borderPrecision: 'approximate',
    style: {
      fillColor: '#fcf9f7',
      fillOpacity: 0.5,
      lineColor: '#a4a2a1',
      lineWidth: 2.2,
      lineDasharray: [2, 1.5],
      textColor: '#838180',
    },
    source: {
      name: "Traced from a 'Japan in the Year 1467 – Onin War' map image",
      url: '',
      license: 'Personal/traced data, no formal license',
    },
  },
  {
    id: 'clan-utsunomiya',
    name: 'Utsunomiya Clan',
    year: 1467,
    yearLabel: '1467 CE',
    file: '/data/onin-war-1467-clans/utsunomiya.geojson',
    initiallyVisible: true,
    // Clan territories traced from a map image rather than a surveyed
    // source, so (like the Achaemenid Empire entry) they render with a
    // dashed "approximate" border.
    borderPrecision: 'approximate',
    style: {
      fillColor: '#733e0e',
      fillOpacity: 0.5,
      lineColor: '#4b2809',
      lineWidth: 2.2,
      lineDasharray: [2, 1.5],
      textColor: '#3c2007',
    },
    source: {
      name: "Traced from a 'Japan in the Year 1467 – Onin War' map image",
      url: '',
      license: 'Personal/traced data, no formal license',
    },
  },
  {
    id: 'clan-yamana',
    name: 'Yamana Clan',
    year: 1467,
    yearLabel: '1467 CE',
    file: '/data/onin-war-1467-clans/yamana.geojson',
    initiallyVisible: true,
    // Clan territories traced from a map image rather than a surveyed
    // source, so (like the Achaemenid Empire entry) they render with a
    // dashed "approximate" border.
    borderPrecision: 'approximate',
    style: {
      fillColor: '#46aff5',
      fillOpacity: 0.5,
      lineColor: '#2e729f',
      lineWidth: 2.2,
      lineDasharray: [2, 1.5],
      textColor: '#245b7f',
    },
    source: {
      name: "Traced from a 'Japan in the Year 1467 – Onin War' map image",
      url: '',
      license: 'Personal/traced data, no formal license',
    },
  },
]
