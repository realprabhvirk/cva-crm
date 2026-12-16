import { useEffect, useState } from 'react';
import { repo } from '../lib/repo';
import { useNavigation } from '../context/NavigationContext';
import './Dashboard.css';

function formatWhen(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString('en-AU', { day: 'numeric', month: 'short' });
}

export default function Dashboard() {
  const { navigate } = useNavigation();
  const [clients, setClients] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [letters, setLetters] = useState([]);

  useEffect(() => {
    let mounted = true;
    Promise.all([repo.getAll('clients'), repo.getAll('documents'), repo.getAll('letters')]).then(
      ([c, d, l]) => {
        if (!mounted) return;
        setClients(c);
        setDocuments(d);
        setLetters(l);
      }
    );
    return () => {
      mounted = false;
    };
  }, []);

  const quotes = documents.filter((d) => d.type === 'quote');
  const invoices = documents.filter((d) => d.type === 'invoice');
  const convertedQuoteIds = new Set(invoices.map((i) => i.convertedFromId).filter(Boolean));
  const openQuotes = quotes.filter((q) => !convertedQuoteIds.has(q.id));
  const unpaidInvoices = invoices.filter((i) => i.status !== 'paid');

  const recent = [...documents, ...letters]
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
    .slice(0, 6);

  function openRecent(item) {
    if (item.type === 'quote' || item.type === 'invoice') {
      navigate({ tab: 'invoice', view: 'editor', docId: item.id });
    } else {
      navigate({ tab: 'letter', view: 'editor', letterId: item.id });
    }
  }

  return (
    <div className="dashboard">
      <h1>Dashboard</h1>

      <div className="stat-row">
        <div className="stat-card">
          <div className="stat-value">{clients.length}</div>
          <div className="stat-label">Clients</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{openQuotes.length}</div>
          <div className="stat-label">Open Quotes</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{unpaidInvoices.length}</div>
          <div className="stat-label">Unpaid Invoices</div>
        </div>
      </div>

      <div className="quick-actions">
        <button
          type="button"
          className="quick-action quick-invoice"
          onClick={() => navigate({ tab: 'invoice', view: 'editor', docId: null })}
        >
          <span className="quick-icon">＋</span>
          New Invoice
        </button>
        <button
          type="button"
          className="quick-action quick-letter"
          onClick={() => navigate({ tab: 'letter', view: 'editor', letterId: null })}
        >
          <span className="quick-icon">＋</span>
          New Letter
        </button>
        <button
          type="button"
          className="quick-action quick-clients"
          onClick={() => navigate({ tab: 'clients' })}
        >
          <span className="quick-icon">☰</span>
          Clients
        </button>
      </div>

      {recent.length > 0 && (
        <div className="recent-section">
          <h2>Recent</h2>
          <div className="recent-list">
            {recent.map((item) => (
              <button key={item.id} type="button" className="recent-item" onClick={() => openRecent(item)}>
                <span className="recent-title">
                  {item.type === 'quote' || item.type === 'invoice'
                    ? item.documentNumber
                    : item.headline || 'Letter'}
                </span>
                <span className="recent-sub">{formatWhen(item.updatedAt)}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
