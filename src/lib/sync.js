import { db } from './db';
import { supabase } from './supabaseClient';

const TABLES = ['clients', 'documents', 'letters', 'businessSettings'];

const SUPA_TABLE = {
  clients: 'clients',
  documents: 'documents',
  letters: 'letters',
  businessSettings: 'business_settings',
};

// camelCase local field -> snake_case Supabase column, per table.
const FIELD_MAP = {
  clients: {
    id: 'id',
    name: 'name',
    companyName: 'company_name',
    email: 'email',
    phone: 'phone',
    address: 'address',
    notes: 'notes',
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    deletedAt: 'deleted_at',
  },
  documents: {
    id: 'id',
    clientId: 'client_id',
    type: 'type',
    documentNumber: 'document_number',
    status: 'status',
    docDate: 'issue_date',
    dueDate: 'due_date',
    clientName: 'client_name',
    clientAddress: 'client_address',
    clientEmail: 'client_email',
    clientPhone: 'client_phone',
    clientRef: 'client_ref',
    gstRegistered: 'gst_enabled',
    notes: 'notes',
    lineItems: 'line_items',
    template: 'template',
    theme: 'theme',
    logo: 'logo',
    convertedFromId: 'converted_from_id',
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    deletedAt: 'deleted_at',
  },
  letters: {
    id: 'id',
    clientId: 'client_id',
    headline: 'headline',
    date: 'date',
    recipientName: 'recipient_name',
    body: 'body',
    letterheadSelected: 'letterhead_selected',
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    deletedAt: 'deleted_at',
  },
  businessSettings: {
    id: 'id',
    bizName: 'business_name',
    bizAddress: 'address',
    bizABN: 'abn',
    bizPhone: 'phone',
    bizEmail: 'email',
    bizWeb: 'website',
    bankName: 'account_name',
    bankBSB: 'bsb',
    bankAcc: 'account_number',
    logo: 'logo_url',
    logoIsDefault: 'logo_is_default',
    theme: 'color_theme',
    defaultTemplate: 'default_template',
    defaultLetterhead: 'default_letterhead',
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    deletedAt: 'deleted_at',
  },
};

function toSupabaseRow(table, localRow) {
  const map = FIELD_MAP[table];
  const out = {};
  for (const [local, remote] of Object.entries(map)) {
    if (localRow[local] !== undefined) out[remote] = localRow[local];
  }
  return out;
}

function toLocalRow(table, remoteRow) {
  const map = FIELD_MAP[table];
  const out = {};
  for (const [local, remote] of Object.entries(map)) {
    if (remoteRow[remote] !== undefined) out[local] = remoteRow[remote];
  }
  return out;
}

async function pushChanges() {
  const queued = await db.syncQueue.toArray();
  if (queued.length === 0) return;

  const seen = new Set();
  const unique = [];
  for (const entry of queued) {
    const key = `${entry.table}:${entry.rowId}`;
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(entry);
    }
  }

  for (const entry of unique) {
    const localRow = await db[entry.table].get(entry.rowId);
    if (!localRow) continue;
    const supaTable = SUPA_TABLE[entry.table];
    const row = toSupabaseRow(entry.table, localRow);
    const { error } = await supabase.from(supaTable).upsert(row);
    if (error) {
      console.error(`sync push failed for ${entry.table}/${entry.rowId}:`, error.message);
      continue;
    }
    await db.syncQueue.where({ table: entry.table, rowId: entry.rowId }).delete();
  }
}

async function pullChanges() {
  for (const table of TABLES) {
    const supaTable = SUPA_TABLE[table];
    const kvKey = `sync:lastPulled:${table}`;
    const kvRow = await db.kv.get(kvKey);
    const since = kvRow?.value || '1970-01-01T00:00:00.000Z';

    const { data, error } = await supabase.from(supaTable).select('*').gt('updated_at', since);
    if (error) {
      console.error(`sync pull failed for ${table}:`, error.message);
      continue;
    }
    if (!data || data.length === 0) continue;

    let maxUpdatedAt = since;
    for (const remoteRow of data) {
      const local = toLocalRow(table, remoteRow);
      const existing = await db[table].get(local.id);
      // Last-write-wins: only overwrite the local copy if the remote change
      // is strictly newer, so an unsynced local edit is never clobbered.
      if (!existing || new Date(local.updatedAt) > new Date(existing.updatedAt)) {
        await db[table].put(local);
      }
      if (local.updatedAt > maxUpdatedAt) maxUpdatedAt = local.updatedAt;
    }
    await db.kv.put({ key: kvKey, value: maxUpdatedAt });
  }
}

let syncing = false;

export async function runSync() {
  if (syncing || !navigator.onLine) return;
  syncing = true;
  try {
    await pushChanges();
    await pullChanges();
    await db.kv.put({ key: 'sync:lastSyncedAt', value: new Date().toISOString() });
  } catch (err) {
    console.error('sync failed:', err);
  } finally {
    syncing = false;
  }
}

export async function getLastSyncedAt() {
  const row = await db.kv.get('sync:lastSyncedAt');
  return row?.value || null;
}

export function startBackgroundSync() {
  runSync();
  window.addEventListener('online', runSync);
  const interval = setInterval(runSync, 60_000);
  return () => {
    window.removeEventListener('online', runSync);
    clearInterval(interval);
  };
}
