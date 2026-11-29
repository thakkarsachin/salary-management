import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import type { Employee } from '../../api/types'
import { makeEmployee, page } from '../../test/fixtures'
import { renderWithProviders } from '../../test/render'
import { server } from '../../test/server'
import { EmployeesPage } from './EmployeesPage'

const EMPLOYEES_URL = '*/api/v1/employees/'

/** Serve `rows` for the list endpoint and record each request's query params. */
function serveEmployees(rows: Employee[], count = rows.length) {
  const requests: URLSearchParams[] = []
  server.use(
    http.get(EMPLOYEES_URL, ({ request }) => {
      requests.push(new URL(request.url).searchParams)
      return HttpResponse.json(page(rows, count))
    }),
  )
  return requests
}

const lastRequest = (requests: URLSearchParams[]) => Object.fromEntries(requests.at(-1)!.entries())

function renderPage(route = '/employees') {
  return renderWithProviders(<EmployeesPage />, { route, path: '/employees' })
}

describe('EmployeesPage', () => {
  beforeEach(() => {
    serveEmployees([])
  })

  it('lists employees with local and USD salaries and the total count', async () => {
    serveEmployees(
      [
        makeEmployee({ first_name: 'Asha', last_name: 'Rao', salary: '1850000.00', salary_usd: '22200.00' }),
        makeEmployee({
          first_name: 'Tom', last_name: 'Hill', country: 'GB', country_name: 'United Kingdom',
          currency: 'GBP', salary: '62500.00', salary_usd: '79375.00',
        }),
      ],
      10000,
    )

    renderPage()

    const row = await screen.findByRole('row', { name: /Asha Rao/ })
    expect(within(row).getByText('₹1,850,000')).toBeInTheDocument()
    expect(within(row).getByText('$22,200')).toBeInTheDocument()
    expect(within(row).getByText('India')).toBeInTheDocument()
    expect(screen.getByRole('row', { name: /Tom Hill/ })).toHaveTextContent('£62,500')
    expect(screen.getByText('10,000 employees')).toBeInTheDocument()
  })

  it('shows each employee\'s employment type in readable form', async () => {
    serveEmployees([
      makeEmployee({ first_name: 'Asha', last_name: 'Rao', employment_type: 'contractor' }),
      makeEmployee({ first_name: 'Tom', last_name: 'Hill', employment_type: 'part_time' }),
      makeEmployee({ first_name: 'Ana', last_name: 'Lima', employment_type: 'full_time' }),
    ])

    renderPage()

    expect(await screen.findByRole('columnheader', { name: 'Employment type' })).toBeInTheDocument()
    expect(within(await screen.findByRole('row', { name: /Asha Rao/ })).getByText('Contractor')).toBeInTheDocument()
    expect(within(screen.getByRole('row', { name: /Tom Hill/ })).getByText('Part-time')).toBeInTheDocument()
    expect(within(screen.getByRole('row', { name: /Ana Lima/ })).getByText('Full-time')).toBeInTheDocument()
  })

  it('searches after the user stops typing and resets to the first page', async () => {
    const requests = serveEmployees([makeEmployee()], 100)
    const { user, router } = renderPage('/employees?page=3')
    await screen.findByRole('row', { name: /Asha Rao/ })

    await user.type(screen.getByRole('searchbox', { name: 'Search employees' }), 'asha')

    await waitFor(() => expect(lastRequest(requests)).toEqual({ search: 'asha', page_size: '25' }))
    expect(router.state.location.search).toBe('?search=asha')
  })

  it('filters by country and keeps the filter in the URL', async () => {
    const requests = serveEmployees([makeEmployee()])
    const { user, router } = renderPage()
    await screen.findByRole('row', { name: /Asha Rao/ })

    await user.click(screen.getByRole('combobox', { name: 'Country' }))
    await user.click(await screen.findByRole('option', { name: 'India' }))

    await waitFor(() => expect(lastRequest(requests)).toMatchObject({ country: 'IN' }))
    expect(router.state.location.search).toBe('?country=IN')
  })

  it('filters by department', async () => {
    const requests = serveEmployees([makeEmployee()])
    const { user } = renderPage()
    await screen.findByRole('row', { name: /Asha Rao/ })

    await user.click(screen.getByRole('combobox', { name: 'Department' }))
    await user.click(await screen.findByRole('option', { name: 'Sales' }))

    await waitFor(() => expect(lastRequest(requests)).toMatchObject({ department: 'Sales' }))
  })

  it('filters by job title', async () => {
    const requests = serveEmployees([makeEmployee()])
    const { user, router } = renderPage()
    await screen.findByRole('row', { name: /Asha Rao/ })

    await user.click(screen.getByRole('combobox', { name: 'Job title' }))
    await user.click(await screen.findByRole('option', { name: 'Software Engineer' }))

    await waitFor(() => expect(lastRequest(requests)).toMatchObject({ job_title: 'Software Engineer' }))
    expect(router.state.location.search).toBe('?job_title=Software+Engineer')
  })

  it('filters by employment type using readable labels', async () => {
    const requests = serveEmployees([makeEmployee()])
    const { user, router } = renderPage()
    await screen.findByRole('row', { name: /Asha Rao/ })

    await user.click(screen.getByRole('combobox', { name: 'Employment type' }))
    await user.click(await screen.findByRole('option', { name: 'Contractor' }))

    await waitFor(() => expect(lastRequest(requests)).toMatchObject({ employment_type: 'contractor' }))
    expect(router.state.location.search).toBe('?employment_type=contractor')
  })

  it('restores filters, sorting and page from the URL', async () => {
    const requests = serveEmployees([makeEmployee()], 100)

    renderPage('/employees?country=IN&job_title=Software+Engineer&employment_type=part_time&ordering=-salary_usd&page=2')

    await screen.findByRole('row', { name: /Asha Rao/ })
    expect(lastRequest(requests)).toEqual({
      country: 'IN',
      job_title: 'Software Engineer',
      employment_type: 'part_time',
      ordering: '-salary_usd',
      page: '2',
      page_size: '25',
    })
  })

  it('sorts by USD salary, highest first on the first click, then toggles', async () => {
    const requests = serveEmployees([makeEmployee()])
    const { user } = renderPage()
    await screen.findByRole('row', { name: /Asha Rao/ })

    await user.click(screen.getByRole('button', { name: 'Salary (USD)' }))
    await waitFor(() => expect(lastRequest(requests)).toMatchObject({ ordering: '-salary_usd' }))

    await user.click(screen.getByRole('button', { name: 'Salary (USD)' }))
    await waitFor(() => expect(lastRequest(requests)).toMatchObject({ ordering: 'salary_usd' }))
  })

  it('pages through results on the server', async () => {
    const requests = serveEmployees([makeEmployee()], 60)
    const { user } = renderPage()
    await screen.findByRole('row', { name: /Asha Rao/ })

    await user.click(screen.getByRole('button', { name: 'Go to next page' }))

    await waitFor(() => expect(lastRequest(requests)).toMatchObject({ page: '2' }))
  })

  it('offers to clear filters when nothing matches', async () => {
    serveEmployees([])
    const { user, router } = renderPage('/employees?search=zzz&country=IN&job_title=QA+Engineer&employment_type=contractor')

    expect(await screen.findByText('No employees match these filters')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Clear filters' }))

    expect(router.state.location.search).toBe('')
  })

  it('shows a first-run empty state with an add action', async () => {
    serveEmployees([])
    renderPage()

    expect(await screen.findByText('No employees yet')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Add employee' })[0]).toHaveAttribute('href', '/employees/new')
  })

  it('shows an error with a retry action when loading fails', async () => {
    let fail = true
    server.use(
      http.get(EMPLOYEES_URL, () =>
        fail ? new HttpResponse(null, { status: 500 }) : HttpResponse.json(page([makeEmployee()])),
      ),
    )
    const { user } = renderPage()

    expect(await screen.findByRole('alert')).toHaveTextContent(/couldn't load employees/i)
    fail = false
    await user.click(screen.getByRole('button', { name: 'Retry' }))

    expect(await screen.findByRole('row', { name: /Asha Rao/ })).toBeInTheDocument()
  })

  it('links each row to its edit page', async () => {
    serveEmployees([makeEmployee({ id: 42 })])
    renderPage()

    const row = await screen.findByRole('row', { name: /Asha Rao/ })
    expect(within(row).getByRole('link', { name: 'Edit Asha Rao' })).toHaveAttribute('href', '/employees/42/edit')
  })

  it('deletes an employee after confirming by name', async () => {
    let rows = [makeEmployee({ id: 7, first_name: 'Asha', last_name: 'Rao' })]
    let deletedId: string | undefined
    server.use(
      http.get(EMPLOYEES_URL, () => HttpResponse.json(page(rows))),
      http.delete('*/api/v1/employees/:id/', ({ params }) => {
        deletedId = params.id as string
        rows = []
        return new HttpResponse(null, { status: 204 })
      }),
    )
    const { user } = renderPage()
    const row = await screen.findByRole('row', { name: /Asha Rao/ })

    await user.click(within(row).getByRole('button', { name: 'Delete Asha Rao' }))
    const dialog = await screen.findByRole('dialog', { name: 'Delete Asha Rao?' })
    await user.click(within(dialog).getByRole('button', { name: 'Delete employee' }))

    await waitFor(() => expect(deletedId).toBe('7'))
    expect(await screen.findByText('Deleted Asha Rao')).toBeInTheDocument()
    expect(await screen.findByText('No employees yet')).toBeInTheDocument()
  })

  it('keeps the employee when deletion is cancelled', async () => {
    serveEmployees([makeEmployee()])
    const { user } = renderPage()
    const row = await screen.findByRole('row', { name: /Asha Rao/ })

    await user.click(within(row).getByRole('button', { name: 'Delete Asha Rao' }))
    await user.click(await screen.findByRole('button', { name: 'Cancel' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.getByRole('row', { name: /Asha Rao/ })).toBeInTheDocument()
  })

  it('confirms a save made on the form page', async () => {
    serveEmployees([makeEmployee()])
    const { router } = renderPage()
    await screen.findByRole('row', { name: /Asha Rao/ })

    await router.navigate('/employees', { state: { toast: 'Added Asha Rao' } })

    expect(await screen.findByText('Added Asha Rao')).toBeInTheDocument()
  })

  it('counts job title or employment type alone as an active filter', async () => {
    serveEmployees([])
    renderPage('/employees?employment_type=contractor')

    expect(await screen.findByText('No employees match these filters')).toBeInTheDocument()
  })

  it('keeps the screen-reader-only Actions header 1px wide so it cannot widen the page', async () => {
    serveEmployees([makeEmployee()])
    renderPage()
    await screen.findByRole('row', { name: /Asha Rao/ })

    const header = screen.getByRole('columnheader', { name: 'Actions' })
    const style = getComputedStyle(within(header).getByText('Actions'))

    expect(style.position).toBe('absolute')
    expect(style.width).toBe('1px')
    expect(style.height).toBe('1px')
    // Anchor it inside the table's scroll box; otherwise it escapes the box and widens the page.
    expect(getComputedStyle(header).position).toBe('relative')
  })
})
