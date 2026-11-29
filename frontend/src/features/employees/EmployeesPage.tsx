import AddIcon from '@mui/icons-material/Add'
import DeleteOutlined from '@mui/icons-material/DeleteOutlined'
import EditOutlined from '@mui/icons-material/EditOutlined'
import SearchIcon from '@mui/icons-material/Search'
import {
  Box,
  Button,
  IconButton,
  InputAdornment,
  LinearProgress,
  MenuItem,
  Paper,
  Snackbar,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TableSortLabel,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router'
import type { Employee } from '../../api/types'
import { PageHeader } from '../../components/PageHeader'
import { EmptyState, ErrorState, SkeletonRows } from '../../components/states'
import { formatCount, formatDate, formatMoney } from '../../lib/format'
import { DeleteEmployeeDialog } from './DeleteEmployeeDialog'
import { EMPLOYMENT_TYPE_LABELS } from './employmentTypes'
import { useCountries, useEmployees, useLookups } from './queries'
import { useListParams } from './useListParams'

const SEARCH_DEBOUNCE_MS = 300
const COLUMN_COUNT = 9

type SortField = 'last_name' | 'hire_date' | 'salary_usd'

// Numbers and dates are most useful highest/newest first; names A→Z.
const FIRST_DIRECTION: Record<SortField, 'asc' | 'desc'> = {
  last_name: 'asc',
  hire_date: 'desc',
  salary_usd: 'desc',
}

function parseOrdering(ordering = ''): { field: string; direction: 'asc' | 'desc' } {
  return ordering.startsWith('-') ? { field: ordering.slice(1), direction: 'desc' } : { field: ordering, direction: 'asc' }
}

export function EmployeesPage() {
  const { params, update, clearFilters, hasFilters } = useListParams()
  const employees = useEmployees(params)
  const countries = useCountries()
  const lookups = useLookups()

  const [searchInput, setSearchInput] = useState(params.search ?? '')
  const [syncedSearch, setSyncedSearch] = useState(params.search)
  // Keep the box in sync when the URL changes elsewhere (back button, clear filters).
  if (params.search !== syncedSearch) {
    setSyncedSearch(params.search)
    setSearchInput(params.search ?? '')
  }
  const [toDelete, setToDelete] = useState<Employee | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  // The form page hands over a confirmation message through navigation state.
  const location = useLocation()
  const [seenLocationKey, setSeenLocationKey] = useState<string | null>(null)
  if (location.key !== seenLocationKey) {
    setSeenLocationKey(location.key)
    const incoming = (location.state as { toast?: string } | null)?.toast
    if (incoming) setToast(incoming)
  }

  // Push the search box into the URL once the user pauses typing.
  useEffect(() => {
    if (searchInput === params.search) return
    const timer = setTimeout(() => update({ search: searchInput.trim() }), SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [searchInput, params.search, update])


  const sort = parseOrdering(params.ordering)
  const handleSort = (field: SortField) => {
    const direction = sort.field === field ? (sort.direction === 'asc' ? 'desc' : 'asc') : FIRST_DIRECTION[field]
    update({ ordering: direction === 'desc' ? `-${field}` : field })
  }

  const sortHeader = (field: SortField, label: string, align: 'left' | 'right' = 'left') => {
    const active = sort.field === field
    return (
      <TableCell align={align} sortDirection={active ? sort.direction : false}>
        <TableSortLabel active={active} direction={active ? sort.direction : FIRST_DIRECTION[field]} onClick={() => handleSort(field)}>
          {label}
        </TableSortLabel>
      </TableCell>
    )
  }

  const data = employees.data
  const isEmpty = data !== undefined && data.count === 0

  const handleClearFilters = () => {
    setSearchInput('')
    clearFilters()
  }


  const addButton = (
    <Button component={Link} to="/employees/new" variant="contained" startIcon={<AddIcon />}>
      Add employee
    </Button>
  )

  return (
    <>
      <PageHeader
        title="Employees"
        subtitle={data ? `${formatCount(data.count)} ${data.count === 1 ? 'employee' : 'employees'}` : ' '}
        actions={addButton}
      />

      <Paper>
        <Stack spacing={2} sx={{ p: 2 }}>
          <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
            <TextField
              type="search"
              label="Search employees"
              placeholder="Name, email or employee code"
              size="small"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              sx={{ flex: 1 }}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon fontSize="small" />
                    </InputAdornment>
                  ),
                },
              }}
            />
            {hasFilters && !isEmpty && (
              <Button onClick={handleClearFilters} sx={{ flexShrink: 0 }}>
                Clear filters
              </Button>
            )}
          </Stack>
          <Box
            sx={{
              display: 'grid',
              gap: 2,
              gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' },
            }}
          >
            <FilterSelect
              label="Country"
              allLabel="All countries"
              value={params.country}
              onChange={(country) => update({ country })}
              options={countries.data?.map((country) => ({ value: country.code, label: country.name }))}
            />
            <FilterSelect
              label="Department"
              allLabel="All departments"
              value={params.department}
              onChange={(department) => update({ department })}
              options={lookups.data?.departments.map((department) => ({ value: department, label: department }))}
            />
            <FilterSelect
              label="Job title"
              allLabel="All job titles"
              value={params.job_title}
              onChange={(job_title) => update({ job_title })}
              options={lookups.data?.job_titles.map((title) => ({ value: title, label: title }))}
            />
            <FilterSelect
              label="Employment type"
              allLabel="All employment types"
              value={params.employment_type}
              onChange={(employment_type) => update({ employment_type })}
              options={lookups.data?.employment_types}
            />
          </Box>
        </Stack>

        {employees.isError && !data ? (
          <Box sx={{ p: 2 }}>
            <ErrorState
              message="We couldn't load employees. Check your connection and try again."
              onRetry={() => employees.refetch()}
            />
          </Box>
        ) : isEmpty ? (
          hasFilters ? (
            <EmptyState
              title="No employees match these filters"
              description="Try a different search term or remove a filter."
              action={<Button onClick={handleClearFilters}>Clear filters</Button>}
            />
          ) : (
            <EmptyState
              title="No employees yet"
              description="Add your first employee to start tracking salaries."
              action={addButton}
            />
          )
        ) : (
          <>
            <Box sx={{ height: 4 }}>{employees.isFetching && data && <LinearProgress aria-label="Updating results" />}</Box>
            <TableContainer>
              <Table size="small" aria-label="Employees">
                <TableHead>
                  <TableRow>
                    {sortHeader('last_name', 'Employee')}
                    <TableCell>Job title</TableCell>
                    <TableCell>Department</TableCell>
                    <TableCell>Employment type</TableCell>
                    <TableCell>Country</TableCell>
                    {sortHeader('hire_date', 'Hire date')}
                    <TableCell align="right">Salary (local)</TableCell>
                    {sortHeader('salary_usd', 'Salary (USD)', 'right')}
                    <TableCell align="right" sx={{ position: 'relative' }}>
                      <Box component="span" sx={visuallyHidden}>
                        Actions
                      </Box>
                    </TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {!data ? (
                    <SkeletonRows columns={COLUMN_COUNT} />
                  ) : (
                    data.results.map((employee) => (
                      <EmployeeRow key={employee.id} employee={employee} onDelete={setToDelete} />
                    ))
                  )}
                </TableBody>
              </Table>
            </TableContainer>
            {data && (
              <TablePagination
                component="div"
                count={data.count}
                page={(params.page ?? 1) - 1}
                rowsPerPage={params.page_size ?? 25}
                rowsPerPageOptions={[25, 50, 100]}
                onPageChange={(_, page) => update({ page: page + 1 })}
                onRowsPerPageChange={(event) => update({ page_size: Number(event.target.value) })}
              />
            )}
          </>
        )}
      </Paper>

      <DeleteEmployeeDialog
        employee={toDelete}
        onClose={() => setToDelete(null)}
        onDeleted={(employee) => {
          setToDelete(null)
          setToast(`Deleted ${employee.full_name}`)
        }}
      />
      <Snackbar open={toast !== null} message={toast} autoHideDuration={4000} onClose={() => setToast(null)} />
    </>
  )
}

// Screen-reader-only text. Sizes are strings on purpose: in MUI `sx`, numbers between 0 and 1
// are fractions (width: 1 === 100%), which made this span as wide as the viewport.
const visuallyHidden = {
  border: 0,
  clip: 'rect(0 0 0 0)',
  height: '1px',
  margin: '-1px',
  overflow: 'hidden',
  padding: 0,
  position: 'absolute',
  width: '1px',
  whiteSpace: 'nowrap',
} as const

interface FilterSelectProps {
  label: string
  allLabel: string
  value: string | undefined
  onChange: (value: string) => void
  /** Undefined while options are loading. */
  options: { value: string; label: string }[] | undefined
}

/** A single-choice filter with an "All …" option. Keeps its label raised so the current choice is always visible. */
function FilterSelect({ label, allLabel, value = '', onChange, options }: FilterSelectProps) {
  return (
    <TextField
      select
      label={label}
      size="small"
      // Show the URL value only once options exist, so MUI never sees an unknown value.
      value={options ? value : ''}
      onChange={(event) => onChange(event.target.value)}
      slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}
    >
      <MenuItem value="">{allLabel}</MenuItem>
      {options?.map((option) => (
        <MenuItem key={option.value} value={option.value}>
          {option.label}
        </MenuItem>
      ))}
    </TextField>
  )
}

function EmployeeRow({ employee, onDelete }: { employee: Employee; onDelete: (employee: Employee) => void }) {
  return (
    <TableRow hover>
      <TableCell>
        <Typography variant="body2" sx={{ fontWeight: 500 }}>
          {employee.full_name}
        </Typography>
        <Typography
          variant="caption"
          color="text.secondary"
          noWrap
          title={`${employee.employee_code} · ${employee.email}`}
          sx={{ display: 'block', maxWidth: 200 }}
        >
          {employee.employee_code} · {employee.email}
        </Typography>
      </TableCell>
      <TableCell>{employee.job_title}</TableCell>
      <TableCell>{employee.department}</TableCell>
      <TableCell sx={{ whiteSpace: 'nowrap' }}>
        {EMPLOYMENT_TYPE_LABELS[employee.employment_type] ?? employee.employment_type}
      </TableCell>
      <TableCell>{employee.country_name}</TableCell>
      <TableCell sx={{ whiteSpace: 'nowrap' }}>{formatDate(employee.hire_date)}</TableCell>
      <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>
        {formatMoney(employee.salary, employee.currency)}
      </TableCell>
      <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>
        {formatMoney(employee.salary_usd, 'USD')}
      </TableCell>
      <TableCell align="right" sx={{ whiteSpace: 'nowrap', px: 1 }}>
        <Tooltip title="Edit">
          <IconButton component={Link} to={`/employees/${employee.id}/edit`} size="small" aria-label={`Edit ${employee.full_name}`}>
            <EditOutlined fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title="Delete">
          <IconButton size="small" aria-label={`Delete ${employee.full_name}`} onClick={() => onDelete(employee)}>
            <DeleteOutlined fontSize="small" />
          </IconButton>
        </Tooltip>
      </TableCell>
    </TableRow>
  )
}
