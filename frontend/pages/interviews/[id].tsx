import { Alert, Box, CircularProgress, Container, Typography } from '@mui/material';
import { useRouter } from 'next/router';
import Conversation from '../../components/Conversation';
import InterviewForm from '../../components/InterviewForm';
import { errorText } from '../../utils/errorText';
import { trpc } from '../../utils/trpc';

export default function InterviewPage() {
  const router = useRouter();
  const id = Number(router.query.id);
  const {
    data: interview,
    isLoading,
    error,
  } = trpc.getInterview.useQuery(id, { enabled: Number.isInteger(id) });

  return (
    <Container maxWidth="md" sx={{ mt: 3 }}>
      {isLoading && (
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 4 }}>
          <CircularProgress />
        </Box>
      )}
      {error && <Alert severity="error">{errorText(error)}</Alert>}
      {interview && (
        // the key resets drafts and form values when moving to another interview
        <Box key={interview.id}>
          <Typography variant="h4" component="h1" gutterBottom>
            {interview.company}
          </Typography>
          <Conversation interview={interview} />
          <InterviewForm interview={interview} />
        </Box>
      )}
    </Container>
  );
}
