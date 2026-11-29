import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { server } from '../test/server'
import { ApiError, apiRequest, buildQuery } from './client'

async function captureError(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise
  } catch (error) {
    return error as ApiError
  }
  throw new Error('Expected the request to fail')
}

describe('buildQuery', () => {
  it('drops empty values and encodes the rest', () => {
    expect(buildQuery({ search: 'a b', country: '', page: 2, missing: undefined, nil: null })).toBe(
      '?search=a+b&page=2',
    )
  })

  it('returns an empty string when nothing is set', () => {
    expect(buildQuery({ search: '' })).toBe('')
  })
})

describe('apiRequest', () => {
  it('returns parsed JSON on success', async () => {
    server.use(http.get('*/api/v1/ping/', () => HttpResponse.json({ pong: true })))

    await expect(apiRequest('/v1/ping/')).resolves.toEqual({ pong: true })
  })

  it('sends JSON bodies with the right content type', async () => {
    let received: unknown
    let contentType: string | null = null
    server.use(
      http.post('*/api/v1/things/', async ({ request }) => {
        contentType = request.headers.get('content-type')
        received = await request.json()
        return HttpResponse.json({ id: 1 }, { status: 201 })
      }),
    )

    await apiRequest('/v1/things/', { method: 'POST', body: { name: 'x' } })

    expect(contentType).toBe('application/json')
    expect(received).toEqual({ name: 'x' })
  })

  it('returns undefined for 204 No Content', async () => {
    server.use(http.delete('*/api/v1/things/1/', () => new HttpResponse(null, { status: 204 })))

    await expect(apiRequest('/v1/things/1/', { method: 'DELETE' })).resolves.toBeUndefined()
  })

  it('raises ApiError with field errors for validation failures', async () => {
    server.use(
      http.post('*/api/v1/things/', () =>
        HttpResponse.json({ email: ['An employee with this email already exists.'] }, { status: 400 }),
      ),
    )

    const error = await captureError(apiRequest('/v1/things/', { method: 'POST', body: {} }))

    expect(error).toBeInstanceOf(ApiError)
    expect(error.status).toBe(400)
    expect(error.fieldErrors).toEqual({ email: 'An employee with this email already exists.' })
  })

  it('uses the server detail message when present', async () => {
    server.use(http.get('*/api/v1/things/9/', () => HttpResponse.json({ detail: 'No Employee matches the given query.' }, { status: 404 })))

    const error = await captureError(apiRequest('/v1/things/9/'))

    expect(error.message).toBe('No Employee matches the given query.')
  })

  it('falls back to a generic message for non-JSON server errors', async () => {
    server.use(http.get('*/api/v1/boom/', () => new HttpResponse('<html>oops</html>', { status: 500 })))

    const error = await captureError(apiRequest('/v1/boom/'))

    expect(error).toBeInstanceOf(ApiError)
    expect(error.message).toMatch(/something went wrong/i)
  })
})
