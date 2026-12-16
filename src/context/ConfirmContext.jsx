import { createContext, useCallback, useContext, useState } from 'react';
import './ConfirmContext.css';

const ConfirmContext = createContext(undefined);

export function ConfirmProvider({ children }) {
  const [request, setRequest] = useState(null);

  const confirm = useCallback(
    (message, { title = 'Are you sure?', confirmLabel = 'Delete', cancelLabel = 'Cancel' } = {}) =>
      new Promise((resolve) => {
        setRequest({ message, title, confirmLabel, cancelLabel, resolve });
      }),
    []
  );

  function handle(result) {
    request?.resolve(result);
    setRequest(null);
  }

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {request && (
        <div className="confirm-overlay" role="dialog" aria-modal="true">
          <div className="confirm-card">
            <h2>{request.title}</h2>
            <p>{request.message}</p>
            <div className="confirm-actions">
              <button type="button" className="confirm-cancel" onClick={() => handle(false)}>
                {request.cancelLabel}
              </button>
              <button type="button" className="confirm-delete" onClick={() => handle(true)}>
                {request.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error('useConfirm must be used within ConfirmProvider');
  return ctx;
}
