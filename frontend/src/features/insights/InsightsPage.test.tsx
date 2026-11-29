import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  byCountry,
  departments,
  jobTitlesIndia,
  jobTitlesUS,
  summary,
} from '../../test/insightsFixtures'
import { renderWithProviders } from '../../test/render'
import { server } from '../../test/server'
import { InsightsPage } from './InsightsPage'

const jobTitleRequests: (string | null)[] = []
const departmentRequests: (string | null)[] = []

function serveInsights() {
  jobTitleRequests.length = 0
  departmentRequests.length = 0
  server.use(
    http.get('*/api/v1/insights/summary/', () => HttpResponse.json(summary)),
    http.get('*/api/v1/insights/by-country/', () => HttpResponse.json({ results: byCountry })),
    http.get('*/api/v1/insights/by-job-title/', ({ request }) => {
      const country = new URL(request.url).searchParams.get('country')
      jobTitleRequests.push(country)
      return HttpResponse.json({
        country,
        currency: country === 'IN' ? 'INR' : 'USD',
        results: country === 'IN' ? jobTitlesIndia : jobTitlesUS,
      })
    }),
    http.get('*/api/v1/insights/by-department/', ({ request }) => {
      const country = new URL(request.url).searchParams.get('country')
      departmentRequests.push(country)
      return HttpResponse.json({ country, results: country ? departments.slice(0, 1) : departments })
    }),
  )
}

function renderPage(route = '/insights') {
  return renderWithProviders(<InsightsPage />, { route, path: '/insights' })
}

const section = (name: string) => screen.getByRole('region', { name })

describe('InsightsPage', () => {
  beforeEach(serveInsights)

  it('summarises headcount and payroll in USD', async () => {
    renderPage()

    const kpis = await screen.findByRole('region', { name: 'Organisation summary' })
    expect(await within(kpis).findByText('10,000')).toBeInTheDocument()
    expect(within(kpis).getByText('$788.2M')).toBeInTheDocument()
    expect(within(kpis).getByText('$78,817')).toBeInTheDocument()
    expect(within(kpis).getByText('$65,204')).toBeInTheDocument()
    expect(within(kpis).getByText('10 countries · 8 departments')).toBeInTheDocument()
  })

  it('compares pay by country in local currency and USD', async () => {
    renderPage()

    const india = await within(section('Pay by country')).findByRole('row', { name: /India/ })
    expect(within(india).getByText('2,246')).toBeInTheDocument()
    expect(within(india).getByText('₹2,276,000')).toBeInTheDocument()
    expect(within(india).getByText('$30,761')).toBeInTheDocument()
  })

  it('shows job title pay for the largest country by default, in its currency', async () => {
    renderPage()

    const table = section('Pay by job title')
    const row = await within(table).findByRole('row', { name: /Staff Engineer/ })
    expect(within(row).getByText('$220,000')).toBeInTheDocument()
    expect(jobTitleRequests).toEqual(['US'])
  })

  it('switches the job title breakdown to another country and remembers it in the URL', async () => {
    const { user, router } = renderPage()
    const table = section('Pay by job title')
    await within(table).findByRole('row', { name: /Staff Engineer/ })

    await user.click(within(table).getByRole('combobox', { name: 'Country' }))
    await user.click(await screen.findByRole('option', { name: 'India' }))

    const row = await within(table).findByRole('row', { name: /Software Engineer/ })
    expect(within(row).getByText('₹1,790,000')).toBeInTheDocument()
    expect(router.state.location.search).toBe('?country=IN')
  })

  it('opens on the country given in the URL', async () => {
    renderPage('/insights?country=IN')

    await within(section('Pay by job title')).findByRole('row', { name: /Software Engineer/ })
    expect(jobTitleRequests).toEqual(['IN'])
  })

  it('compares departments org-wide and can narrow to one country', async () => {
    const { user } = renderPage()
    const table = section('Pay by department')
    expect(await within(table).findByRole('row', { name: /Sales/ })).toBeInTheDocument()
    expect(departmentRequests).toEqual([null])

    await user.click(within(table).getByRole('combobox', { name: 'Country' }))
    await user.click(await screen.findByRole('option', { name: 'India' }))

    await waitFor(() => expect(departmentRequests.at(-1)).toBe('IN'))
    await waitFor(() => expect(within(table).queryByRole('row', { name: /Sales/ })).not.toBeInTheDocument())
  })

  it('isolates a failing section and lets the user retry it', async () => {
    let fail = true
    server.use(
      http.get('*/api/v1/insights/by-country/', () =>
        fail ? new HttpResponse(null, { status: 500 }) : HttpResponse.json({ results: byCountry }),
      ),
    )
    const { user } = renderPage()
    const countrySection = section('Pay by country')

    expect(await within(countrySection).findByRole('alert')).toBeInTheDocument()
    expect(await screen.findByText('10,000')).toBeInTheDocument()

    fail = false
    await user.click(within(countrySection).getByRole('button', { name: 'Retry' }))
    expect(await within(countrySection).findByRole('row', { name: /India/ })).toBeInTheDocument()
  })

  it('guides the user to add employees when there is no data', async () => {
    server.use(
      http.get('*/api/v1/insights/summary/', () =>
        HttpResponse.json({ ...summary, headcount: 0, total_payroll_usd: '0.00', avg_salary_usd: null, median_salary_usd: null, country_count: 0, department_count: 0 }),
      ),
      http.get('*/api/v1/insights/by-country/', () => HttpResponse.json({ results: [] })),
    )
    renderPage()

    expect(await screen.findByText('No salary data yet')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Add employee' })).toHaveAttribute('href', '/employees/new')
  })
})
