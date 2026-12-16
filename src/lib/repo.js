import { db } from './db';

function newId() {
  return crypto.randomUUID();
}

function now() {
  return new Date().toISOString();
}

// Every write is queued here so the Phase 4 background sync process has a
// record of what changed locally and needs pushing to Supabase.
async function enqueueSync(table, rowId) {
  await db.syncQueue.add({ table, rowId, updatedAt: now() });
}

export const repo = {
  async create(table, data) {
    const id = data.id || newId();
    const row = { ...data, id, createdAt: data.createdAt || now(), updatedAt: now(), deletedAt: null };
    await db[table].put(row);
    await enqueueSync(table, id);
    return row;
  },

  async update(table, id, patch) {
    const existing = await db[table].get(id);
    const row = { ...existing, ...patch, id, updatedAt: now() };
    await db[table].put(row);
    await enqueueSync(table, id);
    return row;
  },

  async softDelete(table, id) {
    return repo.update(table, id, { deletedAt: now() });
  },

  async getAll(table) {
    const rows = await db[table].toArray();
    return rows.filter((r) => !r.deletedAt);
  },

  async getById(table, id) {
    return db[table].get(id);
  },
};
