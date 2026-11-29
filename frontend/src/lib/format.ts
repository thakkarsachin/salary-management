type Amount = string | number | null | undefined

const EMPTY = '—'

export function formatMoney(amount: Amount, currency: string, { compact = false } = {}): string {
  if (amount === null || amount === undefined || amount === '') return EMPTY
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    notation: compact ? 'compact' : 'standard',
    maximumFractionDigits: compact ? 1 : 0,
    minimumFractionDigits: 0,
  }).format(Number(amount))
}

export function formatCount(value: number): string {
  return new Intl.NumberFormat('en-US').format(value)
}

/** ISO `YYYY-MM-DD` → `1 Apr 2022`, formatted in UTC so the day never shifts. */
export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${iso}T00:00:00Z`))
}
