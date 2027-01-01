import postgres from '@prisma/orm-postgres/runtime';
import { contractFromJson } from '@prisma/orm-postgres/static';
import type { Contract } from './prisma/contract.js';
import contractJson from './prisma/contract.json' with { type: 'json' };

const contract = contractFromJson<Contract>(contractJson);

export function createDb(url: string | undefined) {
  // Migrations are applied by Prisma 7, which does not record the signature Prisma 8 looks for, so
  // the check could only ever warn. `verify` checks that the contract matches schema.prisma.
  const client = postgres({ contract, url: url ?? '', verifyContractSignature: false });
  return { db: client.orm.public, close: () => client.close() };
}

export type Db = ReturnType<typeof createDb>['db'];
