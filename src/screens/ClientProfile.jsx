import { useEffect, useState } from 'react';
import { repo } from '../lib/repo';
import { useNavigation } from '../context/NavigationContext';
import { useToast } from '../context/ToastContext';
import { useConfirm } from '../context/ConfirmContext';
import './ClientProfile.css';

function formatWhen(iso) {
  return new Date(iso).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function ClientProfile({ clientId, onBack }) {
  const { navigate } = useNavigation();
  const showToast = useToast();
  const confirm = useConfirm();

  const [client, setClient] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [letters, setLetters] = useState([]);
  const [loaded, setLoaded] = useState(false);

  async function reload() {
    const [c, docs, ltrs] = await Promise.all([
      repo.getById('clients', clientId),
      repo.getAll('documents'),
      repo.getAll('letters'),
    ]);
    setClient(c);
    setDocuments(docs.filter((d) => d.clientId === clientId).sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)));
    setLetters(ltrs.filter((l) => l.clientId === clientId).sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)));
    setLoaded(true);
  }

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientId]);

  async function handleField(field, value) {
    setClient((prev) => ({ ...prev, [field]: value }));
  }

  async function saveField(field, value) {
    await repo.update('clients', clientId, { [field]: value || null });
  }

  async function handleDelete() {
    const ok = await confirm(`Delete ${client.name}? This can be recovered later if needed.`, {
      title: 'Delete client',
    });
    if (!ok) return;
    await repo.softDelete('clients', clientId);
    showToast('Client deleted');
    onBack();
  }

  if (!loaded || !client) {
    return null;
  }

  const quotes = documents.filter((d) => d.type === 'quote');
  const invoices = documents.filter((d) => d.type === 'invoice');

  return (
    <div className="client-profile">
      <button type="button" className="back-link" onClick={onBack}>
        ← All Clients
      </button>

      <h1>{client.name}</h1>

      <div className="profile-section">
        <h2>Contact Details</h2>
        <div className="profile-fields">
          <Field label="Name" value={client.name} onChange={(v) => handleField('name', v)} onBlurSave={(v) => saveField('name', v)} />
          <Field label="Company" value={client.companyName} onChange={(v) => handleField('companyName', v)} onBlurSave={(v) => saveField('companyName', v)} />
          <Field label="Email" type="email" value={client.email} onChange={(v) => handleField('email', v)} onBlurSave={(v) => saveField('email', v)} />
          <Field label="Phone" type="tel" value={client.phone} onChange={(v) => handleField('phone', v)} onBlurSave={(v) => saveField('phone', v)} />
          <Field label="Address" value={client.address} onChange={(v) => handleField('address', v)} onBlurSave={(v) => saveField('address', v)} />
        </div>
      </div>

      <div className="profile-section">
        <div className="section-header">
          <h2>Quotes</h2>
          <button
            type="button"
            className="section-new-btn"
            onClick={() => navigate({ tab: 'invoice', view: 'editor', docId: null, clientId, docType: 'quote' })}
          >
            + New Quote
          </button>
        </div>
        <DocList
          items={quotes}
          empty="No quotes yet."
          onOpen={(id) => navigate({ tab: 'invoice', view: 'editor', docId: id })}
        />
      </div>

      <div className="profile-section">
        <div className="section-header">
          <h2>Invoices</h2>
          <button
            type="button"
            className="section-new-btn"
            onClick={() => navigate({ tab: 'invoice', view: 'editor', docId: null, clientId, docType: 'invoice' })}
          >
            + New Invoice
          </button>
        </div>
        <DocList
          items={invoices}
          empty="No invoices yet."
          onOpen={(id) => navigate({ tab: 'invoice', view: 'editor', docId: id })}
        />
      </div>

      <div className="profile-section">
        <div className="section-header">
          <h2>Letters</h2>
          <button
            type="button"
            className="section-new-btn"
            onClick={() => navigate({ tab: 'letter', view: 'editor', letterId: null, clientId })}
          >
            + New Letter
          </button>
        </div>
        {letters.length === 0 && <p className="doc-empty">No letters yet.</p>}
        <div className="doc-list">
          {letters.map((l) => (
            <button
              key={l.id}
              type="button"
              className="doc-row"
              onClick={() => navigate({ tab: 'letter', view: 'editor', letterId: l.id })}
            >
              <span className="doc-number">{l.headline || 'Untitled Letter'}</span>
              <span className="doc-date">{formatWhen(l.updatedAt)}</span>
            </button>
          ))}
        </div>
      </div>

      <button type="button" className="delete-client-btn" onClick={handleDelete}>
        Delete Client
      </button>
    </div>
  );
}

function Field({ label, value, onChange, onBlurSave, type = 'text' }) {
  return (
    <div className="profile-field">
      <label>{label}</label>
      <input
        type={type}
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
        onBlur={(e) => onBlurSave(e.target.value)}
      />
    </div>
  );
}

function DocList({ items, empty, onOpen }) {
  if (items.length === 0) {
    return <p className="doc-empty">{empty}</p>;
  }
  return (
    <div className="doc-list">
      {items.map((d) => (
        <button key={d.id} type="button" className="doc-row" onClick={() => onOpen(d.id)}>
          <span className="doc-number">{d.documentNumber}</span>
          <span className="doc-date">{formatWhen(d.updatedAt)}</span>
        </button>
      ))}
    </div>
  );
}
