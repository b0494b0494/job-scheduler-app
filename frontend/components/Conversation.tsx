import SendIcon from '@mui/icons-material/Send';
import {
  Alert,
  Box,
  CircularProgress,
  IconButton,
  Paper,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { useEffect, useRef, useState } from 'react';
import { errorText } from '../utils/errorText';
import { type Interview, type RouterInputs, trpc } from '../utils/trpc';

type Mode = NonNullable<RouterInputs['sendMessage']['mode']>;

function Bubble({ sender, text }: { sender: 'user' | 'llm'; text: string }) {
  const mine = sender === 'user';
  return (
    <Box sx={{ display: 'flex', justifyContent: mine ? 'flex-end' : 'flex-start', mb: 1 }}>
      <Paper
        variant="outlined"
        sx={{
          p: 1.5,
          maxWidth: '80%',
          bgcolor: mine ? 'primary.main' : 'background.default',
          color: mine ? 'primary.contrastText' : 'text.primary',
        }}
      >
        <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
          {text}
        </Typography>
      </Paper>
    </Box>
  );
}

export default function Conversation({ interview }: { interview: Interview }) {
  const [mode, setMode] = useState<Mode>('chat');
  const [draft, setDraft] = useState('');
  const listRef = useRef<HTMLDivElement>(null);
  const utils = trpc.useUtils();

  const send = trpc.sendMessage.useMutation({
    onError: async (_error, { id, text }) => {
      // put the text back only when the server did not save it
      const fresh = await utils.getInterview.fetch(id).catch(() => undefined);
      if (fresh?.messages.at(-1)?.text !== text) setDraft(text);
    },
    onSettled: () => utils.getInterview.invalidate(interview.id),
  });

  const pending = send.isPending ? send.variables.text : null;
  const shown = interview.messages.length + (pending ? 1 : 0);

  useEffect(() => {
    if (shown > 0) listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [shown]);

  const submit = () => {
    const text = draft.trim();
    if (!text || send.isPending) return;
    setDraft('');
    send.mutate({ id: interview.id, mode, text });
  };

  return (
    <>
      <ToggleButtonGroup
        value={mode}
        exclusive
        size="small"
        onChange={(_event, next: Mode | null) => next && setMode(next)}
        sx={{ mb: 1 }}
      >
        <ToggleButton value="chat">壁打ちモード</ToggleButton>
        <ToggleButton value="analyze">分析モード</ToggleButton>
      </ToggleButtonGroup>

      <Paper sx={{ display: 'flex', flexDirection: 'column', height: 420 }}>
        <Box ref={listRef} sx={{ flexGrow: 1, overflowY: 'auto', p: 2 }}>
          <Bubble sender="llm" text="面談はどうでしたか？ 思ったことから話してください。" />
          {interview.messages.map((m) => (
            <Bubble key={m.id} sender={m.sender} text={m.text} />
          ))}
          {pending && <Bubble sender="user" text={pending} />}
        </Box>
        <Box sx={{ display: 'flex', gap: 1, p: 1 }}>
          <TextField
            fullWidth
            multiline
            minRows={mode === 'analyze' ? 4 : 1}
            maxRows={8}
            placeholder={mode === 'chat' ? 'メッセージを入力...' : '分析したい長文を入力...'}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              // Enter that confirms a Japanese conversion must not send
              if (
                mode === 'chat' &&
                e.key === 'Enter' &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing
              ) {
                e.preventDefault();
                submit();
              }
            }}
          />
          <IconButton color="primary" aria-label="送信" onClick={submit} disabled={send.isPending}>
            {send.isPending ? <CircularProgress size={24} /> : <SendIcon />}
          </IconButton>
        </Box>
      </Paper>
      {send.error && (
        <Alert severity="error" sx={{ mt: 1 }}>
          {errorText(send.error)}
        </Alert>
      )}
    </>
  );
}
