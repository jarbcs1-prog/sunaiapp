-- Let a challenge attach to a call as well as to a fact.
--
-- The common order is: place a call, ask the challenge, learn the answer, and only
-- then decide whether anything is worth writing to the record. Requiring factId
-- would mean the attempt could not be recorded until after the fact it settles,
-- which inverts the sequence and loses attempts that conclude "nothing to write".

-- AlterTable
ALTER TABLE "contactChallenge" ALTER COLUMN "factId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "contactChallenge"
  ADD COLUMN IF NOT EXISTS "callId" TEXT,
  ADD COLUMN IF NOT EXISTS "verifyResult" "VerificationResult";

-- CreateIndex
CREATE INDEX IF NOT EXISTS "contactChallenge_callId_idx" ON "contactChallenge" ("callId");

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "contactChallenge"
    ADD CONSTRAINT "contactChallenge_callId_fkey"
    FOREIGN KEY ("callId") REFERENCES "call" ("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
