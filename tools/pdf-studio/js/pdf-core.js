/* Core pdf-lib Manipulation Engine (Merge, Organize, A4 Standardize, Note Paper, Split, Paginate, Sign, Watermark, Layout Builder) */
window.SynapsePDF = window.SynapsePDF || {};

window.SynapsePDF.Core = (() => {
  const A4_W = 595.28;
  const A4_H = 841.89;

  function ensureLib() {
    if (!window.PDFLib) throw new Error('pdf-lib failed to load. Check your internet connection.');
    return window.PDFLib;
  }

  function downloadBytes(bytes, filename, mime = 'application/pdf') {
    const blob = new Blob([bytes], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1200);
  }

  function parsePageRanges(str, maxPages) {
    const cleaned = String(str || '').trim();
    if (!cleaned) return [];
    const set = new Set();
    cleaned.split(',').forEach(part => {
      const token = part.trim();
      if (!token) return;
      if (token.includes('-')) {
        const [aRaw, bRaw] = token.split('-').map(s => parseInt(s.trim(), 10));
        if (!Number.isFinite(aRaw) || !Number.isFinite(bRaw)) return;
        const lo = Math.max(1, Math.min(aRaw, bRaw));
        const hi = Math.min(maxPages, Math.max(aRaw, bRaw));
        for (let i = lo; i <= hi; i++) set.add(i - 1);
      } else {
        const n = parseInt(token, 10);
        if (Number.isFinite(n) && n >= 1 && n <= maxPages) set.add(n - 1);
      }
    });
    return Array.from(set).sort((a, b) => a - b);
  }

  function drawVectorPaper(page, type, rgb) {
    const { width, height } = page.getSize();
    if (type === 'lined') {
      const lineCol = rgb(0.79, 0.84, 0.89);
      const marginCol = rgb(0.95, 0.65, 0.65);
      for (let y = height - 64; y >= 48; y -= 24) {
        page.drawLine({ start: { x: 40, y }, end: { x: width - 40, y }, thickness: 0.6, color: lineCol });
      }
      page.drawLine({ start: { x: 76, y: 36 }, end: { x: 76, y: height - 36 }, thickness: 0.8, color: marginCol });
    } else if (type === 'dotted') {
      const dotCol = rgb(0.62, 0.67, 0.74);
      const step = 14.17; // 5 mm
      for (let y = 36; y <= height - 36; y += step) {
        for (let x = 36; x <= width - 36; x += step) {
          page.drawCircle({ x, y, size: 0.75, color: dotCol });
        }
      }
    } else if (type === 'graph') {
      const minor = rgb(0.86, 0.89, 0.93);
      const major = rgb(0.72, 0.77, 0.84);
      const step = 14.17; // 5 mm
      let xi = 0;
      for (let x = 30; x <= width - 30; x += step, xi++) {
        page.drawLine({ start: { x, y: 30 }, end: { x, y: height - 30 }, thickness: xi % 2 === 0 ? 0.65 : 0.35, color: xi % 2 === 0 ? major : minor });
      }
      let yi = 0;
      for (let y = 30; y <= height - 30; y += step, yi++) {
        page.drawLine({ start: { x: 30, y }, end: { x: width - 30, y }, thickness: yi % 2 === 0 ? 0.65 : 0.35, color: yi % 2 === 0 ? major : minor });
      }
    }
  }

  async function buildOrganizedPdf(items, sourceBytesMap, opts = {}) {
    const { PDFDocument, rgb, degrees } = ensureLib();
    const outDoc = await PDFDocument.create();
    const loadedDocs = {};
    const forceA4 = !!opts.forceA4;

    for (const item of items) {
      if (item.kind === 'paper') {
        const page = outDoc.addPage([A4_W, A4_H]);
        drawVectorPaper(page, item.paperType || 'blank', rgb);
        continue;
      }
      if (item.kind === 'image') {
        const processed = await window.SynapsePDF.Filters.processImage(item.src, {
          filter: item.filter || 'original',
          rotation: item.rotation || 0,
          maxDim: 2000,
          mime: 'image/jpeg',
          quality: 0.92
        });
        const img = await outDoc.embedJpg(processed.dataUrl);
        const page = outDoc.addPage([A4_W, A4_H]);
        const margin = 24;
        const availW = A4_W - margin * 2;
        const availH = A4_H - margin * 2;
        const scale = Math.min(availW / img.width, availH / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        page.drawImage(img, { x: (A4_W - dw) / 2, y: (A4_H - dh) / 2, width: dw, height: dh });
        continue;
      }
      if (item.kind === 'pdf') {
        if (!loadedDocs[item.sourceId]) {
          loadedDocs[item.sourceId] = await PDFDocument.load(sourceBytesMap[item.sourceId]);
        }
        const srcDoc = loadedDocs[item.sourceId];
        const rot = ((item.rotation || 0) % 360 + 360) % 360;

        if (forceA4) {
          const [embedded] = await outDoc.embedPages([srcDoc.getPage(item.pageIndex)]);
          const swapped = rot === 90 || rot === 270;
          const srcW = swapped ? embedded.height : embedded.width;
          const srcH = swapped ? embedded.width : embedded.height;
          const targetLandscape = srcW > srcH && opts.a4AutoOrient !== false;
          const pw = targetLandscape ? A4_H : A4_W;
          const ph = targetLandscape ? A4_W : A4_H;
          const page = outDoc.addPage([pw, ph]);
          const scale = Math.min(pw / srcW, ph / srcH);
          const dw = embedded.width * scale;
          const dh = embedded.height * scale;
          // pdf-lib drawPage rotates CCW; convert CSS CW rotation angle
          const ccw = (360 - rot) % 360;
          let x = (pw - dw) / 2;
          let y = (ph - dh) / 2;
          if (ccw === 90) { x = (pw + dh) / 2; y = (ph - dw) / 2; }
          else if (ccw === 180) { x = (pw + dw) / 2; y = (ph + dh) / 2; }
          else if (ccw === 270) { x = (pw - dh) / 2; y = (ph + dw) / 2; }
          page.drawPage(embedded, { x, y, width: dw, height: dh, rotate: degrees(ccw) });
        } else {
          const [copied] = await outDoc.copyPages(srcDoc, [item.pageIndex]);
          if (rot !== 0) {
            const existing = copied.getRotation().angle || 0;
            copied.setRotation(degrees((existing + rot) % 360));
          }
          outDoc.addPage(copied);
        }
      }
    }

    return outDoc.save();
  }

  async function splitPdfByIndices(bytes, indices) {
    const { PDFDocument } = ensureLib();
    const src = await PDFDocument.load(bytes);
    const out = await PDFDocument.create();
    const copied = await out.copyPages(src, indices);
    copied.forEach(p => out.addPage(p));
    return out.save();
  }

  async function applyPageNumbers(bytes, opts = {}) {
    const { PDFDocument, StandardFonts, rgb } = ensureLib();
    const doc = await PDFDocument.load(bytes);
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const pages = doc.getPages();
    const total = pages.length;
    const size = Number(opts.fontSize) || 10;
    const margin = Number(opts.margin) || 26;
    const skipFirst = !!opts.skipFirst;
    const format = opts.format || 'of';
    const pos = opts.position || 'bottom-center';
    const startNum = Number(opts.startNum) || 1;
    const displayTotal = skipFirst ? Math.max(1, total - 1) : total;

    pages.forEach((page, i) => {
      if (skipFirst && i === 0) return;
      const num = startNum + (skipFirst ? i - 1 : i);
      let label = String(num);
      if (format === 'slash') label = `${num} / ${displayTotal}`;
      else if (format === 'of') label = `Page ${num} of ${displayTotal}`;
      const { width, height } = page.getSize();
      const tw = font.widthOfTextAtSize(label, size);
      let x = (width - tw) / 2;
      if (pos.endsWith('left')) x = margin;
      else if (pos.endsWith('right')) x = width - tw - margin;
      const y = pos.startsWith('top') ? height - margin - size : margin;
      page.drawText(label, { x, y, size, font, color: rgb(0.2, 0.23, 0.28) });
    });

    return doc.save();
  }

  async function applyWatermark(bytes, opts = {}) {
    const { PDFDocument, StandardFonts, rgb, degrees } = ensureLib();
    const text = String(opts.text || '').trim();
    if (!text) return bytes;
    const doc = await PDFDocument.load(bytes);
    const font = await doc.embedFont(StandardFonts.HelveticaBold);
    const size = Number(opts.fontSize) || 44;
    const opacity = Math.max(0.05, Math.min(0.8, Number(opts.opacity) || 0.14));
    const angle = Number(opts.angle) || 35;

    doc.getPages().forEach(page => {
      const { width, height } = page.getSize();
      const tw = font.widthOfTextAtSize(text, size);
      page.drawText(text, {
        x: (width - tw * Math.cos((angle * Math.PI) / 180)) / 2,
        y: (height - tw * Math.sin((angle * Math.PI) / 180)) / 2,
        size,
        font,
        color: rgb(0.45, 0.48, 0.54),
        opacity,
        rotate: degrees(angle)
      });
    });

    return doc.save();
  }

  async function stampSignature(bytes, opts = {}) {
    const { PDFDocument, StandardFonts, rgb } = ensureLib();
    const doc = await PDFDocument.load(bytes);
    const pages = doc.getPages();
    const total = pages.length;

    // Support multiple target pages via opts.pageIndices (0-based), fallback to single opts.page
    let targets = [];
    if (Array.isArray(opts.pageIndices) && opts.pageIndices.length) {
      targets = opts.pageIndices.filter(i => i >= 0 && i < total);
    } else if (opts.page === 'all') {
      targets = pages.map((_, i) => i);
    } else {
      const idx = opts.page === 'first' ? 0 : (opts.page === 'last' ? total - 1 : Math.max(0, Math.min(total - 1, (parseInt(opts.page, 10) || 1) - 1)));
      targets = [idx];
    }

    const png = opts.sigDataUrl ? await doc.embedPng(opts.sigDataUrl) : null;
    const font = opts.dateText ? await doc.embedFont(StandardFonts.Helvetica) : null;

    targets.forEach(idx => {
      const page = pages[idx];
      const { width, height } = page.getSize();
      let drawX, drawY, sigW, sigH = 0;

      if (opts.customPlacement) {
        const cp = opts.customPlacement;
        sigW = cp.wNorm * width;
        if (png) sigH = sigW * (png.height / png.width);
        else sigH = sigW * 0.3;
        drawX = cp.xNorm * width;
        drawY = height - (cp.yNorm * height) - sigH;
      } else {
        const pos = opts.position || 'bottom-right';
        sigW = Number(opts.width) || 140;
        if (png) sigH = sigW * (png.height / png.width);
        drawX = width - sigW - 42;
        if (pos === 'bottom-left') drawX = 42;
        else if (pos === 'bottom-center') drawX = (width - sigW) / 2;
        drawY = 58;
      }

      if (png) {
        page.drawImage(png, { x: drawX, y: drawY, width: sigW, height: sigH });
      }
      if (font && opts.dateText) {
        page.drawText(opts.dateText, { x: drawX, y: Math.max(8, drawY - 13), size: 9, font, color: rgb(0.2, 0.23, 0.28) });
      }
    });

    return doc.save();
  }

  async function buildLayoutPdf(layoutPages) {
    const { PDFDocument } = ensureLib();
    const doc = await PDFDocument.create();

    for (const lp of layoutPages) {
      const page = doc.addPage([A4_W, A4_H]);
      const sorted = lp.items.slice().sort((a, b) => (a.z || 0) - (b.z || 0));
      for (const item of sorted) {
        const processed = await window.SynapsePDF.Filters.processImage(item.src, {
          filter: item.filter || 'original',
          rotation: item.rotation || 0,
          maxDim: 2000,
          mime: 'image/jpeg',
          quality: 0.92
        });
        const img = await doc.embedJpg(processed.dataUrl);
        const pw = item.w * A4_W;
        const ph = item.h * A4_H;
        const px = item.x * A4_W;
        const py = A4_H - (item.y * A4_H) - ph;
        page.drawImage(img, { x: px, y: py, width: pw, height: ph });
      }
    }

    return doc.save();
  }

  return { A4_W, A4_H, downloadBytes, parsePageRanges, buildOrganizedPdf, splitPdfByIndices, applyPageNumbers, applyWatermark, stampSignature, buildLayoutPdf };
})();
