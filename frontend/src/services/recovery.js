import { apiFetch } from './api'

const RECOVERY_API = '/bookingService/api/v1/recovery-cases'

async function request(path, token, options = {}) {
  const response = await apiFetch(`${RECOVERY_API}${path}`, {
    ...options,
    headers: { 'x-access-token': token, ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(options.headers || {}) },
  })
  const payload = await response.json().catch(() => ({}))
  if (!response.ok || payload.success === false) {
    const error = new Error(payload.error?.message || payload.message || 'Could not load recovery details.')
    error.status = response.status
    throw error
  }
  return payload.data
}

export const getRecoveryCases = (token) => request('', token)
export const approveRecovery = (token, id, alternativeId) => request(`/${id}/approve`, token, {
  method: 'POST',
  headers: { 'x-idempotency-key': `recovery-approve-${id}-${crypto.randomUUID()}` },
  body: JSON.stringify({ alternativeId }),
})
export const declineRecovery = (token, id) => request(`/${id}/decline`, token, {
  method: 'POST',
  headers: { 'x-idempotency-key': `recovery-decline-${id}-${crypto.randomUUID()}` },
})

export const retryRecovery = (token, id) => request(`/${id}/retry`, token, {
  method: 'POST',
})
