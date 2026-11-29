import { useQuery } from '@tanstack/react-query'
import { api } from '../../api/endpoints'

export function useSummary() {
  return useQuery({ queryKey: ['insights', 'summary'], queryFn: api.getSummary })
}

export function useByCountry() {
  return useQuery({ queryKey: ['insights', 'by-country'], queryFn: api.getByCountry })
}

export function useByJobTitle(country: string | undefined) {
  return useQuery({
    queryKey: ['insights', 'by-job-title', country],
    queryFn: () => api.getByJobTitle(country!),
    enabled: Boolean(country),
  })
}

export function useByDepartment(country: string) {
  return useQuery({
    queryKey: ['insights', 'by-department', country],
    queryFn: () => api.getByDepartment(country || undefined),
  })
}
