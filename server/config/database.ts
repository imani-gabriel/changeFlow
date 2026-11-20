import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';

const DB_DIR = path.resolve(process.cwd(), 'database');
const DB_PATH = path.join(DB_DIR, 'bureau_change.sqlite');
const SCHEMA_PATH = path.join(DB_DIR, 'schema.sql');
const SEED_PATH = path.join(DB_DIR, 'seed.sql');

if (!fs.existsSync(DB_DIR)) {
  fs.mkdirSync(DB_DIR, { recursive: true });
}

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initializeDatabase(): void {
  const schemaSql = fs.readFileSync(SCHEMA_PATH, 'utf-8');
  db.exec(schemaSql);

  const row = db.prepare('SELECT COUNT(*) AS count FROM DEVISE').get() as { count: number };
  if (row.count === 0 && fs.existsSync(SEED_PATH)) {
    const seedSql = fs.readFileSync(SEED_PATH, 'utf-8');
    db.exec(seedSql);
  }
}

export default db;
