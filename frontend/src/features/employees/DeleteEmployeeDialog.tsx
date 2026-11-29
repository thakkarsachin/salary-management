import { Alert, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle } from '@mui/material'
import type { Employee } from '../../api/types'
import { useDeleteEmployee } from './queries'

interface Props {
  employee: Employee | null
  onClose: () => void
  onDeleted: (employee: Employee) => void
}

export function DeleteEmployeeDialog({ employee, onClose, onDeleted }: Props) {
  const mutation = useDeleteEmployee()

  const handleDelete = () => {
    if (!employee) return
    mutation.mutate(employee.id, {
      onSuccess: () => {
        mutation.reset()
        onDeleted(employee)
      },
    })
  }

  const handleClose = () => {
    if (mutation.isPending) return
    mutation.reset()
    onClose()
  }

  return (
    <Dialog open={employee !== null} onClose={handleClose} aria-labelledby="delete-employee-title" maxWidth="xs" fullWidth>
      <DialogTitle id="delete-employee-title">Delete {employee?.full_name}?</DialogTitle>
      <DialogContent>
        <DialogContentText>
          This permanently removes {employee?.full_name} ({employee?.employee_code}) and their salary record. You can't
          undo this.
        </DialogContentText>
        {mutation.isError && (
          <Alert severity="error" sx={{ mt: 2 }}>
            We couldn't delete this employee. Please try again.
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose} disabled={mutation.isPending}>
          Cancel
        </Button>
        <Button color="error" variant="contained" onClick={handleDelete} loading={mutation.isPending}>
          Delete employee
        </Button>
      </DialogActions>
    </Dialog>
  )
}
