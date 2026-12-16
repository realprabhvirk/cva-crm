import { db } from './db';

// Backs Supabase's auth session persistence with IndexedDB (via Dexie) instead
// of the default localStorage, so a cached session is reliably readable offline.
export const dexieAuthStorage = {
  async getItem(key) {
    const row = await db.kv.get(key);
    return row ? row.value : null;
  },
  async setItem(key, value) {
    await db.kv.put({ key, value });
  },
  async removeItem(key) {
    await db.kv.delete(key);
  },
};
