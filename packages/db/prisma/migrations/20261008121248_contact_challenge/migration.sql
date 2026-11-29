-- CreateTable
CREATE TABLE "contactChallenge" (
    "id" TEXT NOT NULL,
    "contactId" TEXT NOT NULL,
    "factId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "answer" TEXT,
    "usable" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "contactChallenge_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "contactChallenge_contactId_idx" ON "contactChallenge"("contactId");

-- CreateIndex
CREATE INDEX "contactChallenge_factId_idx" ON "contactChallenge"("factId");

-- AddForeignKey
ALTER TABLE "contactChallenge" ADD CONSTRAINT "contactChallenge_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "contact" ("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contactChallenge" ADD CONSTRAINT "contactChallenge_factId_fkey" FOREIGN KEY ("factId") REFERENCES "contactFact" ("id") ON DELETE CASCADE ON UPDATE CASCADE;
