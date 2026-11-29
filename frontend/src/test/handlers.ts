import { http, HttpResponse, type HttpHandler } from 'msw'
import { countries, lookups } from './fixtures'

// Reference data needed by most screens; tests add specific handlers with server.use().
export const handlers: HttpHandler[] = [
  http.get('*/api/v1/countries/', () => HttpResponse.json(countries)),
  http.get('*/api/v1/lookups/', () => HttpResponse.json(lookups)),
]
