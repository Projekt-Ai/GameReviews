import { readdirSync, readFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import pool from './db.js';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'migrations');

// Applies each migrations/NNN_*.sql once, in order, each in its own transaction.
// Migrations run BEFORE schema.sql, so on a fresh database the tables don't exist yet.
// Write them defensively: ALTER TABLE IF EXISTS ... ADD COLUMN IF NOT EXISTS ...,
// or guard with an information_schema check the way 001 does.
export default async function migrate() {
  await pool.query(`Create Table if not exists schema_migrations (
    name text Primary Key,
    ran_at timestamptz default now()
  )`);
  const { rows } = await pool.query(`Select name From schema_migrations`);
  const done = new Set(rows.map(r => r.name));
  const files = readdirSync(dir).filter(f => /^\d+_.*\.sql$/.test(f)).sort();

  for (const file of files) {
    if (done.has(file)) continue;
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(readFileSync(path.join(dir, file), 'utf-8'));
      await client.query(`Insert Into schema_migrations (name) Values ($1)`, [file]);
      await client.query('COMMIT');
      console.log(`Migration applied: ${file}`);
    } catch (err) {
      await client.query('ROLLBACK');
      throw new Error(`Migration ${file} failed: ${err.message}`);
    } finally {
      client.release();
    }
  }
}
