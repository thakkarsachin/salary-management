import { apiRequest, buildQuery } from './client'
import type {
  Country,
  CountryStats,
  DepartmentStats,
  Employee,
  EmployeeInput,
  EmployeeListParams,
  JobTitleStats,
  Lookups,
  OrgSummary,
  Paginated,
} from './types'

export const api = {
  listEmployees: (params: EmployeeListParams, signal?: AbortSignal) =>
    apiRequest<Paginated<Employee>>(
      `/v1/employees/${buildQuery({ ...params, page: params.page && params.page > 1 ? params.page : undefined })}`,
      { signal },
    ),
  getEmployee: (id: number | string, signal?: AbortSignal) => apiRequest<Employee>(`/v1/employees/${id}/`, { signal }),
  createEmployee: (input: EmployeeInput) => apiRequest<Employee>('/v1/employees/', { method: 'POST', body: input }),
  updateEmployee: (id: number, input: EmployeeInput) =>
    apiRequest<Employee>(`/v1/employees/${id}/`, { method: 'PUT', body: input }),
  deleteEmployee: (id: number) => apiRequest<void>(`/v1/employees/${id}/`, { method: 'DELETE' }),

  listCountries: () => apiRequest<Country[]>('/v1/countries/'),
  getLookups: () => apiRequest<Lookups>('/v1/lookups/'),

  getSummary: () => apiRequest<OrgSummary>('/v1/insights/summary/'),
  getByCountry: () => apiRequest<{ results: CountryStats[] }>('/v1/insights/by-country/'),
  getByJobTitle: (country: string) =>
    apiRequest<{ country: string; currency: string; results: JobTitleStats[] }>(
      `/v1/insights/by-job-title/${buildQuery({ country })}`,
    ),
  getByDepartment: (country?: string) =>
    apiRequest<{ country: string | null; results: DepartmentStats[] }>(
      `/v1/insights/by-department/${buildQuery({ country })}`,
    ),
}
