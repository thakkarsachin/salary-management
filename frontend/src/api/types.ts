/** Decimal amounts arrive as strings to avoid float rounding. */
export type Money = string

export type EmploymentType = 'full_time' | 'part_time' | 'contractor'

export interface Employee {
  id: number
  employee_code: string
  first_name: string
  last_name: string
  full_name: string
  email: string
  job_title: string
  department: string
  country: string
  country_name: string
  currency: string
  employment_type: EmploymentType
  hire_date: string
  salary: Money
  salary_usd: Money
  created_at: string
  updated_at: string
}

export type EmployeeInput = Pick<
  Employee,
  | 'employee_code'
  | 'first_name'
  | 'last_name'
  | 'email'
  | 'job_title'
  | 'department'
  | 'country'
  | 'employment_type'
  | 'hire_date'
  | 'salary'
>

export interface Paginated<T> {
  count: number
  next: string | null
  previous: string | null
  results: T[]
}

export interface Country {
  code: string
  name: string
  currency: string
  currency_name: string
  rate_to_usd: string
}

export interface Lookups {
  departments: string[]
  job_titles: string[]
  employment_types: { value: EmploymentType; label: string }[]
}

export interface EmployeeListParams {
  page?: number
  page_size?: number
  search?: string
  country?: string
  department?: string
  job_title?: string
  employment_type?: string
  ordering?: string
}

export interface OrgSummary {
  headcount: number
  total_payroll_usd: Money
  avg_salary_usd: Money | null
  median_salary_usd: Money | null
  country_count: number
  department_count: number
}

export interface SalaryRange {
  headcount: number
  min_salary: Money
  max_salary: Money
  avg_salary: Money
  median_salary: Money
}

export interface CountryStats extends SalaryRange {
  country: string
  country_name: string
  currency: string
  avg_salary_usd: Money
  total_payroll_usd: Money
}

export interface JobTitleStats extends SalaryRange {
  job_title: string
}

export interface DepartmentStats {
  department: string
  headcount: number
  avg_salary_usd: Money
  median_salary_usd: Money
  total_payroll_usd: Money
}
