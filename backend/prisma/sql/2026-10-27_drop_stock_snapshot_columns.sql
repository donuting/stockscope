-- Drops the unused latest-day snapshot columns from Stock.
--
-- Every price the API serves is read from PriceHistory as of a requested
-- date; Stock.price/high/low/volume/delta were written by the backfill and
-- the admin endpoint and never read by anything. Matches the Stock model in
-- prisma/schema.prisma as of the same date.
--
-- Apply ONE of these ways (both do the same thing):
--
--   1. From backend/, with DATABASE_URL pointing at the target database:
--        npx prisma db push --accept-data-loss
--      (Prisma flags the drop as data loss because the columns hold values;
--      those values are unused, so accepting is safe.)
--
--   2. Run this file directly against the database (Azure Data Studio,
--      sqlcmd, the Azure portal query editor).
--
-- Deploy the updated backend code BEFORE or together with this change, not
-- after: the old backfill script and admin endpoint write these columns and
-- would fail against a table that no longer has them. The new code never
-- touches them, so it runs fine against both the old and the new table.
--
-- None of the five columns has a default constraint, an index, or a foreign
-- key, so a plain DROP COLUMN is all that's needed.

BEGIN TRY

BEGIN TRAN;

ALTER TABLE [dbo].[Stock] DROP COLUMN [delta],
[high],
[low],
[price],
[volume];

COMMIT TRAN;

END TRY
BEGIN CATCH

IF @@TRANCOUNT > 0
BEGIN
    ROLLBACK TRAN;
END;
THROW

END CATCH
