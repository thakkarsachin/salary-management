import { describe, expect, it } from 'vitest'
import { formatCount, formatDate, formatMoney } from './format'

describe('formatMoney', () => {
  it('formats a decimal string in the given currency without cents', () => {
    expect(formatMoney('1850000.00', 'USD')).toBe('$1,850,000')
  })

  it('uses the currency symbol of non-USD currencies', () => {
    expect(formatMoney('62500.00', 'GBP')).toBe('£62,500')
    expect(formatMoney('9430000', 'JPY')).toBe('¥9,430,000')
  })

  it('rounds to the nearest whole unit', () => {
    expect(formatMoney('99.50', 'USD')).toBe('$100')
  })

  it('shows an em dash for missing values', () => {
    expect(formatMoney(null, 'USD')).toBe('—')
    expect(formatMoney(undefined, 'USD')).toBe('—')
  })

  it('can format compactly for KPI cards', () => {
    expect(formatMoney('788174659.00', 'USD', { compact: true })).toBe('$788.2M')
  })
})

describe('formatCount', () => {
  it('adds thousands separators', () => {
    expect(formatCount(10000)).toBe('10,000')
  })
})

describe('formatDate', () => {
  it('formats ISO dates as a readable date without timezone shifts', () => {
    expect(formatDate('2022-04-01')).toBe('1 Apr 2022')
  })
})
