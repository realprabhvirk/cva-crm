import { db } from './db';
import { repo } from './repo';

export const THEME_PRESETS = {
  navy: { name: 'Navy Blue', primary: '#003366', secondary: '#00BCD4', accent: '#EF4444' },
  ocean: { name: 'Ocean Blue', primary: '#1e3a8a', secondary: '#3b82f6', accent: '#06b6d4' },
  forest: { name: 'Forest Green', primary: '#14532d', secondary: '#22c55e', accent: '#84cc16' },
  sunset: { name: 'Sunset Orange', primary: '#7c2d12', secondary: '#f97316', accent: '#fbbf24' },
  royal: { name: 'Royal Purple', primary: '#581c87', secondary: '#a855f7', accent: '#ec4899' },
  slate: { name: 'Slate Gray', primary: '#0f172a', secondary: '#64748b', accent: '#00BCD4' },
};

export const LETTERHEADS = [{ id: 'cva-classic', name: 'CVA Painting', file: '/cva-logo.png' }];

export const DEFAULT_LOGO = '/cva-logo.png';

// Cached once we know the (single) row's real UUID, since Supabase's
// business_settings.id column is uuid — it can't hold a fixed string key.
let cachedId = null;
// Coalesces concurrent calls (e.g. React StrictMode's double-invoked
// effects) onto one creation, so a race never produces two rows.
let creating = null;

// Fields introduced after the settings row may already exist in a user's
// database. Applied in-memory on read so they show up immediately without
// rewriting the stored row; they persist for real once edited in Settings.
const LATER_ADDED_DEFAULTS = {
  bizInstagram: '@cvapainting',
  bizFacebook: 'CVA Painting',
};

function defaultBusinessSettings() {
  return {
    bizName: 'CVA Painting',
    bizAddress: 'Ginger Street,\nBahrs Scrub QLD 4207',
    bizABN: '54 550 568 099',
    bizPhone: '0435 932 202',
    bizEmail: 'info@cvapainting.com.au',
    bizWeb: '',
    ...LATER_ADDED_DEFAULTS,
    bankName: 'Smart Access',
    bankBSB: '064-401',
    bankAcc: '1099-6514',
    logo: DEFAULT_LOGO,
    logoIsDefault: true,
    theme: { preset: 'navy', ...THEME_PRESETS.navy },
    defaultTemplate: 'professional',
    defaultLetterhead: 'cva-classic',
  };
}

export async function getOrCreateBusinessSettings() {
  const existing = await db.businessSettings.toCollection().first();
  if (existing) {
    cachedId = existing.id;
    // Spread order matters: a stored value (including a deliberately
    // cleared '') always wins over the default.
    return { ...LATER_ADDED_DEFAULTS, ...existing };
  }
  if (!creating) {
    creating = repo.create('businessSettings', defaultBusinessSettings()).then((created) => {
      cachedId = created.id;
      return created;
    });
  }
  return creating;
}

export async function updateBusinessSettings(patch) {
  if (!cachedId) {
    const existing = await db.businessSettings.toCollection().first();
    cachedId = existing?.id;
  }
  return repo.update('businessSettings', cachedId, patch);
}
