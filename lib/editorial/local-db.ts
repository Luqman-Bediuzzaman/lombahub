import "server-only";
import { existsSync, mkdirSync, statSync } from "node:fs";
import path from "node:path";
import type { DatabaseSync } from "node:sqlite";

// One connection per database per Node runtime (including development HMR).
// A single schema initializer owns all local editorial tables.
const runtime = globalThis as typeof globalThis & {
  __jejakarsaEditorialDbV1?: { file: string; connection: DatabaseSync };
};

export function localDatabasePath(): string {
  const original = path.resolve(".jejakarsa-local", "editor.sqlite");
  const dir = process.env.JEJAKARSA_LOCAL_DB_DIR?.trim();
  if (!dir) return original;
  if (!path.isAbsolute(dir)) throw new Error("JEJAKARSA_LOCAL_DB_DIR harus berupa folder absolut.");
  const file = path.join(dir, "editor.sqlite");
  // Never silently start a different, empty database when relocating existing data.
  if (file !== original && (!existsSync(file) || !statSync(file).isFile() || statSync(file).size === 0)) {
    throw new Error("Database lokal tujuan belum tersedia. Salin database secara aman sebelum mengubah JEJAKARSA_LOCAL_DB_DIR.");
  }
  return file;
}

export async function editorialDatabase(): Promise<DatabaseSync> {
  if (process.env.NODE_ENV === "production" || process.env.JEJAKARSA_DB_URL || process.env.JEJAKARSA_DB_KEY) {
    throw new Error("SQLite lokal hanya tersedia tanpa konfigurasi penyimpanan server dalam mode development.");
  }
  const file = localDatabasePath();
  const existing = runtime.__jejakarsaEditorialDbV1;
  if (existing) {
    if (existing.file !== file) throw new Error("Lokasi database lokal berubah. Hentikan dan jalankan ulang server.");
    return existing.connection;
  }
  const { DatabaseSync } = await import("node:sqlite");
  // Concurrent callers may have initialized the connection while the import awaited.
  const concurrent = runtime.__jejakarsaEditorialDbV1;
  if (concurrent) {
    if (concurrent.file !== file) throw new Error("Lokasi database lokal berubah. Jalankan ulang server.");
    return concurrent.connection;
  }
  mkdirSync(path.dirname(file), { recursive: true });
  const conn = new DatabaseSync(file);
  try {
    conn.exec("PRAGMA busy_timeout=4000; PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;");
    conn.exec(`BEGIN IMMEDIATE;
      CREATE TABLE IF NOT EXISTS stories (id TEXT PRIMARY KEY, version INTEGER NOT NULL, data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS media (id TEXT PRIMARY KEY, story_id TEXT NOT NULL REFERENCES stories(id) ON DELETE CASCADE, jpeg TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS state (name TEXT PRIMARY KEY);
      CREATE TRIGGER IF NOT EXISTS remember_publication AFTER UPDATE ON stories
      WHEN json_extract(new.data,'$.live') IS NOT NULL BEGIN
        INSERT OR IGNORE INTO state VALUES('published'); END;
      CREATE TABLE IF NOT EXISTS opportunities (id TEXT PRIMARY KEY, version INTEGER NOT NULL, data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS opportunity_state (name TEXT PRIMARY KEY);
      CREATE TRIGGER IF NOT EXISTS remember_opportunity_publication AFTER UPDATE ON opportunities
      WHEN json_extract(new.data,'$.live') IS NOT NULL BEGIN
        INSERT OR IGNORE INTO opportunity_state VALUES('published'); END;
      CREATE TABLE IF NOT EXISTS field_registry (id INTEGER PRIMARY KEY CHECK(id=1),version INTEGER NOT NULL,data TEXT NOT NULL);
      INSERT OR IGNORE INTO field_registry VALUES(1,1,'{"fields":[],"aliases":[]}');
      COMMIT;`);
    runtime.__jejakarsaEditorialDbV1 = { file, connection: conn };
    return conn;
  } catch (error) {
    // Closing rolls back any unfinished initialization transaction.
    conn.close();
    throw error;
  }
}
