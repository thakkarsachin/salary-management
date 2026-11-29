import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../api/endpoints'
import type { EmployeeInput, EmployeeListParams } from '../../api/types'

export const employeeKeys = {
  all: ['employees'] as const,
  list: (params: EmployeeListParams) => ['employees', 'list', params] as const,
  detail: (id: number | string) => ['employees', 'detail', String(id)] as const,
}

const REFERENCE_STALE_TIME = 5 * 60_000

export function useEmployees(params: EmployeeListParams) {
  return useQuery({
    queryKey: employeeKeys.list(params),
    queryFn: ({ signal }) => api.listEmployees(params, signal),
    placeholderData: keepPreviousData,
  })
}

export function useEmployee(id: string | undefined) {
  return useQuery({
    queryKey: employeeKeys.detail(id ?? ''),
    queryFn: ({ signal }) => api.getEmployee(id!, signal),
    enabled: Boolean(id),
  })
}

export function useCountries() {
  return useQuery({ queryKey: ['countries'], queryFn: api.listCountries, staleTime: REFERENCE_STALE_TIME })
}

export function useLookups() {
  return useQuery({ queryKey: ['lookups'], queryFn: api.getLookups, staleTime: REFERENCE_STALE_TIME })
}

/** Any write changes lists, lookups and insights, so refresh them all. */
function useInvalidateEmployeeData() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: employeeKeys.all }),
      queryClient.invalidateQueries({ queryKey: ['lookups'] }),
      queryClient.invalidateQueries({ queryKey: ['insights'] }),
    ])
}

export function useDeleteEmployee() {
  const invalidate = useInvalidateEmployeeData()
  return useMutation({ mutationFn: api.deleteEmployee, onSuccess: invalidate })
}

export function useSaveEmployee(id?: number) {
  const invalidate = useInvalidateEmployeeData()
  return useMutation({
    mutationFn: (input: EmployeeInput) => (id ? api.updateEmployee(id, input) : api.createEmployee(input)),
    onSuccess: invalidate,
  })
}
