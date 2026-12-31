import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

export function createDb(url: string | undefined) {
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  return { db, close: () => db.$disconnect() };
}
