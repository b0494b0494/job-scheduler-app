-- Schedule + feedbacks -> Interview. Existing rows are copied before the old tables are dropped.
BEGIN;

CREATE TYPE "public"."Sender" AS ENUM ('user', 'llm');

CREATE TABLE "public"."Interview" (
    "id" SERIAL NOT NULL,
    "company" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "notes" TEXT,
    "impression" TEXT,
    "attraction" TEXT,
    "concern" TEXT,
    "aspiration" TEXT,
    "next_step" TEXT,
    "other" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Interview_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "public"."Message" (
    "id" SERIAL NOT NULL,
    "interviewId" INTEGER NOT NULL,
    "sender" "public"."Sender" NOT NULL,
    "text" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Message_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Message_interviewId_idx" ON "public"."Message"("interviewId");

ALTER TABLE "public"."Message" ADD CONSTRAINT "Message_interviewId_fkey" FOREIGN KEY ("interviewId") REFERENCES "public"."Interview"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Values outside the form's choices are kept as text in "other".
INSERT INTO "public"."Interview" (
    "id", "company", "date", "notes", "impression", "attraction", "concern",
    "aspiration", "next_step", "other", "createdAt", "updatedAt"
)
SELECT
    s."id",
    s."title",
    s."date"::date,
    s."description",
    f."impression",
    f."attraction",
    f."concern",
    CASE WHEN f."aspiration" IN ('高め', '普通', '低め') THEN f."aspiration" END,
    CASE WHEN f."next_step" IN ('次に進めたい', '保留', '辞退') THEN f."next_step" END,
    NULLIF(concat_ws(
        E'\n',
        NULLIF(f."other", ''),
        CASE WHEN f."aspiration" <> '' AND f."aspiration" NOT IN ('高め', '普通', '低め')
            THEN '志望度(旧): ' || f."aspiration" END,
        CASE WHEN f."next_step" <> '' AND f."next_step" NOT IN ('次に進めたい', '保留', '辞退')
            THEN '次のステップ(旧): ' || f."next_step" END
    ), ''),
    COALESCE(f."createdAt", CURRENT_TIMESTAMP),
    COALESCE(f."createdAt", CURRENT_TIMESTAMP)
FROM "public"."Schedule" s
LEFT JOIN "public"."feedbacks" f ON f."scheduleId" = s."id";

SELECT setval(
    pg_get_serial_sequence('"public"."Interview"', 'id'),
    COALESCE(MAX("id"), 0) + 1,
    false
) FROM "public"."Interview";

DROP TABLE "public"."feedbacks";
DROP TABLE "public"."Schedule";

COMMIT;
