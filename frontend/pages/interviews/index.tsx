import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Container,
  List,
  ListItemButton,
  ListItemText,
  Paper,
  TextField,
  Typography,
} from '@mui/material';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useEffect, useState } from 'react';
import { errorText } from '../../utils/errorText';
import { trpc } from '../../utils/trpc';

export default function InterviewsPage() {
  const router = useRouter();
  const { data: interviews, isLoading, error } = trpc.listInterviews.useQuery();
  const [company, setCompany] = useState('');
  const [date, setDate] = useState('');
  const create = trpc.createInterview.useMutation({
    onSuccess: ({ id }) => router.push(`/interviews/${id}`),
  });

  // set in the browser: the prerendered page would otherwise carry the build date
  useEffect(() => {
    // sv-SE formats the local date as yyyy-MM-dd
    setDate(new Date().toLocaleDateString('sv-SE'));
  }, []);

  return (
    <Container maxWidth="md" sx={{ mt: 3 }}>
      <Typography variant="h4" component="h1" gutterBottom>
        面談一覧
      </Typography>

      <Paper
        component="form"
        onSubmit={(event) => {
          event.preventDefault();
          create.mutate({ company, date });
        }}
        sx={{ p: 2, mb: 3, display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}
      >
        <TextField
          label="会社名"
          required
          value={company}
          onChange={(e) => setCompany(e.target.value)}
          sx={{ flexGrow: 1 }}
        />
        <TextField
          label="日付"
          type="date"
          required
          value={date}
          onChange={(e) => setDate(e.target.value)}
          slotProps={{ inputLabel: { shrink: true } }}
        />
        <Button type="submit" variant="contained" disabled={!company.trim() || create.isPending}>
          話し始める
        </Button>
      </Paper>
      {create.error && <Alert severity="error">{errorText(create.error)}</Alert>}

      {isLoading && (
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 4 }}>
          <CircularProgress />
        </Box>
      )}
      {error && <Alert severity="error">{errorText(error)}</Alert>}
      {interviews?.length === 0 && <Alert severity="info">まだ面談がありません。</Alert>}

      <List>
        {interviews?.map((interview) => (
          <ListItemButton
            key={interview.id}
            component={Link}
            href={`/interviews/${interview.id}`}
            divider
          >
            <ListItemText
              primary={interview.company}
              secondary={`${interview.date}　${interview.impression}`}
              slotProps={{ secondary: { noWrap: true } }}
            />
            {interview.aspiration && (
              <Chip size="small" label={`志望度: ${interview.aspiration}`} sx={{ ml: 1 }} />
            )}
            {interview.next_step && (
              <Chip size="small" label={interview.next_step} sx={{ ml: 1 }} />
            )}
          </ListItemButton>
        ))}
      </List>
    </Container>
  );
}
