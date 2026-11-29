import type { EmploymentType } from '../../api/types'

/** Display labels; mirrors EmploymentType choices in the API (apps/employees/models.py). */
export const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, string> = {
  full_time: 'Full-time',
  part_time: 'Part-time',
  contractor: 'Contractor',
}

export const EMPLOYMENT_TYPE_OPTIONS = (Object.keys(EMPLOYMENT_TYPE_LABELS) as EmploymentType[]).map((value) => ({
  value,
  label: EMPLOYMENT_TYPE_LABELS[value],
}))
