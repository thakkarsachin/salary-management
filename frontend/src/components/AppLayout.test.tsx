import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderWithProviders } from '../test/render'
import { AppLayout } from './AppLayout'

describe('AppLayout', () => {
  it('shows the product name and primary navigation', () => {
    renderWithProviders(<AppLayout />, { route: '/employees', path: '/employees' })

    expect(screen.getByText('ACME Salary Management')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Employees' })).toHaveAttribute('href', '/employees')
    expect(screen.getByRole('link', { name: 'Insights' })).toHaveAttribute('href', '/insights')
  })

  it('marks the current section as active', () => {
    renderWithProviders(<AppLayout />, { route: '/insights', path: '/insights' })

    expect(screen.getByRole('link', { name: 'Insights' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Employees' })).not.toHaveAttribute('aria-current')
  })
})
