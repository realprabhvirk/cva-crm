import { db } from './db';

// Ported from the original app's numbering logic: a forward-only counter per
// document type, so editing or reprinting an older document never rewinds it.
function counterKey(type) {
  return type === 'quote' ? 'counter:quote' : 'counter:invoice';
}

export async function peekNextDocNumber(type) {
  const prefix = type === 'quote' ? 'CVA-Q-' : 'CVA-I-';
  const row = await db.kv.get(counterKey(type));
  const last = row ? parseInt(row.value, 10) || 0 : 0;
  return prefix + String(last + 1).padStart(4, '0');
}

export async function commitDocNumber(type, documentNumber) {
  const match = documentNumber.match(/(\d+)$/);
  if (!match) return;
  const used = parseInt(match[1], 10);
  const key = counterKey(type);
  const row = await db.kv.get(key);
  const stored = row ? parseInt(row.value, 10) || 0 : 0;
  if (used > stored) {
    await db.kv.put({ key, value: String(used) });
  }
}
