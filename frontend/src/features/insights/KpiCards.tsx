import { Box, Paper, Skeleton, Typography } from '@mui/material'
import type { OrgSummary } from '../../api/types'
import { formatCount, formatMoney } from '../../lib/format'

interface Kpi {
  label: string
  value: string
  caption?: string
}

export function KpiCards({ summary }: { summary: OrgSummary | undefined }) {
  const kpis: Kpi[] = summary
    ? [
        {
          label: 'Headcount',
          value: formatCount(summary.headcount),
          caption: `${summary.country_count} countries · ${summary.department_count} departments`,
        },
        { label: 'Annual payroll (USD)', value: formatMoney(summary.total_payroll_usd, 'USD', { compact: true }) },
        { label: 'Average salary (USD)', value: formatMoney(summary.avg_salary_usd, 'USD') },
        { label: 'Median salary (USD)', value: formatMoney(summary.median_salary_usd, 'USD') },
      ]
    : []

  return (
    <Box
      component="section"
      aria-label="Organisation summary"
      sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, 1fr)' }, mb: 3 }}
    >
      {(summary ? kpis : Array.from({ length: 4 }, () => null)).map((kpi, index) => (
        <Paper key={kpi?.label ?? index} sx={{ p: 2 }}>
          {kpi ? (
            <>
              <Typography variant="body2" color="text.secondary">
                {kpi.label}
              </Typography>
              <Typography sx={{ fontSize: '1.5rem', fontWeight: 600, fontVariantNumeric: 'tabular-nums', mt: 0.5 }}>
                {kpi.value}
              </Typography>
              {kpi.caption && (
                <Typography variant="caption" color="text.secondary">
                  {kpi.caption}
                </Typography>
              )}
            </>
          ) : (
            <>
              <Skeleton width="60%" />
              <Skeleton height={40} />
            </>
          )}
        </Paper>
      ))}
    </Box>
  )
}
