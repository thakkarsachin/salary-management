import type { CountryStats, DepartmentStats, JobTitleStats, OrgSummary } from '../api/types'

export const summary: OrgSummary = {
  headcount: 10000,
  total_payroll_usd: '788174659.00',
  avg_salary_usd: '78817.47',
  median_salary_usd: '65204.00',
  country_count: 10,
  department_count: 8,
}

export const byCountry: CountryStats[] = [
  {
    country: 'US', country_name: 'United States', currency: 'USD', headcount: 3006,
    min_salary: '23400.00', max_salary: '259800.00', avg_salary: '110093.91', median_salary: '97200.00',
    avg_salary_usd: '110093.91', total_payroll_usd: '330942290.00',
  },
  {
    country: 'IN', country_name: 'India', currency: 'INR', headcount: 2246,
    min_salary: '540000.00', max_salary: '6067000.00', avg_salary: '2563444.00', median_salary: '2276000.00',
    avg_salary_usd: '30761.33', total_payroll_usd: '69089947.00',
  },
]

export const jobTitlesIndia: JobTitleStats[] = [
  { job_title: 'Software Engineer', headcount: 312, min_salary: '900000.00', max_salary: '3400000.00', avg_salary: '1820000.00', median_salary: '1790000.00' },
]

export const jobTitlesUS: JobTitleStats[] = [
  { job_title: 'Staff Engineer', headcount: 40, min_salary: '185000.00', max_salary: '260000.00', avg_salary: '221000.00', median_salary: '220000.00' },
]

export const departments: DepartmentStats[] = [
  { department: 'Engineering', headcount: 3500, avg_salary_usd: '98000.00', median_salary_usd: '91000.00', total_payroll_usd: '343000000.00' },
  { department: 'Sales', headcount: 1600, avg_salary_usd: '64000.00', median_salary_usd: '60000.00', total_payroll_usd: '102400000.00' },
]
