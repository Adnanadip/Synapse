/* Pure Canvas Document Scan Filters (CamScanner-style, zero backend, fast on phones) */
window.SynapsePDF = window.SynapsePDF || {};

window.SynapsePDF.Filters = (() => {
  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Could not decode image.'));
      img.src = src;
    });
  }

  function applyFilterToPixels(data, filter) {
    if (!filter || filter === 'original') return;
    const len = data.length;
    if (filter === 'gray') {
      for (let i = 0; i < len; i += 4) {
        const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        data[i] = data[i + 1] = data[i + 2] = lum;
      }
      return;
    }
    if (filter === 'bw') {
      // Compute mean luminance for adaptive-feeling threshold
      let sum = 0;
      const count = len / 4;
      for (let i = 0; i < len; i += 4) {
        sum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      }
      const mean = sum / Math.max(1, count);
      const thr = Math.min(210, Math.max(95, mean * 0.88));
      for (let i = 0; i < len; i += 4) {
        const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        // Smooth crisp curve instead of jagged 1-bit aliasing
        const v = lum > thr ? 255 : lum < thr - 48 ? 18 : Math.round(((lum - (thr - 48)) / 48) * 237 + 18);
        data[i] = data[i + 1] = data[i + 2] = v;
      }
      return;
    }
    if (filter === 'magic') {
      // Magic Color: boost brightness & contrast while pushing dim grays toward white
      for (let i = 0; i < len; i += 4) {
        for (let c = 0; c < 3; c++) {
          let v = data[i + c];
          v = (v - 110) * 1.38 + 148;
          if (v > 225) v = 255;
          data[i + c] = Math.max(0, Math.min(255, v));
        }
      }
    }
  }

  async function processImage(src, opts = {}) {
    const filter = opts.filter || 'original';
    const rotation = ((opts.rotation || 0) % 360 + 360) % 360;
    const maxDim = opts.maxDim || 1800;
    const mime = opts.mime || 'image/jpeg';
    const quality = opts.quality || 0.92;

    const img = await loadImage(src);
    let w = img.naturalWidth || img.width;
    let h = img.naturalHeight || img.height;
    const scale = Math.min(1, maxDim / Math.max(w, h));
    w = Math.max(1, Math.round(w * scale));
    h = Math.max(1, Math.round(h * scale));

    const swap = rotation === 90 || rotation === 270;
    const canvas = document.createElement('canvas');
    canvas.width = swap ? h : w;
    canvas.height = swap ? w : h;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();

    if (filter !== 'original') {
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      applyFilterToPixels(imgData.data, filter);
      ctx.putImageData(imgData, 0, 0);
    }

    return {
      dataUrl: canvas.toDataURL(mime, quality),
      width: canvas.width,
      height: canvas.height
    };
  }

  function cssFilter(filter) {
    if (filter === 'gray') return 'grayscale(1)';
    if (filter === 'bw') return 'grayscale(1) contrast(1.85) brightness(1.18)';
    if (filter === 'magic') return 'contrast(1.32) brightness(1.15) saturate(1.1)';
    return 'none';
  }

  return { processImage, cssFilter, loadImage };
})();
