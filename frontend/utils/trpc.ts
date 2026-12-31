import { createTRPCReact } from '@trpc/react-query';
import type { inferRouterOutputs } from '@trpc/server';
import type { AppRouter } from '../../backend/src/router';

export const trpc = createTRPCReact<AppRouter>();

export type RouterOutputs = inferRouterOutputs<AppRouter>;
export type Schedule = RouterOutputs['getSchedules'][number];
export type ScheduleSummary = Pick<Schedule, 'id' | 'title' | 'date' | 'description'>;
