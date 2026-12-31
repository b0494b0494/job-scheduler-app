import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogTitle,
  MenuItem,
  TextField,
} from '@mui/material';
import { useRouter } from 'next/router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { errorText } from '../utils/errorText';
import { type Interview, type RouterInputs, trpc } from '../utils/trpc';

type Values = Required<Omit<RouterInputs['updateInterview'], 'id'>>;

const TEXT_FIELDS = [
  ['impression', '感想'],
  ['attraction', '魅力点'],
  ['concern', '不安点・懸念点'],
] as const;

const CHOICE_FIELDS = [
  ['aspiration', '志望度', ['高め', '普通', '低め']],
  ['next_step', '次のステップ', ['次に進めたい', '保留', '辞退']],
] as const;

const SUMMARY_KEYS = [
  'impression',
  'attraction',
  'concern',
  'aspiration',
  'next_step',
  'other',
] as const;

export default function InterviewForm({ interview }: { interview: Interview }) {
  const router = useRouter();
  const utils = trpc.useUtils();
  const [confirmDelete, setConfirmDelete] = useState(false);
  // initial values only: a refetch of the conversation must not overwrite what is being typed
  const { register, control, handleSubmit, getValues, setValue } = useForm<Values>({
    defaultValues: {
      company: interview.company,
      date: interview.date,
      notes: interview.notes,
      impression: interview.impression,
      attraction: interview.attraction,
      concern: interview.concern,
      aspiration: interview.aspiration,
      next_step: interview.next_step,
      other: interview.other,
    },
  });

  const update = trpc.updateInterview.useMutation({
    onSuccess: () => {
      utils.getInterview.invalidate(interview.id);
      utils.listInterviews.invalidate();
    },
  });
  const summarize = trpc.summarizeInterview.useMutation({
    onSuccess: (result) => {
      for (const key of SUMMARY_KEYS) {
        // skip what was typed while waiting
        if (!getValues(key)) setValue(key, result[key]);
      }
    },
  });
  const remove = trpc.deleteInterview.useMutation({
    onSuccess: async () => {
      await utils.listInterviews.invalidate();
      router.push('/interviews');
    },
  });

  const error = update.error ?? remove.error;
  const said = interview.messages.some((m) => m.sender === 'user');

  return (
    <Box
      component="form"
      onSubmit={handleSubmit((values) => update.mutate({ id: interview.id, ...values }))}
      sx={{ mt: 2 }}
    >
      <Button
        variant="outlined"
        disabled={!said || summarize.isPending}
        onClick={() => summarize.mutate({ id: interview.id, current: getValues() })}
      >
        {summarize.isPending ? '整理しています…' : '会話から空の項目を埋める'}
      </Button>
      {summarize.error && (
        <Alert severity="error" sx={{ mt: 1 }}>
          {errorText(summarize.error)}
        </Alert>
      )}

      <Box sx={{ display: 'flex', gap: 2, mt: 2, flexWrap: 'wrap' }}>
        <TextField label="会社名" required sx={{ flexGrow: 1 }} {...register('company')} />
        <TextField
          label="日付"
          type="date"
          required
          slotProps={{ inputLabel: { shrink: true } }}
          {...register('date')}
        />
      </Box>
      <TextField
        label="メモ"
        multiline
        minRows={2}
        fullWidth
        margin="normal"
        {...register('notes')}
      />
      {TEXT_FIELDS.map(([name, label]) => (
        <Controller
          key={name}
          name={name}
          control={control}
          render={({ field }) => (
            <TextField {...field} label={label} multiline minRows={3} fullWidth margin="normal" />
          )}
        />
      ))}
      {CHOICE_FIELDS.map(([name, label, choices]) => (
        <Controller
          key={name}
          name={name}
          control={control}
          render={({ field }) => (
            <TextField {...field} select label={label} fullWidth margin="normal">
              <MenuItem value="">未設定</MenuItem>
              {choices.map((choice) => (
                <MenuItem key={choice} value={choice}>
                  {choice}
                </MenuItem>
              ))}
            </TextField>
          )}
        />
      ))}
      <Controller
        name="other"
        control={control}
        render={({ field }) => (
          <TextField {...field} label="その他" multiline minRows={2} fullWidth margin="normal" />
        )}
      />

      {error && <Alert severity="error">{errorText(error)}</Alert>}
      {update.isSuccess && <Alert severity="success">保存しました。</Alert>}

      <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 2, mb: 4 }}>
        <Button type="submit" variant="contained" disabled={update.isPending}>
          保存
        </Button>
        <Button color="error" onClick={() => setConfirmDelete(true)}>
          削除
        </Button>
      </Box>

      <Dialog open={confirmDelete} onClose={() => setConfirmDelete(false)}>
        <DialogTitle>この面談と会話を削除しますか？</DialogTitle>
        <DialogActions>
          <Button onClick={() => setConfirmDelete(false)}>キャンセル</Button>
          <Button
            color="error"
            disabled={remove.isPending}
            onClick={() => remove.mutate({ id: interview.id })}
          >
            削除する
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
