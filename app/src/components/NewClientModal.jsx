import { useState } from 'react';
import { repo } from '../lib/repo';
import { useToast } from '../context/ToastContext';
import './Modal.css';

export default function NewClientModal({ onClose, onCreated }) {
  const showToast = useToast();
  const [name, setName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    const client = await repo.create('clients', {
      name: name.trim(),
      companyName: companyName.trim() || null,
      email: email.trim() || null,
      phone: phone.trim() || null,
      address: address.trim() || null,
      notes: null,
    });
    setSaving(false);
    showToast('Client added');
    onCreated(client);
  }

  return (
    <div className="modal-overlay">
      <div className="modal-card">
        <h2>New Client</h2>
        <form onSubmit={handleSubmit}>
          <label htmlFor="client-name">Name</label>
          <input
            id="client-name"
            type="text"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />

          <label htmlFor="client-company">Company (optional)</label>
          <input id="client-company" type="text" value={companyName} onChange={(e) => setCompanyName(e.target.value)} />

          <label htmlFor="client-email">Email (optional)</label>
          <input id="client-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />

          <label htmlFor="client-phone">Phone (optional)</label>
          <input id="client-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />

          <label htmlFor="client-address">Address (optional)</label>
          <input id="client-address" type="text" value={address} onChange={(e) => setAddress(e.target.value)} />

          <div className="modal-actions">
            <button type="button" className="modal-cancel" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="modal-save" disabled={!name.trim() || saving}>
              {saving ? 'Saving…' : 'Save Client'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
