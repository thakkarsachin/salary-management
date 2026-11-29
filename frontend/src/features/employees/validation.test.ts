import { describe, expect, it } from 'vitest'
import { emptyForm, toInput, validate, type EmployeeFormValues } from './validation'

const valid: EmployeeFormValues = {
  employee_code: 'EMP-1',
  first_name: 'Asha',
  last_name: 'Rao',
  email: 'asha@acme.example',
  job_title: 'Software Engineer',
  department: 'Engineering',
  country: 'IN',
  employment_type: 'full_time',
  hire_date: '2023-04-01',
  salary: '1850000',
}
const TODAY = '2026-11-29'

describe('validate', () => {
  it('accepts a complete, valid employee', () => {
    expect(validate(valid, TODAY)).toEqual({})
  })

  it('requires every field', () => {
    const errors = validate(emptyForm, TODAY)
    expect(Object.keys(errors).sort()).toEqual(
      ['country', 'department', 'email', 'employee_code', 'first_name', 'hire_date', 'job_title', 'last_name', 'salary'],
    )
    expect(errors.first_name).toBe('Enter a first name')
  })

  it('treats whitespace-only values as missing', () => {
    expect(validate({ ...valid, last_name: '   ' }, TODAY).last_name).toBe('Enter a last name')
  })

  it.each(['asha', 'asha@', '@acme.example', 'a b@acme.example'])('rejects malformed email %s', (email) => {
    expect(validate({ ...valid, email }, TODAY).email).toBe('Enter an email like name@company.com')
  })

  it.each(['0', '-5', 'abc', '1e'])('rejects non-positive or non-numeric salary %s', (salary) => {
    expect(validate({ ...valid, salary }, TODAY).salary).toBe('Enter an annual salary greater than 0')
  })

  it('accepts salaries with thousands separators and cents', () => {
    expect(validate({ ...valid, salary: '1,850,000.50' }, TODAY).salary).toBeUndefined()
  })

  it('rejects hire dates in the future but allows today', () => {
    expect(validate({ ...valid, hire_date: '2026-11-30' }, TODAY).hire_date).toBe("Hire date can't be in the future")
    expect(validate({ ...valid, hire_date: TODAY }, TODAY).hire_date).toBeUndefined()
  })
})

describe('toInput', () => {
  it('trims text, lower-cases email and normalises salary', () => {
    expect(
      toInput({ ...valid, first_name: ' Asha ', email: ' Asha@ACME.example ', salary: '1,850,000.5' }),
    ).toEqual({ ...valid, first_name: 'Asha', email: 'asha@acme.example', salary: '1850000.50' })
  })
})
