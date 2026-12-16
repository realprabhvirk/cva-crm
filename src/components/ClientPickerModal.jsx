import { useEffect, useState } from 'react';
import { repo } from '../lib/repo';
import './Modal.css';
import './ClientPickerModal.css';

export default function ClientPickerModal({ onClose, onPick }) {
  const [clients, setClients] = useState([]);
  const [search, setSearch] = useState('');

  useEffect(() => {
    repo.getAll('clients').then((rows) => {
      rows.sort((a, b) => a.name.localeCompare(b.name));
      setClients(rows);
    });
  }, []);

  const filtered = clients.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return c.name?.toLowerCase().includes(q) || c.companyName?.toLowerCase().includes(q);
  });

  return (
    <div className="modal-overlay">
      <div className="modal-card">
        <h2>Assign a Client</h2>
        <input
          type="text"
          placeholder="Search clients"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          autoFocus
        />
        <div className="picker-list">
          <button type="button" className="picker-row picker-none" onClick={() => onPick(null)}>
            None — no client
          </button>
          {filtered.map((c) => (
            <button key={c.id} type="button" className="picker-row" onClick={() => onPick(c)}>
              <span className="picker-name">{c.name}</span>
              {c.companyName && <span className="picker-company">{c.companyName}</span>}
            </button>
          ))}
        </div>
        <div className="modal-actions">
          <button type="button" className="modal-cancel" onClick={onClose}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
