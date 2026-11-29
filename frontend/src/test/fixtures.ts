import type { Country, Employee, Lookups, Paginated } from '../api/types'

export const countries: Country[] = [
  { code: 'IN', name: 'India', currency: 'INR', currency_name: 'Indian Rupee', rate_to_usd: '0.012000' },
  { code: 'GB', name: 'United Kingdom', currency: 'GBP', currency_name: 'Pound Sterling', rate_to_usd: '1.270000' },
  { code: 'US', name: 'United States', currency: 'USD', currency_name: 'US Dollar', rate_to_usd: '1.000000' },
]

export const lookups: Lookups = {
  departments: ['Engineering', 'Sales'],
  job_titles: ['Account Executive', 'Software Engineer'],
  employment_types: [
    { value: 'full_time', label: 'Full-time' },
    { value: 'part_time', label: 'Part-time' },
    { value: 'contractor', label: 'Contractor' },
  ],
}

let nextId = 1

export function makeEmployee(overrides: Partial<Employee> = {}): Employee {
  const id = overrides.id ?? nextId++
  const first = overrides.first_name ?? 'Asha'
  const last = overrides.last_name ?? 'Rao'
  return {
    id,
    employee_code: `EMP-${String(id).padStart(6, '0')}`,
    first_name: first,
    last_name: last,
    full_name: `${first} ${last}`,
    email: `${first}.${last}.${id}@acme.example`.toLowerCase(),
    job_title: 'Software Engineer',
    department: 'Engineering',
    country: 'IN',
    country_name: 'India',
    currency: 'INR',
    employment_type: 'full_time',
    hire_date: '2022-04-01',
    salary: '1850000.00',
    salary_usd: '22200.00',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides,
  }
}

export function page<T>(results: T[], count = results.length): Paginated<T> {
  return { count, next: null, previous: null, results }
}
