// VITE_API=real (in frontend/.env.local) talks to the backend; without it every service stays on the mock,
// so the frontend still runs with no backend. Services switch one by one as their backend phase lands.
export const isRealApi = import.meta.env.VITE_API === 'real'

// Every endpoint lives under /api/v1. The Vite dev server proxies /api to the backend, so the browser
// only ever sees this origin and stores and sends the session cookie for it without any CORS setup.
export const API_BASE = '/api/v1'

/** No valid session: a 401 from the API. Shown as the sign-in panel rather than an error. */
export class UnauthorizedError extends Error {}

/**
 * A failed call with its status, so callers can tell a 409 (taken) from a 500. `detail` is the body's
 * `detail` as sent: for a 422, a list of { loc, msg, type } naming the failing fields.
 */
export class ApiError extends Error {
  status: number
  detail: unknown

  constructor(status: number, message: string, detail?: unknown) {
    super(message)
    this.status = status
    this.detail = detail
  }
}

/**
 * Sends a request with the session cookie and returns the JSON body (undefined for 204).
 * A 401 becomes UnauthorizedError, which the app shows as the sign-in panel rather than an error.
 */
export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, { credentials: 'same-origin', ...init })
  if (response.status === 401) throw new UnauthorizedError()
  if (!response.ok) {
    const body = await response.json().catch(() => undefined)
    throw new ApiError(response.status, `${init.method ?? 'GET'} ${path} failed with ${response.status}`, body?.detail)
  }
  return (response.status === 204 ? undefined : await response.json()) as T
}
