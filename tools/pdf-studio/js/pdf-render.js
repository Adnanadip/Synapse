/* PDF.js Thumbnail & High-DPI Page-to-Image Renderer */
window.SynapsePDF = window.SynapsePDF || {};

window.SynapsePDF.Render = (() => {
  function ensureWorker() {
    if (window.pdfjsLib && !window.pdfjsLib.GlobalWorkerOptions.workerSrc) {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc =
        'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    }
  }

  async function openPdf(bytes) {
    if (!window.pdfjsLib) {
      throw new Error('PDF.js failed to load. Check your internet connection.');
    }
    ensureWorker();
    // Pass a copy so PDF.js worker transfer doesn't detach the caller's buffer
    const copy = bytes instanceof Uint8Array ? bytes.slice() : new Uint8Array(bytes.slice(0));
    try {
      return await window.pdfjsLib.getDocument({ data: copy }).promise;
    } catch (err) {
      if (err && /password/i.test(String(err.message || err.name))) {
        throw new Error('This PDF is password-protected and cannot be opened in the browser.');
      }
      throw new Error('Could not parse this PDF file.');
    }
  }

  async function renderPageToDataUrl(pdfDoc, pageNum, scale = 0.35, mime = 'image/jpeg', quality = 0.82) {
    const page = await pdfDoc.getPage(pageNum);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport }).promise;
    return canvas.toDataURL(mime, quality);
  }

  async function renderPaperThumb(paperType) {
    const w = 140, h = 198;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);

    if (paperType === 'lined') {
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1;
      for (let y = 22; y < h - 14; y += 11) {
        ctx.beginPath(); ctx.moveTo(12, y); ctx.lineTo(w - 12, y); ctx.stroke();
      }
      ctx.strokeStyle = '#FCA5A5';
      ctx.beginPath(); ctx.moveTo(24, 14); ctx.lineTo(24, h - 14); ctx.stroke();
    } else if (paperType === 'dotted') {
      ctx.fillStyle = '#94A3B8';
      for (let y = 16; y < h - 10; y += 10) {
        for (let x = 14; x < w - 10; x += 10) {
          ctx.fillRect(x, y, 1.4, 1.4);
        }
      }
    } else if (paperType === 'graph') {
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 0.7;
      for (let y = 12; y < h - 10; y += 8) {
        ctx.beginPath(); ctx.moveTo(10, y); ctx.lineTo(w - 10, y); ctx.stroke();
      }
      for (let x = 10; x < w - 10; x += 8) {
        ctx.beginPath(); ctx.moveTo(x, 12); ctx.lineTo(x, h - 10); ctx.stroke();
      }
    }
    return canvas.toDataURL('image/png');
  }

  return { openPdf, renderPageToDataUrl, renderPaperThumb };
})();
