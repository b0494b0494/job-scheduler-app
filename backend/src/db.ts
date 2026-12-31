import postgres from '@prisma/orm-postgres/runtime';
import { contractFromJson } from '@prisma/orm-postgres/static';
import type { Contract } from './prisma/contract.js';
import contractJson from './prisma/contract.json' with { type: 'json' };

const contract = contractFromJson<Contract>(contractJson);

export function createDb(url: string | undefined) {
  const client = postgres({ contract, url: url ?? '' });
  return { db: client.orm.public, close: () => client.close() };
}

export type Db = ReturnType<typeof createDb>['db'];
