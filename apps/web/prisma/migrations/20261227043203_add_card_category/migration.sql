/*
  Warnings:

  - Added the required column `occurredLocalDate` to the `CardMovement` table without a default value. This is not possible if the table is not empty.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_CardMovement" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "cardId" TEXT NOT NULL,
    "categoryId" TEXT,
    "transactionId" TEXT,
    "type" TEXT NOT NULL,
    "amount" DECIMAL NOT NULL,
    "occurredAt" TEXT NOT NULL,
    "occurredLocalDate" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CardMovement_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CardMovement_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "CreditCard" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CardMovement_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "CardMovement_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "Transaction" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_CardMovement" ("amount", "cardId", "createdAt", "description", "id", "occurredAt", "transactionId", "type", "userId") SELECT "amount", "cardId", "createdAt", "description", "id", "occurredAt", "transactionId", "type", "userId" FROM "CardMovement";
DROP TABLE "CardMovement";
ALTER TABLE "new_CardMovement" RENAME TO "CardMovement";
CREATE INDEX "CardMovement_userId_cardId_occurredAt_idx" ON "CardMovement"("userId", "cardId", "occurredAt");
CREATE INDEX "CardMovement_userId_occurredLocalDate_idx" ON "CardMovement"("userId", "occurredLocalDate");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
