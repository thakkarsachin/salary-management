import type { Employee, EmployeeInput, EmploymentType } from '../../api/types'

export type EmployeeFormValues = EmployeeInput & { employment_type: EmploymentType }
export type FormField = keyof EmployeeFormValues
export type FormErrors = Partial<Record<FormField, string>>

export const emptyForm: EmployeeFormValues = {
  employee_code: '',
  first_name: '',
  last_name: '',
  email: '',
  job_title: '',
  department: '',
  country: '',
  employment_type: 'full_time',
  hire_date: '',
  salary: '',
}

const REQUIRED_MESSAGES: Record<Exclude<FormField, 'employment_type'>, string> = {
  employee_code: 'Enter an employee code',
  first_name: 'Enter a first name',
  last_name: 'Enter a last name',
  email: 'Enter an email address',
  job_title: 'Enter a job title',
  department: 'Enter a department',
  country: 'Choose a country',
  hire_date: 'Enter a hire date',
  salary: 'Enter an annual salary greater than 0',
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const SALARY_PATTERN = /^\d+(\.\d{1,2})?$/

function normaliseSalary(raw: string): string | null {
  const cleaned = raw.replace(/,/g, '').trim()
  if (!SALARY_PATTERN.test(cleaned) || Number(cleaned) <= 0) return null
  return Number(cleaned).toFixed(2)
}

/** Client-side checks that mirror the API rules. `today` is an ISO date (YYYY-MM-DD). */
export function validate(values: EmployeeFormValues, today: string): FormErrors {
  const errors: FormErrors = {}
  for (const [field, message] of Object.entries(REQUIRED_MESSAGES) as [FormField, string][]) {
    if (!String(values[field]).trim()) errors[field] = message
  }
  if (!errors.email && !EMAIL_PATTERN.test(values.email.trim())) {
    errors.email = 'Enter an email like name@company.com'
  }
  if (!errors.salary && normaliseSalary(values.salary) === null) {
    errors.salary = REQUIRED_MESSAGES.salary
  }
  if (!errors.hire_date && values.hire_date > today) {
    errors.hire_date = "Hire date can't be in the future"
  }
  return errors
}

export function toInput(values: EmployeeFormValues): EmployeeInput {
  return {
    employee_code: values.employee_code.trim(),
    first_name: values.first_name.trim(),
    last_name: values.last_name.trim(),
    email: values.email.trim().toLowerCase(),
    job_title: values.job_title.trim(),
    department: values.department.trim(),
    country: values.country,
    employment_type: values.employment_type,
    hire_date: values.hire_date,
    salary: normaliseSalary(values.salary) ?? values.salary,
  }
}

export function fromEmployee(employee: Employee): EmployeeFormValues {
  const { employee_code, first_name, last_name, email, job_title, department, country, employment_type, hire_date, salary } =
    employee
  return { employee_code, first_name, last_name, email, job_title, department, country, employment_type, hire_date, salary }
}
