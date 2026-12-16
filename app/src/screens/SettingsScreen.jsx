import { useEffect, useRef, useState } from 'react';
import { getOrCreateBusinessSettings, updateBusinessSettings, THEME_PRESETS, LETTERHEADS, DEFAULT_LOGO } from '../lib/businessSettings';
import { useToast } from '../context/ToastContext';
import { getLastSyncedAt } from '../lib/sync';
import './SettingsScreen.css';

function formatSyncTime(iso) {
  if (!iso) return 'Not yet synced';
  return 'Last synced ' + new Date(iso).toLocaleString('en-AU', { dateStyle: 'medium', timeStyle: 'short' });
}

export default function SettingsScreen() {
  const showToast = useToast();
  const [settings, setSettings] = useState(null);
  const [lastSynced, setLastSynced] = useState(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    getOrCreateBusinessSettings().then(setSettings);
    getLastSyncedAt().then(setLastSynced);
    const interval = setInterval(() => getLastSyncedAt().then(setLastSynced), 15_000);
    return () => clearInterval(interval);
  }, []);

  async function save(patch) {
    setSettings((prev) => ({ ...prev, ...patch }));
    await updateBusinessSettings(patch);
  }

  function handleField(field) {
    return (e) => setSettings((prev) => ({ ...prev, [field]: e.target.value }));
  }

  async function handleFieldBlur(field) {
    await updateBusinessSettings({ [field]: settings[field] });
  }

  function handleLogoUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      save({ logo: reader.result, logoIsDefault: false });
      showToast('Logo updated');
    };
    reader.readAsDataURL(file);
  }

  async function handleResetLogo() {
    await save({ logo: DEFAULT_LOGO, logoIsDefault: true });
    showToast('Logo reset to default');
  }

  async function handlePreset(key) {
    const preset = THEME_PRESETS[key];
    await save({ theme: { preset: key, ...preset } });
  }

  async function handleCustomColor(channel, value) {
    const theme = { ...settings.theme, preset: 'custom', [channel]: value };
    await save({ theme });
  }

  if (!settings) return null;

  return (
    <div className="settings-screen">
      <div className="settings-title-row">
        <h1>Settings</h1>
        <span className="sync-indicator">{formatSyncTime(lastSynced)}</span>
      </div>

      <section className="settings-section">
        <h2>Business Details</h2>
        <div className="settings-field">
          <label>Business Name</label>
          <input type="text" value={settings.bizName} onChange={handleField('bizName')} onBlur={() => handleFieldBlur('bizName')} />
        </div>
        <div className="settings-field">
          <label>ABN</label>
          <input type="text" value={settings.bizABN} onChange={handleField('bizABN')} onBlur={() => handleFieldBlur('bizABN')} />
        </div>
        <div className="settings-field">
          <label>Address</label>
          <textarea rows={2} value={settings.bizAddress} onChange={handleField('bizAddress')} onBlur={() => handleFieldBlur('bizAddress')} />
        </div>
        <div className="settings-row">
          <div className="settings-field">
            <label>Phone</label>
            <input type="tel" value={settings.bizPhone} onChange={handleField('bizPhone')} onBlur={() => handleFieldBlur('bizPhone')} />
          </div>
          <div className="settings-field">
            <label>Email</label>
            <input type="email" value={settings.bizEmail} onChange={handleField('bizEmail')} onBlur={() => handleFieldBlur('bizEmail')} />
          </div>
        </div>
        <div className="settings-field">
          <label>Website (optional)</label>
          <input type="text" value={settings.bizWeb} onChange={handleField('bizWeb')} onBlur={() => handleFieldBlur('bizWeb')} />
        </div>
        <div className="settings-row">
          <div className="settings-field">
            <label>Instagram (optional)</label>
            <input type="text" value={settings.bizInstagram || ''} onChange={handleField('bizInstagram')} onBlur={() => handleFieldBlur('bizInstagram')} />
          </div>
          <div className="settings-field">
            <label>Facebook (optional)</label>
            <input type="text" value={settings.bizFacebook || ''} onChange={handleField('bizFacebook')} onBlur={() => handleFieldBlur('bizFacebook')} />
          </div>
        </div>
      </section>

      <section className="settings-section">
        <h2>Logo</h2>
        <div className="logo-row">
          <img src={settings.logo} alt="Current logo" className="logo-preview" />
          <div className="logo-actions">
            <button type="button" onClick={() => fileInputRef.current.click()}>
              Upload New Logo
            </button>
            <button type="button" className="logo-reset" onClick={handleResetLogo} disabled={settings.logoIsDefault}>
              Reset to Default
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              style={{ display: 'none' }}
              onChange={handleLogoUpload}
            />
          </div>
        </div>
      </section>

      <section className="settings-section">
        <h2>Bank / Payment Details</h2>
        <div className="settings-field">
          <label>Account Name</label>
          <input type="text" value={settings.bankName} onChange={handleField('bankName')} onBlur={() => handleFieldBlur('bankName')} />
        </div>
        <div className="settings-row">
          <div className="settings-field">
            <label>BSB</label>
            <input type="text" value={settings.bankBSB} onChange={handleField('bankBSB')} onBlur={() => handleFieldBlur('bankBSB')} />
          </div>
          <div className="settings-field">
            <label>Account Number</label>
            <input type="text" value={settings.bankAcc} onChange={handleField('bankAcc')} onBlur={() => handleFieldBlur('bankAcc')} />
          </div>
        </div>
      </section>

      <section className="settings-section">
        <h2>Colour Theme</h2>
        <div className="theme-presets">
          {Object.entries(THEME_PRESETS).map(([key, preset]) => (
            <button
              key={key}
              type="button"
              className={`theme-swatch ${settings.theme.preset === key ? 'active' : ''}`}
              onClick={() => handlePreset(key)}
              style={{ background: preset.primary }}
            >
              <span style={{ background: preset.secondary }} className="theme-swatch-accent" />
              {preset.name}
            </button>
          ))}
        </div>
        <div className="custom-colors">
          <div className="custom-color-field">
            <label>Primary</label>
            <input type="color" value={settings.theme.primary} onChange={(e) => handleCustomColor('primary', e.target.value)} />
          </div>
          <div className="custom-color-field">
            <label>Secondary</label>
            <input type="color" value={settings.theme.secondary} onChange={(e) => handleCustomColor('secondary', e.target.value)} />
          </div>
          <div className="custom-color-field">
            <label>Accent</label>
            <input type="color" value={settings.theme.accent} onChange={(e) => handleCustomColor('accent', e.target.value)} />
          </div>
        </div>
      </section>

      <section className="settings-section">
        <h2>Letterhead</h2>
        <p className="settings-hint">Used for the Letter tab.</p>
        <div className="letterhead-picker">
          {LETTERHEADS.map((lh) => (
            <button
              key={lh.id}
              type="button"
              className={`letterhead-option ${settings.defaultLetterhead === lh.id ? 'active' : ''}`}
              onClick={() => save({ defaultLetterhead: lh.id })}
            >
              <img src={lh.file} alt={lh.name} />
              <span>{lh.name}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="settings-section">
        <h2>Default Document Template</h2>
        <div className="template-presets">
          {['professional', 'modern', 'minimal'].map((t) => (
            <button
              key={t}
              type="button"
              className={settings.defaultTemplate === t ? 'active' : ''}
              onClick={() => save({ defaultTemplate: t })}
            >
              {t[0].toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
