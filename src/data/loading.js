let pending = 0
const listeners = new Set()

export function subscribeToLoading(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function isLoading() {
  return pending > 0
}

export function beginLoading() {
  pending += 1
  if (pending === 1) listeners.forEach((listener) => listener())
  let finished = false
  return () => {
    if (finished) return
    finished = true
    pending -= 1
    if (pending === 0) listeners.forEach((listener) => listener())
  }
}

export async function withLoading(operation) {
  const finish = beginLoading()
  try {
    return await operation()
  } finally {
    finish()
  }
}
