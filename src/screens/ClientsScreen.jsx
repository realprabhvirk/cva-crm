import { useEffect, useState } from 'react';
import { repo } from '../lib/repo';
import { useNavigation } from '../context/NavigationContext';
import ClientProfile from './ClientProfile';
import NewClientModal from '../components/NewClientModal';
import './ClientsScreen.css';

export default function ClientsScreen() {
  const { route, navigate } = useNavigation();
  const [clients, setClients] = useState([]);
  const [search, setSearch] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let mounted = true;
    repo.getAll('clients').then((rows) => {
      if (!mounted) return;
      rows.sort((a, b) => a.name.localeCompare(b.name));
      setClients(rows);
    });
    return () => {
      mounted = false;
    };
  }, [reloadTick]);

  if (route.view === 'profile' && route.clientId) {
    return <ClientProfile clientId={route.clientId} onBack={() => navigate({ tab: 'clients' })} />;
  }

  const filtered = clients.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return c.name?.toLowerCase().includes(q) || c.companyName?.toLowerCase().includes(q);
  });

  return (
    <div className="clients-screen">
      <div className="clients-header">
        <h1>Clients</h1>
        <button type="button" className="new-client-btn" onClick={() => setShowNew(true)}>
          + New Client
        </button>
      </div>

      <input
        type="text"
        className="client-search"
        placeholder="Search by name or company"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      <div className="client-list">
        {filtered.map((c) => (
          <button
            key={c.id}
            type="button"
            className="client-row"
            onClick={() => navigate({ tab: 'clients', view: 'profile', clientId: c.id })}
          >
            <span className="client-name">{c.name}</span>
            {c.companyName && <span className="client-company">{c.companyName}</span>}
          </button>
        ))}
        {filtered.length === 0 && <p className="client-empty">No clients yet.</p>}
      </div>

      {showNew && (
        <NewClientModal
          onClose={() => setShowNew(false)}
          onCreated={(client) => {
            setShowNew(false);
            setReloadTick((t) => t + 1);
            navigate({ tab: 'clients', view: 'profile', clientId: client.id });
          }}
        />
      )}
    </div>
  );
}
