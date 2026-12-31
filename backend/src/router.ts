import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { publicProcedure, router } from './trpc';

const notFound = () => new TRPCError({ code: 'NOT_FOUND' });
const textInput = z.object({ text: z.string().trim().min(1) });

export const appRouter = router({
  hello: publicProcedure.query(() => {
    return { message: 'Hello from tRPC!' };
  }),

  // Schedule API
  getSchedules: publicProcedure.query(async ({ ctx }) => {
    return ctx.db.schedule.findMany({ include: { feedback: true } });
  }),
  getScheduleById: publicProcedure.input(z.number().int()).query(async ({ ctx, input }) => {
    const schedule = await ctx.db.schedule.findUnique({
      where: { id: input },
      include: { feedback: true },
    });
    if (!schedule) throw notFound();
    return schedule;
  }),
  getSchedulesByDate: publicProcedure.input(z.iso.date()).query(async ({ ctx, input }) => {
    const start = new Date(`${input}T00:00:00Z`);
    const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
    return ctx.db.schedule.findMany({
      where: { date: { gte: start, lt: end } },
      include: { feedback: true },
    });
  }),
  createSchedule: publicProcedure
    .input(
      z.object({
        title: z.string(),
        date: z.string(),
        description: z.string().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const newSchedule = await ctx.db.schedule.create({
        data: {
          title: input.title,
          date: new Date(input.date),
          description: input.description,
        },
      });
      return newSchedule;
    }),
  updateSchedule: publicProcedure
    .input(
      z.object({
        id: z.number(),
        title: z.string().optional(),
        date: z.string().optional(),
        description: z.string().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const updatedSchedule = await ctx.db.schedule.update({
        where: { id: input.id },
        data: {
          title: input.title,
          date: input.date ? new Date(input.date) : undefined,
          description: input.description,
        },
      });
      return updatedSchedule;
    }),
  deleteSchedule: publicProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db.schedule.delete({
        where: { id: input.id },
      });
      return { message: 'Schedule deleted' };
    }),

  // Feedback API
  getFeedbacks: publicProcedure.query(async ({ ctx }) => {
    return ctx.db.feedback.findMany({ include: { schedule: true } });
  }),
  getFeedbackById: publicProcedure.input(z.number().int()).query(async ({ ctx, input }) => {
    const feedback = await ctx.db.feedback.findUnique({
      where: { id: input },
      include: { schedule: true },
    });
    if (!feedback) throw notFound();
    return feedback;
  }),
  createFeedback: publicProcedure
    .input(
      z.object({
        impression: z.string().optional(),
        attraction: z.string().optional(),
        concern: z.string().optional(),
        aspiration: z.string().optional(),
        next_step: z.string().optional(),
        other: z.string().optional(),
        scheduleId: z.number(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const newFeedback = await ctx.db.feedback.create({
        data: {
          impression: input.impression,
          attraction: input.attraction,
          concern: input.concern,
          aspiration: input.aspiration,
          next_step: input.next_step,
          other: input.other,
          scheduleId: input.scheduleId,
        },
      });
      return newFeedback;
    }),
  updateFeedback: publicProcedure
    .input(
      z.object({
        id: z.number(),
        impression: z.string().optional(),
        attraction: z.string().optional(),
        concern: z.string().optional(),
        aspiration: z.string().optional(),
        next_step: z.string().optional(),
        other: z.string().optional(),
        scheduleId: z.number().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const updatedFeedback = await ctx.db.feedback.update({
        where: { id: input.id },
        data: {
          impression: input.impression,
          attraction: input.attraction,
          concern: input.concern,
          aspiration: input.aspiration,
          next_step: input.next_step,
          other: input.other,
          scheduleId: input.scheduleId,
        },
      });
      return updatedFeedback;
    }),
  deleteFeedback: publicProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db.feedback.delete({
        where: { id: input.id },
      });
      return { message: 'Feedback deleted' };
    }),

  // LLM API
  chat: publicProcedure
    .input(
      z.object({
        messages: z.array(z.object({ sender: z.enum(['user', 'llm']), text: z.string() })).min(1),
      }),
    )
    .mutation(({ ctx, input }) => ctx.llm.chat(input.messages)),
  analyzeChat: publicProcedure.input(textInput).mutation(async ({ ctx, input }) => {
    const { reply: rephrased } = await ctx.llm.rephrase(input.text);
    const { reply: questions } = await ctx.llm.deepDive(rephrased);
    return { reply: `こんな感じですね、${rephrased}。\n\n${questions}` };
  }),
  classifyFeedback: publicProcedure
    .input(textInput)
    .mutation(({ ctx, input }) => ctx.llm.classify(input.text)),
});

export type AppRouter = typeof appRouter;
