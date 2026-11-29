const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '/api'

export type FieldErrors = Record<string, string>

export class ApiError extends Error {
  readonly status: number
  readonly fieldErrors: FieldErrors

  constructor(status: number, message: string, fieldErrors: FieldErrors = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

type QueryValue = string | number | boolean | null | undefined

export function buildQuery(params: Record<string, QueryValue>): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value))
  }
  const query = search.toString()
  return query ? `?${query}` : ''
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  signal?: AbortSignal
}

const GENERIC_MESSAGE = 'Something went wrong on our side. Please try again.'

function toApiError(status: number, payload: unknown): ApiError {
  if (payload && typeof payload === 'object') {
    const data = payload as Record<string, unknown>
    if (typeof data.detail === 'string') return new ApiError(status, data.detail)
    const fieldErrors: FieldErrors = {}
    for (const [field, value] of Object.entries(data)) {
      fieldErrors[field] = Array.isArray(value) ? String(value[0]) : String(value)
    }
    if (Object.keys(fieldErrors).length > 0) {
      return new ApiError(status, 'Please correct the highlighted fields.', fieldErrors)
    }
  }
  return new ApiError(status, GENERIC_MESSAGE)
}

/** Thin fetch wrapper: JSON in/out, typed errors. `path` is relative to the API base, e.g. `/v1/employees/`. */
export async function apiRequest<T>(path: string, { method = 'GET', body, signal }: RequestOptions = {}): Promise<T> {
  const url = new URL(`${API_BASE}${path}`, window.location.origin)
  const response = await fetch(url, {
    method,
    signal,
    headers: { Accept: 'application/json', ...(body !== undefined && { 'Content-Type': 'application/json' }) },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })

  if (response.status === 204) return undefined as T

  const payload: unknown = await response.json().catch(() => null)
  if (!response.ok) throw toApiError(response.status, payload)
  return payload as T
}
