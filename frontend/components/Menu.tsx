import { AppBar, Button, Toolbar, Typography } from '@mui/material';
import Link from 'next/link';
import type React from 'react';

const Menu: React.FC = () => (
  <AppBar position="static" sx={{ bgcolor: 'background.paper', boxShadow: 3 }}>
    <Toolbar>
      <Typography variant="h6" component="div" sx={{ flexGrow: 1, color: 'text.primary' }}>
        Job Scheduler App
      </Typography>
      <Button component={Link} href="/interviews" sx={{ color: 'text.primary' }}>
        面談一覧
      </Button>
    </Toolbar>
  </AppBar>
);

export default Menu;
