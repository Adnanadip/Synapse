/* Pure-JS Canvas Image Processor (Resize, Compress/Target-KB, Lab-Sheet Enhance, Auto-Crop, Format Convert) */
window.SynapseImg = window.SynapseImg || {};

window.SynapseImg.Processor = (() => {
  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Could not decode image.'));
      img.src = src;
    });
  }

  function dataUrlBytes(dataUrl) {
    const idx = dataUrl.indexOf(',');
    const b64 = idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl;
    return Math.round((b64.length * 3) / 4);
  }

  function fmtBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
    if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  // Find tight bounding box around non-background pixels by sampling corner/edge pixels
  function findAutoCropBounds(imgData, w, h, tolerance = 26, padding = 8) {
    const d = imgData.data;
    const sample = (x, y) => {
      const i = (y * w + x) * 4;
      return [d[i], d[i + 1], d[i + 2]];
    };
    // Average 4 corners as background estimate
    const c = [sample(0, 0), sample(w - 1, 0), sample(0, h - 1), sample(w - 1, h - 1)];
    const bgR = (c[0][0] + c[1][0] + c[2][0] + c[3][0]) / 4;
    const bgG = (c[0][1] + c[1][1] + c[2][1] + c[3][1]) / 4;
    const bgB = (c[0][2] + c[1][2] + c[2][2] + c[3][2]) / 4;

    const isFg = (x, y) => {
      const i = (y * w + x) * 4;
      if (d[i + 3] < 16) return false;
      const dist = Math.abs(d[i] - bgR) + Math.abs(d[i + 1] - bgG) + Math.abs(d[i + 2] - bgB);
      return dist > tolerance * 3;
    };

    let top = 0, bottom = h - 1, left = 0, right = w - 1;
    let found = false;
    for (let y = 0; y < h && !found; y++) {
      for (let x = 0; x < w; x += 2) { if (isFg(x, y)) { top = y; found = true; break; } }
    }
    if (!found) return { x: 0, y: 0, w, h };

    found = false;
    for (let y = h - 1; y >= top && !found; y--) {
      for (let x = 0; x < w; x += 2) { if (isFg(x, y)) { bottom = y; found = true; break; } }
    }
    found = false;
    for (let x = 0; x < w && !found; x++) {
      for (let y = top; y <= bottom; y += 2) { if (isFg(x, y)) { left = x; found = true; break; } }
    }
    found = false;
    for (let x = w - 1; x >= left && !found; x--) {
      for (let y = top; y <= bottom; y += 2) { if (isFg(x, y)) { right = x; found = true; break; } }
    }

    const x = Math.max(0, left - padding);
    const y = Math.max(0, top - padding);
    const cw = Math.min(w - x, (right - left + 1) + padding * 2);
    const ch = Math.min(h - y, (bottom - top + 1) + padding * 2);
    return { x, y, w: Math.max(16, cw), h: Math.max(16, ch) };
  }

  // Lightweight 3x3 unsharp sharpen pass for handwritten derivations & circuit sketches
  function applySharpen(ctx, w, h, amount = 0.45) {
    const src = ctx.getImageData(0, 0, w, h);
    const out = ctx.createImageData(w, h);
    const sd = src.data;
    const od = out.data;
    const k = amount;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (y === 0 || y === h - 1 || x === 0 || x === w - 1) {
          od[i] = sd[i]; od[i + 1] = sd[i + 1]; od[i + 2] = sd[i + 2]; od[i + 3] = sd[i + 3];
          continue;
        }
        const up = i - w * 4, dn = i + w * 4, lf = i - 4, rt = i + 4;
        for (let c = 0; c < 3; c++) {
          const val = sd[i + c] * (1 + 4 * k) - k * (sd[up + c] + sd[dn + c] + sd[lf + c] + sd[rt + c]);
          od[i + c] = Math.max(0, Math.min(255, val));
        }
        od[i + 3] = sd[i + 3];
      }
    }
    ctx.putImageData(out, 0, 0);
  }

  function applyPixelMode(ctx, w, h, mode) {
    if (!mode || mode === 'original') return;
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;

    if (mode === 'gray') {
      for (let i = 0; i < d.length; i += 4) {
        const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        d[i] = d[i + 1] = d[i + 2] = lum;
      }
      ctx.putImageData(imgData, 0, 0);
      return;
    }

    if (mode === 'magic') {
      // Lift dim gray paper backgrounds to crisp white while preserving ink colors
      for (let i = 0; i < d.length; i += 4) {
        for (let c = 0; c < 3; c++) {
          let v = (d[i + c] - 112) * 1.42 + 150;
          if (v > 224) v = 255;
          d[i + c] = Math.max(0, Math.min(255, v));
        }
      }
      ctx.putImageData(imgData, 0, 0);
      applySharpen(ctx, w, h, 0.35);
      return;
    }

    if (mode === 'bw') {
      let sum = 0;
      const n = d.length / 4;
      for (let i = 0; i < d.length; i += 4) {
        sum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      }
      const mean = sum / Math.max(1, n);
      const thr = Math.min(212, Math.max(96, mean * 0.88));
      for (let i = 0; i < d.length; i += 4) {
        const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        const v = lum > thr ? 255 : lum < thr - 46 ? 16 : Math.round(((lum - (thr - 46)) / 46) * 239 + 16);
        d[i] = d[i + 1] = d[i + 2] = v;
      }
      ctx.putImageData(imgData, 0, 0);
      applySharpen(ctx, w, h, 0.3);
    }
  }

  async function process(srcDataUrl, opts = {}) {
    const img = await loadImage(srcDataUrl);
    const natW = img.naturalWidth || img.width;
    const natH = img.naturalHeight || img.height;

    const rot = ((opts.rotation || 0) % 360 + 360) % 360;
    const swap = rot === 90 || rot === 270;

    // Step 1: Rotate & Flip onto intermediate canvas
    const stage = document.createElement('canvas');
    stage.width = swap ? natH : natW;
    stage.height = swap ? natW : natH;
    const sctx = stage.getContext('2d');
    if (opts.format === 'image/jpeg' || opts.whiteBg) {
      sctx.fillStyle = '#FFFFFF';
      sctx.fillRect(0, 0, stage.width, stage.height);
    }
    const b = Number(opts.brightness ?? 100);
    const c = Number(opts.contrast ?? 100);
    const s = Number(opts.saturation ?? 100);
    sctx.filter = `brightness(${b}%) contrast(${c}%) saturate(${s}%)`;
    sctx.save();
    sctx.translate(stage.width / 2, stage.height / 2);
    sctx.rotate((rot * Math.PI) / 180);
    sctx.scale(opts.flipH ? -1 : 1, opts.flipV ? -1 : 1);
    sctx.drawImage(img, -natW / 2, -natH / 2, natW, natH);
    sctx.restore();
    sctx.filter = 'none';

    // Step 2: Optional Auto-Crop / Border Trim
    let crop = { x: 0, y: 0, w: stage.width, h: stage.height };
    if (opts.autoCrop) {
      const data = sctx.getImageData(0, 0, stage.width, stage.height);
      crop = findAutoCropBounds(data, stage.width, stage.height, Number(opts.cropTolerance) || 26, Number(opts.cropPadding) || 8);
    }

    // Step 3: Output dimensions
    let outW = Number(opts.targetW) || crop.w;
    let outH = Number(opts.targetH) || crop.h;
    if (opts.autoCrop && !opts.customResize) {
      outW = crop.w;
      outH = crop.h;
    }
    outW = Math.max(16, Math.round(outW));
    outH = Math.max(16, Math.round(outH));

    const out = document.createElement('canvas');
    out.width = outW;
    out.height = outH;
    const octx = out.getContext('2d');
    if (opts.format === 'image/jpeg' || opts.whiteBg) {
      octx.fillStyle = '#FFFFFF';
      octx.fillRect(0, 0, outW, outH);
    }
    octx.drawImage(stage, crop.x, crop.y, crop.w, crop.h, 0, 0, outW, outH);

    // Step 4: Document / Lab-Sheet Mode
    applyPixelMode(octx, outW, outH, opts.docMode || 'original');

    // Step 5: Encode with Quality (or binary search to hit Target KB limit)
    const mime = opts.format || 'image/jpeg';
    let quality = Math.max(0.1, Math.min(1, (Number(opts.quality) || 85) / 100));
    let dataUrl = out.toDataURL(mime, quality);
    const targetKb = Number(opts.targetKb) || 0;

    if (targetKb > 0 && mime !== 'image/png') {
      const limitBytes = targetKb * 1024;
      if (dataUrlBytes(dataUrl) > limitBytes) {
        let lo = 0.08, hi = quality, best = out.toDataURL(mime, lo);
        for (let iter = 0; iter < 7; iter++) {
          const mid = (lo + hi) / 2;
          const tryUrl = out.toDataURL(mime, mid);
          if (dataUrlBytes(tryUrl) <= limitBytes) { best = tryUrl; lo = mid; }
          else { hi = mid; }
        }
        dataUrl = best;
        quality = lo;
      }
    }

    return {
      dataUrl,
      width: outW,
      height: outH,
      bytes: dataUrlBytes(dataUrl),
      usedQuality: Math.round(quality * 100),
      crop
    };
  }

  return { loadImage, process, dataUrlBytes, fmtBytes };
})();
