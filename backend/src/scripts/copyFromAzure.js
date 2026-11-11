/**
 * One-off: copies every row from the old Azure SQL database into the Postgres one,
 * keeping ids so existing session tokens and references stay valid.
 *
 *   AZURE_DATABASE_URL="sqlserver://...;database=...;user=...;password=..." npm run copy-from-azure
 *
 * DATABASE_URL must point at the new database, with the schema already pushed. It
 * refuses to run against a database that has any users, so it can't double-copy.
 */
import sql from 'mssql';
import { Prisma } from '@prisma/client';
import { SIMULATOR_START_DATE } from '../config/simulator.js';

// The shared config insists on a JWT secret, which copying data never uses.
process.env.JWT_SECRET ||= 'not-used-by-copy-from-azure-but-required-by-config';
const { prisma } = await import('../utils/database.js');

const BATCH_SIZE = 5000;
// Parents before children, so foreign keys are satisfied as rows arrive.
const TABLES = [
  { name: 'Stock', model: prisma.stock },
  { name: 'PriceHistory', model: prisma.priceHistory, convert: (row) => ({ ...row, volume: BigInt(row.volume) }) },
  { name: 'User', model: prisma.user },
  { name: 'Holding', model: prisma.holding },
  { name: 'Transaction', model: prisma.transaction },
  { name: 'Watchlist', model: prisma.watchlist },
];

/** Reads Prisma's `sqlserver://host:port;key=value;...` format, where values may be wrapped in {braces}. */
function parseSqlServerUrl(url) {
  const [hostPart, ...pairs] = url.replace(/^sqlserver:\/\//, '').split(';');
  const [server, port = '1433'] = hostPart.split(':');
  const options = Object.fromEntries(
    pairs.filter(Boolean).map((pair) => {
      const [key, ...value] = pair.split('=');
      return [key.trim().toLowerCase(), value.join('=').replace(/^\{(.*)\}$/, '$1')];
    })
  );
  return {
    server,
    port: Number(port),
    database: options.database,
    user: options.user ?? options.username,
    password: options.password,
    options: { encrypt: options.encrypt !== 'false', trustServerCertificate: options.trustservercertificate === 'true' },
  };
}

async function copyTable(source, { name, model, convert = (row) => row }) {
  // Only the columns both schemas have. Azure still holds dropped ones, such as Stock's old price
  // snapshot, and lacks newer ones, such as User.tradesExecuted, which keep their defaults.
  const sourceColumns = await source
    .request()
    .input('table', sql.NVarChar, name)
    .query('SELECT COLUMN_NAME AS name FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = @table');
  const inSource = new Set(sourceColumns.recordset.map((column) => column.name));
  const columns = Object.values(Prisma[`${name}ScalarFieldEnum`])
    .filter((column) => inSource.has(column))
    .map((column) => `[${column}]`)
    .join(', ');
  let copied = 0;
  let lastId = 0;
  for (;;) {
    // Resumes after the last id rather than using OFFSET, which re-scans every earlier row per batch.
    const { recordset } = await source
      .request()
      .input('lastId', sql.Int, lastId)
      .input('limit', sql.Int, BATCH_SIZE)
      .query(`SELECT TOP (@limit) ${columns} FROM [dbo].[${name}] WHERE [id] > @lastId ORDER BY [id]`);
    if (recordset.length === 0) return copied;

    await model.createMany({ data: recordset.map(convert) });
    copied += recordset.length;
    lastId = recordset.at(-1).id;
    process.stdout.write(`\r${name}: ${copied} rows`);
  }
}

async function run() {
  if (!process.env.AZURE_DATABASE_URL) throw new Error('Set AZURE_DATABASE_URL to the old database.');
  if ((await prisma.user.count()) > 0) throw new Error('The target database already has users. Refusing to copy.');

  const source = await sql.connect(parseSqlServerUrl(process.env.AZURE_DATABASE_URL));
  try {
    for (const table of TABLES) {
      const copied = await copyTable(source, table);
      const [{ count }] = (await source.request().query(`SELECT COUNT(*) AS count FROM [dbo].[${table.name}]`)).recordset;
      console.log(`\r${table.name}: copied ${copied} of ${count} rows`);
      if (copied !== count) throw new Error(`${table.name} copied ${copied} rows but the source has ${count}`);

      // Explicit ids don't advance Postgres sequences, so new rows would collide without this.
      await prisma.$executeRawUnsafe(
        `SELECT setval(pg_get_serial_sequence('"${table.name}"', 'id'), COALESCE(MAX(id), 0) + 1, false) FROM "${table.name}"`
      );
    }
    // Azure kept no per-account counters, so the public totals start where its formulas left them:
    // trades from the ledger, days measured from the first selectable date.
    await prisma.$executeRaw`
      UPDATE "User" SET
        "tradesExecuted" = (SELECT COUNT(*) FROM "Transaction" WHERE "Transaction"."userId" = "User"."id"),
        "daysSimulated" = GREATEST("simDate" - ${SIMULATOR_START_DATE}::date, 0)`;
    console.log('Done. Every table matches the source.');
  } finally {
    await source.close();
  }
}

run()
  .catch((error) => {
    console.error('\nCopy failed:', error.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
