import * as trpcExpress from '@trpc/server/adapters/express';
import cors from 'cors';
import express from 'express';
import { checkKey } from './check-key.js';
import { createCipher, loadKey } from './crypto.js';
import { createDb } from './db.js';
import { createLlmClient } from './llm.js';
import { appRouter } from './router.js';

const app = express();
const apiEndpoint = '/trpc';
// throws without a valid key, so nothing is ever saved as plain text
const cipher = createCipher(loadKey(process.env.ENCRYPTION_KEY_FILE));
const { db } = createDb(process.env.DATABASE_URL);
const llm = createLlmClient();
// a valid but different key must not start either
await checkKey(db, cipher);

app.use(express.json());

// CORSミドルウェアをtRPCエンドポイントのパスに限定して適用
app.use(
  apiEndpoint,
  cors({
    origin: 'http://localhost:3000', // フロントエンドのオリジンを明示的に許可
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'], // 許可するHTTPメソッド
    credentials: true, // クッキーなどの資格情報を許可する場合
  }),
  trpcExpress.createExpressMiddleware({
    router: appRouter,
    createContext: () => ({ db, llm, cipher }),
  }),
);

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
  console.log(`tRPC endpoint: http://localhost:${PORT}${apiEndpoint}`);
});
