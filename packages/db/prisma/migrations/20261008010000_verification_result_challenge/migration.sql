-- Replace the first VerificationResult draft.
--
-- The draft used UNRELATED and UNPROVEN, and both were misleading: an UN- prefix
-- reads in English as "done, and the answer is no" (UNLIKELY, UNBEKNOWNST), which
-- made UNRELATED conflate "the person answered and is not Jack" with "we never
-- found out", and made UNPROVEN read as a failed attempt rather than an absent one.
--
-- The column holds no rows, so the old type is dropped and recreated outright.
-- Order matters: contactFact.verifyResult depends on the type, so the column goes
-- first. Dropping the type first fails with 2BP01.
ALTER TABLE "contactFact" DROP COLUMN IF EXISTS "verifyResult";
DROP TYPE IF EXISTS "VerificationResult";

CREATE TYPE "VerificationResult" AS ENUM (
  'MATCH',
  'STALE',
  'MISATTRIBUTED',
  'UNKNOWN',
  'PENDING',
  'NEVER_ATTEMPTED',
  'IN_PROGRESS',
  'NO_CHALLENGE_AVAILABLE'
);

-- Reattach the column against the new type.
ALTER TABLE "contactFact" ADD COLUMN "verifyResult" "VerificationResult";
