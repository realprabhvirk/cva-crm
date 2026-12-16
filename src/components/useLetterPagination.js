import { useEffect, useRef } from 'react';

// =====================================================================
// Pagination engine for LetterDocument's ".body" (contentEditable letter
// text). Ported from letterhead/index.html — see that file for the full
// design rationale. The body is the only region that flows across pages;
// header/title/"To" line stay fixed on page 1, and continuation pages are
// built by cloning page 1's decor/footer/signature markup (captured once
// on mount) rather than re-rendering through React, since React only
// knows about the single ".page" it rendered in JSX and won't disturb
// extra ".page" siblings appended alongside it.
//
// Strategy: on every debounced input, merge all body content back onto
// page 1, drop every page after it, then re-split that merged content
// forward into as many pages as it needs. Rebuilding from scratch each
// time is what makes shrinking (deleting text / dropping pages) work for
// free — there's nothing to "merge back up" since we always start over
// from a single source.
// =====================================================================

const MAX_PAGES = 500;
const EPS = 0.5; // px tolerance for layout rounding
const DEBOUNCE_MS = 180;

function htmlToElement(html) {
  const tmpl = document.createElement('template');
  tmpl.innerHTML = html.trim();
  return tmpl.content.firstElementChild;
}

// Find the boundary (node, offset) where the FIRST overflowing line of
// `container` begins, walking text nodes / <br> in document order and
// using getClientRects() (one rect per wrapped visual line) so the split
// lands exactly at a line start — never mid-line.
function findSplitBoundary(container, maxBottom) {
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
    acceptNode(n) {
      if (n.nodeType === 3) return n.textContent.length ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
      if (n.nodeType === 1 && n.tagName === 'BR') return NodeFilter.FILTER_ACCEPT;
      return NodeFilter.FILTER_SKIP; // descend into wrapper elements (div/p/b/i/span…)
    },
  });

  let node;
  const probe = document.createRange();
  while ((node = walker.nextNode())) {
    if (node.nodeType === 3) {
      probe.selectNodeContents(node);
      const rects = probe.getClientRects();
      const lastRect = rects[rects.length - 1];
      if (!lastRect || lastRect.bottom <= maxBottom + EPS) continue; // whole node fits

      let lo = 0;
      let hi = node.textContent.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        probe.setStart(node, mid);
        probe.setEnd(node, mid + 1);
        const r = probe.getClientRects();
        const b = r.length ? r[r.length - 1].bottom : probe.getBoundingClientRect().bottom;
        if (b > maxBottom + EPS) hi = mid;
        else lo = mid + 1;
      }
      return { node, offset: lo };
    } else {
      const rect = node.getBoundingClientRect();
      if (rect.bottom > maxBottom + EPS) {
        const parent = node.parentNode;
        return { node: parent, offset: Array.prototype.indexOf.call(parent.childNodes, node) };
      }
    }
  }

  // Fallback: no measurable leaf overflowed individually (e.g. a lone
  // oversized pasted element) — split between children instead.
  const kids = container.childNodes;
  for (let i = 0; i < kids.length; i++) {
    const k = kids[i];
    if (k.nodeType === 1 && k.getBoundingClientRect().bottom > maxBottom + EPS) {
      return { node: container, offset: i };
    }
  }
  return null;
}

// =====================================================================
// Body text <-> DOM
//
// The body is persisted as PLAIN TEXT whose only structural character is
// '\n' (a blank line between paragraphs is just two consecutive '\n').
// Storing text rather than HTML keeps the round trip free of any
// sanitisation/XSS surface — nothing read back from storage is ever
// parsed as markup.
//
// In the DOM a line break is a <br> and the lines are bare text nodes: a
// FLAT structure with no block wrappers. That flatness is load-bearing
// for pagination. When extractOverflow() splits a long paragraph across a
// page boundary it carries bare text nodes onto the next page, so merging
// the pages back together simply re-joins the two halves. Block wrappers
// instead survive the split as two separate <div>s, indistinguishable
// from a real line break — which is how a spurious paragraph break used
// to appear at every page boundary.
//
// Typing still produces browser-generated <div> blocks, so the serializer
// understands both dialects; reflow() then rewrites the body through
// deserializeTextToBody() to bring it back to flat form.
// =====================================================================

const BLOCK_TAGS = new Set([
  'ADDRESS', 'ARTICLE', 'ASIDE', 'BLOCKQUOTE', 'DD', 'DIV', 'DL', 'DT', 'FIGCAPTION', 'FIGURE',
  'FOOTER', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'HEADER', 'LI', 'MAIN', 'NAV', 'OL', 'P', 'PRE',
  'SECTION', 'TABLE', 'TD', 'TH', 'TR', 'UL',
]);

function isBlockElement(node) {
  return node.nodeType === 1 && BLOCK_TAGS.has(node.tagName);
}

// A <br> that closes a block element is the browser's filler for an
// otherwise-empty line (Chrome writes a blank line as "<div><br></div>");
// the block's own line break already accounts for it.
//
// A trailing <br> at the very end of the LAST page is also a filler: a
// contenteditable needs one there to render (and let the caret reach) an
// empty final line, and Chrome consumes it when text is typed at that
// position. Counting it would add a phantom newline; not emitting one at
// all makes Chrome eat a REAL break instead, silently collapsing every
// blank line the moment the user types after it. It is only a filler on
// the final page — a <br> ending an earlier page is a real break that the
// paginator happened to split on.
function isFillerBr(br, parent, parentIsRoot, isLastRoot) {
  if (br.nextSibling) return false;
  return parentIsRoot ? !!isLastRoot : isBlockElement(parent);
}

// Serializes every page body as ONE continuous stream — never per-page
// then joined — so a paragraph split across a page boundary is rejoined
// rather than gaining a line break. Pass `stopAt` ({node, offset}) to
// serialize only the content preceding that DOM position; the length of
// the result is then that position's offset in the stored text.
export function serializeBodyToText(bodyEls, stopAt) {
  const lines = [];
  let cur = '';
  let pending = true; // a line is open and must be emitted at the end
  let done = false;

  function closeLine(keepPending) {
    lines.push(cur);
    cur = '';
    pending = keepPending;
  }

  function walk(node, isRoot, isLastRoot) {
    const kids = node.childNodes;
    for (let i = 0; i < kids.length; i++) {
      if (done) return;
      if (stopAt && stopAt.node === node && stopAt.offset === i) {
        done = true;
        return;
      }
      const child = kids[i];
      if (child.nodeType === 3) {
        if (stopAt && stopAt.node === child) {
          cur += child.textContent.slice(0, stopAt.offset);
          done = true;
          return;
        }
        cur += child.textContent;
        pending = true;
      } else if (child.nodeType === 1) {
        if (child.tagName === 'BR') {
          if (!isFillerBr(child, node, isRoot, isLastRoot)) closeLine(true);
        } else if (isBlockElement(child)) {
          // Opening a block always leaves a line under construction: either
          // it adopts the empty line a preceding <br> opened, or it starts a
          // fresh one. Dropping that line here would under-count by one
          // newline when a caret probe stops at the block's first child.
          if (cur !== '') closeLine(true);
          pending = true;
          walk(child, false);
          if (done) return;
          closeLine(false);
        } else {
          walk(child, false); // inline wrapper (b/i/span…) — no line break
        }
      }
    }
    if (done) return;
    if (stopAt && stopAt.node === node && stopAt.offset === kids.length) done = true;
  }

  for (let i = 0; i < bodyEls.length; i++) {
    if (done) break;
    walk(bodyEls[i], true, i === bodyEls.length - 1);
  }
  if (pending) lines.push(cur);
  return lines.join('\n');
}

// Exact inverse of serializeBodyToText(): rebuilds the flat text+<br>
// structure. Returns a fragment so the caller controls insertion.
export function deserializeTextToBody(text) {
  const frag = document.createDocumentFragment();
  const str = String(text == null ? '' : text);
  const lines = str.split('\n');
  for (let i = 0; i < lines.length; i++) {
    if (i > 0) frag.appendChild(document.createElement('br'));
    if (lines[i]) frag.appendChild(document.createTextNode(lines[i]));
  }
  // Trailing filler so an empty final line is rendered and reachable — see
  // isFillerBr(). Without it Chrome consumes the last real <br> on the next
  // keystroke and the blank line is lost.
  if (str.endsWith('\n')) frag.appendChild(document.createElement('br'));
  return frag;
}

function replaceBodyContent(bodyEl, frag) {
  while (bodyEl.firstChild) bodyEl.removeChild(bodyEl.firstChild);
  bodyEl.appendChild(frag);
}

// Caret offsets are measured against the SERIALIZED text, so a <br>
// counts as its '\n'. Counting only characters in text nodes makes "end
// of a line" and "start of the next line" the same offset, which parks
// the caret on the wrong line after pressing Enter.
function serializedCaretOffset(bodyEls, node, offset) {
  return serializeBodyToText(bodyEls, { node, offset }).length;
}

// Inverse of serializedCaretOffset. Only ever runs against the flat form
// (reflow rebuilds the body before restoring), so block-close breaks need
// no accounting here.
function findPositionAtSerializedOffset(bodyEls, target) {
  let count = 0;
  let last = null;

  function walk(node, isRoot, isLastRoot) {
    const kids = node.childNodes;
    for (let i = 0; i < kids.length; i++) {
      const child = kids[i];
      if (child.nodeType === 3) {
        const len = child.textContent.length;
        if (target <= count + len) return { node: child, offset: target - count };
        count += len;
        last = { node: child, offset: len };
      } else if (child.nodeType === 1) {
        if (child.tagName === 'BR') {
          if (isFillerBr(child, node, isRoot, isLastRoot)) continue;
          if (target <= count) return { node, offset: i };
          count += 1;
          last = { node, offset: i + 1 };
        } else {
          const hit = walk(child, false, false);
          if (hit) return hit;
        }
      }
    }
    return null;
  }

  for (let i = 0; i < bodyEls.length; i++) {
    const hit = walk(bodyEls[i], true, i === bodyEls.length - 1);
    if (hit) return hit;
  }
  return last || { node: bodyEls[bodyEls.length - 1], offset: 0 };
}

// stageRef: ref to the ".stage" container (holds all ".page" elements)
// firstBodyRef: ref to page 1's ".body" contentEditable div
// initialBody: the body text to seed page 1 with on mount (not re-synced
//   on prop changes, matching the rest of this document's editable fields)
// onBodyChange(text): called with the merged plain-text body after a
//   reflow settles (only when it actually changed)
// editable: whether continuation pages should be created as editable
export function useLetterPagination({ stageRef, firstBodyRef, initialBody, onBodyChange, editable }) {
  const onBodyChangeRef = useRef(onBodyChange);
  onBodyChangeRef.current = onBodyChange;
  const editableRef = useRef(editable);
  editableRef.current = editable;

  useEffect(() => {
    const stage = stageRef.current;
    const firstBodyEl = firstBodyRef.current;
    const firstPageEl = firstBodyEl.closest('.page');
    if (!stage || !firstBodyEl || !firstPageEl) return undefined;

    const seedText = initialBody || '';
    if (serializeBodyToText([firstBodyEl]) !== seedText) {
      replaceBodyContent(firstBodyEl, deserializeTextToBody(seedText));
    }

    // Captured once — mirrors the vanilla letterhead script. Footer/decor
    // never change after mount in practice (bizSettings loads once before
    // the editor renders), so a live snapshot here is safe.
    const decorHTML = firstPageEl.querySelector('.decor').outerHTML;
    const footerHTML = firstPageEl.querySelector('.footer').outerHTML;
    const signatureHTML = firstPageEl.querySelector('.signature').outerHTML;

    let pages = [{ pageEl: firstPageEl, bodyEl: firstBodyEl }];
    let isReflowing = false;
    let debounceTimer = null;
    let lastEmitted = initialBody || '';

    function createContinuationPage() {
      const pageEl = document.createElement('div');
      pageEl.className = 'page';
      pageEl.appendChild(htmlToElement(decorHTML));

      const contentEl = document.createElement('div');
      contentEl.className = 'content';

      const bodyEl = document.createElement('div');
      bodyEl.className = 'body';
      bodyEl.setAttribute('contenteditable', editableRef.current ? 'true' : 'false');
      bodyEl.setAttribute('spellcheck', 'false');
      contentEl.appendChild(bodyEl);

      contentEl.appendChild(htmlToElement(footerHTML));
      pageEl.appendChild(contentEl);
      return { pageEl, bodyEl };
    }

    function ensurePage(idx) {
      if (pages[idx]) return;
      const p = createContinuationPage();
      pages[idx - 1].pageEl.after(p.pageEl);
      pages[idx] = p;
    }

    function overflows(bodyEl) {
      return bodyEl.scrollHeight > bodyEl.clientHeight + EPS;
    }

    function extractOverflow(bodyEl) {
      const maxBottom = bodyEl.getBoundingClientRect().top + bodyEl.clientHeight;
      const boundary = findSplitBoundary(bodyEl, maxBottom);
      if (!boundary) return null;
      const range = document.createRange();
      range.setStart(boundary.node, boundary.offset);
      range.setEnd(bodyEl, bodyEl.childNodes.length);
      const frag = range.extractContents();
      return frag.childNodes.length ? frag : null;
    }

    function mergeAllIntoFirstPage() {
      const firstBody = pages[0].bodyEl;
      for (let i = 1; i < pages.length; i++) {
        const srcBody = pages[i].bodyEl;
        while (srcBody.firstChild) firstBody.appendChild(srcBody.firstChild);
      }
    }

    function removeExtraPages() {
      for (let i = pages.length - 1; i >= 1; i--) pages[i].pageEl.remove();
      pages.length = 1;
      const sig = pages[0].pageEl.querySelector('.signature');
      if (sig) sig.remove();
    }

    function splitLoop() {
      let i = 0;
      while (i < pages.length && i < MAX_PAGES) {
        const bodyEl = pages[i].bodyEl;
        if (overflows(bodyEl)) {
          const frag = extractOverflow(bodyEl);
          if (frag) {
            ensurePage(i + 1);
            const nextBody = pages[i + 1].bodyEl;
            nextBody.insertBefore(frag, nextBody.firstChild);
          }
        }
        i++;
      }
    }

    // The signature block only belongs on the last page. Attach it there,
    // and if that page now overflows because of the extra height it
    // takes, push the minimal tail of content forward and repeat.
    function finalizeSignature() {
      let guard = 0;
      while (guard++ < MAX_PAGES) {
        const lastIdx = pages.length - 1;
        const last = pages[lastIdx];
        let sig = last.pageEl.querySelector('.signature');
        if (!sig) {
          sig = htmlToElement(signatureHTML);
          last.pageEl.querySelector('.content').insertBefore(sig, last.pageEl.querySelector('.footer'));
        }
        if (!overflows(last.bodyEl)) break;
        const frag = extractOverflow(last.bodyEl);
        if (!frag) break;
        ensurePage(lastIdx + 1);
        const nextBody = pages[lastIdx + 1].bodyEl;
        nextBody.insertBefore(frag, nextBody.firstChild);
        sig.remove();
      }
    }

    function saveCaret() {
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0) return null;
      const range = sel.getRangeAt(0);
      let pageIdx = -1;
      for (let i = 0; i < pages.length; i++) {
        if (pages[i].bodyEl.contains(range.startContainer)) {
          pageIdx = i;
          break;
        }
      }
      if (pageIdx === -1) return null;
      // Serializing the stream up to and including the caret's page yields
      // the global offset directly — no per-page summing needed.
      const upToCaret = pages.slice(0, pageIdx + 1).map((p) => p.bodyEl);
      try {
        return { global: serializedCaretOffset(upToCaret, range.startContainer, range.startOffset) };
      } catch {
        return null;
      }
    }

    // Safety net (independent of the isBlurTriggered flag below): never pull
    // the caret back into the letter body if the user has already moved focus
    // somewhere else (headline / date / to-line / anything outside the body).
    // Focus that is unset or still inside a body page is fair game to restore.
    function focusIsStillOnBody() {
      const active = document.activeElement;
      if (!active || active === document.body) return true;
      return !!(active.closest && active.closest('.body'));
    }

    function restoreCaret(saved) {
      if (!saved) return;
      // Checked before the selection is mutated, not just before .focus():
      // re-pointing the Selection into the body would drag the visible caret
      // (and in some browsers focus itself) away from whatever the user just
      // clicked, which is the exact behaviour this guard exists to prevent.
      if (!focusIsStillOnBody()) return;
      const bodyEls = pages.map((p) => p.bodyEl);
      const pos = findPositionAtSerializedOffset(bodyEls, saved.global);
      const body = pos.node.nodeType === 1 ? pos.node.closest('.body') : pos.node.parentNode.closest('.body');
      if (!body) return;
      const range = document.createRange();
      range.setStart(pos.node, pos.offset);
      range.collapse(true);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      body.focus();
    }

    // isBlurTriggered: focus is leaving the body, so there is no caret worth
    // preserving — repaginate as normal but skip the caret restore entirely,
    // otherwise it would steal focus back from whatever the user just clicked.
    function reflow(isBlurTriggered = false) {
      if (isReflowing) return;
      isReflowing = true;
      try {
        const savedCaret = isBlurTriggered ? null : saveCaret();
        mergeAllIntoFirstPage();
        removeExtraPages();
        // Read the merged body (which may hold browser-generated <div>
        // blocks from typing) into text, then rebuild it flat so the split
        // below carries bare text nodes across page boundaries. Capturing
        // here — before splitLoop() — also means the emitted text is never
        // measured across a page break.
        const mergedText = serializeBodyToText([pages[0].bodyEl]);
        replaceBodyContent(pages[0].bodyEl, deserializeTextToBody(mergedText));
        splitLoop();
        finalizeSignature();
        if (!isBlurTriggered) restoreCaret(savedCaret);
        if (mergedText !== lastEmitted) {
          lastEmitted = mergedText;
          onBodyChangeRef.current(mergedText);
        }
      } finally {
        isReflowing = false;
      }
    }

    function scheduleReflow() {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => reflow(), DEBOUNCE_MS);
    }

    function flushReflow(isBlurTriggered = false) {
      clearTimeout(debounceTimer);
      reflow(isBlurTriggered);
    }

    function onInput(e) {
      if (e.target.closest && e.target.closest('.body')) scheduleReflow();
    }
    function onPaste(e) {
      const el = e.target.closest && e.target.closest('.body');
      if (!el) return;
      e.preventDefault();
      const text = (e.clipboardData || window.clipboardData).getData('text/plain');
      document.execCommand('insertText', false, text);
    }
    // Flush immediately on blur (e.g. clicking "Save") so state isn't
    // left stale behind the debounce window. Flagged as blur-triggered so
    // the flush repaginates without yanking the caret back into the body.
    function onBlur(e) {
      if (e.target.closest && e.target.closest('.body')) flushReflow(true);
    }

    stage.addEventListener('input', onInput);
    stage.addEventListener('paste', onPaste);
    stage.addEventListener('blur', onBlur, true);

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => reflow());
    }
    reflow();

    return () => {
      clearTimeout(debounceTimer);
      stage.removeEventListener('input', onInput);
      stage.removeEventListener('paste', onPaste);
      stage.removeEventListener('blur', onBlur, true);
    };
    // Intentionally mount-only: body pagination owns the DOM after this;
    // `initialBody` seeds it once, matching the rest of this document's
    // editable fields (headline/date/recipient) which also sync once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
