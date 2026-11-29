import InsightsOutlined from '@mui/icons-material/InsightsOutlined'
import PeopleOutlined from '@mui/icons-material/PeopleOutlined'
import {
  AppBar,
  Box,
  Button,
  Drawer,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Toolbar,
  Typography,
  useMediaQuery,
} from '@mui/material'
import { useTheme } from '@mui/material/styles'
import { NavLink, Outlet } from 'react-router'

const DRAWER_WIDTH = 220

const NAV_ITEMS = [
  { to: '/employees', label: 'Employees', icon: <PeopleOutlined fontSize="small" /> },
  { to: '/insights', label: 'Insights', icon: <InsightsOutlined fontSize="small" /> },
]

export function AppLayout() {
  const theme = useTheme()
  const isDesktop = useMediaQuery(theme.breakpoints.up('md'))

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      <AppBar position="fixed" color="inherit" elevation={0} sx={{ borderBottom: 1, borderColor: 'divider', zIndex: (t) => t.zIndex.drawer + 1 }}>
        <Toolbar sx={{ gap: 2 }}>
          <Typography component="div" variant="h2" noWrap sx={{ flexGrow: isDesktop ? 1 : 0 }}>
            ACME Salary Management
          </Typography>
          {!isDesktop && (
            <Box component="nav" aria-label="Primary" sx={{ display: 'flex', gap: 1, ml: 'auto' }}>
              {NAV_ITEMS.map((item) => (
                <Button key={item.to} component={NavLink} to={item.to} size="small" startIcon={item.icon}
                  sx={{ '&.active': { bgcolor: 'action.selected' } }}>
                  {item.label}
                </Button>
              ))}
            </Box>
          )}
        </Toolbar>
      </AppBar>

      {isDesktop && (
        <Drawer
          variant="permanent"
          sx={{ width: DRAWER_WIDTH, flexShrink: 0, '& .MuiDrawer-paper': { width: DRAWER_WIDTH, boxSizing: 'border-box' } }}
        >
          <Toolbar />
          <Box component="nav" aria-label="Primary">
            <List dense sx={{ px: 1 }}>
              {NAV_ITEMS.map((item) => (
                <ListItemButton key={item.to} component={NavLink} to={item.to}
                  sx={{ borderRadius: 1, '&.active': { bgcolor: 'action.selected', fontWeight: 600 } }}>
                  <ListItemIcon sx={{ minWidth: 32 }}>{item.icon}</ListItemIcon>
                  <ListItemText primary={item.label} />
                </ListItemButton>
              ))}
            </List>
          </Box>
        </Drawer>
      )}

      <Box component="main" sx={{ flexGrow: 1, minWidth: 0, p: { xs: 2, md: 3 } }}>
        <Toolbar />
        <Box sx={{ maxWidth: 1280, mx: 'auto' }}>
          <Outlet />
        </Box>
      </Box>
    </Box>
  )
}
