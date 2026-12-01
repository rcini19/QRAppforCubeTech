/**
 * Retries a database transaction on transient lock/serialization conflicts
 * (SQLite SQLITE_BUSY / Prisma P2034 / PostgreSQL serialization failure 40001).
 */
export async function withTxRetry<T>(
  fn: () => Promise<T>,
  maxAttempts = 5
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const code = (err as { code?: string })?.code;
      const msg = err instanceof Error ? err.message : String(err);
      const isRetryable =
        code === "P2034" ||
        code === "P2028" ||
        msg.includes("SQLITE_BUSY") ||
        msg.includes("database is locked") ||
        msg.includes("deadlock") ||
        msg.includes("could not serialize");

      if (!isRetryable || attempt === maxAttempts) {
        throw err;
      }

      // Small jittered backoff (25ms–120ms)
      const delay = 25 * attempt + Math.floor(Math.random() * 40);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
  throw lastError;
}
