import { defineConfig } from '@prisma/prisma7/config';

// Migrations stay on Prisma 7 (`prisma7 migrate ...`). Queries use Prisma 8 (prisma.config.ts).
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url: process.env.DATABASE_URL ?? '' },
});
