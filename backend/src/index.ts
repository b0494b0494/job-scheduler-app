import * as trpcExpress from '@trpc/server/adapters/express';
import cors from 'cors';
import express from 'express';
import { createDb } from './db.js';
import { createLlmClient } from './llm.js';
import { appRouter } from './router.js';

const app = express();
const apiEndpoint = '/trpc';
const { db } = createDb(process.env.DATABASE_URL);
const llm = createLlmClient();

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
    createContext: () => ({ db, llm }),
  }),
);

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
  console.log(`tRPC endpoint: http://localhost:${PORT}${apiEndpoint}`);
});
