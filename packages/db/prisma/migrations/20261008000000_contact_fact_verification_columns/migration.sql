-- Record how a contact claim was confirmed, separately from how its value was obtained.
--
-- ContactFact.method already answers "where did this value come from" as free text.
-- These columns answer a different question: "did anyone try to confirm it, how, and
-- what happened". They are nullable and unbackfilled because contactFact holds no
-- rows yet, and keeping method as text preserves a comparison point between the two
-- axes rather than collapsing them.

-- AlterEnum
DO $$ BEGIN
  CREATE TYPE "VerificationMethod" AS ENUM ('CALL', 'EMAIL', 'ADDRESS_OSINT', 'DIRECTORY', 'NONE');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- AlterEnum
DO $$ BEGIN
  CREATE TYPE "VerificationResult" AS ENUM ('CONFIRMED', 'UNRELATED', 'INVALID', 'NO_ANSWER', 'REFUSED', 'UNPROVEN');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- AlterTable
ALTER TABLE "contactFact"
  ADD COLUMN "verifyMethod" "VerificationMethod",
  ADD COLUMN "verifyResult" "VerificationResult",
  ADD COLUMN "resolveBy" TEXT;
