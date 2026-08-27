/*
  Warnings:

  - You are about to drop the column `frequencyMonths` on the `RecurringRule` table. All the data in the column will be lost.
  - You are about to drop the column `lastAccrualMonth` on the `RecurringRule` table. All the data in the column will be lost.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_RecurringRule" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "direction" TEXT NOT NULL,
    "amount" REAL NOT NULL,
    "accrualAmount" REAL NOT NULL,
    "frequencyUnit" TEXT NOT NULL DEFAULT 'MONTH',
    "frequencyCount" INTEGER NOT NULL DEFAULT 1,
    "nextDueDate" DATETIME NOT NULL,
    "lastAccrualPeriod" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isCustodial" BOOLEAN NOT NULL DEFAULT false,
    "notifyEnabled" BOOLEAN NOT NULL DEFAULT false,
    "notifyDaysBefore" INTEGER NOT NULL DEFAULT 0,
    "lastNotifiedDate" TEXT,
    "categoryId" TEXT,
    "sourceAccountId" TEXT NOT NULL,
    "destinationAccountId" TEXT,
    "envelopeId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "RecurringRule_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "RecurringRule_sourceAccountId_fkey" FOREIGN KEY ("sourceAccountId") REFERENCES "Account" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "RecurringRule_destinationAccountId_fkey" FOREIGN KEY ("destinationAccountId") REFERENCES "Account" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "RecurringRule_envelopeId_fkey" FOREIGN KEY ("envelopeId") REFERENCES "Envelope" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_RecurringRule" ("accrualAmount", "amount", "categoryId", "createdAt", "destinationAccountId", "direction", "envelopeId", "id", "isActive", "isCustodial", "name", "nextDueDate", "sourceAccountId") SELECT "accrualAmount", "amount", "categoryId", "createdAt", "destinationAccountId", "direction", "envelopeId", "id", "isActive", "isCustodial", "name", "nextDueDate", "sourceAccountId" FROM "RecurringRule";
DROP TABLE "RecurringRule";
ALTER TABLE "new_RecurringRule" RENAME TO "RecurringRule";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
