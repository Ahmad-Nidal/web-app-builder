// SQLite storage for collection entries. Used by the builder (one database per
// project) and copied unchanged into every exported app.
// MVP simplification: all entries live in one table, with field values stored as JSON.
import Database from "better-sqlite3";
import { randomUUID } from "node:crypto";
import type { Entry } from "@/lib/core/schema";

export type Db = Database.Database;

export function openDb(file: string): Db {
  const db = new Database(file);
  db.pragma("journal_mode = WAL");
  db.exec(`
    CREATE TABLE IF NOT EXISTS entries (
      id TEXT PRIMARY KEY,
      collection_id TEXT NOT NULL,
      data TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS entries_collection ON entries(collection_id, created_at);
  `);
  return db;
}

interface Row {
  id: string;
  collection_id: string;
  data: string;
  created_at: string;
  updated_at: string;
}

function toEntry(row: Row): Entry {
  return {
    id: row.id,
    collectionId: row.collection_id,
    data: JSON.parse(row.data),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function listEntries(db: Db, collectionId: string, limit = 500): Entry[] {
  const rows = db
    .prepare("SELECT * FROM entries WHERE collection_id = ? ORDER BY created_at DESC LIMIT ?")
    .all(collectionId, limit) as Row[];
  return rows.map(toEntry);
}

export function getEntry(db: Db, collectionId: string, id: string): Entry | null {
  const row = db.prepare("SELECT * FROM entries WHERE collection_id = ? AND id = ?").get(collectionId, id) as Row | undefined;
  return row ? toEntry(row) : null;
}

export function createEntry(db: Db, collectionId: string, data: Record<string, unknown>): Entry {
  const now = new Date().toISOString();
  const id = randomUUID().slice(0, 8);
  db.prepare("INSERT INTO entries (id, collection_id, data, created_at, updated_at) VALUES (?, ?, ?, ?, ?)").run(
    id,
    collectionId,
    JSON.stringify(data),
    now,
    now,
  );
  return { id, collectionId, data, createdAt: now, updatedAt: now };
}

export function updateEntry(db: Db, collectionId: string, id: string, data: Record<string, unknown>): Entry | null {
  const now = new Date().toISOString();
  const result = db
    .prepare("UPDATE entries SET data = ?, updated_at = ? WHERE collection_id = ? AND id = ?")
    .run(JSON.stringify(data), now, collectionId, id);
  return result.changes ? getEntry(db, collectionId, id) : null;
}

export function deleteEntry(db: Db, collectionId: string, id: string): boolean {
  return db.prepare("DELETE FROM entries WHERE collection_id = ? AND id = ?").run(collectionId, id).changes > 0;
}
