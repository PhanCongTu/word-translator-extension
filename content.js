// Double-click a word -> popup with its translation in the sentence's context.
// extractSentence / pickWord come from sentence.js (listed first in the manifest).
(() => {
  let host, box, anchorRect;
  let seq = 0; // bumped on every show/hide; a response whose id != seq is stale

  document.addEventListener('dblclick', onDblClick);
  document.addEventListener('mousedown', (e) => {
    if (host && !e.composedPath().includes(host)) hide();
  }, true);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') hide();
  }, true);

  async function onDblClick(e) {
    if (!chrome.runtime?.id) return; // extension reloaded: this orphaned script stays quiet
    const path = e.composedPath();
    if ((host && path.includes(host)) || isEditable(path[0])) return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return;
    const range = sel.getRangeAt(0);
    if (isEditable(range.startContainer)) return;
    const picked = pickWord(range.toString());
    if (!picked) return;
    const block = blockOf(range.startContainer);
    if (!block) return;

    // Selection offsets are relative to its text node; measure from the block start instead.
    const before = document.createRange();
    before.setStart(block, 0);
    before.setEnd(range.startContainer, range.startOffset);
    const start = before.toString().length + picked.offset;
    let text = block.textContent;
    // Source newlines in normal HTML are just spaces; only preformatted text keeps line breaks.
    if (!/^(pre|break-spaces)/.test(getComputedStyle(block).whiteSpace)) text = text.replace(/\n/g, ' ');
    const sentence = extractSentence(text, start, start + picked.word.length);

    const id = ++seq;
    anchorRect = range.getBoundingClientRect();
    show();
    render(picked.word);
    let res;
    try {
      res = await chrome.runtime.sendMessage({ type: 'translate', word: picked.word, sentence });
    } catch {} // context invalidated / worker gone: handled as an error below, never thrown into the page
    res ??= { ok: false, error: 'Lỗi extension, hãy tải lại trang' };
    if (id === seq) render(picked.word, res);
  }

  function isEditable(node) {
    const el = node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement;
    return !!el && (el.isContentEditable || !!el.closest('input, textarea'));
  }

  // Closest ancestor that is not inline, so <b>/<a> inside a paragraph give the whole paragraph.
  function blockOf(node) {
    let el = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
    while (el && el !== document.body && el.parentElement
           && /^(inline|contents)/.test(getComputedStyle(el).display)) {
      el = el.parentElement;
    }
    return el;
  }

  function show() {
    if (!host) {
      host = document.createElement('word-translator-popup');
      // Inline style beats page rules on the host; inside, the shadow root isolates our CSS.
      host.style.cssText = 'all:initial;position:absolute;z-index:2147483647;visibility:hidden';
      const shadow = host.attachShadow({ mode: 'closed' });
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = chrome.runtime.getURL('popup.css');
      link.onload = link.onerror = () => { host.style.visibility = ''; place(); };
      box = document.createElement('div');
      box.className = 'popup';
      box.setAttribute('role', 'status');
      shadow.append(link, box);
    }
    if (!host.isConnected) document.documentElement.append(host);
    host.style.display = '';
  }

  function hide() {
    seq++;
    if (host) host.style.display = 'none';
  }

  // res undefined = loading; {ok:true,data} = result; {ok:false,error} = error.
  function render(word, res) {
    const head = el('div', 'word', word);
    box.replaceChildren(head);
    if (!res) {
      box.append(el('div', 'status', 'Đang dịch…'));
    } else if (res.ok) {
      head.append(el('span', 'pos', res.data.partOfSpeech));
      box.append(el('div', 'meaning', res.data.meaning), el('div', 'sentence', res.data.sentenceTranslation));
    } else {
      box.append(el('div', 'error', res.error || 'Server error'));
    }
    place();
  }

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    e.className = cls;
    e.textContent = text ?? '';
    return e;
  }

  // position:absolute in document coordinates so the popup scrolls with the word;
  // below the word, flipped above if it would leave the viewport, clamped horizontally.
  function place() {
    const gap = 6, margin = 8;
    const vw = document.documentElement.clientWidth, vh = document.documentElement.clientHeight;
    host.style.left = '0px'; // shrink-to-fit width depends on left; measure at full width
    const w = box.offsetWidth, h = box.offsetHeight;
    const left = Math.max(margin, Math.min(anchorRect.left, vw - w - margin));
    let top = anchorRect.bottom + gap;
    if (top + h > vh - margin && anchorRect.top - gap - h >= margin) top = anchorRect.top - gap - h;
    host.style.left = `${left + window.scrollX}px`;
    host.style.top = `${top + window.scrollY}px`;
  }
})();
