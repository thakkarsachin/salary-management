import { Box, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material'
import { useId, type ReactNode } from 'react'
import { EmptyState, ErrorState, SkeletonRows } from '../../components/states'

export interface Column<T> {
  header: string
  render: (row: T) => ReactNode
  numeric?: boolean
}

interface Props<T> {
  title: string
  description: string
  controls?: ReactNode
  columns: Column<T>[]
  rows: T[] | undefined
  rowKey: (row: T) => string
  isError: boolean
  onRetry: () => void
  emptyMessage?: string
}

/** A titled card holding one insight table, with its own loading, empty and error states. */
export function InsightSection<T>({ title, description, controls, columns, rows, rowKey, isError, onRetry, emptyMessage }: Props<T>) {
  const headingId = useId()
  return (
    <Paper component="section" aria-labelledby={headingId} sx={{ mb: 3 }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ p: 2, justifyContent: 'space-between', alignItems: { sm: 'center' } }}>
        <div>
          <Typography id={headingId} variant="h2">
            {title}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {description}
          </Typography>
        </div>
        {controls}
      </Stack>
      {isError ? (
        <Box sx={{ px: 2, pb: 2 }}>
          <ErrorState message="We couldn't load this breakdown." onRetry={onRetry} />
        </Box>
      ) : rows && rows.length === 0 ? (
        <EmptyState title={emptyMessage ?? 'No data for this selection'} />
      ) : (
        <TableContainer>
          <Table size="small" aria-label={title}>
            <TableHead>
              <TableRow>
                {columns.map((column) => (
                  <TableCell key={column.header} align={column.numeric ? 'right' : 'left'}>
                    {column.header}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {rows ? (
                rows.map((row) => (
                  <TableRow key={rowKey(row)} hover>
                    {columns.map((column) => (
                      <TableCell
                        key={column.header}
                        align={column.numeric ? 'right' : 'left'}
                        sx={column.numeric ? { fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' } : undefined}
                      >
                        {column.render(row)}
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : (
                <SkeletonRows rows={5} columns={columns.length} />
              )}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Paper>
  )
}

/** Inline bar so relative size is visible at a glance next to the number. */
export function ValueBar({ value, max, label }: { value: number; max: number; label: string }) {
  const width = max > 0 ? Math.max(2, (value / max) * 100) : 0
  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center', justifyContent: 'flex-end' }}>
      <Box aria-hidden sx={{ width: 80, height: 6, bgcolor: 'action.hover', borderRadius: 3, overflow: 'hidden' }}>
        <Box sx={{ width: `${width}%`, height: '100%', bgcolor: 'primary.main', borderRadius: 3 }} />
      </Box>
      <span>{label}</span>
    </Stack>
  )
}
