import { useState } from 'react';
import './Modal.css';

function defaultDueDate() {
  const d = new Date();
  d.setDate(d.getDate() + 7);
  return d.toISOString().split('T')[0];
}

export default function ConvertToInvoiceModal({ onClose, onConfirm }) {
  const [dueDate, setDueDate] = useState(defaultDueDate());
  const [noDueDate, setNoDueDate] = useState(false);

  function handleSubmit(e) {
    e.preventDefault();
    onConfirm(noDueDate ? '' : dueDate);
  }

  return (
    <div className="modal-overlay">
      <div className="modal-card">
        <h2>Convert to Invoice</h2>
        <form onSubmit={handleSubmit}>
          <label htmlFor="due-date">Due Date</label>
          <input
            id="due-date"
            type="date"
            value={dueDate}
            disabled={noDueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />

          <div className="modal-checkbox-row">
            <input
              id="no-due-date"
              type="checkbox"
              checked={noDueDate}
              onChange={(e) => setNoDueDate(e.target.checked)}
            />
            <label htmlFor="no-due-date" style={{ margin: 0 }}>
              No due date
            </label>
          </div>

          <div className="modal-actions">
            <button type="button" className="modal-cancel" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="modal-save">
              Convert
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
