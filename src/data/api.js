const DEFAULT_BASE_URL = 'http://localhost:3000'

export function createAPI(baseUrl = import.meta.env?.VITE_API_BASE_URL || DEFAULT_BASE_URL) {
  const serverUrl = baseUrl.replace(/\/+$/, '')
  const apiUrl = `${serverUrl}/api`

  return {
    baseUrl: serverUrl,
    apiUrl,

    rootUrl: `${serverUrl}/`,
    healthUrl: `${serverUrl}/health`,
    testUrl: `${apiUrl}/test`,
    contextsUrl: `${apiUrl}/contexts`,
    nodeTypesUrl: `${apiUrl}/node-types`,
    viewInstances: (contextId, viewId) =>
      `${apiUrl}/contexts/${encodeURIComponent(contextId)}/views/${encodeURIComponent(viewId)}/instances`,
  }
}

export const API = createAPI()
