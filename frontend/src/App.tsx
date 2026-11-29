import { CssBaseline, ThemeProvider } from '@mui/material'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router'
import { AppLayout } from './components/AppLayout'
import { EmployeeFormPage } from './features/employees/EmployeeFormPage'
import { EmployeesPage } from './features/employees/EmployeesPage'
import { InsightsPage } from './features/insights/InsightsPage'
import { theme } from './theme'

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: false } },
})

const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { index: true, element: <Navigate to="/employees" replace /> },
      { path: 'employees', element: <EmployeesPage /> },
      { path: 'employees/new', element: <EmployeeFormPage /> },
      { path: 'employees/:id/edit', element: <EmployeeFormPage /> },
      { path: 'insights', element: <InsightsPage /> },
      { path: '*', element: <Navigate to="/employees" replace /> },
    ],
  },
])

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <RouterProvider router={router} />
      </ThemeProvider>
    </QueryClientProvider>
  )
}
