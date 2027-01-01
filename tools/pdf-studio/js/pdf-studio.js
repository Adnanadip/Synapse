/* Synapse PDF Studio Controller */
(() => {
  const Core = window.SynapsePDF.Core;
  const Render = window.SynapsePDF.Render;
  const Filters = window.SynapsePDF.Filters;
  const Layout = window.SynapsePDF.LayoutBuilder;

  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // Organize & Merge state
  const sourceBytes = {}; // sourceId -> Uint8Array
  let sourceSeq = 1;
  let pages = []; // [{ id, kind: 'pdf'|'image'|'paper', sourceId?, pageIndex?, src?, paperType?, thumb, rotation, filter, label }]

  // Split & Convert single-PDF state
  let toolPdfBytes = null;
  let toolPdfPages = 0;
  let toolPdfName = 'document.pdf';

  // Signature pad & drag-placement state
  let sigDataUrl = '';
  let sigDirty = false;
  let sigPreviewBytes = null;
  let sigPreviewTotal = 0;
  let sigPreviewPage = 1;
  let sigPlacement = { xNorm: 0.62, yNorm: 0.80, wNorm: 0.24 };

  function setStatus(msg, isError = false) {
    const el = $('#studioStatus');
    if (!el) return;
    if (!msg) { el.classList.add('hidden'); return; }
    el.textContent = msg;
    el.className = isError ? 'status-banner error' : 'status-banner';
  }

  function showLoading(text) {
    $('#loadingText').textContent = text || 'PROCESSING...';
    $('#loadingOverlay').classList.add('active');
  }
  function hideLoading() { $('#loadingOverlay').classList.remove('active'); }

  // Mode Tabs
  function switchMode(mode) {
    document.querySelectorAll('.mode-tab').forEach(t => t.classList.toggle('active', t.dataset.mode === mode));
    document.querySelectorAll('.mode-pane').forEach(p => p.classList.toggle('active', p.dataset.pane === mode));
    setStatus('');
  }
  document.querySelectorAll('.mode-tab').forEach(t => {
    t.addEventListener('click', () => switchMode(t.dataset.mode));
  });

  // Render Organize & Merge Thumbnail Grid
  function renderOrganizeGrid() {
    const grid = $('#pageGrid');
    const count = $('#pageCountLabel');
    count.textContent = `${pages.length} ${pages.length === 1 ? 'page' : 'pages'}`;
    if (!pages.length) {
      grid.innerHTML = '<div class="empty-grid">Drop PDFs or images above, insert note/graph paper, or attach your latest Cover Page.</div>';
      return;
    }

    grid.innerHTML = pages.map((p, idx) => {
      const cssF = p.kind === 'image' ? Filters.cssFilter(p.filter) : 'none';
      return `<div class="page-thumb-card" draggable="true" data-idx="${idx}">
        <div class="thumb-img-wrap">
          <img src="${p.thumb}" alt="Page ${idx + 1}" style="transform:rotate(${p.rotation || 0}deg);filter:${cssF};">
          <span class="thumb-num tabular">${idx + 1}</span>
        </div>
        <div class="thumb-label" title="${esc(p.label)}">${esc(p.label)}</div>
        <div class="thumb-actions">
          <button type="button" data-act="left" data-i="${idx}" title="Move left" ${idx === 0 ? 'disabled' : ''}>&larr;</button>
          <button type="button" data-act="right" data-i="${idx}" title="Move right" ${idx === pages.length - 1 ? 'disabled' : ''}>&rarr;</button>
          <button type="button" data-act="rotate" data-i="${idx}" title="Rotate 90°">&#8635;</button>
          ${p.kind === 'image'
            ? `<button type="button" data-act="crop" data-i="${idx}" title="4-corner perspective crop">&#9986;</button>`
            : `<button type="button" data-act="dup" data-i="${idx}" title="Duplicate">&#10064;</button>`}
          <button type="button" class="danger" data-act="del" data-i="${idx}" title="Remove">&times;</button>
        </div>
      </div>`;
    }).join('');
  }

  async function ingestPdfBytes(bytes, name, prepend = false) {
    const sourceId = `src_${sourceSeq++}`;
    sourceBytes[sourceId] = bytes;
    const pdfDoc = await Render.openPdf(bytes);
    const added = [];
    for (let i = 1; i <= pdfDoc.numPages; i++) {
      const thumb = await Render.renderPageToDataUrl(pdfDoc, i, 0.3, 'image/jpeg', 0.78);
      added.push({
        id: `p_${Date.now()}_${sourceId}_${i}`,
        kind: 'pdf',
        sourceId,
        pageIndex: i - 1,
        thumb,
        rotation: 0,
        label: `${name} · p${i}`
      });
    }
    if (prepend) pages = added.concat(pages);
    else pages = pages.concat(added);
    // Also populate toolPdfBytes if empty so Polish/Split work immediately
    if (!toolPdfBytes) {
      toolPdfBytes = bytes;
      toolPdfPages = pdfDoc.numPages;
      toolPdfName = name;
      syncToolPdfInfo();
    }
    renderOrganizeGrid();
  }

  async function ingestImageFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        pages.push({
          id: `p_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          kind: 'image',
          src: reader.result,
          thumb: reader.result,
          rotation: 0,
          filter: 'original',
          label: file.name
        });
        resolve();
      };
      reader.onerror = () => reject(new Error('Could not read image.'));
      reader.readAsDataURL(file);
    });
  }

  async function handleOrganizeFiles(files) {
    if (!files || !files.length) return;
    showLoading('LOADING FILES...');
    setStatus('');
    try {
      for (const file of files) {
        if (/pdf$/i.test(file.type) || /\.pdf$/i.test(file.name)) {
          const buf = await file.arrayBuffer();
          await ingestPdfBytes(new Uint8Array(buf), file.name);
        } else if (/^image\//i.test(file.type)) {
          await ingestImageFile(file);
        }
      }
      renderOrganizeGrid();
      setStatus(`Loaded ${files.length} file(s). Reorder or polish, then export.`);
    } catch (err) {
      setStatus(err.message || 'Could not load file.', true);
    } finally {
      hideLoading();
    }
  }

  // Dropzone for Organize & Merge
  const orgDz = $('#orgDropZone');
  const orgFi = $('#orgFileInput');
  orgDz.addEventListener('click', () => orgFi.click());
  orgDz.addEventListener('dragover', e => { e.preventDefault(); orgDz.classList.add('dragover'); });
  orgDz.addEventListener('dragleave', () => orgDz.classList.remove('dragover'));
  orgDz.addEventListener('drop', e => { e.preventDefault(); orgDz.classList.remove('dragover'); handleOrganizeFiles(e.dataTransfer.files); });
  orgFi.addEventListener('change', () => { handleOrganizeFiles(orgFi.files); orgFi.value = ''; });

  // Attach Cover Page from IndexedDB Bridge
  async function attachCoverPage() {
    if (!window.SynapseBridge) return setStatus('Cover Page bridge unavailable.', true);
    showLoading('ATTACHING COVER PAGE...');
    try {
      const saved = await window.SynapseBridge.loadCoverPage();
      if (!saved || !saved.bytes) {
        setStatus('No saved Cover Page found yet. Open Cover Page Gen and click "Send to PDF Studio".', true);
        return;
      }
      await ingestPdfBytes(new Uint8Array(saved.bytes), saved.name || 'CoverPage.pdf', true);
      setStatus(`Attached "${saved.name || 'CoverPage.pdf'}" as Page 1.`);
    } catch (err) {
      setStatus(err.message || 'Could not attach cover page.', true);
    } finally {
      hideLoading();
    }
  }
  $('#attachCoverBtn').addEventListener('click', attachCoverPage);

  // Insert Blank / Lined / Dotted / Graph Paper
  $('#insertPaperBtn').addEventListener('click', async () => {
    const paperType = $('#paperTypeSelect').value;
    const thumb = await Render.renderPaperThumb(paperType);
    pages.push({
      id: `paper_${Date.now()}`,
      kind: 'paper',
      paperType,
      thumb,
      rotation: 0,
      label: `A4 ${paperType.charAt(0).toUpperCase() + paperType.slice(1)}`
    });
    renderOrganizeGrid();
    setStatus(`Inserted A4 ${paperType} page.`);
  });

  $('#clearPagesBtn').addEventListener('click', () => {
    if (!pages.length || !confirm('Clear all pages from the workspace?')) return;
    pages = [];
    renderOrganizeGrid();
  });

  // Thumbnail actions (mobile tap arrows + rotate + dup + delete)
  let dragSrcIdx = null;
  $('#pageGrid').addEventListener('click', e => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const idx = Number(btn.dataset.i);
    const act = btn.dataset.act;
    if (act === 'left' && idx > 0) [pages[idx - 1], pages[idx]] = [pages[idx], pages[idx - 1]];
    else if (act === 'right' && idx < pages.length - 1) [pages[idx], pages[idx + 1]] = [pages[idx + 1], pages[idx]];
    else if (act === 'rotate') pages[idx].rotation = ((pages[idx].rotation || 0) + 90) % 360;
    else if (act === 'crop' && pages[idx].kind === 'image' && window.SynapsePDF.Cropper) {
      window.SynapsePDF.Cropper.open(pages[idx].src, res => {
        pages[idx].src = res.dataUrl;
        pages[idx].thumb = res.dataUrl;
        pages[idx].rotation = 0;
        renderOrganizeGrid();
        setStatus('Applied 4-corner perspective crop.');
      });
      return;
    }
    else if (act === 'dup') pages.splice(idx + 1, 0, Object.assign({}, pages[idx], { id: `dup_${Date.now()}` }));
    else if (act === 'del') pages.splice(idx, 1);
    renderOrganizeGrid();
  });

  // Desktop drag-and-drop reorder
  $('#pageGrid').addEventListener('dragstart', e => {
    const card = e.target.closest('.page-thumb-card');
    if (!card) return;
    dragSrcIdx = Number(card.dataset.idx);
    card.classList.add('dragging');
  });
  $('#pageGrid').addEventListener('dragover', e => e.preventDefault());
  $('#pageGrid').addEventListener('drop', e => {
    const card = e.target.closest('.page-thumb-card');
    if (!card || dragSrcIdx === null) return;
    const targetIdx = Number(card.dataset.idx);
    if (targetIdx !== dragSrcIdx) {
      const [moved] = pages.splice(dragSrcIdx, 1);
      pages.splice(targetIdx, 0, moved);
      renderOrganizeGrid();
    }
    dragSrcIdx = null;
  });
  $('#pageGrid').addEventListener('dragend', () => {
    dragSrcIdx = null;
    document.querySelectorAll('.page-thumb-card.dragging').forEach(c => c.classList.remove('dragging'));
  });

  // Export Organized / Merged PDF
  $('#exportMergedBtn').addEventListener('click', async () => {
    if (!pages.length) return setStatus('Add at least one PDF, image, or note page first.', true);
    showLoading('BUILDING PDF...');
    try {
      const bytes = await Core.buildOrganizedPdf(pages, sourceBytes, {
        forceA4: $('#forceA4Toggle').checked
      });
      const name = ($('#outputFileName').value.trim() || 'Synapse_Document').replace(/\.pdf$/i, '') + '.pdf';
      Core.downloadBytes(bytes, name);
      setStatus(`Exported "${name}" (${pages.length} pages).`);
    } catch (err) {
      setStatus(err.message || 'Export failed.', true);
    } finally {
      hideLoading();
    }
  });

  // Use current organized PDF as input for Split/Polish
  async function ensureToolBytes() {
    if (pages.length) {
      const built = await Core.buildOrganizedPdf(pages, sourceBytes, { forceA4: $('#forceA4Toggle').checked });
      return { bytes: built, name: ($('#outputFileName').value.trim() || 'Synapse_Document').replace(/\.pdf$/i, '') + '.pdf', count: pages.length };
    }
    if (toolPdfBytes) return { bytes: toolPdfBytes, name: toolPdfName, count: toolPdfPages };
    throw new Error('Add a PDF first (in Organize & Merge or upload one here).');
  }

  function syncToolPdfInfo() {
    const info = $('#toolPdfInfo');
    if (info) info.textContent = toolPdfBytes ? `${toolPdfName} (${toolPdfPages} pages)` : 'No PDF selected yet (uses Organize & Merge pages if loaded).';
  }

  // Split & Convert Upload
  const splitFi = $('#splitFileInput');
  $('#splitDropZone').addEventListener('click', () => splitFi.click());
  splitFi.addEventListener('change', async () => {
    const file = splitFi.files[0];
    if (!file) return;
    showLoading('READING PDF...');
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const doc = await Render.openPdf(bytes);
      toolPdfBytes = bytes;
      toolPdfPages = doc.numPages;
      toolPdfName = file.name;
      syncToolPdfInfo();
      setStatus(`Ready to split/convert "${file.name}" (${doc.numPages} pages).`);
    } catch (err) {
      setStatus(err.message || 'Invalid PDF.', true);
    } finally {
      hideLoading();
      splitFi.value = '';
    }
  });

  $('#extractRangeBtn').addEventListener('click', async () => {
    showLoading('EXTRACTING PAGES...');
    try {
      const src = await ensureToolBytes();
      const indices = Core.parsePageRanges($('#splitRangeInput').value, src.count);
      if (!indices.length) return setStatus('Enter a valid range like 1-3, 5.', true);
      const out = await Core.splitPdfByIndices(src.bytes, indices);
      Core.downloadBytes(out, src.name.replace(/\.pdf$/i, '') + '_extracted.pdf');
      setStatus(`Extracted ${indices.length} page(s).`);
    } catch (err) {
      setStatus(err.message || 'Split failed.', true);
    } finally { hideLoading(); }
  });

  $('#splitAllZipBtn').addEventListener('click', async () => {
    if (!window.JSZip) return setStatus('JSZip not loaded. Check internet connection.', true);
    showLoading('CREATING ZIP...');
    try {
      const src = await ensureToolBytes();
      const zip = new window.JSZip();
      for (let i = 0; i < src.count; i++) {
        const one = await Core.splitPdfByIndices(src.bytes, [i]);
        zip.file(`page_${i + 1}.pdf`, one);
      }
      const blob = await zip.generateAsync({ type: 'uint8array' });
      Core.downloadBytes(blob, src.name.replace(/\.pdf$/i, '') + '_pages.zip', 'application/zip');
      setStatus(`Exported ${src.count} individual PDFs as ZIP.`);
    } catch (err) {
      setStatus(err.message || 'ZIP export failed.', true);
    } finally { hideLoading(); }
  });

  $('#pdfToImagesBtn').addEventListener('click', async () => {
    if (!window.JSZip) return setStatus('JSZip not loaded. Check internet connection.', true);
    showLoading('RENDERING IMAGES...');
    try {
      const src = await ensureToolBytes();
      const scale = Number($('#pdfImgScale').value) || 2;
      const fmt = $('#pdfImgFormat').value === 'jpeg' ? 'jpeg' : 'png';
      const mime = fmt === 'jpeg' ? 'image/jpeg' : 'image/png';
      const pdfDoc = await Render.openPdf(src.bytes);
      const zip = new window.JSZip();
      for (let i = 1; i <= pdfDoc.numPages; i++) {
        const url = await Render.renderPageToDataUrl(pdfDoc, i, scale, mime, 0.92);
        const base64 = url.split(',')[1];
        zip.file(`page_${i}.${fmt === 'jpeg' ? 'jpg' : 'png'}`, base64, { base64: true });
      }
      const blob = await zip.generateAsync({ type: 'uint8array' });
      Core.downloadBytes(blob, src.name.replace(/\.pdf$/i, '') + '_images.zip', 'application/zip');
      setStatus(`Converted ${pdfDoc.numPages} page(s) to ${fmt.toUpperCase()} ZIP.`);
    } catch (err) {
      setStatus(err.message || 'Conversion failed.', true);
    } finally { hideLoading(); }
  });

  // Polish Tab: Page Numbers, Watermark & Signature
  $('#applyPolishBtn').addEventListener('click', async () => {
    showLoading('APPLYING POLISH...');
    try {
      const src = await ensureToolBytes();
      let bytes = src.bytes;

      if ($('#enableNumbersToggle').checked) {
        bytes = await Core.applyPageNumbers(bytes, {
          format: $('#pageNumFormat').value,
          position: $('#pageNumPos').value,
          fontSize: Number($('#pageNumSize').value) || 10,
          skipFirst: $('#skipCoverToggle').checked,
          startNum: Number($('#pageNumStart').value) || 1
        });
      }
      if ($('#wmTextInput').value.trim()) {
        bytes = await Core.applyWatermark(bytes, {
          text: $('#wmTextInput').value.trim(),
          opacity: Number($('#wmOpacity').value) / 100,
          fontSize: Number($('#wmSize').value) || 44
        });
      }
      if (sigDirty || sigDataUrl || $('#sigDateToggle').checked) {
        const dateText = $('#sigDateToggle').checked ? new Date().toLocaleDateString() : '';
        const pngUrl = sigDataUrl || (sigDirty ? $('#sigCanvas').toDataURL('image/png') : '');
        if (pngUrl || dateText) {
          const mode = $('#sigTargetMode').value;
          let pageIndices = null;
          if (mode === 'current') pageIndices = [Math.max(0, sigPreviewPage - 1)];
          else if (mode === 'first') pageIndices = [0];
          else if (mode === 'last') pageIndices = [src.count - 1];
          else if (mode === 'all') pageIndices = Array.from({ length: src.count }, (_, i) => i);
          else if (mode === 'range') pageIndices = Core.parsePageRanges($('#sigPageRangeInput').value, src.count);

          bytes = await Core.stampSignature(bytes, {
            sigDataUrl: pngUrl,
            dateText,
            pageIndices,
            customPlacement: sigPlacement
          });
        }
      }
      const outName = src.name.replace(/\.pdf$/i, '') + '_polished.pdf';
      Core.downloadBytes(bytes, outName);
      setStatus(`Exported "${outName}".`);
    } catch (err) {
      setStatus(err.message || 'Could not polish PDF.', true);
    } finally { hideLoading(); }
  });

  // Signature Drawing Pad (Pointer Events)
  const sigCanvas = $('#sigCanvas');
  const sigCtx = sigCanvas.getContext('2d');
  sigCtx.lineWidth = 2.4;
  sigCtx.lineCap = 'round';
  sigCtx.lineJoin = 'round';
  sigCtx.strokeStyle = '#0F172A';
  let drawing = false;
  const sigPt = e => {
    const r = sigCanvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * sigCanvas.width, y: ((e.clientY - r.top) / r.height) * sigCanvas.height };
  };
  sigCanvas.addEventListener('pointerdown', e => {
    drawing = true; sigDirty = true; sigDataUrl = '';
    const p = sigPt(e); sigCtx.beginPath(); sigCtx.moveTo(p.x, p.y);
    e.preventDefault();
  });
  sigCanvas.addEventListener('pointermove', e => {
    if (!drawing) return;
    const p = sigPt(e); sigCtx.lineTo(p.x, p.y); sigCtx.stroke();
  });
  const syncSigOverlay = () => {
    const box = $('#sigOverlayBox');
    const img = $('#sigOverlayImg');
    const dateEl = $('#sigOverlayDate');
    const pngUrl = sigDataUrl || (sigDirty ? $('#sigCanvas').toDataURL('image/png') : '');
    const showDate = $('#sigDateToggle').checked;
    box.classList.toggle('hidden', !pngUrl && !showDate);
    if (pngUrl) { img.src = pngUrl; img.classList.remove('hidden'); }
    else img.classList.add('hidden');
    if (showDate) { dateEl.textContent = new Date().toLocaleDateString(); dateEl.classList.remove('hidden'); }
    else dateEl.classList.add('hidden');
    box.style.left = `${(sigPlacement.xNorm * 100).toFixed(2)}%`;
    box.style.top = `${(sigPlacement.yNorm * 100).toFixed(2)}%`;
    box.style.width = `${(sigPlacement.wNorm * 100).toFixed(2)}%`;
  };

  window.addEventListener('pointerup', () => {
    if (drawing) { drawing = false; syncSigOverlay(); }
  });
  $('#clearSigBtn').addEventListener('click', () => {
    sigCtx.clearRect(0, 0, sigCanvas.width, sigCanvas.height);
    sigDirty = false; sigDataUrl = '';
    syncSigOverlay();
  });
  $('#sigUploadInput').addEventListener('change', () => {
    const file = $('#sigUploadInput').files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => { sigDataUrl = reader.result; sigDirty = false; syncSigOverlay(); setStatus('Signature image ready.'); };
    reader.readAsDataURL(file);
  });

  $('#sigTargetMode').addEventListener('change', e => {
    $('#sigRangeWrap').classList.toggle('hidden', e.target.value !== 'range');
  });
  $('#sigSizeRange').addEventListener('input', e => {
    sigPlacement.wNorm = Number(e.target.value) / 100;
    $('#sigSizeVal').textContent = e.target.value;
    syncSigOverlay();
  });
  $('#sigDateToggle').addEventListener('change', syncSigOverlay);

  async function renderSigPreviewPage(pageNum) {
    try {
      if (!sigPreviewBytes) {
        const src = await ensureToolBytes();
        sigPreviewBytes = src.bytes;
        sigPreviewTotal = src.count;
      }
      sigPreviewPage = Math.max(1, Math.min(sigPreviewTotal, pageNum));
      const doc = await Render.openPdf(sigPreviewBytes);
      const url = await Render.renderPageToDataUrl(doc, sigPreviewPage, 0.9, 'image/jpeg', 0.86);
      $('#sigPreviewImg').src = url;
      $('#sigPreviewStage').classList.remove('hidden');
      $('#sigPageLabel').textContent = `Page ${sigPreviewPage} / ${sigPreviewTotal}`;
      syncSigOverlay();
    } catch (err) {
      setStatus(err.message || 'Load a PDF first to preview signature placement.', true);
    }
  }
  $('#sigLoadPreviewBtn').addEventListener('click', () => { sigPreviewBytes = null; renderSigPreviewPage(1); });
  $('#sigPrevPageBtn').addEventListener('click', () => { if (sigPreviewTotal) renderSigPreviewPage(sigPreviewPage - 1); });
  $('#sigNextPageBtn').addEventListener('click', () => { if (sigPreviewTotal) renderSigPreviewPage(sigPreviewPage + 1); });

  // Drag signature box freely anywhere on preview page (Pointer Events)
  let sigDrag = null;
  $('#sigOverlayBox').addEventListener('pointerdown', e => {
    const stageRect = $('#sigPreviewStage').getBoundingClientRect();
    sigDrag = {
      startX: e.clientX,
      startY: e.clientY,
      stageW: stageRect.width,
      stageH: stageRect.height,
      origX: sigPlacement.xNorm,
      origY: sigPlacement.yNorm
    };
    e.preventDefault();
    try { $('#sigOverlayBox').setPointerCapture(e.pointerId); } catch (_) {}
  });
  $('#sigOverlayBox').addEventListener('pointermove', e => {
    if (!sigDrag) return;
    const dx = (e.clientX - sigDrag.startX) / sigDrag.stageW;
    const dy = (e.clientY - sigDrag.startY) / sigDrag.stageH;
    sigPlacement.xNorm = Math.max(0, Math.min(1 - sigPlacement.wNorm, sigDrag.origX + dx));
    sigPlacement.yNorm = Math.max(0, Math.min(0.95, sigDrag.origY + dy));
    $('#sigOverlayBox').style.left = `${(sigPlacement.xNorm * 100).toFixed(2)}%`;
    $('#sigOverlayBox').style.top = `${(sigPlacement.yNorm * 100).toFixed(2)}%`;
  });
  $('#sigOverlayBox').addEventListener('pointerup', () => { sigDrag = null; });
  $('#sigOverlayBox').addEventListener('pointercancel', () => { sigDrag = null; });

  // Layout Builder Wiring
  Layout.init({
    sheet: $('#a4LayoutSheet'),
    pageTabs: $('#layoutPageTabs'),
    addPageBtn: $('#addLayoutPageBtn'),
    guidesToggle: $('#guidesToggle'),
    toolbar: $('#layoutToolbar'),
    rotateBtn: $('#lpRotateBtn'),
    forwardBtn: $('#lpForwardBtn'),
    backwardBtn: $('#lpBackwardBtn'),
    filterBtn: $('#lpFilterBtn'),
    cropBtn: $('#lpCropBtn'),
    deleteBtn: $('#lpDeleteBtn')
  });
  const lpFi = $('#layoutImageInput');
  $('#addLayoutImagesBtn').addEventListener('click', () => lpFi.click());
  lpFi.addEventListener('change', () => { Layout.addImages(lpFi.files); lpFi.value = ''; });
  document.querySelectorAll('button[data-lp-preset]').forEach(btn => {
    btn.addEventListener('click', () => Layout.applyPreset(btn.dataset.lpPreset));
  });
  $('#sendLayoutToOrgBtn').addEventListener('click', async () => {
    const activePages = Layout.getPages();
    if (!activePages.length) return setStatus('Add at least one image to the A4 Layout Builder first.', true);
    showLoading('SENDING TO ORGANIZE...');
    try {
      const bytes = await Core.buildLayoutPdf(activePages);
      await ingestPdfBytes(bytes, `Layout_${activePages.length}p.pdf`, false);
      sigPreviewBytes = null;
      switchMode('organize');
      setStatus(`Added ${activePages.length} laid-out A4 page(s) to Organize & Merge.`);
    } catch (err) {
      setStatus(err.message || 'Could not send layout pages.', true);
    } finally { hideLoading(); }
  });

  $('#exportLayoutPdfBtn').addEventListener('click', async () => {
    const activePages = Layout.getPages();
    if (!activePages.length) return setStatus('Add at least one image to the A4 Layout Builder first.', true);
    showLoading('EXPORTING LAYOUT PDF...');
    try {
      const bytes = await Core.buildLayoutPdf(activePages);
      Core.downloadBytes(bytes, 'Synapse_Layout.pdf');
      setStatus(`Exported ${activePages.length}-page A4 layout PDF.`);
    } catch (err) {
      setStatus(err.message || 'Layout PDF export failed.', true);
    } finally { hideLoading(); }
  });

  // Auto-attach cover page or chart image when redirected from another Synapse tool
  async function attachPendingImage() {
    if (!window.SynapseBridge) return;
    try {
      const saved = await window.SynapseBridge.consumePendingImage();
      if (!saved || !saved.dataUrl) return;
      pages.push({
        id: `p_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        kind: 'image',
        src: saved.dataUrl,
        thumb: saved.dataUrl,
        rotation: 0,
        filter: 'original',
        label: saved.name || 'Synapse_Chart.png'
      });
      renderOrganizeGrid();
      setStatus(`Added "${saved.name || 'Synapse_Chart.png'}" from Data Visualizer.`);
    } catch (_) {}
  }

  const params = new URLSearchParams(window.location.search);
  if (params.get('attach') === 'cover') attachCoverPage();
  else if (params.get('attach') === 'image') attachPendingImage();
  renderOrganizeGrid();
  syncToolPdfInfo();
})();
