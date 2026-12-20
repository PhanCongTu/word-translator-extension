// Hover a word -> light frame; click it -> darker frame plus a small tip above it, both staying
// until the word is clicked again. Hovering a clicked word shows the full popup in the corner.
// Clicking a link navigates, so hovering one opens a box with a copy of its text to click instead.
// extractSentence / wordAt / splitWords / posLabel / spreadRow come from sentence.js (listed first in the manifest).
(() => {
  const TIP_SPACE = 26; // .tip height in popup.css (24px) + 2px for the frame's edge
  const LINK_DELAY = 250; // ms; time to cross from the link to its box, and no flicker when passing over links
  let host, popup, hoverFrame, linkBox;
  let shownLink = null; // link whose text is in linkBox
  let nextLink = null; // link linkBox should show once linkTimer fires; null = close
  let linkTimer;
  const linkWords = new Map(); // word element in linkBox -> Range of that word in the link itself
  let mouse = null; // last pointer position {x, y}, null when outside the page
  let queued = false;
  let enabled = false; // the switch in menu.html; off until the stored value is read
  let hovered = null; // pinned entry under the pointer; the popup shows it
  const pinned = new Map(); // Range of a clicked word -> { word, block, frame, tip, res }; no res = loading
  const spaced = new Map(); // block whose lines we spread -> { count of pinned words, restore() }

  document.addEventListener('mousemove', (e) => { mouse = { x: e.clientX, y: e.clientY }; queueUpdate(); }, true);
  document.documentElement.addEventListener('mouseleave', () => { mouse = null; queueUpdate(); });
  document.addEventListener('scroll', queueUpdate, true); // capture: also catches inner scrollers
  window.addEventListener('resize', queueUpdate);
  document.addEventListener('click', onClick, true);

  chrome.storage.local.get({ enabled: true }).then((stored) => setEnabled(stored.enabled));
  chrome.storage.local.onChanged.addListener((changes) => {
    if (changes.enabled) setEnabled(changes.enabled.newValue !== false);
  });

  function setEnabled(on) {
    enabled = on;
    if (!on) for (const range of [...pinned.keys()]) unpin(range); // also gives the page its line spacing back
    queueUpdate();
  }

  function queueUpdate() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; updateFrames(); });
  }

  function updateFrames() {
    for (const [range, entry] of pinned) {
      if (range.collapsed || !range.startContainer.isConnected) unpin(range); // the page removed the word
      else placeFrame(entry.frame, range);
    }
    placeTips();
    updateLinkBox();
    const range = mouse && wordRangeAt(mouse.x, mouse.y);
    const entry = range && pinned.get(pinnedLike(range));
    if (range && !entry) {
      ensureHost();
      placeFrame(hoverFrame, range);
    } else if (hoverFrame) hoverFrame.hidden = true;
    setHovered(entry || null);
  }

  // Open the box of the link under the pointer; keep it while the pointer is on the link or the box.
  function updateLinkBox() {
    const link = linkAtPointer();
    if (link !== nextLink) {
      nextLink = link;
      clearTimeout(linkTimer);
      if (link !== shownLink) linkTimer = setTimeout(showLink, LINK_DELAY, link);
    }
    for (const [e, range] of linkWords) e.classList.toggle('pinned', !!pinnedLike(range));
  }

  function linkAtPointer() {
    if (!mouse || !enabled || !chrome.runtime?.id) return null;
    const target = document.elementFromPoint(mouse.x, mouse.y);
    if (target && target === host) return shownLink; // the box is the only part that takes the pointer
    return isEditable(target) ? null : target?.closest('a[href], [role="link"]') ?? null;
  }

  function showLink(link) {
    shownLink = link;
    linkWords.clear();
    if (link) {
      ensureHost();
      linkBox.replaceChildren(...linkText(link));
    }
    if (linkBox) linkBox.hidden = !linkWords.size;
    if (linkWords.size) placeLinkBox(link);
    queueUpdate();
  }

  // Copy of the link's visible text, one element per word, registered in linkWords.
  function linkText(link) {
    const out = [];
    const walker = document.createTreeWalker(link, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let block = null;
    for (let node; (node = walker.nextNode());) {
      if (node.nodeName === 'BR') out.push(' ');
      if (node.nodeType !== Node.TEXT_NODE) continue;
      const all = document.createRange();
      all.selectNodeContents(node);
      if (!all.getClientRects().length) continue; // not rendered
      if (block !== (block = blockOf(node))) out.push(' ');
      for (const { text, picked } of splitWords(node.data)) {
        if (!picked) { out.push(text); continue; }
        const range = document.createRange();
        range.setStart(node, picked.start);
        range.setEnd(node, picked.start + picked.word.length);
        const e = el('span', 'link-word', text);
        linkWords.set(e, range);
        out.push(e);
      }
    }
    return out;
  }

  // Right under the hovered line of the link, else above it (leaving room for a tip), else by the pointer.
  function placeLinkBox(link) {
    const margin = 8;
    const { x, y } = mouse ?? { x: 0, y: 0 };
    const line = [...link.getClientRects()].find((r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom)
      ?? link.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = linkBox;
    const maxTop = window.innerHeight - margin - height;
    let top = line.bottom;
    if (top > maxTop) top = line.top - TIP_SPACE - height;
    if (top < 0) top = Math.min(y + 16, maxTop);
    const maxLeft = document.documentElement.clientWidth - margin - width;
    linkBox.style.top = `${top}px`;
    linkBox.style.left = `${Math.max(margin, Math.min(line.left, maxLeft))}px`;
  }

  function setHovered(entry) {
    if (entry === hovered) return;
    hovered?.tip.classList.remove('active');
    hovered = entry;
    hovered?.tip.classList.add('active'); // on top of neighbouring tips
    if (hovered) renderPopup(hovered);
    popup.hidden = !hovered;
  }

  function unpin(range) {
    const { block, frame, tip } = pinned.get(range);
    frame.remove();
    tip.remove();
    pinned.delete(range);
    const space = spaced.get(block);
    if (space && --space.count === 0) {
      spaced.delete(block);
      keepInPlace(range, space.restore);
    }
  }

  // Spread the lines of the word's block so the tip fits between two lines instead of covering text.
  // Only inline styles change: adding nodes inside the text would break pages that manage their own DOM.
  function makeRoom(range, block) {
    const space = spaced.get(block);
    if (space) return void space.count++;
    if (block === document.body) return; // loose text: would respace the whole page
    const css = getComputedStyle(block);
    const lineHeight = Math.ceil(range.getBoundingClientRect().height) + TIP_SPACE;
    if (parseFloat(css.lineHeight) >= lineHeight) return;
    const props = {
      'line-height': `${lineHeight}px`,
      'padding-top': `${parseFloat(css.paddingTop) + TIP_SPACE / 2}px`, // a first line only gets half the extra
    };
    const old = Object.keys(props).map((p) => [p, block.style.getPropertyValue(p), block.style.getPropertyPriority(p)]);
    const hadStyle = block.hasAttribute('style');
    const restore = () => {
      for (const [p, value, priority] of old) block.style.setProperty(p, value, priority);
      if (!hadStyle && !block.getAttribute('style')) block.removeAttribute('style');
    };
    keepInPlace(range, () => {
      for (const p in props) block.style.setProperty(p, props[p], 'important');
    }, TIP_SPACE + 2); // at the top edge, leave room for the tip to be seen
    // Fixed-height box: the word's bottom edge got pushed out of sight, so leave the text as it was.
    const r = range.getBoundingClientRect();
    if (isClipped(range.startContainer.parentElement, new DOMRect(r.left, r.bottom - 1, r.width, 1))) keepInPlace(range, restore);
    else spaced.set(block, { count: 1, restore });
  }

  // Run a layout change, then scroll so the word stays under the pointer (but not above minTop).
  function keepInPlace(range, change, minTop = -Infinity) {
    const before = Math.max(minTop, range.getBoundingClientRect().top);
    change();
    if (range.collapsed || !range.startContainer.isConnected) return;
    for (let p = range.startContainer.parentElement; p; p = p.parentElement) {
      const moved = range.getBoundingClientRect().top - before;
      if (Math.abs(moved) < 1) return;
      if (p === document.scrollingElement || /^(auto|scroll)$/.test(getComputedStyle(p).overflowY)) {
        p.scrollBy({ top: moved, behavior: 'instant' });
      }
    }
  }

  function onClick(e) {
    // detail: 0 = keyboard/scripted click, 2+ = double-click (would toggle straight back off).
    if (e.detail !== 1 || !window.getSelection().isCollapsed) return; // not collapsed: end of a drag-select
    const range = wordRangeAt(e.clientX, e.clientY);
    if (!range) return;
    const old = pinnedLike(range);
    if (old) unpin(old);
    else {
      ensureHost();
      const entry = { word: range.toString(), block: blockOf(range.startContainer), frame: el('div', 'frame pinned'), tip: el('div', 'tip') };
      entry.tip.setAttribute('role', 'status');
      host.shadow.append(entry.frame, entry.tip);
      pinned.set(range, entry);
      makeRoom(range, entry.block);
      renderTip(entry);
      translate(range, entry);
    }
    updateFrames();
  }

  async function translate(range, entry) {
    const { word, block } = entry;
    // Range offsets are relative to its text node; measure from the block start instead.
    const before = document.createRange();
    before.setStart(block, 0);
    before.setEnd(range.startContainer, range.startOffset);
    const start = before.toString().length;
    let text = block.textContent;
    // Source newlines in normal HTML are just spaces; only preformatted text keeps line breaks.
    if (!/^(pre|break-spaces)/.test(getComputedStyle(block).whiteSpace)) text = text.replace(/\n/g, ' ');
    const sentence = extractSentence(text, start, start + word.length);

    let res;
    try {
      res = await chrome.runtime.sendMessage({ type: 'translate', word, sentence });
    } catch {} // context invalidated / worker gone: handled as an error below, never thrown into the page
    entry.res = res ?? { ok: false, error: 'Lỗi extension, hãy tải lại trang' };
    renderTip(entry);
    if (entry === hovered) renderPopup(entry);
    updateFrames(); // the tip changed width
  }

  // Range of the translatable word under a viewport point, or null.
  function wordRangeAt(x, y) {
    if (!enabled) return null;
    if (!chrome.runtime?.id) return null; // extension reloaded: this orphaned script stays quiet
    const target = document.elementFromPoint(x, y);
    if (target && target === host) {
      const range = linkWords.get(host.shadow.elementFromPoint(x, y));
      return range && !range.collapsed && range.startContainer.isConnected ? range : null;
    }
    if (!target || isEditable(target) || isInteractive(target)) return null;
    const caret = document.caretRangeFromPoint(x, y);
    const node = caret?.startContainer;
    if (node?.nodeType !== Node.TEXT_NODE) return null;
    // Over the right half of the last letter the caret is already past the word: try one back.
    for (const offset of [caret.startOffset, caret.startOffset - 1]) {
      const picked = wordAt(node.data, offset);
      if (!picked) continue;
      const range = document.createRange();
      range.setStart(node, picked.start);
      range.setEnd(node, picked.start + picked.word.length);
      // The caret snaps to the nearest text, so check that the pointer is really on the word.
      for (const r of range.getClientRects()) {
        if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return range;
      }
    }
    return null;
  }

  function pinnedLike(range) {
    for (const p of pinned.keys()) {
      if (p.startContainer === range.startContainer && p.startOffset === range.startOffset) return p;
    }
    return null;
  }

  // Clicking these already does something; translating too would navigate away or submit.
  function isInteractive(target) {
    return !!target.closest('a, button, select, label, summary, [role="button"], [role="link"]')
      || getComputedStyle(target).cursor === 'pointer';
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

  function ensureHost() {
    if (!host) {
      host = document.createElement('word-translator-popup');
      // Inline style beats page rules on the host; inside, the shadow root isolates our CSS.
      host.style.cssText = 'all:initial;position:absolute;top:0;left:0;z-index:2147483647;visibility:hidden';
      host.shadow = host.attachShadow({ mode: 'closed' });
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = chrome.runtime.getURL('popup.css');
      link.onload = link.onerror = () => { host.style.visibility = ''; updateFrames(); };
      hoverFrame = el('div', 'frame');
      hoverFrame.hidden = true;
      popup = el('div', 'popup');
      popup.hidden = true;
      linkBox = el('div', 'link-box');
      linkBox.hidden = true;
      host.shadow.append(link, hoverFrame, linkBox, popup);
    }
    if (!host.isConnected) document.documentElement.append(host);
  }

  // Loading or error line, or null when the translation is there.
  function statusLine({ res }) {
    if (!res) return el('div', 'status', 'Đang dịch…');
    return res.ok ? null : el('div', 'error', res.error || 'Server error');
  }

  function renderTip(entry) {
    const status = statusLine(entry);
    if (status) return entry.tip.replaceChildren(status);
    entry.tip.replaceChildren(...details(entry.res.data));
  }

  function renderPopup(entry) {
    const status = statusLine(entry);
    if (status) return popup.replaceChildren(el('div', 'word', entry.word), status);
    const { otherMeanings, family, prepositions, ...main } = entry.res.data;
    popup.replaceChildren(item({ ...main, word: entry.word }));
    const sections = [['Nghĩa khác', otherMeanings], ['Họ từ', family], ['Giới từ đi kèm', prepositions]];
    for (const [title, items] of sections) {
      if (items?.length) popup.append(el('div', 'title', title), ...items.map(item));
    }
  }

  // "word" in its part of speech's colour, then the same details as the tip.
  function item(data) {
    const e = el('div', 'item');
    e.append(el('span', `word ${posClass(data.partOfSpeech)}`, data.word), ' ', ...details(data));
    return e;
  }

  // (n) /ipa/ meaning, leaving out what is missing.
  function details({ meaning, partOfSpeech, ipa }) {
    const pos = posLabel(partOfSpeech);
    return [
      ...(pos ? [el('span', `pos ${posClass(partOfSpeech)}`, pos), ' '] : []),
      ...(ipa ? [el('span', 'ipa', ipa), ' '] : []),
      el('span', 'meaning', meaning),
    ];
  }

  // Colour class from popup.css, e.g. "pos-adj".
  function posClass(partOfSpeech) {
    return `pos-${posLabel(partOfSpeech).slice(1, -1) || 'other'}`;
  }

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    e.className = cls;
    e.textContent = text ?? '';
    return e;
  }

  // Document coordinates, so frames follow normal page scrolling without any script.
  function placeFrame(frame, range) {
    const r = range.getBoundingClientRect();
    frame.hidden = isClipped(range.startContainer.parentElement, r);
    const pad = 2;
    frame.style.left = `${r.left + window.scrollX - pad}px`;
    frame.style.top = `${r.top + window.scrollY - pad}px`;
    frame.style.width = `${r.width + 2 * pad}px`;
    frame.style.height = `${r.height + 2 * pad}px`;
  }

  // Above the word; below it only when the word is at the very top of the document.
  // Tips on the same line are moved sideways so they sit next to each other.
  function placeTips() {
    const margin = 8, gap = 4;
    const max = document.documentElement.clientWidth - margin;
    const tips = [];
    for (const [range, { frame, tip }] of pinned) {
      tip.hidden = frame.hidden;
      if (tip.hidden) continue;
      const r = range.getBoundingClientRect();
      let top = r.top + window.scrollY - TIP_SPACE;
      if (top < 0) top = r.bottom + window.scrollY + 2;
      tip.style.top = `${top}px`;
      tip.style.maxWidth = ''; // undo an earlier shrink before measuring
      tips.push({ tip, top, want: r.left });
    }
    tips.sort((a, b) => a.top - b.top);
    while (tips.length) {
      const next = tips.findIndex((t) => t.top - tips[0].top >= TIP_SPACE - 2); // first tip of a lower line
      const row = tips.splice(0, next < 0 ? tips.length : next).sort((a, b) => a.want - b.want);
      const room = max - margin - gap * (row.length - 1);
      if (row.reduce((sum, t) => sum + t.tip.offsetWidth, 0) > room) {
        for (const t of row) t.tip.style.maxWidth = `${Math.floor(room / row.length)}px`;
      }
      for (const t of row) t.width = t.tip.offsetWidth;
      spreadRow(row, margin, max, gap).forEach((left, i) => { row[i].tip.style.left = `${left + window.scrollX}px`; });
    }
  }

  // True when the word is not rendered or is scrolled out of an inner scroll container.
  function isClipped(node, r) {
    if (!r.width) return true;
    for (let p = node; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
      if (getComputedStyle(p).overflowY === 'visible' || !p.clientHeight) continue;
      const c = p.getBoundingClientRect();
      if (r.bottom <= c.top || r.top >= c.bottom || r.right <= c.left || r.left >= c.right) return true;
    }
    return false;
  }
})();
