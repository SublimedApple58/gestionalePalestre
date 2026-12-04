-- Stato del permanente Tuya per member (solo aggiunte: nessun dato esistente cambia).
-- null = member precedente al tracciamento.
CREATE TYPE "TuyaPermanentStatus" AS ENUM ('PENDING', 'SENT', 'CONFIRMED', 'FAILED');

ALTER TABLE "User"
  ADD COLUMN "tuyaPermanentStatus" "TuyaPermanentStatus",
  ADD COLUMN "tuyaPinWrittenAt" TIMESTAMP(3),
  ADD COLUMN "tuyaPermanentSentAt" TIMESTAMP(3),
  ADD COLUMN "tuyaPermanentAttempts" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "tuyaPermanentLastError" TEXT;

CREATE INDEX "User_tuyaPermanentStatus_idx" ON "User"("tuyaPermanentStatus");
