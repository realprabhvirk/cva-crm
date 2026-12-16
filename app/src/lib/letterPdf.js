// =====================================================================
// Letter -> real A4 PDF.
//
// Why this exists: printing the letter straight from the browser
// (window.print) depends on the browser honouring `@page { margin: 0 }`.
// Desktop Chrome does. Safari on iPad does not: it adds its own margins
// plus a URL/date/page-number header and footer, so each 210x297mm letter
// page no longer fits on a sheet. The page gets clipped at the left and
// right edges and the bottom of every page spills onto the next sheet.
//
// Building the PDF ourselves takes the browser's print layout out of the
// picture: every letter page becomes exactly one A4 PDF page, which iOS
// (and every other OS) then prints scaled to the printer's paper.
// =====================================================================

const A4_W_MM = 210;
const A4_H_MM = 297;
// 3x CSS pixels ≈ 288 dpi: sharp on paper, and each page canvas
// (≈2380x3370 px) stays well under iOS Safari's canvas size limit.
const RENDER_SCALE = 3;
const JPEG_QUALITY = 0.92;

// Runs on html2canvas's cloned copy of the document, never the live one.
function prepareClone(clonedDoc) {
  clonedDoc.querySelectorAll('.letter-scope .page').forEach((page) => {
    page.style.boxShadow = 'none';

    // html2canvas draws inline SVGs by serialising them to standalone
    // images, which drops fills that come from the stylesheet (e.g. the
    // white footer icons). Copy the computed fill onto each <svg> so it
    // survives.
    const view = clonedDoc.defaultView;
    page.querySelectorAll('svg').forEach((svg) => {
      if (!svg.getAttribute('fill')) {
        svg.setAttribute('fill', view.getComputedStyle(svg).fill);
      }
    });
  });
}

export function letterPdfFileName(headline, recipientName) {
  const parts = [headline, recipientName]
    .map((s) => (s || '').trim().replace(/[\s,.;:]+$/, ''))
    .filter((s) => s && s !== 'HEADLINE');
  const base = (parts.join(' - ') || 'Letter').replace(/[\\/:*?"<>|]+/g, '').slice(0, 80);
  return `${base}.pdf`;
}

// pageEls: the letter's ".page" elements, in order.
// Returns a PDF Blob with one A4 page per element.
export async function buildLetterPdf(pageEls) {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import('html2canvas-pro'),
    import('jspdf'),
  ]);

  if (document.fonts && document.fonts.ready) await document.fonts.ready;

  const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });

  // Hides empty-field placeholders and the focus tint (same as the
  // @media print rules). Must be on the LIVE page: html2canvas turns
  // ::before placeholders into real elements while cloning, before any
  // onclone hook could remove them.
  const scope = pageEls[0] && pageEls[0].closest('.letter-scope');
  if (scope) scope.classList.add('pdf-export');
  try {
    for (let i = 0; i < pageEls.length; i++) {
      const canvas = await html2canvas(pageEls[i], {
        scale: RENDER_SCALE,
        backgroundColor: '#ffffff',
        useCORS: true,
        logging: false,
        onclone: prepareClone,
      });
      const img = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
      // Free the bitmap straight away; iPad memory is the tight constraint.
      canvas.width = 0;
      canvas.height = 0;

      if (i > 0) pdf.addPage('a4', 'portrait');
      pdf.addImage(img, 'JPEG', 0, 0, A4_W_MM, A4_H_MM, undefined, 'FAST');
    }
  } finally {
    if (scope) scope.classList.remove('pdf-export');
  }

  return pdf.output('blob');
}
