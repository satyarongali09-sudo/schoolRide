import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const migrationsDir = path.resolve(__dirname, '../../supabase/migrations');

/**
 * Creates an in-memory PostgreSQL 16 instance with all migrations applied.
 */
export async function createTestDatabase() {
  const db = new PGlite();

  // Read and apply migration files in alphabetical order
  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  for (const file of files) {
    const filePath = path.join(migrationsDir, file);
    const sql = fs.readFileSync(filePath, 'utf-8');
    await db.exec(sql);
  }

  return db;
}

/**
 * Sets the mock authenticated user for RLS testing
 */
export async function setAuthenticatedUser(db, userId) {
  if (userId) {
    await db.exec(`SET "request.jwt.claim.sub" = '${userId}';`);
  } else {
    await db.exec(`SET "request.jwt.claim.sub" = '';`);
  }
}
