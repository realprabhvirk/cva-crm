import { useEffect, useRef } from 'react';
import { useLetterPagination } from './useLetterPagination';
import './LetterDocument.css';

// Plain-text-only paste inside a contenteditable region (matches the
// original letterhead's paste handler).
function handlePaste(e) {
  e.preventDefault();
  const text = (e.clipboardData || window.clipboardData).getData('text/plain');
  document.execCommand('insertText', false, text);
}

function EditableSpan({ className, placeholder, value, onChange, editable }) {
  const ref = useRef(null);

  useEffect(() => {
    if (ref.current && ref.current.textContent !== (value || '')) {
      ref.current.textContent = value || '';
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <span
      ref={ref}
      className={className}
      contentEditable={editable}
      suppressContentEditableWarning
      spellCheck={false}
      data-ph={placeholder}
      onPaste={handlePaste}
      onInput={(e) => onChange(e.currentTarget.textContent)}
    />
  );
}

function EditableDiv({ className, placeholder, value, onChange, editable }) {
  const ref = useRef(null);

  useEffect(() => {
    if (ref.current && ref.current.textContent !== (value || '')) {
      ref.current.textContent = value || '';
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      ref={ref}
      className={className}
      contentEditable={editable}
      suppressContentEditableWarning
      spellCheck={false}
      data-ph={placeholder}
      onPaste={handlePaste}
      onInput={(e) => onChange(e.currentTarget.textContent)}
    />
  );
}

export default function LetterDocument({
  bizSettings,
  logo,
  headline,
  onHeadlineChange,
  date,
  onDateChange,
  recipientName,
  onRecipientChange,
  body,
  onBodyChange,
  editable = true,
}) {
  const addressLines = (bizSettings.bizAddress || '').split('\n').filter(Boolean);
  const stageRef = useRef(null);
  const bodyRef = useRef(null);

  useLetterPagination({
    stageRef,
    firstBodyRef: bodyRef,
    initialBody: body,
    onBodyChange: onBodyChange,
    editable,
  });

  return (
    <div className="letter-scope">
      <div className="stage" ref={stageRef}>
        <div className="page">
          <svg className="decor" viewBox="0 0 210 297" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
            <rect x="0" y="0" width="210" height="4" fill="#1C9FE2" />
            <rect x="0" y="4" width="210" height="11" fill="#0C2C5E" />
            <polygon points="0,0 80,0 47,31 0,31" fill="#0C2C5E" />
            <polygon points="0,0 67,0 34,31 0,31" fill="#ffffff" />
            <polygon points="0,0 55,0 22,31 0,31" fill="#1C9FE2" />
            <polygon points="55,0 62,0 29,31 22,31" fill="#2E7BC4" opacity="0" />

            <rect x="0" y="293" width="210" height="4" fill="#1C9FE2" />
            <rect x="0" y="282" width="210" height="11" fill="#0C2C5E" />
            <polygon points="210,297 130,297 163,266 210,266" fill="#0C2C5E" />
            <polygon points="210,297 143,297 176,266 210,266" fill="#ffffff" />
            <polygon points="210,297 155,297 188,266 210,266" fill="#1C9FE2" />
          </svg>

          <div className="content">
            <div className="header">
              <div className="contact">
                {bizSettings.bizPhone && (
                  <div className="row">
                    <span className="lbl">P:</span>
                    {bizSettings.bizPhone}
                  </div>
                )}
                {bizSettings.bizEmail && (
                  <div className="row">
                    <span className="lbl">E:</span>
                    {bizSettings.bizEmail}
                  </div>
                )}
                {addressLines.length > 0 && (
                  <div className="row">
                    <span className="lbl">A:</span>
                    {addressLines[0]}
                    {addressLines.slice(1).map((line, i) => (
                      <span className="addr2" key={i}>
                        {line}
                      </span>
                    ))}
                  </div>
                )}
                {bizSettings.bizABN && (
                  <div className="row">
                    <span className="lbl">ABN:</span>
                    {bizSettings.bizABN}
                  </div>
                )}
              </div>
              <div className="divider" />
              <div className="brand">{logo && <img src={logo} alt={bizSettings.bizName} />}</div>
            </div>

            <div className="title-row">
              <EditableDiv
                className="headline"
                placeholder="HEADLINE"
                value={headline}
                onChange={onHeadlineChange}
                editable={editable}
              />
              <div className="date-wrap">
                Date:
                <EditableSpan
                  className="date-val"
                  placeholder="00/00/0000"
                  value={date}
                  onChange={onDateChange}
                  editable={editable}
                />
              </div>
            </div>

            <div className="to-line">
              <span className="to-lbl">TO</span>
              <EditableSpan
                className="to-val"
                placeholder="Recipient name"
                value={recipientName}
                onChange={onRecipientChange}
                editable={editable}
              />
            </div>

            <div
              ref={bodyRef}
              className="body"
              contentEditable={editable}
              suppressContentEditableWarning
              spellCheck={false}
              data-ph="Click here to write your letter…"
            />

            <div className="signature">
              <div className="sig-space">
                <img src="/signature.png" alt="" className="sig-image" />
              </div>
              <div className="sig-line" />
              <div className="sig-label">signature</div>
            </div>

            <div className="footer">
              <div className="frow">
              {bizSettings.bizPhone && (
                <div className="fitem">
                  <span className="ic">
                    <svg viewBox="0 0 24 24">
                      <path d="M6.6 10.8c1.4 2.8 3.8 5.1 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.5.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1C10.6 21 3 13.4 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.2.2 2.4.6 3.5.1.4 0 .8-.2 1l-2.3 2.3z" />
                    </svg>
                  </span>
                  <span>{bizSettings.bizPhone}</span>
                </div>
              )}
              {bizSettings.bizEmail && (
                <div className="fitem">
                  <span className="ic">
                    <svg viewBox="0 0 24 24">
                      <path d="M3 5h18c.6 0 1 .4 1 1v12c0 .6-.4 1-1 1H3c-.6 0-1-.4-1-1V6c0-.6.4-1 1-1zm9 7L4 6.8V7l8 5 8-5v-.2L12 12z" />
                    </svg>
                  </span>
                  <span>{bizSettings.bizEmail}</span>
                </div>
              )}
              {addressLines.length > 0 && (
                <div className="fitem">
                  <span className="ic">
                    <svg viewBox="0 0 24 24">
                      <path d="M12 2c-3.9 0-7 3.1-7 7 0 5.2 7 13 7 13s7-7.8 7-13c0-3.9-3.1-7-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z" />
                    </svg>
                  </span>
                  <span>
                    {addressLines.map((line, i) => (
                      <span key={i}>
                        {i > 0 && <br />}
                        {line}
                      </span>
                    ))}
                  </span>
                </div>
              )}
              </div>
              {/* The ABN sits on this second row: with phone, email, address
                  AND the ABN on one row it needed ~198mm of the 176mm
                  available, so every item wrapped onto two lines. */}
              {(bizSettings.bizInstagram || bizSettings.bizFacebook || bizSettings.bizABN) && (
              <div className="frow">
              {bizSettings.bizInstagram && (
                <div className="fitem">
                  <span className="ic">
                    <svg viewBox="0 0 24 24">
                      <path fillRule="evenodd" clipRule="evenodd" d="M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5zm0 2a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3V7a3 3 0 0 0-3-3H7z" />
                      <path fillRule="evenodd" clipRule="evenodd" d="M12 8.2a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 0 0 0-7.6zm0 2a1.8 1.8 0 1 1 0 3.6 1.8 1.8 0 0 1 0-3.6z" />
                      <circle cx="17.4" cy="6.6" r="1.1" />
                    </svg>
                  </span>
                  <span>{bizSettings.bizInstagram}</span>
                </div>
              )}
              {bizSettings.bizFacebook && (
                <div className="fitem">
                  <span className="ic">
                    <svg viewBox="0 0 24 24">
                      <path d="M14.5 3h-2.3C9.9 3 8.6 4.4 8.6 6.6V9H6.5v3.2h2.1V21H12v-8.8h2.4l.4-3.2H12V6.9c0-.7.3-1.1 1.2-1.1h1.3V3z" />
                    </svg>
                  </span>
                  <span>{bizSettings.bizFacebook}</span>
                </div>
              )}
              {bizSettings.bizABN && (
                <>
                  {(bizSettings.bizInstagram || bizSettings.bizFacebook) && <div className="fdiv" />}
                  <div className="abn">
                    <span className="lbl">ABN:</span> {bizSettings.bizABN}
                  </div>
                </>
              )}
              </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
