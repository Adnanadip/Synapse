/* Synapse Image Processor Controller */
(() => {
  const P = window.SynapseImg.Processor;
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  let items = []; // [{ id, name, origSrc, origBytes, origW, origH, outUrl, outBytes, outW, outH }]
  let activeIdx = -1;
  let timer = null;

  const opts = {
    rotation: 0,
    flipH: false,
    flipV: false,
    autoCrop: false,
    cropTolerance: 26,
    cropPadding: 8,
    docMode: 'original',
    brightness: 100,
    contrast: 100,
    saturation: 100,
    targetW: 0,
    targetH: 0,
    customResize: false,
    lockAspect: true,
    format: 'image/jpeg',
    quality: 85,
    targetKb: 0,
    whiteBg: true
  };

  function flash(msg, isError = false) {
    const el = $('#imgStatus');
    if (!el) return;
    if (!msg) { el.classList.add('hidden'); return; }
    el.textContent = msg;
    el.className = isError ? 'status-banner error' : 'status-banner';
    clearTimeout(flash._t);
    flash._t = setTimeout(() => el.classList.add('hidden'), 3000);
  }

  function extForMime(mime) {
    if (mime === 'image/png') return 'png';
    if (mime === 'image/webp') return 'webp';
    return 'jpg';
  }

  function baseName(name) {
    return String(name || 'image').replace(/\.[^.]+$/, '');
  }

  function renderQueue() {
    const q = $('#imgQueue');
    $('#queueCount').textContent = `${items.length} ${items.length === 1 ? 'image' : 'images'}`;
    $('#batchZipBtn').disabled = items.length < 1;
    $('#downloadBtn').disabled = activeIdx < 0;

    if (!items.length) {
      q.innerHTML = '';
      q.classList.add('hidden');
      return;
    }
    q.classList.remove('hidden');
    q.innerHTML = items.map((it, idx) => `
      <span class="queue-pill${idx === activeIdx ? ' active' : ''}">
        <button type="button" data-q-idx="${idx}">${esc(it.name)}</button>
        <button type="button" class="del-q" data-q-del="${idx}" title="Remove">&times;</button>
      </span>
    `).join('');
  }

  async function processActive() {
    const it = items[activeIdx];
    if (!it) {
      $('#previewBox').innerHTML = '<div class="empty-preview">Drop one or more images to resize, compress, auto-crop, or apply Lab-Sheet mode.</div>';
      $('#sizeReadout').innerHTML = '';
      return;
    }
    try {
      const res = await P.process(it.origSrc, opts);
      it.outUrl = res.dataUrl;
      it.outBytes = res.bytes;
      it.outW = res.width;
      it.outH = res.height;

      $('#previewBox').innerHTML = `<img src="${res.dataUrl}" alt="${esc(it.name)}">`;
      const diffPct = it.origBytes ? Math.round(((res.bytes - it.origBytes) / it.origBytes) * 100) : 0;
      const diffLabel = diffPct <= 0 ? `${diffPct}%` : `+${diffPct}%`;
      $('#sizeReadout').innerHTML = `
        <span class="badge tabular">${it.origW}×${it.origH} &rarr; ${res.width}×${res.height}</span>
        <span class="badge tabular">${P.fmtBytes(it.origBytes)} &rarr; ${P.fmtBytes(res.bytes)} (${diffLabel})</span>
      `;
    } catch (err) {
      flash(err.message || 'Could not process image.', true);
    }
  }

  const scheduleProcess = (delay = 90) => {
    clearTimeout(timer);
    timer = setTimeout(processActive, delay);
  };

  function syncDimensionInputs() {
    const it = items[activeIdx];
    if (!it) return;
    const swap = (opts.rotation % 180) !== 0;
    const w = opts.customResize && opts.targetW ? opts.targetW : (swap ? it.origH : it.origW);
    const h = opts.customResize && opts.targetH ? opts.targetH : (swap ? it.origW : it.origH);
    $('#resizeW').value = Math.round(w);
    $('#resizeH').value = Math.round(h);
  }

  async function addFiles(fileList) {
    const arr = Array.from(fileList || []).filter(f => /^image\//i.test(f.type));
    if (!arr.length) return flash('Select valid image files (PNG, JPG, WebP).', true);
    for (const file of arr) {
      const src = await new Promise((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(r.result);
        r.onerror = () => reject(new Error('Read error'));
        r.readAsDataURL(file);
      });
      const img = await P.loadImage(src);
      items.push({
        id: `img_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: file.name,
        origSrc: src,
        origBytes: file.size || P.dataUrlBytes(src),
        origW: img.naturalWidth || img.width,
        origH: img.naturalHeight || img.height,
        outUrl: '', outBytes: 0, outW: 0, outH: 0
      });
    }
    if (activeIdx === -1) activeIdx = 0;
    else activeIdx = items.length - 1;
    opts.customResize = false;
    opts.rotation = 0; opts.flipH = false; opts.flipV = false;
    syncDimensionInputs();
    renderQueue();
    await processActive();
    flash(`Loaded ${arr.length} image(s).`);
  }

  // Dropzone
  const dz = $('#imgDropZone');
  const fi = $('#imgFileInput');
  dz.addEventListener('click', () => fi.click());
  dz.addEventListener('dragover', e => { e.preventDefault(); dz.classList.add('dragover'); });
  dz.addEventListener('dragleave', () => dz.classList.remove('dragover'));
  dz.addEventListener('drop', e => { e.preventDefault(); dz.classList.remove('dragover'); addFiles(e.dataTransfer.files); });
  fi.addEventListener('change', () => { addFiles(fi.files); fi.value = ''; });

  // Queue switch / delete
  $('#imgQueue').addEventListener('click', async e => {
    const del = e.target.closest('button[data-q-del]');
    if (del) {
      const i = Number(del.dataset.qDel);
      items.splice(i, 1);
      activeIdx = items.length ? Math.min(activeIdx, items.length - 1) : -1;
      syncDimensionInputs(); renderQueue(); await processActive();
      return;
    }
    const sel = e.target.closest('button[data-q-idx]');
    if (sel) {
      activeIdx = Number(sel.dataset.qIdx);
      syncDimensionInputs(); renderQueue(); await processActive();
    }
  });

  // Inspector Tabs
  document.querySelectorAll('.inspector-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      const t = tab.dataset.tab;
      document.querySelectorAll('.inspector-tab').forEach(b => b.classList.toggle('active', b === tab));
      document.querySelectorAll('.inspector-pane').forEach(p => p.classList.toggle('active', p.dataset.pane === t));
    });
  });

  // Resize controls
  $('#resizeW').addEventListener('input', e => {
    const it = items[activeIdx]; if (!it) return;
    const val = Math.max(16, Number(e.target.value) || 0);
    const swap = (opts.rotation % 180) !== 0;
    const ratio = (swap ? it.origH : it.origW) / (swap ? it.origW : it.origH);
    opts.targetW = val;
    opts.customResize = true;
    if (opts.lockAspect) {
      opts.targetH = Math.max(16, Math.round(val / ratio));
      $('#resizeH').value = opts.targetH;
    }
    scheduleProcess(120);
  });

  $('#resizeH').addEventListener('input', e => {
    const it = items[activeIdx]; if (!it) return;
    const val = Math.max(16, Number(e.target.value) || 0);
    const swap = (opts.rotation % 180) !== 0;
    const ratio = (swap ? it.origH : it.origW) / (swap ? it.origW : it.origH);
    opts.targetH = val;
    opts.customResize = true;
    if (opts.lockAspect) {
      opts.targetW = Math.max(16, Math.round(val * ratio));
      $('#resizeW').value = opts.targetW;
    }
    scheduleProcess(120);
  });

  $('#lockAspectToggle').addEventListener('change', e => { opts.lockAspect = e.target.checked; });

  document.querySelectorAll('button[data-scale]').forEach(btn => {
    btn.addEventListener('click', () => {
      const it = items[activeIdx]; if (!it) return;
      const swap = (opts.rotation % 180) !== 0;
      const baseW = swap ? it.origH : it.origW;
      const baseH = swap ? it.origW : it.origH;
      const f = Number(btn.dataset.scale);
      opts.targetW = Math.round(baseW * f);
      opts.targetH = Math.round(baseH * f);
      opts.customResize = f !== 1;
      $('#resizeW').value = opts.targetW;
      $('#resizeH').value = opts.targetH;
      processActive();
    });
  });

  document.querySelectorAll('button[data-preset-w]').forEach(btn => {
    btn.addEventListener('click', () => {
      const it = items[activeIdx]; if (!it) return;
      const swap = (opts.rotation % 180) !== 0;
      const ratio = (swap ? it.origH : it.origW) / (swap ? it.origW : it.origH);
      opts.targetW = Number(btn.dataset.presetW);
      opts.targetH = Math.round(opts.targetW / ratio);
      opts.customResize = true;
      $('#resizeW').value = opts.targetW;
      $('#resizeH').value = opts.targetH;
      processActive();
    });
  });

  // Transform & Auto-Crop
  $('#rotateBtn').addEventListener('click', () => { opts.rotation = (opts.rotation + 90) % 360; syncDimensionInputs(); processActive(); });
  $('#flipHBtn').addEventListener('click', () => { opts.flipH = !opts.flipH; processActive(); });
  $('#flipVBtn').addEventListener('click', () => { opts.flipV = !opts.flipV; processActive(); });
  $('#autoCropToggle').addEventListener('change', e => {
    opts.autoCrop = e.target.checked;
    $('#autoCropOpts').classList.toggle('hidden', !opts.autoCrop);
    processActive();
  });
  $('#cropTolInput').addEventListener('input', e => {
    opts.cropTolerance = Number(e.target.value);
    $('#cropTolVal').textContent = e.target.value;
    scheduleProcess(120);
  });
  $('#cropPadInput').addEventListener('input', e => {
    opts.cropPadding = Number(e.target.value);
    $('#cropPadVal').textContent = e.target.value;
    scheduleProcess(120);
  });

  // Enhance / Lab-Sheet Mode
  $('#docModeGroup').addEventListener('click', e => {
    const btn = e.target.closest('button[data-doc-mode]');
    if (!btn) return;
    opts.docMode = btn.dataset.docMode;
    document.querySelectorAll('#docModeGroup .seg-btn').forEach(b => b.classList.toggle('active', b === btn));
    processActive();
  });
  ['brightness', 'contrast', 'saturation'].forEach(k => {
    $(`#${k}Input`).addEventListener('input', e => {
      opts[k] = Number(e.target.value);
      $(`#${k}Val`).textContent = e.target.value;
      scheduleProcess(90);
    });
  });
  $('#resetAdjustBtn').addEventListener('click', () => {
    opts.brightness = 100; opts.contrast = 100; opts.saturation = 100; opts.docMode = 'original';
    $('#brightnessInput').value = 100; $('#brightnessVal').textContent = '100';
    $('#contrastInput').value = 100; $('#contrastVal').textContent = '100';
    $('#saturationInput').value = 100; $('#saturationVal').textContent = '100';
    document.querySelectorAll('#docModeGroup .seg-btn').forEach(b => b.classList.toggle('active', b.dataset.docMode === 'original'));
    processActive();
  });

  // Export & Target KB
  $('#formatSelect').addEventListener('change', e => { opts.format = e.target.value; scheduleProcess(60); });
  $('#qualityInput').addEventListener('input', e => {
    opts.quality = Number(e.target.value);
    $('#qualityVal').textContent = e.target.value;
    scheduleProcess(100);
  });
  $('#targetKbInput').addEventListener('input', e => { opts.targetKb = Number(e.target.value) || 0; scheduleProcess(150); });
  $('#whiteBgToggle').addEventListener('change', e => { opts.whiteBg = e.target.checked; processActive(); });

  $('#downloadBtn').addEventListener('click', () => {
    const it = items[activeIdx];
    if (!it || !it.outUrl) return;
    const a = document.createElement('a');
    a.href = it.outUrl;
    a.download = `${baseName(it.name)}_processed.${extForMime(opts.format)}`;
    document.body.appendChild(a); a.click(); a.remove();
  });

  $('#batchZipBtn').addEventListener('click', async () => {
    if (!items.length) return;
    if (!window.JSZip) return flash('JSZip failed to load. Check internet connection.', true);
    const btn = $('#batchZipBtn');
    btn.disabled = true; btn.textContent = 'Zipping...';
    try {
      const zip = new window.JSZip();
      const ext = extForMime(opts.format);
      for (const it of items) {
        const res = await P.process(it.origSrc, opts);
        zip.file(`${baseName(it.name)}.${ext}`, res.dataUrl.split(',')[1], { base64: true });
      }
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = 'synapse-images.zip';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      flash(`Downloaded ${items.length} processed image(s) as ZIP.`);
    } catch (err) {
      flash(err.message || 'Batch ZIP failed.', true);
    } finally {
      btn.disabled = false; btn.textContent = 'Batch Export ZIP';
    }
  });

  renderQueue();
})();
