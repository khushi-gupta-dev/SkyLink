const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')

export function apiFetch(path, options = {}) {
  return fetch(`${API_BASE_URL}${path}`, options)
}

export async function readApiResponse(response, fallback = 'The service could not complete this request.') {
  const payload = await response.json().catch(() => null)
  if (!response.ok || payload?.success === false) {
    const detail = payload?.error?.explanation || payload?.error?.message || payload?.message
    const error = new Error(Array.isArray(detail) ? detail.join(' ') : detail || fallback)
    error.status = response.status
    throw error
  }
  if (!payload || typeof payload !== 'object' || !Object.prototype.hasOwnProperty.call(payload, 'data')) {
    throw new Error('The service returned an unexpected response. Please try again.')
  }
  return payload.data
}
