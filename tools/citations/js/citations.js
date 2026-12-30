/* Synapse Citation Generator Controller */
(() => {
  const Fetchers = window.SynapseCite.Fetchers;
  const Fmt = window.SynapseCite.Formatters;
  const STORAGE_KEY = 'synapse-citation-lists';

  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  let store = loadStore();
  let activeStyle = 'ieee';
  let sortMode = 'added';
  let searchQuery = '';

  function loadStore() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (parsed && Array.isArray(parsed.lists) && parsed.lists.length) return parsed;
    } catch (_) {}
    return {
      activeListId: 'default',
      lists: [{ id: 'default', name: 'My References', items: [] }]
    };
  }

  function saveStore() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(store)); } catch (_) {}
  }

  const getActiveList = () => store.lists.find(l => l.id === store.activeListId) || store.lists[0];

  function flash(msg, isError = false) {
    const el = $('#citeStatus');
    if (!el) return;
    if (!msg) { el.classList.add('hidden'); return; }
    el.textContent = msg;
    el.className = isError ? 'status-banner error' : 'status-banner';
    clearTimeout(flash._t);
    flash._t = setTimeout(() => el.classList.add('hidden'), 3200);
  }

  function readForm() {
    return {
      id: `ref_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type: $('#citeType').value,
      title: $('#citeTitle').value.trim(),
      authors: Fetchers.parseAuthorsText($('#citeAuthors').value),
      journal: $('#citeJournal').value.trim(),
      year: $('#citeYear').value.trim(),
      volume: $('#citeVolume').value.trim(),
      issue: $('#citeIssue').value.trim(),
      pages: $('#citePages').value.trim(),
      publisher: $('#citePublisher').value.trim(),
      doi: $('#citeDoi').value.trim(),
      url: $('#citeUrl').value.trim()
    };
  }

  function writeForm(entry) {
    if (entry.type) $('#citeType').value = entry.type;
    $('#citeTitle').value = entry.title || '';
    $('#citeAuthors').value = Fetchers.authorsToText(entry.authors);
    $('#citeJournal').value = entry.journal || '';
    $('#citeYear').value = entry.year || '';
    $('#citeVolume').value = entry.volume || '';
    $('#citeIssue').value = entry.issue || '';
    $('#citePages').value = entry.pages || '';
    $('#citePublisher').value = entry.publisher || '';
    $('#citeDoi').value = entry.doi || '';
    $('#citeUrl').value = entry.url || '';
    updateLivePreview();
  }

  function updateLivePreview() {
    const entry = readForm();
    const hasData = entry.title || (entry.authors && entry.authors.length);
    const box = $('#livePreview');
    if (!hasData) {
      box.textContent = 'Enter a DOI, PubMed ID, or fill in the fields above to preview your citation.';
      box.classList.add('muted');
      return;
    }
    box.classList.remove('muted');
    const list = getActiveList();
    box.textContent = Fmt.format(entry, activeStyle, list.items.length + 1);
  }

  function getFilteredSortedItems() {
    const list = getActiveList();
    let arr = list.items.slice();
    if (sortMode === 'alpha') {
      arr.sort((a, b) => {
        const la = (a.authors && a.authors[0] && a.authors[0].last || a.title || '').toLowerCase();
        const lb = (b.authors && b.authors[0] && b.authors[0].last || b.title || '').toLowerCase();
        return la.localeCompare(lb);
      });
    } else if (sortMode === 'year') {
      arr.sort((a, b) => (parseInt(b.year, 10) || 0) - (parseInt(a.year, 10) || 0));
    }
    const q = searchQuery.toLowerCase().trim();
    if (q) {
      arr = arr.filter(it => {
        const hay = `${it.title} ${Fetchers.authorsToText(it.authors)} ${it.journal} ${it.year} ${it.doi}`.toLowerCase();
        return hay.includes(q);
      });
    }
    return arr;
  }

  function renderProjectPills() {
    const sel = $('#projectSelect');
    sel.innerHTML = store.lists.map(l => `<option value="${esc(l.id)}"${l.id === store.activeListId ? ' selected' : ''}>${esc(l.name)} (${l.items.length})</option>`).join('');
  }

  function renderList() {
    renderProjectPills();
    const items = getFilteredSortedItems();
    const total = getActiveList().items.length;
    $('#refCount').textContent = searchQuery ? `${items.length} / ${total}` : `${total} ${total === 1 ? 'ref' : 'refs'}`;
    const container = $('#refList');

    if (!items.length) {
      container.innerHTML = total
        ? '<p class="empty-refs">No saved references match your search.</p>'
        : '<p class="empty-refs">Your reference list is empty. Add a citation on the left to build your bibliography.</p>';
      return;
    }

    container.innerHTML = items.map((it, idx) => {
      const formatted = Fmt.format(it, activeStyle, idx + 1);
      const inTxt = Fmt.inText(it, activeStyle, idx + 1);
      return `<article class="ref-item" data-id="${esc(it.id)}">
        <pre class="ref-text">${esc(formatted)}</pre>
        <div class="ref-actions">
          <button type="button" class="btn btn-sm btn-outline" data-act="copy" data-id="${esc(it.id)}">Copy</button>
          <button type="button" class="btn btn-sm btn-outline" data-act="intext" data-id="${esc(it.id)}">Copy ${esc(inTxt)}</button>
          <button type="button" class="btn btn-sm btn-ghost" data-act="up" data-id="${esc(it.id)}" title="Move up">&uarr;</button>
          <button type="button" class="btn btn-sm btn-ghost" data-act="down" data-id="${esc(it.id)}" title="Move down">&darr;</button>
          <button type="button" class="btn btn-sm btn-ghost danger-text" data-act="del" data-id="${esc(it.id)}" title="Delete">&times;</button>
        </div>
      </article>`;
    }).join('');
  }

  async function copyText(text, label) {
    try {
      await navigator.clipboard.writeText(text);
      flash(label || 'Copied to clipboard.');
    } catch (_) {
      flash('Could not access clipboard. Select and copy manually.', true);
    }
  }

  function downloadFile(content, filename, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // Auto-Fetch DOI / PMID
  $('#fetchBtn').addEventListener('click', async () => {
    const raw = $('#lookupInput').value.trim();
    if (!raw) return flash('Paste a DOI or PubMed ID first.', true);
    const btn = $('#fetchBtn');
    btn.disabled = true;
    btn.textContent = 'Fetching...';
    try {
      const isDoi = /^10\.|doi\.org/i.test(raw);
      const data = isDoi ? await Fetchers.fetchDOI(raw) : await Fetchers.fetchPMID(raw);
      writeForm(data);
      flash(`Fetched "${data.title.slice(0, 48)}${data.title.length > 48 ? '…' : ''}"`);
    } catch (err) {
      flash(err.message || 'Lookup failed.', true);
    } finally {
      btn.disabled = false;
      btn.textContent = 'Auto-Fetch';
    }
  });

  // Live form preview
  $('#citeForm').addEventListener('input', updateLivePreview);
  $('#citeForm').addEventListener('change', updateLivePreview);

  // Add / Save to Reference List
  $('#addRefBtn').addEventListener('click', () => {
    const entry = readForm();
    if (!entry.title) return flash('Enter a title before saving.', true);
    getActiveList().items.push(entry);
    saveStore();
    renderList();
    flash('Saved to reference list.');
  });

  $('#copySingleBtn').addEventListener('click', () => {
    const entry = readForm();
    if (!entry.title) return flash('Nothing to copy yet.', true);
    copyText(Fmt.format(entry, activeStyle, getActiveList().items.length + 1), 'Copied formatted citation.');
  });

  $('#clearFormBtn').addEventListener('click', () => {
    $('#citeForm').reset();
    $('#lookupInput').value = '';
    updateLivePreview();
  });

  // Format Segmented Switcher
  $('#styleSwitcher').addEventListener('click', e => {
    const btn = e.target.closest('button[data-style]');
    if (!btn) return;
    activeStyle = btn.dataset.style;
    document.querySelectorAll('#styleSwitcher .seg-btn').forEach(b => b.classList.toggle('active', b === btn));
    updateLivePreview();
    renderList();
  });

  // Search & Sort
  $('#refSearch').addEventListener('input', e => {
    searchQuery = e.target.value;
    renderList();
  });
  $('#sortSelect').addEventListener('change', e => {
    sortMode = e.target.value;
    renderList();
  });

  // Saved Project Lists
  $('#projectSelect').addEventListener('change', e => {
    store.activeListId = e.target.value;
    saveStore();
    renderList();
  });
  $('#newProjectBtn').addEventListener('click', () => {
    const name = prompt('New reference list name (e.g. BME-204 Lab 3):');
    if (!name || !name.trim()) return;
    const id = `list_${Date.now()}`;
    store.lists.push({ id, name: name.trim(), items: [] });
    store.activeListId = id;
    saveStore();
    renderList();
    flash(`Created list "${name.trim()}".`);
  });

  // Reference item actions
  $('#refList').addEventListener('click', e => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const id = btn.dataset.id;
    const act = btn.dataset.act;
    const list = getActiveList();
    const rawIdx = list.items.findIndex(i => i.id === id);
    const dispItems = getFilteredSortedItems();
    const dispIdx = dispItems.findIndex(i => i.id === id);
    if (rawIdx === -1) return;

    if (act === 'copy') copyText(Fmt.format(list.items[rawIdx], activeStyle, dispIdx + 1), 'Copied citation.');
    else if (act === 'intext') copyText(Fmt.inText(list.items[rawIdx], activeStyle, dispIdx + 1), 'Copied in-text citation.');
    else if (act === 'up' && rawIdx > 0) {
      [list.items[rawIdx - 1], list.items[rawIdx]] = [list.items[rawIdx], list.items[rawIdx - 1]];
      saveStore(); renderList();
    } else if (act === 'down' && rawIdx < list.items.length - 1) {
      [list.items[rawIdx], list.items[rawIdx + 1]] = [list.items[rawIdx + 1], list.items[rawIdx]];
      saveStore(); renderList();
    } else if (act === 'del') {
      list.items.splice(rawIdx, 1);
      saveStore(); renderList();
    }
  });

  // Export Actions
  $('#copyAllBtn').addEventListener('click', () => {
    const items = getFilteredSortedItems();
    if (!items.length) return flash('No references to copy.', true);
    const sep = activeStyle === 'bibtex' ? '\n\n' : '\n\n';
    copyText(items.map((it, i) => Fmt.format(it, activeStyle, i + 1)).join(sep), `Copied ${items.length} reference(s).`);
  });

  $('#exportTxtBtn').addEventListener('click', () => {
    const items = getFilteredSortedItems();
    if (!items.length) return flash('No references to export.', true);
    const text = items.map((it, i) => Fmt.format(it, activeStyle, i + 1)).join('\n\n');
    downloadFile(text, `${getActiveList().name.replace(/\s+/g, '_')}_${activeStyle}.txt`, 'text/plain;charset=utf-8');
  });

  $('#exportBibBtn').addEventListener('click', () => {
    const items = getFilteredSortedItems();
    if (!items.length) return flash('No references to export.', true);
    const bib = items.map((it, i) => Fmt.format(it, 'bibtex', i + 1)).join('\n\n');
    downloadFile(bib, `${getActiveList().name.replace(/\s+/g, '_')}.bib`, 'application/x-bibtex;charset=utf-8');
  });

  $('#exportRisBtn').addEventListener('click', () => {
    const items = getFilteredSortedItems();
    if (!items.length) return flash('No references to export.', true);
    const ris = items.map((it, i) => Fmt.format(it, 'ris', i + 1)).join('\n\n');
    downloadFile(ris, `${getActiveList().name.replace(/\s+/g, '_')}.ris`, 'application/x-research-info-systems;charset=utf-8');
  });

  $('#exportPdfBtn').addEventListener('click', () => {
    const items = getFilteredSortedItems();
    if (!items.length) return flash('No references to export.', true);
    if (!window.jspdf || !window.jspdf.jsPDF) {
      return flash('PDF library (jsPDF) failed to load. Check internet connection.', true);
    }
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
    const listName = getActiveList().name || 'References';
    const margin = 18;
    const maxW = 210 - margin * 2;
    let y = 22;

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(15);
    pdf.text('References', margin, y);
    y += 6;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9);
    pdf.setTextColor(100);
    pdf.text(`${listName}  ·  ${activeStyle.toUpperCase()}  ·  Generated with Synapse`, margin, y);
    y += 4;
    pdf.setDrawColor(210);
    pdf.line(margin, y, 210 - margin, y);
    y += 8;
    pdf.setTextColor(20);
    pdf.setFontSize(10);

    items.forEach((it, i) => {
      const txt = Fmt.format(it, activeStyle, i + 1);
      const lines = pdf.splitTextToSize(txt, maxW);
      if (y + lines.length * 5.2 > 280) {
        pdf.addPage();
        y = 20;
      }
      pdf.text(lines, margin, y);
      y += lines.length * 5.2 + 4.5;
    });

    pdf.save(`${listName.replace(/\s+/g, '_')}_${activeStyle}.pdf`);
    flash('Exported formatted PDF references.');
  });

  renderList();
  updateLivePreview();
})();
