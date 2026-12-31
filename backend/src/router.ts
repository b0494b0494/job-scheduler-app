import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import type { Db } from './db.js';
import { timed } from './timing.js';
import { publicProcedure, router } from './trpc.js';

const notFound = () => new TRPCError({ code: 'NOT_FOUND' });

// N_CTX of the model server is 4096 tokens, so only the newest part of a conversation is sent
const HISTORY_LIMIT = 3000;

const ASPIRATIONS = ['高め', '普通', '低め', ''] as const;
const NEXT_STEPS = ['次に進めたい', '保留', '辞退', ''] as const;

const id = z.number().int();
const company = z.string().trim().min(1);
const feedbackFields = {
  impression: z.string().optional(),
  attraction: z.string().optional(),
  concern: z.string().optional(),
  aspiration: z.enum(ASPIRATIONS).optional(),
  next_step: z.enum(NEXT_STEPS).optional(),
  other: z.string().optional(),
};

type InterviewRow = {
  id: number;
  company: string;
  date: string;
  notes: string | null;
  impression: string | null;
  attraction: string | null;
  concern: string | null;
  aspiration: string | null;
  next_step: string | null;
  other: string | null;
};

const choice = <T extends string>(choices: readonly T[], value: string | null | undefined) =>
  choices.find((c) => c === value) ?? ('' as const);

function toView(row: InterviewRow) {
  return {
    id: row.id,
    company: row.company,
    date: row.date,
    notes: row.notes ?? '',
    impression: row.impression ?? '',
    attraction: row.attraction ?? '',
    concern: row.concern ?? '',
    aspiration: choice(ASPIRATIONS, row.aspiration),
    next_step: choice(NEXT_STEPS, row.next_step),
    other: row.other ?? '',
  };
}

/** The newest messages within the limit, oldest first. The latest one is always kept. */
function newest<T extends { text: string }>(messages: T[]): T[] {
  let start = messages.length;
  let length = 0;
  while (start > 0) {
    length += messages[start - 1]?.text.length ?? 0;
    if (length > HISTORY_LIMIT && start < messages.length) break;
    start -= 1;
  }
  return messages.slice(start);
}

// Writes return null when no row matched. That has always been an error to the client.
function written<T>(row: T | null): T {
  if (row === null) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'No such row' });
  return row;
}

const findWithMessages = (db: Db, interviewId: number) =>
  db.Interview.include('messages', (messages) => messages.orderBy((m) => m.id.asc())).first({
    id: interviewId,
  });

export const appRouter = router({
  listInterviews: publicProcedure.query(async ({ ctx }) => {
    const rows = await ctx.db.Interview.orderBy([(i) => i.date.desc(), (i) => i.id.desc()]).all();
    return rows.map(toView);
  }),
  getInterview: publicProcedure.input(id).query(async ({ ctx, input }) => {
    const row = await findWithMessages(ctx.db, input);
    if (!row) throw notFound();
    return {
      ...toView(row),
      messages: row.messages.map((m) => ({ id: m.id, sender: m.sender, text: m.text })),
    };
  }),
  createInterview: publicProcedure
    .input(z.object({ company, date: z.iso.date() }))
    .mutation(async ({ ctx, input }) => {
      const row = await ctx.db.Interview.create({ company: input.company, date: input.date });
      return toView(row);
    }),
  updateInterview: publicProcedure
    .input(
      z.object({
        id,
        company: company.optional(),
        date: z.iso.date().optional(),
        notes: z.string().optional(),
        ...feedbackFields,
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { id: interviewId, ...fields } = input;
      const row = await ctx.db.Interview.where({ id: interviewId }).updateFirst(fields);
      return toView(written(row));
    }),
  // mutations take an object: express.json() rejects a bare number as the body
  deleteInterview: publicProcedure.input(z.object({ id })).mutation(async ({ ctx, input }) => {
    // messages are removed by the cascade in the schema
    written(await ctx.db.Interview.where({ id: input.id }).deleteFirst());
    return { id: input.id };
  }),

  // LLM API
  sendMessage: publicProcedure
    .input(
      z.object({
        id,
        mode: z.enum(['chat', 'analyze']).default('chat'),
        text: z.string().trim().min(1),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const interview = await timed('db read', () => findWithMessages(ctx.db, input.id));
      if (!interview) throw notFound();

      // saved before the LLM call, so the user's words survive a failure
      await timed('db save user', () =>
        ctx.db.Message.create({ interviewId: input.id, sender: 'user', text: input.text }),
      );

      let reply: string;
      if (input.mode === 'analyze') {
        const { reply: rephrased } = await ctx.llm.rephrase(input.text);
        const { reply: questions } = await ctx.llm.deepDive(rephrased);
        // the model usually ends its sentence itself
        const end = /[。.!?！？]$/.test(rephrased) ? '' : '。';
        reply = `こんな感じですね、${rephrased}${end}\n\n${questions}`;
      } else {
        const history = [...interview.messages, { sender: 'user' as const, text: input.text }];
        const response = await ctx.llm.chat(
          newest(history).map((m) => ({ sender: m.sender, text: m.text })),
        );
        reply = response.reply;
      }

      await timed('db save reply', () =>
        ctx.db.Message.create({ interviewId: input.id, sender: 'llm', text: reply }),
      );
      return { reply };
    }),
  summarizeInterview: publicProcedure
    .input(z.object({ id, current: z.object(feedbackFields).default({}) }))
    .mutation(async ({ ctx, input }) => {
      const interview = await findWithMessages(ctx.db, input.id);
      if (!interview) throw notFound();

      const said = newest(interview.messages.filter((m) => m.sender === 'user'));
      if (said.length === 0) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: '先に話した内容が必要です。' });
      }
      const classified = await ctx.llm.classify(said.map((m) => m.text).join('\n'));

      const saved = toView(interview);
      const current = input.current;
      // only empty fields are filled; nothing is saved here
      return {
        impression: (current.impression ?? saved.impression) || classified.impression,
        attraction: (current.attraction ?? saved.attraction) || classified.attraction,
        concern: (current.concern ?? saved.concern) || classified.concern,
        aspiration:
          (current.aspiration ?? saved.aspiration) || choice(ASPIRATIONS, classified.aspiration),
        next_step:
          (current.next_step ?? saved.next_step) || choice(NEXT_STEPS, classified.next_step),
        other: (current.other ?? saved.other) || classified.other,
      };
    }),
});

export type AppRouter = typeof appRouter;
