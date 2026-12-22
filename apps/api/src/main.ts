import { fileURLToPath } from 'node:url';
import { ConfigError, readConfig } from './config.ts';
import { createLog, describeError } from './log.ts';
import { startServer } from './server.ts';

const log = createLog((line) => process.stdout.write(`${line}\n`));

try {
  const server = await startServer(
    readConfig(process.env),
    log,
    // Beside `dist/` in the repository and in the image.
    fileURLToPath(new URL('../drizzle', import.meta.url)),
  );
  let stopping = false;
  const stop = () => {
    if (!stopping) {
      stopping = true;
      log('info', 'stopping');
      server.close().then(
        () => process.exit(0),
        () => process.exit(1),
      );
    }
  };
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
} catch (error) {
  if (error instanceof ConfigError) {
    process.stderr.write(`${error.message}\n`);
  } else {
    log('error', 'startup', describeError(error));
    // Connection errors carry their cause in the code, e.g. ECONNREFUSED.
    const { code } = error as { code?: unknown };
    process.stderr.write(`The server could not start${code ? ` (${String(code)})` : ''}.\n`);
  }
  process.exit(1);
}
