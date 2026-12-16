import Dexie from 'dexie';

export const db = new Dexie('cva-crm');

db.version(1).stores({
  kv: 'key',
});

db.version(2).stores({
  kv: 'key',
  clients: 'id, name, companyName, updatedAt, deletedAt',
  documents: 'id, type, clientId, documentNumber, updatedAt, deletedAt',
  letters: 'id, clientId, updatedAt, deletedAt',
  businessSettings: 'id, updatedAt',
  syncQueue: '++id, table, rowId, updatedAt',
});
