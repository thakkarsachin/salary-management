import { Button, MenuItem, Paper, TextField } from '@mui/material'
import { Link, useSearchParams } from 'react-router'
import type { CountryStats, DepartmentStats, JobTitleStats } from '../../api/types'
import { PageHeader } from '../../components/PageHeader'
import { EmptyState } from '../../components/states'
import { formatCount, formatMoney } from '../../lib/format'
import { InsightSection, ValueBar, type Column } from './InsightSection'
import { KpiCards } from './KpiCards'
import { useByCountry, useByDepartment, useByJobTitle, useSummary } from './queries'

export function InsightsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const summary = useSummary()
  const byCountry = useByCountry()

  const countries = byCountry.data?.results
  const selectedCountry = searchParams.get('country') || countries?.[0]?.country
  const departmentScope = searchParams.get('scope') ?? ''

  const byJobTitle = useByJobTitle(selectedCountry)
  const byDepartment = useByDepartment(departmentScope)

  const setParam = (key: string, value: string) =>
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (value) next.set(key, value)
        else next.delete(key)
        return next
      },
      { replace: true },
    )

  const header = (
    <PageHeader
      title="Insights"
      subtitle="How ACME pays people. USD figures use the exchange rates maintained by Finance."
    />
  )

  if (summary.data?.headcount === 0) {
    return (
      <>
        {header}
        <Paper>
          <EmptyState
            title="No salary data yet"
            description="Insights appear once employees and their salaries have been added."
            action={
              <Button component={Link} to="/employees/new" variant="contained">
                Add employee
              </Button>
            }
          />
        </Paper>
      </>
    )
  }

  const maxCountryUsd = Math.max(0, ...(countries ?? []).map((c) => Number(c.avg_salary_usd)))
  const countryColumns: Column<CountryStats>[] = [
    { header: 'Country', render: (r) => r.country_name },
    { header: 'Headcount', numeric: true, render: (r) => formatCount(r.headcount) },
    { header: 'Median', numeric: true, render: (r) => formatMoney(r.median_salary, r.currency) },
    { header: 'Average', numeric: true, render: (r) => formatMoney(r.avg_salary, r.currency) },
    { header: 'Min', numeric: true, render: (r) => formatMoney(r.min_salary, r.currency) },
    { header: 'Max', numeric: true, render: (r) => formatMoney(r.max_salary, r.currency) },
    {
      header: 'Average (USD)',
      numeric: true,
      render: (r) => <ValueBar value={Number(r.avg_salary_usd)} max={maxCountryUsd} label={formatMoney(r.avg_salary_usd, 'USD')} />,
    },
    { header: 'Payroll (USD)', numeric: true, render: (r) => formatMoney(r.total_payroll_usd, 'USD', { compact: true }) },
  ]

  const currency = byJobTitle.data?.currency ?? countries?.find((c) => c.country === selectedCountry)?.currency ?? 'USD'
  const jobTitleColumns: Column<JobTitleStats>[] = [
    { header: 'Job title', render: (r) => r.job_title },
    { header: 'Headcount', numeric: true, render: (r) => formatCount(r.headcount) },
    { header: 'Min', numeric: true, render: (r) => formatMoney(r.min_salary, currency) },
    { header: 'Median', numeric: true, render: (r) => formatMoney(r.median_salary, currency) },
    { header: 'Average', numeric: true, render: (r) => formatMoney(r.avg_salary, currency) },
    { header: 'Max', numeric: true, render: (r) => formatMoney(r.max_salary, currency) },
  ]

  const departmentRows = byDepartment.data?.results
  const maxDepartmentUsd = Math.max(0, ...(departmentRows ?? []).map((d) => Number(d.median_salary_usd)))
  const departmentColumns: Column<DepartmentStats>[] = [
    { header: 'Department', render: (r) => r.department },
    { header: 'Headcount', numeric: true, render: (r) => formatCount(r.headcount) },
    {
      header: 'Median (USD)',
      numeric: true,
      render: (r) => <ValueBar value={Number(r.median_salary_usd)} max={maxDepartmentUsd} label={formatMoney(r.median_salary_usd, 'USD')} />,
    },
    { header: 'Average (USD)', numeric: true, render: (r) => formatMoney(r.avg_salary_usd, 'USD') },
    { header: 'Payroll (USD)', numeric: true, render: (r) => formatMoney(r.total_payroll_usd, 'USD', { compact: true }) },
  ]

  const countryOptions = (countries ?? []).map((c) => (
    <MenuItem key={c.country} value={c.country}>
      {c.country_name}
    </MenuItem>
  ))

  return (
    <>
      {header}
      <KpiCards summary={summary.data} />

      <InsightSection
        title="Pay by country"
        description="Salaries in local currency, with USD averages for comparison."
        columns={countryColumns}
        rows={countries}
        rowKey={(r) => r.country}
        isError={byCountry.isError}
        onRetry={() => byCountry.refetch()}
      />

      <InsightSection
        title="Pay by job title"
        description={`Salary ranges for each role within one country, in ${currency}.`}
        controls={
          <TextField
            select
            size="small"
            label="Country"
            value={countries ? (selectedCountry ?? '') : ''}
            onChange={(event) => setParam('country', event.target.value)}
            sx={{ minWidth: 200 }}
          >
            {countryOptions}
          </TextField>
        }
        columns={jobTitleColumns}
        rows={byJobTitle.data?.results}
        rowKey={(r) => r.job_title}
        isError={byJobTitle.isError}
        onRetry={() => byJobTitle.refetch()}
      />

      <InsightSection
        title="Pay by department"
        description="Normalised to USD so departments can be compared across countries."
        controls={
          <TextField
            select
            size="small"
            label="Country"
            value={countries ? departmentScope : ''}
            onChange={(event) => setParam('scope', event.target.value)}
            sx={{ minWidth: 200 }}
          >
            <MenuItem value="">All countries</MenuItem>
            {countryOptions}
          </TextField>
        }
        columns={departmentColumns}
        rows={departmentRows}
        rowKey={(r) => r.department}
        isError={byDepartment.isError}
        onRetry={() => byDepartment.refetch()}
      />
    </>
  )
}
