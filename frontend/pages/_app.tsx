import { Box, CssBaseline, ThemeProvider } from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { httpLink } from '@trpc/client'; // httpBatchLinkからhttpLinkに変更
import type { AppProps } from 'next/app';

import React from 'react';
import Menu from '../components/Menu';
import theme from '../theme';
import { trpc } from '../utils/trpc';

function MyApp({ Component, pageProps }: AppProps) {
  const [queryClient] = React.useState(() => new QueryClient());
  const [trpcClient] = React.useState(() =>
    trpc.createClient({
      links: [
        httpLink({
          // httpBatchLinkからhttpLinkに変更
          url: process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/trpc',
        }),
      ],
    }),
  );

  return (
    <trpc.Provider client={trpcClient} queryClient={queryClient}>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider theme={theme}>
          <CssBaseline />
          <Menu />
          <Box component="main" sx={{ flexGrow: 1, p: 3 }}>
            <Component {...pageProps} />
          </Box>
        </ThemeProvider>
      </QueryClientProvider>
    </trpc.Provider>
  );
}

export default MyApp;
