import { openDB, type IDBPDatabase } from 'idb';
import type { StateStorage } from 'zustand/middleware';

const DB_NAME = 'dev-os';
const STORE_NAME = 'kv';

const memory = new Map<string, string>();
let dbPromise: Promise<IDBPDatabase> | undefined;

function hasIndexedDB(): boolean {
  return typeof indexedDB !== 'undefined';
}

function getDb(): Promise<IDBPDatabase> {
  dbPromise ??= openDB(DB_NAME, 1, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    },
  });
  return dbPromise;
}

function warn(error: unknown): void {
  console.warn('[dev-os] IndexedDB unavailable, falling back to in-memory state:', error);
}

export const idbStorage: StateStorage = {
  async getItem(name) {
    if (!hasIndexedDB()) return memory.get(name) ?? null;
    try {
      const value = await (await getDb()).get(STORE_NAME, name);
      return typeof value === 'string' ? value : (memory.get(name) ?? null);
    } catch (error) {
      warn(error);
      return memory.get(name) ?? null;
    }
  },
  async setItem(name, value) {
    memory.set(name, value);
    if (!hasIndexedDB()) return;
    try {
      await (await getDb()).put(STORE_NAME, value, name);
    } catch (error) {
      warn(error);
    }
  },
  async removeItem(name) {
    memory.delete(name);
    if (!hasIndexedDB()) return;
    try {
      await (await getDb()).delete(STORE_NAME, name);
    } catch (error) {
      warn(error);
    }
  },
};
