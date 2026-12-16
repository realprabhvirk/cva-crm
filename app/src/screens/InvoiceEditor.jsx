import { useEffect, useRef, useState } from 'react';
import { repo } from '../lib/repo';
import { db } from '../lib/db';
import { peekNextDocNumber, commitDocNumber } from '../lib/counters';
import { getOrCreateBusinessSettings } from '../lib/businessSettings';
import { useToast } from '../context/ToastContext';
import { useConfirm } from '../context/ConfirmContext';
import { useNavigation } from '../context/NavigationContext';
import DocumentPreview from '../components/DocumentPreview';
import ClientPickerModal from '../components/ClientPickerModal';
import ConvertToInvoiceModal from '../components/ConvertToInvoiceModal';
import './InvoiceEditor.css';

function today() {
  return new Date().toISOString().split('T')[0];
}

function blankForm(docType) {
  return {
    docNumber: '',
    docDate: today(),
    dueDate: '',
    clientName: '',
    clientAddress: '',
    clientEmail: '',
    clientPhone: '',
    clientRef: '',
    gstRegistered: true,
    notes:
      docType === 'quote'
        ? 'This quote is valid for 30 days.'
        : 'Thank you for your business. Payment due within 7 days.',
    lineItems: [
      { desc: '', qty: 1, price: 0 },
      { desc: '', qty: 1, price: 0 },
      { desc: '', qty: 1, price: 0 },
    ],
  };
}

const TEMPLATE_OPTIONS = [
  { id: 'professional', label: 'Professional' },
  { id: 'modern', label: 'Modern' },
  { id: 'minimal', label: 'Minimal' },
];

export default function InvoiceEditor({ docId, initialDocType, initialClientId, onClose }) {
  const showToast = useToast();
  const confirm = useConfirm();
  const { navigate } = useNavigation();

  const [ready, setReady] = useState(false);
  const [docType, setDocType] = useState(initialDocType || 'quote');
  const [clientId, setClientId] = useState(initialClientId || null);
  const [selectedTemplate, setSelectedTemplate] = useState('professional');
  const [theme, setTheme] = useState({ primary: '#003366', secondary: '#00BCD4' });
  const [logo, setLogo] = useState(null);
  const [bizSettings, setBizSettings] = useState(null);
  const [formData, setFormData] = useState(blankForm(initialDocType || 'quote'));
  const [status, setStatus] = useState('unpaid');
  const [convertedFromId, setConvertedFromId] = useState(null);
  const [savedId, setSavedId] = useState(docId || null);
  const [showClientPicker, setShowClientPicker] = useState(false);
  const [showConvert, setShowConvert] = useState(false);

  const undoStack = useRef([]);
  const redoStack = useRef([]);

  useEffect(() => {
    let mounted = true;

    async function load() {
      const biz = await getOrCreateBusinessSettings();
      if (!mounted) return;
      setBizSettings(biz);

      if (docId) {
        const doc = await repo.getById('documents', docId);
        if (!doc || !mounted) return;
        setDocType(doc.type);
        setClientId(doc.clientId || null);
        setSelectedTemplate(doc.template || 'professional');
        setTheme(doc.theme || biz.theme);
        setLogo(doc.logo ?? biz.logo);
        setStatus(doc.status || 'unpaid');
        setConvertedFromId(doc.convertedFromId || null);
        setFormData({
          docNumber: doc.documentNumber,
          docDate: doc.docDate,
          dueDate: doc.dueDate || '',
          clientName: doc.clientName || '',
          clientAddress: doc.clientAddress || '',
          clientEmail: doc.clientEmail || '',
          clientPhone: doc.clientPhone || '',
          clientRef: doc.clientRef || '',
          gstRegistered: doc.gstRegistered !== false,
          notes: doc.notes || '',
          lineItems: doc.lineItems?.length ? doc.lineItems : blankForm(doc.type).lineItems,
        });
      } else {
        const type = initialDocType || 'quote';
        const number = await peekNextDocNumber(type);
        let clientFields = {};
        if (initialClientId) {
          const c = await repo.getById('clients', initialClientId);
          if (c) {
            clientFields = {
              clientName: c.name || '',
              clientAddress: c.address || '',
              clientEmail: c.email || '',
              clientPhone: c.phone || '',
            };
          }
        }
        setSelectedTemplate(biz.defaultTemplate || 'professional');
        setTheme(biz.theme);
        setLogo(biz.logo);
        setFormData({ ...blankForm(type), docNumber: number, ...clientFields });
      }
      if (mounted) setReady(true);
    }

    load();
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docId]);

  function pushUndo() {
    undoStack.current.push(JSON.stringify(formData));
    if (undoStack.current.length > 50) undoStack.current.shift();
    redoStack.current = [];
  }

  function updateForm(patch) {
    pushUndo();
    setFormData((prev) => ({ ...prev, ...patch }));
  }

  function undo() {
    if (!undoStack.current.length) return;
    redoStack.current.push(JSON.stringify(formData));
    setFormData(JSON.parse(undoStack.current.pop()));
  }

  function redo() {
    if (!redoStack.current.length) return;
    undoStack.current.push(JSON.stringify(formData));
    setFormData(JSON.parse(redoStack.current.pop()));
  }

  useEffect(() => {
    function handleKey(e) {
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && k === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if ((e.ctrlKey || e.metaKey) && (k === 'y' || (k === 'z' && e.shiftKey))) {
        e.preventDefault();
        redo();
      } else if ((e.ctrlKey || e.metaKey) && k === 's') {
        e.preventDefault();
        handleSave();
      }
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  });

  function updateLineItem(index, key, value) {
    pushUndo();
    setFormData((prev) => {
      const lineItems = prev.lineItems.map((item, i) => (i === index ? { ...item, [key]: value } : item));
      return { ...prev, lineItems };
    });
  }

  function addLineItem() {
    pushUndo();
    setFormData((prev) => ({ ...prev, lineItems: [...prev.lineItems, { desc: '', qty: 1, price: 0 }] }));
  }

  function removeLineItem(index) {
    pushUndo();
    setFormData((prev) => ({ ...prev, lineItems: prev.lineItems.filter((_, i) => i !== index) }));
  }

  async function handleSave() {
    const row = {
      type: docType,
      clientId,
      documentNumber: formData.docNumber,
      status: docType === 'invoice' ? status : null,
      docDate: formData.docDate,
      dueDate: formData.dueDate || null,
      clientName: formData.clientName,
      clientAddress: formData.clientAddress,
      clientEmail: formData.clientEmail,
      clientPhone: formData.clientPhone,
      clientRef: formData.clientRef,
      gstRegistered: formData.gstRegistered,
      notes: formData.notes,
      lineItems: formData.lineItems,
      template: selectedTemplate,
      theme,
      logo,
      convertedFromId,
    };

    if (savedId) {
      await repo.update('documents', savedId, row);
    } else {
      const created = await repo.create('documents', { ...row, id: undefined });
      setSavedId(created.id);
    }
    await commitDocNumber(docType, formData.docNumber);
    showToast(`${docType === 'quote' ? 'Quote' : 'Invoice'} saved`);
  }

  async function handleDelete() {
    const ok = await confirm(`Delete ${formData.docNumber}? This can be recovered later if needed.`, {
      title: `Delete ${docType}`,
    });
    if (!ok) return;
    await repo.softDelete('documents', savedId);
    showToast(`${docType === 'quote' ? 'Quote' : 'Invoice'} deleted`);
    onClose();
  }

  function handlePrint() {
    window.print();
  }

  async function handlePickClient(client) {
    setShowClientPicker(false);
    if (!client) {
      setClientId(null);
      return;
    }
    setClientId(client.id);
    updateForm({
      clientName: client.name || '',
      clientAddress: client.address || '',
      clientEmail: client.email || '',
      clientPhone: client.phone || '',
    });
  }

  async function handleConvert(dueDate) {
    setShowConvert(false);
    const number = await peekNextDocNumber('invoice');
    const row = {
      type: 'invoice',
      clientId,
      documentNumber: number,
      status: 'unpaid',
      docDate: today(),
      dueDate: dueDate || null,
      clientName: formData.clientName,
      clientAddress: formData.clientAddress,
      clientEmail: formData.clientEmail,
      clientPhone: formData.clientPhone,
      clientRef: formData.clientRef,
      gstRegistered: formData.gstRegistered,
      notes: 'Thank you for your business. Payment due within 7 days.',
      lineItems: formData.lineItems,
      template: selectedTemplate,
      theme,
      logo,
      convertedFromId: savedId,
    };
    const created = await repo.create('documents', row);
    await commitDocNumber('invoice', number);
    showToast('Converted to invoice');
    navigate({ tab: 'invoice', view: 'editor', docId: created.id });
  }

  if (!ready || !bizSettings) {
    return null;
  }

  const totals = formData.lineItems.reduce(
    (sum, it) => sum + (parseFloat(it.qty) || 0) * (parseFloat(it.price) || 0),
    0
  );

  return (
    <div className="invoice-editor">
      <div className="editor-toolbar">
        <button type="button" className="toolbar-back" onClick={onClose}>
          ← Back
        </button>
        <div className="toolbar-actions">
          <button type="button" onClick={undo} title="Undo (Ctrl+Z)">
            ↶ Undo
          </button>
          <button type="button" onClick={redo} title="Redo (Ctrl+Y)">
            ↷ Redo
          </button>
          {docType === 'quote' && (
            <button type="button" className="toolbar-convert" onClick={() => setShowConvert(true)}>
              Convert to Invoice
            </button>
          )}
          {docType === 'invoice' && (
            <button
              type="button"
              className="toolbar-status"
              onClick={() => setStatus((s) => (s === 'paid' ? 'unpaid' : 'paid'))}
            >
              Mark as {status === 'paid' ? 'Unpaid' : 'Paid'}
            </button>
          )}
          {savedId && (
            <button type="button" className="toolbar-delete" onClick={handleDelete}>
              Delete
            </button>
          )}
          <button type="button" className="toolbar-print" onClick={handlePrint}>
            🖨 Print / Export PDF
          </button>
          <button type="button" className="toolbar-save" onClick={handleSave}>
            Save
          </button>
        </div>
      </div>

      <div className="editor-body">
        <div className="editor-sidebar">
          <div className="field-group">
            <label>Document Type</label>
            <div className="type-toggle">
              <button
                type="button"
                className={docType === 'quote' ? 'active' : ''}
                disabled={!!savedId}
                onClick={() => setDocType('quote')}
              >
                Quote
              </button>
              <button
                type="button"
                className={docType === 'invoice' ? 'active' : ''}
                disabled={!!savedId}
                onClick={() => setDocType('invoice')}
              >
                Invoice
              </button>
            </div>
          </div>

          <div className="field-group">
            <label>Client</label>
            <button type="button" className="assign-client-btn" onClick={() => setShowClientPicker(true)}>
              {formData.clientName || 'Assign a Client'}
            </button>
          </div>

          <div className="field-row">
            <div className="field-group">
              <label>Doc Number</label>
              <input
                type="text"
                value={formData.docNumber}
                onChange={(e) => updateForm({ docNumber: e.target.value })}
              />
            </div>
            <div className="field-group">
              <label>Date</label>
              <input type="date" value={formData.docDate} onChange={(e) => updateForm({ docDate: e.target.value })} />
            </div>
          </div>

          {docType === 'invoice' && (
            <div className="field-group">
              <label>Due Date</label>
              <input type="date" value={formData.dueDate} onChange={(e) => updateForm({ dueDate: e.target.value })} />
            </div>
          )}

          <div className="field-group">
            <label>Client Name</label>
            <input type="text" value={formData.clientName} onChange={(e) => updateForm({ clientName: e.target.value })} />
          </div>
          <div className="field-group">
            <label>Client Address</label>
            <input type="text" value={formData.clientAddress} onChange={(e) => updateForm({ clientAddress: e.target.value })} />
          </div>
          <div className="field-row">
            <div className="field-group">
              <label>Client Email</label>
              <input type="email" value={formData.clientEmail} onChange={(e) => updateForm({ clientEmail: e.target.value })} />
            </div>
            <div className="field-group">
              <label>Client Phone</label>
              <input type="tel" value={formData.clientPhone} onChange={(e) => updateForm({ clientPhone: e.target.value })} />
            </div>
          </div>
          <div className="field-group">
            <label>Project / Reference (optional)</label>
            <input type="text" value={formData.clientRef} onChange={(e) => updateForm({ clientRef: e.target.value })} />
          </div>

          <div className="field-group line-items-group">
            <label>Line Items</label>
            {formData.lineItems.map((item, i) => (
              <div className="line-item-row" key={i}>
                <input
                  type="text"
                  placeholder="Description"
                  value={item.desc}
                  onChange={(e) => updateLineItem(i, 'desc', e.target.value)}
                  className="line-desc"
                />
                <input
                  type="number"
                  value={item.qty}
                  onChange={(e) => updateLineItem(i, 'qty', e.target.value)}
                  className="line-qty"
                />
                <input
                  type="number"
                  step="0.01"
                  value={item.price}
                  onChange={(e) => updateLineItem(i, 'price', e.target.value)}
                  className="line-price"
                />
                <button type="button" className="line-remove" onClick={() => removeLineItem(i)}>
                  ✕
                </button>
              </div>
            ))}
            <button type="button" className="add-line-btn" onClick={addLineItem}>
              + Add Line
            </button>
            <div className="line-items-total">Subtotal: ${totals.toFixed(2)}</div>
          </div>

          <div className="field-group checkbox-group">
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={formData.gstRegistered}
                onChange={(e) => updateForm({ gstRegistered: e.target.checked })}
              />
              Add GST (10%)
            </label>
          </div>

          <div className="field-group">
            <label>Notes</label>
            <textarea rows={3} value={formData.notes} onChange={(e) => updateForm({ notes: e.target.value })} />
          </div>

          <div className="field-group">
            <label>Template</label>
            <div className="template-options">
              {TEMPLATE_OPTIONS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={selectedTemplate === t.id ? 'active' : ''}
                  onClick={() => setSelectedTemplate(t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="editor-preview">
          <DocumentPreview
            selectedTemplate={selectedTemplate}
            theme={theme}
            formData={formData}
            bizSettings={bizSettings}
            logo={logo}
            docType={docType}
          />
        </div>
      </div>

      {showClientPicker && (
        <ClientPickerModal onClose={() => setShowClientPicker(false)} onPick={handlePickClient} />
      )}
      {showConvert && (
        <ConvertToInvoiceModal onClose={() => setShowConvert(false)} onConfirm={handleConvert} />
      )}
    </div>
  );
}
