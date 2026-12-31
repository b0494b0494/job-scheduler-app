import {
  defineConfig as ormConfig,
  postgres15,
  postgresDriver,
  prisma7Schema,
} from '@prisma/orm-postgres/config';
import { definePrismaConfig } from 'prisma/config';

export default definePrismaConfig({
  orm: ormConfig({
    contract: prisma7Schema('prisma/schema.prisma', {
      requiredCapabilities: [...postgres15, ...postgresDriver],
    }),
    output: 'src/prisma',
    db: { connection: process.env.DATABASE_URL ?? '' },
  }),
});
