import { useEffect, useMemo, useState } from 'react';
import './Modal.css';

// Shown once the letter PDF is built. Sharing needs a fresh tap: iPad
// Safari rejects navigator.share() if it isn't called right after one,
// and building the PDF takes too long to reuse the original Print tap.
export default function PdfReadyModal({ blob, fileName, onClose }) {
  const [shareError, setShareError] = useState('');
  const url = useMemo(() => URL.createObjectURL(blob), [blob]);
  const file = useMemo(() => new File([blob], fileName, { type: 'application/pdf' }), [blob, fileName]);

  useEffect(() => () => URL.revokeObjectURL(url), [url]);

  const canShare = typeof navigator !== 'undefined' && !!navigator.canShare && navigator.canShare({ files: [file] });

  async function handleShare() {
    setShareError('');
    try {
      await navigator.share({ files: [file], title: fileName });
    } catch (err) {
      if (err && err.name === 'AbortError') return; // user closed the share sheet
      setShareError('Sharing didn’t work on this device. Use Open PDF instead.');
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card pdf-ready" onClick={(e) => e.stopPropagation()}>
        <h2>PDF ready</h2>
        <p className="pdf-ready-hint">
          {canShare ? 'Tap Print / Share, then choose Print.' : 'Open the PDF, then print it from there.'}
        </p>
        <div className="pdf-ready-actions">
          {canShare && (
            <button type="button" className="modal-save" onClick={handleShare}>
              Print / Share
            </button>
          )}
          <a className={canShare ? 'pdf-ready-link' : 'pdf-ready-link primary'} href={url} target="_blank" rel="noopener">
            Open PDF
          </a>
          <a className="pdf-ready-link" href={url} download={fileName}>
            Download PDF
          </a>
          <button type="button" className="modal-cancel" onClick={onClose}>
            Close
          </button>
        </div>
        {shareError && <p className="pdf-ready-error">{shareError}</p>}
      </div>
    </div>
  );
}
