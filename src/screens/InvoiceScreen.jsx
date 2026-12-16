import { useEffect, useState } from 'react';
import { repo } from '../lib/repo';
import { useNavigation } from '../context/NavigationContext';
import InvoiceEditor from './InvoiceEditor';
import './ListScreen.css';

export default function InvoiceScreen() {
  const { route, navigate } = useNavigation();
  const [documents, setDocuments] = useState([]);
  const [search, setSearch] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    if (route.view === 'editor') return;
    repo.getAll('documents').then((rows) => {
      rows.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
      setDocuments(rows);
    });
  }, [route.view, reloadTick]);

  if (route.view === 'editor') {
    return (
      <InvoiceEditor
        key={route.docId || 'new'}
        docId={route.docId}
        initialDocType={route.docType || 'quote'}
        initialClientId={route.clientId || null}
        onClose={() => {
          setReloadTick((t) => t + 1);
          navigate({ tab: 'invoice' });
        }}
      />
    );
  }

  const filtered = documents.filter((d) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return d.documentNumber?.toLowerCase().includes(q) || d.clientName?.toLowerCase().includes(q);
  });

  return (
    <div className="list-screen">
      <div className="list-header">
        <h1>Invoice &amp; Quotes</h1>
        <button
          type="button"
          className="new-btn"
          onClick={() => navigate({ tab: 'invoice', view: 'editor', docId: null, docType: 'quote' })}
        >
          + New Quote / Invoice
        </button>
      </div>

      <input
        type="text"
        className="list-search"
        placeholder="Search by number or client"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      <div className="list-items">
        {filtered.map((d) => (
          <button
            key={d.id}
            type="button"
            className="list-row"
            onClick={() => navigate({ tab: 'invoice', view: 'editor', docId: d.id })}
          >
            <span className={`list-badge ${d.type}`}>{d.type === 'quote' ? 'Quote' : 'Invoice'}</span>
            <span className="list-number">{d.documentNumber}</span>
            <span className="list-client">{d.clientName || 'No client'}</span>
            {d.type === 'invoice' && (
              <span className={`list-status ${d.status}`}>{d.status === 'paid' ? 'Paid' : 'Unpaid'}</span>
            )}
          </button>
        ))}
        {filtered.length === 0 && <p className="list-empty">No quotes or invoices yet.</p>}
      </div>
    </div>
  );
}
