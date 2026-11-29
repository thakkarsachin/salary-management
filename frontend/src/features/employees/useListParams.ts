import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router'
import type { EmployeeListParams } from '../../api/types'

export const DEFAULT_PAGE_SIZE = 25
const FILTER_KEYS = ['search', 'country', 'department', 'job_title', 'employment_type'] as const

/** Directory state lives in the URL so views are shareable and survive refresh. */
export function useListParams() {
  const [searchParams, setSearchParams] = useSearchParams()

  const params: EmployeeListParams = useMemo(
    () => ({
      search: searchParams.get('search') ?? '',
      country: searchParams.get('country') ?? '',
      department: searchParams.get('department') ?? '',
      job_title: searchParams.get('job_title') ?? '',
      employment_type: searchParams.get('employment_type') ?? '',
      ordering: searchParams.get('ordering') ?? '',
      page: Number(searchParams.get('page')) || 1,
      page_size: Number(searchParams.get('page_size')) || DEFAULT_PAGE_SIZE,
    }),
    [searchParams],
  )

  /** Apply changes; anything other than a page change sends the user back to page 1. */
  const update = useCallback(
    (changes: Partial<Record<keyof EmployeeListParams, string | number>>) => {
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current)
          for (const [key, value] of Object.entries(changes)) {
            if (value === '' || value === undefined || (key === 'page' && value === 1)) next.delete(key)
            else next.set(key, String(value))
          }
          if (!('page' in changes)) next.delete('page')
          return next
        },
        { replace: true },
      )
    },
    [setSearchParams],
  )

  const clearFilters = useCallback(() => setSearchParams({}, { replace: true }), [setSearchParams])

  const hasFilters = FILTER_KEYS.some((key) => Boolean(params[key]))

  return { params, update, clearFilters, hasFilters }
}
