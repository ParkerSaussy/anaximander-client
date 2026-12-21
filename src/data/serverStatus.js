import { API } from './api.js'

export async function checkServerStatus(signal) {
  const response = await fetch(API.testUrl, { signal })
  if (!response.ok) {
    throw new Error(`Server test request failed: HTTP ${response.status}`)
  }

  const data = await response.json()
  if (data?.status !== 'ok') {
    throw new Error('Server test returned an unexpected response')
  }
}
