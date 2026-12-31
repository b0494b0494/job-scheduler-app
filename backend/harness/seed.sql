INSERT INTO "Interview" (id, company, date, "updatedAt") VALUES (1000, 'legacy', '2026-03-01', '2026-03-01 00:00:00');
INSERT INTO "Message" (id, "interviewId", sender, text) VALUES
  (1000, 1000, 'llm', 'どうでした？'),
  (1001, 1000, 'user', '迷う');
