import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { makeEmployee } from '../../test/fixtures'
import { renderWithProviders } from '../../test/render'
import { server } from '../../test/server'
import { EmployeeFormPage } from './EmployeeFormPage'

const listRoute = { path: '/employees', element: <h1>Employee list</h1> }

function renderCreate() {
  return renderWithProviders(<EmployeeFormPage />, { route: '/employees/new', path: '/employees/new', extraRoutes: [listRoute] })
}

function renderEdit(id = 42) {
  return renderWithProviders(<EmployeeFormPage />, {
    route: `/employees/${id}/edit`,
    path: '/employees/:id/edit',
    extraRoutes: [listRoute],
  })
}

type User = ReturnType<typeof renderCreate>['user']

async function choose(user: User, label: string, option: string) {
  await user.click(screen.getByRole('combobox', { name: label }))
  await user.click(await screen.findByRole('option', { name: option }))
}

async function fillValidForm(user: User) {
  await user.type(screen.getByLabelText(/Employee code/), 'EMP-900001')
  await user.type(screen.getByLabelText(/First name/), 'Asha')
  await user.type(screen.getByLabelText(/Last name/), 'Rao')
  await user.type(screen.getByLabelText(/Email/), 'Asha.Rao@acme.example')
  await user.type(screen.getByRole('combobox', { name: 'Job title' }), 'Software Engineer')
  await user.type(screen.getByRole('combobox', { name: 'Department' }), 'Engineering')
  await choose(user, 'Country', 'India')
  await user.type(screen.getByLabelText(/Hire date/), '2023-04-01')
  await user.type(screen.getByLabelText(/Annual salary/), '1850000')
}

describe('EmployeeFormPage — create', () => {
  it('creates an employee and returns to the list', async () => {
    let body: unknown
    server.use(
      http.post('*/api/v1/employees/', async ({ request }) => {
        body = await request.json()
        return HttpResponse.json(makeEmployee(), { status: 201 })
      }),
    )
    const { user, router } = renderCreate()
    expect(screen.getByRole('heading', { name: 'Add employee' })).toBeInTheDocument()

    await fillValidForm(user)
    await user.click(screen.getByRole('button', { name: 'Create employee' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/employees'))
    expect(body).toEqual({
      employee_code: 'EMP-900001',
      first_name: 'Asha',
      last_name: 'Rao',
      email: 'asha.rao@acme.example',
      job_title: 'Software Engineer',
      department: 'Engineering',
      country: 'IN',
      employment_type: 'full_time',
      hire_date: '2023-04-01',
      salary: '1850000.00',
    })
    expect(router.state.location.state).toEqual({ toast: 'Added Asha Rao' })
  })

  it('shows every missing field on submit and sends nothing', async () => {
    let called = false
    server.use(http.post('*/api/v1/employees/', () => { called = true; return HttpResponse.json({}) }))
    const { user } = renderCreate()

    await user.click(screen.getByRole('button', { name: 'Create employee' }))

    expect(await screen.findByText('Enter a first name')).toBeInTheDocument()
    expect(screen.getByText('Enter an annual salary greater than 0')).toBeInTheDocument()
    expect(screen.getByLabelText(/First name/)).toHaveAttribute('aria-invalid', 'true')
    expect(called).toBe(false)
  })

  it('validates a field when the user leaves it, not while typing', async () => {
    const { user } = renderCreate()
    const email = screen.getByLabelText(/Email/)

    await user.type(email, 'not-an-email')
    expect(screen.queryByText('Enter an email like name@company.com')).not.toBeInTheDocument()

    await user.tab()
    expect(await screen.findByText('Enter an email like name@company.com')).toBeInTheDocument()

    await user.clear(email)
    await user.type(email, 'ok@acme.example')
    expect(screen.queryByText('Enter an email like name@company.com')).not.toBeInTheDocument()
  })

  it("shows the selected country's currency and a USD estimate for the salary", async () => {
    const { user } = renderCreate()

    await choose(user, 'Country', 'India')
    await user.type(screen.getByLabelText(/Annual salary/), '1000000')

    const salaryField = screen.getByLabelText(/Annual salary/).closest('.MuiFormControl-root') as HTMLElement
    expect(within(salaryField).getByText('INR')).toBeInTheDocument()
    expect(within(salaryField).getByText('≈ $12,000 per year')).toBeInTheDocument()
  })

  it('shows server validation errors on the matching field', async () => {
    server.use(
      http.post('*/api/v1/employees/', () =>
        HttpResponse.json({ email: ['An employee with this email already exists.'] }, { status: 400 }),
      ),
    )
    const { user } = renderCreate()

    await fillValidForm(user)
    await user.click(screen.getByRole('button', { name: 'Create employee' }))

    expect(await screen.findByText('An employee with this email already exists.')).toBeInTheDocument()
    expect(screen.getByLabelText(/Email/)).toHaveAttribute('aria-invalid', 'true')
  })

  it('shows a recoverable message when the server fails', async () => {
    server.use(http.post('*/api/v1/employees/', () => new HttpResponse(null, { status: 500 })))
    const { user } = renderCreate()

    await fillValidForm(user)
    await user.click(screen.getByRole('button', { name: 'Create employee' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/your changes haven't been saved/i)
    expect(screen.getByLabelText(/First name/)).toHaveValue('Asha')
  })

  it('cancel returns to the list', async () => {
    const { user, router } = renderCreate()
    await user.click(screen.getByRole('link', { name: 'Cancel' }))
    expect(router.state.location.pathname).toBe('/employees')
  })
})

describe('EmployeeFormPage — edit', () => {
  it('loads the employee and saves changes with PUT', async () => {
    let body: Record<string, unknown> = {}
    server.use(
      http.get('*/api/v1/employees/42/', () => HttpResponse.json(makeEmployee({ id: 42, salary: '1850000.00' }))),
      http.put('*/api/v1/employees/42/', async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>
        return HttpResponse.json(makeEmployee({ id: 42 }))
      }),
    )
    const { user, router } = renderEdit()

    expect(await screen.findByRole('heading', { name: 'Edit Asha Rao' })).toBeInTheDocument()
    const salary = screen.getByLabelText(/Annual salary/)
    expect(salary).toHaveValue('1850000.00')

    await user.clear(salary)
    await user.type(salary, '2000000')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/employees'))
    expect(body.salary).toBe('2000000.00')
    expect(body.country).toBe('IN')
    expect(router.state.location.state).toEqual({ toast: 'Saved Asha Rao' })
  })

  it('explains when the employee no longer exists', async () => {
    server.use(http.get('*/api/v1/employees/42/', () => HttpResponse.json({ detail: 'Not found.' }, { status: 404 })))
    renderEdit()

    expect(await screen.findByText(/doesn't exist or was deleted/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to employees' })).toHaveAttribute('href', '/employees')
  })
})
