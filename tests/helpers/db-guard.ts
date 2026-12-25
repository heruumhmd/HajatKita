/**
 * Security Rule #2: Test Database Safety Guard
 *
 * Prevents accidental execution against production database.
 * Tests immediately exit if DATABASE_URL doesn't contain a permitted marker
 * ('pglite://' non-Vercel, 'test', 'localhost', '127.0.0.1') or if VERCEL=1.
 */
export function assertTestDatabase(): void {
  if (process.env.VERCEL === "1") {
    console.error("FATAL SAFETY VIOLATION: Tests are strictly prohibited on Vercel runtime.");
    process.exit(1);
  }

  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) {
    return;
  }

  const lower = dbUrl.toLowerCase();
  const isSafeDb =
    lower.startsWith("pglite://") ||
    lower.includes("test") ||
    lower.includes("localhost") ||
    lower.includes("127.0.0.1");

  if (!isSafeDb) {
    console.error(
      "FATAL SAFETY GUARD ACTIVATED: DATABASE_URL does not contain an approved test marker ('pglite://', 'test', 'localhost', '127.0.0.1').\n" +
      "Targeting production database is strictly prohibited."
    );
    process.exit(1);
  }
}
