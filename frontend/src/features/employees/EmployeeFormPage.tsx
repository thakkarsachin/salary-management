import {
  Alert,
  Autocomplete,
  Box,
  Button,
  CircularProgress,
  InputAdornment,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ApiError } from '../../api/client'
import type { Employee } from '../../api/types'
import { PageHeader } from '../../components/PageHeader'
import { EmptyState } from '../../components/states'
import { formatMoney } from '../../lib/format'
import { EMPLOYMENT_TYPE_OPTIONS } from './employmentTypes'
import { useCountries, useEmployee, useLookups, useSaveEmployee } from './queries'
import {
  emptyForm,
  fromEmployee,
  toInput,
  validate,
  type EmployeeFormValues,
  type FormErrors,
  type FormField,
} from './validation'

function todayIso(): string {
  const now = new Date()
  const offset = now.getTimezoneOffset() * 60_000
  return new Date(now.getTime() - offset).toISOString().slice(0, 10)
}

/** Route component for both /employees/new and /employees/:id/edit. */
export function EmployeeFormPage() {
  const { id } = useParams()
  const employee = useEmployee(id)

  if (!id) return <EmployeeForm />

  if (employee.isPending) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
        <CircularProgress aria-label="Loading employee" />
      </Box>
    )
  }

  if (employee.isError) {
    const notFound = employee.error instanceof ApiError && employee.error.status === 404
    return (
      <Paper>
        <EmptyState
          title={notFound ? "This employee doesn't exist or was deleted" : "We couldn't load this employee"}
          description={notFound ? undefined : 'Check your connection and try again.'}
          action={
            <Button component={Link} to="/employees">
              Back to employees
            </Button>
          }
        />
      </Paper>
    )
  }

  return <EmployeeForm employee={employee.data} />
}

function EmployeeForm({ employee }: { employee?: Employee }) {
  const navigate = useNavigate()
  const countries = useCountries()
  const lookups = useLookups()
  const save = useSaveEmployee(employee?.id)
  const today = todayIso()

  const [values, setValues] = useState<EmployeeFormValues>(employee ? fromEmployee(employee) : emptyForm)
  const [touched, setTouched] = useState<Partial<Record<FormField, boolean>>>({})
  const [submitted, setSubmitted] = useState(false)
  const [serverErrors, setServerErrors] = useState<FormErrors>({})
  const [formError, setFormError] = useState<string | null>(null)

  const clientErrors = validate(values, today)
  const errorFor = (field: FormField): string | undefined =>
    serverErrors[field] ?? (touched[field] || submitted ? clientErrors[field] : undefined)

  const setField = (field: FormField, value: string) => {
    setValues((current) => ({ ...current, [field]: value }))
    if (serverErrors[field]) setServerErrors(({ [field]: _removed, ...rest }) => rest)
  }

  const fieldProps = (field: FormField) => ({
    value: values[field],
    onChange: (event: { target: { value: string } }) => setField(field, event.target.value),
    onBlur: () => setTouched((current) => ({ ...current, [field]: true })),
    error: Boolean(errorFor(field)),
    helperText: errorFor(field),
    fullWidth: true,
  })

  const country = countries.data?.find((c) => c.code === values.country)
  const salaryNumber = Number(values.salary.replace(/,/g, ''))
  const usdEstimate =
    country && country.currency !== 'USD' && salaryNumber > 0
      ? `≈ ${formatMoney(salaryNumber * Number(country.rate_to_usd), 'USD')} per year`
      : undefined

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setSubmitted(true)
    setFormError(null)
    if (Object.keys(clientErrors).length > 0) return

    try {
      const input = toInput(values)
      await save.mutateAsync(input)
      const name = `${input.first_name} ${input.last_name}`
      navigate('/employees', { state: { toast: employee ? `Saved ${name}` : `Added ${name}` } })
    } catch (error) {
      if (error instanceof ApiError && Object.keys(error.fieldErrors).length > 0) {
        const known = Object.keys(emptyForm)
        const fieldErrors = Object.fromEntries(Object.entries(error.fieldErrors).filter(([key]) => known.includes(key)))
        setServerErrors(fieldErrors)
        const other = Object.entries(error.fieldErrors).find(([key]) => !known.includes(key))
        if (other) setFormError(other[1])
      } else {
        setFormError("We couldn't reach the server, so your changes haven't been saved. Please try again.")
      }
    }
  }

  const title = employee ? `Edit ${employee.full_name}` : 'Add employee'

  return (
    <>
      <PageHeader title={title} subtitle="All fields are required. Salary is the annual gross base pay." />
      <Paper component="form" noValidate onSubmit={handleSubmit} sx={{ p: { xs: 2, md: 3 }, maxWidth: 840 }}>
        {formError && (
          <Alert severity="error" sx={{ mb: 3 }}>
            {formError}
          </Alert>
        )}

        <Section title="Identity">
          <TextField label="Employee code" {...fieldProps('employee_code')} />
          <TextField label="Email" type="email" autoComplete="off" {...fieldProps('email')} />
          <TextField label="First name" {...fieldProps('first_name')} />
          <TextField label="Last name" {...fieldProps('last_name')} />
        </Section>

        <Section title="Role">
          <Autocomplete
            freeSolo
            options={lookups.data?.job_titles ?? []}
            inputValue={values.job_title}
            onInputChange={(_, value) => setField('job_title', value)}
            renderInput={(params) => {
              const { value: _v, onChange: _c, ...rest } = fieldProps('job_title')
              return <TextField {...params} {...rest} label="Job title" />
            }}
          />
          <Autocomplete
            freeSolo
            options={lookups.data?.departments ?? []}
            inputValue={values.department}
            onInputChange={(_, value) => setField('department', value)}
            renderInput={(params) => {
              const { value: _v, onChange: _c, ...rest } = fieldProps('department')
              return <TextField {...params} {...rest} label="Department" />
            }}
          />
          <TextField select label="Employment type" {...fieldProps('employment_type')}>
            {(lookups.data?.employment_types ?? EMPLOYMENT_TYPE_OPTIONS).map((option) => (
              <MenuItem key={option.value} value={option.value}>
                {option.label}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label="Hire date"
            type="date"
            {...fieldProps('hire_date')}
            slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: today } }}
          />
        </Section>

        <Section title="Pay">
          <TextField select label="Country" {...fieldProps('country')}>
            {(countries.data ?? []).map((option) => (
              <MenuItem key={option.code} value={option.code}>
                {option.name}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label="Annual salary"
            inputMode="decimal"
            {...fieldProps('salary')}
            helperText={errorFor('salary') ?? usdEstimate ?? (country ? `Paid in ${country.currency_name}` : 'Choose a country first')}
            slotProps={{
              input: {
                endAdornment: country && <InputAdornment position="end">{country.currency}</InputAdornment>,
              },
            }}
          />
        </Section>

        <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end', mt: 3 }}>
          <Button component={Link} to="/employees">
            Cancel
          </Button>
          <Button type="submit" variant="contained" loading={save.isPending}>
            {employee ? 'Save changes' : 'Create employee'}
          </Button>
        </Stack>
      </Paper>
    </>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Box component="fieldset" sx={{ border: 0, p: 0, m: 0, mb: 3 }}>
      <Typography component="legend" variant="overline" color="text.secondary" sx={{ mb: 1.5 }}>
        {title}
      </Typography>
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>{children}</Box>
    </Box>
  )
}
