/** Process entry point: starts the HTTP server and shuts it down cleanly. */
import { config } from './config/env.js';
import { createApp } from './app.js';
import { prisma } from './utils/database.js';

const SHUTDOWN_TIMEOUT_MS = 10_000;

const server = createApp().listen(config.port, () => {
  console.log(`StockScope API listening on http://localhost:${config.port}`);
});

server.on('error', (error) => {
  console.error(error.code === 'EADDRINUSE' ? `Port ${config.port} is already in use.` : error);
  process.exit(1);
});

let shuttingDown = false;

/** Stops accepting connections, lets in-flight requests finish, then closes the DB pool. */
function shutdown(signal, exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`${signal} received, shutting down.`);

  server.close(async () => {
    await prisma.$disconnect().catch((error) => console.error('Database disconnect failed:', error));
    process.exit(exitCode);
  });

  setTimeout(() => {
    console.error('Shutdown timed out, forcing exit.');
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS).unref();
}

// A stray rejection is one failed task and the process can keep serving. After
// an uncaught exception its state is unknown, so let the host start a clean one.
process.on('unhandledRejection', (reason) => console.error('Unhandled rejection:', reason));
process.on('uncaughtException', (error) => {
  console.error('Uncaught exception:', error);
  shutdown('uncaughtException', 1);
});
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
