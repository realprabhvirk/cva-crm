import { useEffect, useRef, useState } from 'react';
import { repo } from '../lib/repo';
import { getOrCreateBusinessSettings } from '../lib/businessSettings';
import { useToast } from '../context/ToastContext';
import { useConfirm } from '../context/ConfirmContext';
import LetterDocument from '../components/LetterDocument';
import ClientPickerModal from '../components/ClientPickerModal';
import PdfReadyModal from '../components/PdfReadyModal';
import { buildLetterPdf, letterPdfFileName } from '../lib/letterPdf';
import './LetterEditor.css';

export default function LetterEditor({ letterId, initialClientId, onClose }) {
  const showToast = useToast();
  const confirm = useConfirm();

  const [ready, setReady] = useState(false);
  const [bizSettings, setBizSettings] = useState(null);
  const [clientId, setClientId] = useState(initialClientId || null);
  const [savedId, setSavedId] = useState(letterId || null);
  // Matches the original letterhead: these start as literal editable text
  // ("HEADLINE" / "00/00/0000") for the user to type over, not blank fields.
  const [headline, setHeadline] = useState('HEADLINE');
  const [date, setDate] = useState('00/00/0000');
  const [recipientName, setRecipientName] = useState('');
  const [body, setBody] = useState('');
  const [showClientPicker, setShowClientPicker] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdf, setPdf] = useState(null); // { blob, fileName }
  const rootRef = useRef(null);

  const defaultTitle = 'CVA Painting CRM';

  useEffect(() => {
    let mounted = true;
    async function load() {
      const biz = await getOrCreateBusinessSettings();
      if (!mounted) return;
      setBizSettings(biz);

      if (letterId) {
        const letter = await repo.getById('letters', letterId);
        if (letter && mounted) {
          setClientId(letter.clientId || null);
          setHeadline(letter.headline || 'HEADLINE');
          setDate(letter.date || '00/00/0000');
          setRecipientName(letter.recipientName || '');
          setBody(letter.body || '');
        }
      } else if (initialClientId) {
        const c = await repo.getById('clients', initialClientId);
        if (c && mounted) setRecipientName(c.name || '');
      }
      if (mounted) setReady(true);
    }
    load();
    return () => {
      mounted = false;
      document.title = defaultTitle;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [letterId]);

  useEffect(() => {
    document.title = recipientName ? `To ${recipientName}` : defaultTitle;
  }, [recipientName]);

  async function handleSave() {
    const row = { clientId, headline, date, recipientName, body, letterheadSelected: bizSettings.defaultLetterhead };
    if (savedId) {
      await repo.update('letters', savedId, row);
    } else {
      const created = await repo.create('letters', row);
      setSavedId(created.id);
    }
    showToast('Letter saved');
  }

  async function handleDelete() {
    const ok = await confirm(`Delete this letter? This can be recovered later if needed.`, {
      title: 'Delete letter',
    });
    if (!ok) return;
    await repo.softDelete('letters', savedId);
    showToast('Letter deleted');
    onClose();
  }

  // Builds a real A4 PDF rather than calling window.print(): iPad Safari
  // ignores the letter's zero page margins, which clipped the edges and
  // pushed each page's footer onto the next sheet. See lib/letterPdf.js.
  async function handlePrint() {
    if (pdfBusy) return;
    // Leaving the letter body flushes any pending re-pagination, so the
    // PDF matches what's on screen right now.
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    setPdfBusy(true);
    try {
      const pages = Array.from(rootRef.current.querySelectorAll('.letter-scope .page'));
      const blob = await buildLetterPdf(pages);
      setPdf({ blob, fileName: letterPdfFileName(headline, recipientName) });
    } catch (err) {
      console.error('Letter PDF failed', err);
      showToast('Couldn’t make the PDF. Please try again.', 'error');
    } finally {
      setPdfBusy(false);
    }
  }

  function handlePickClient(client) {
    setShowClientPicker(false);
    setClientId(client ? client.id : null);
    if (client) setRecipientName(client.name || '');
  }

  if (!ready || !bizSettings) {
    return null;
  }

  return (
    <div className="letter-editor" ref={rootRef}>
      <div className="editor-toolbar">
        <button type="button" className="toolbar-back" onClick={onClose}>
          ← Back
        </button>
        <div className="toolbar-actions">
          <button type="button" onClick={() => setShowClientPicker(true)}>
            {recipientName || 'Assign a Client'}
          </button>
          {savedId && (
            <button type="button" className="toolbar-delete" onClick={handleDelete}>
              Delete
            </button>
          )}
          <button type="button" className="toolbar-print" onClick={handlePrint} disabled={pdfBusy}>
            {pdfBusy ? 'Preparing PDF…' : '🖨 Print / Export PDF'}
          </button>
          <button type="button" className="toolbar-save" onClick={handleSave}>
            Save
          </button>
        </div>
      </div>

      <LetterDocument
        bizSettings={bizSettings}
        logo={bizSettings.logo}
        headline={headline}
        onHeadlineChange={setHeadline}
        date={date}
        onDateChange={setDate}
        recipientName={recipientName}
        onRecipientChange={setRecipientName}
        body={body}
        onBodyChange={setBody}
      />

      {pdf && <PdfReadyModal blob={pdf.blob} fileName={pdf.fileName} onClose={() => setPdf(null)} />}

      {showClientPicker && (
        <ClientPickerModal onClose={() => setShowClientPicker(false)} onPick={handlePickClient} />
      )}
    </div>
  );
}
