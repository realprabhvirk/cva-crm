import { renderDocumentHTML, DOCUMENT_CSS } from '../lib/documentRender';

export default function DocumentPreview({ selectedTemplate, theme, formData, bizSettings, logo, docType }) {
  const html = renderDocumentHTML({ selectedTemplate, theme, formData, bizSettings, logo, docType });
  return (
    <div className="cva-document-scope">
      <style>{DOCUMENT_CSS}</style>
      {/* eslint-disable-next-line react/no-danger */}
      <div dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}
