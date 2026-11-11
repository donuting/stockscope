-- CreateEnum
CREATE TYPE "TradeSide" AS ENUM ('BUY', 'SELL');

-- DropIndex
DROP INDEX "PriceHistory_ticker_idx";

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "daysSimulated" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "tradesExecuted" INTEGER NOT NULL DEFAULT 0,
ALTER COLUMN "cashBalance" SET DATA TYPE DECIMAL(14,2);

-- Carries the public stats over: trades from the ledger, and days counted as they
-- were before this migration, from the first selectable date.
UPDATE "User" SET
  "tradesExecuted" = (SELECT COUNT(*) FROM "Transaction" WHERE "Transaction"."userId" = "User"."id"),
  "daysSimulated" = GREATEST("simDate" - DATE '2015-01-02', 0);

-- AlterTable
-- "side" is cast in place. Prisma generates DROP COLUMN + ADD COLUMN here, which would
-- fail on a table with rows and lose every trade's side.
ALTER TABLE "Transaction" ADD COLUMN     "simDate" DATE,
ALTER COLUMN "side" SET DATA TYPE "TradeSide" USING "side"::"TradeSide",
ALTER COLUMN "total" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "realizedPnl" SET DATA TYPE DECIMAL(14,2);

-- CreateIndex
CREATE INDEX "Transaction_userId_idx" ON "Transaction"("userId");
