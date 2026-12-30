/* Pure-JS 4-Corner Perspective Crop & Homography Flatten (zero dependencies, Pointer Events) */
window.SynapsePDF = window.SynapsePDF || {};

window.SynapsePDF.Cropper = (() => {
  // Solve 8x8 linear system A * x = b via Gaussian elimination with partial pivoting
  function solve8(A, b) {
    const n = 8;
    const M = A.map((row, i) => row.concat([b[i]]));
    for (let i = 0; i < n; i++) {
      let maxRow = i;
      for (let k = i + 1; k < n; k++) {
        if (Math.abs(M[k][i]) > Math.abs(M[maxRow][i])) maxRow = k;
      }
      [M[i], M[maxRow]] = [M[maxRow], M[i]];
      const piv = M[i][i];
      if (Math.abs(piv) < 1e-12) return null;
      for (let j = i; j <= n; j++) M[i][j] /= piv;
      for (let k = 0; k < n; k++) {
        if (k === i) continue;
        const f = M[k][i];
        for (let j = i; j <= n; j++) M[k][j] -= f * M[i][j];
      }
    }
    return M.map(r => r[n]);
  }

  // Compute homography H mapping destination rectangle (u,v) -> source quad (x,y)
  function computeHomography(dst, src) {
    const A = [], b = [];
    for (let i = 0; i < 4; i++) {
      const u = dst[i].x, v = dst[i].y;
      const x = src[i].x, y = src[i].y;
      A.push([u, v, 1, 0, 0, 0, -u * x, -v * x]);
      b.push(x);
      A.push([0, 0, 0, u, v, 1, -u * y, -v * y]);
      b.push(y);
    }
    const h = solve8(A, b);
    if (!h) return null;
    return [h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7], 1];
  }

  function dist(a, b) {
    return Math.hypot(b.x - a.x, b.y - a.y);
  }

  // Inverse-warp quad corners [TL, TR, BR, BL] (normalized 0..1) into a crisp flat rectangle
  async function warpImage(srcDataUrl, normCorners, maxDim = 1600) {
    const img = await window.SynapsePDF.Filters.loadImage(srcDataUrl);
    const sw = img.naturalWidth || img.width;
    const sh = img.naturalHeight || img.height;

    const srcCanvas = document.createElement('canvas');
    srcCanvas.width = sw;
    srcCanvas.height = sh;
    const sctx = srcCanvas.getContext('2d');
    sctx.drawImage(img, 0, 0, sw, sh);
    const srcPixels = sctx.getImageData(0, 0, sw, sh).data;

    const srcPts = normCorners.map(p => ({ x: p.x * sw, y: p.y * sh }));
    const topW = dist(srcPts[0], srcPts[1]);
    const botW = dist(srcPts[3], srcPts[2]);
    const leftH = dist(srcPts[0], srcPts[3]);
    const rightH = dist(srcPts[1], srcPts[2]);

    let outW = Math.max(16, Math.round(Math.max(topW, botW)));
    let outH = Math.max(16, Math.round(Math.max(leftH, rightH)));
    const cap = Math.min(1, maxDim / Math.max(outW, outH));
    outW = Math.max(16, Math.round(outW * cap));
    outH = Math.max(16, Math.round(outH * cap));

    const dstPts = [
      { x: 0, y: 0 },
      { x: outW - 1, y: 0 },
      { x: outW - 1, y: outH - 1 },
      { x: 0, y: outH - 1 }
    ];

    const H = computeHomography(dstPts, srcPts);
    if (!H) throw new Error('Corners are too close or collinear. Spread the 4 corners around the page.');

    const dstCanvas = document.createElement('canvas');
    dstCanvas.width = outW;
    dstCanvas.height = outH;
    const dctx = dstCanvas.getContext('2d');
    const outImg = dctx.createImageData(outW, outH);
    const dst = outImg.data;

    const [h0, h1, h2, h3, h4, h5, h6, h7] = H;
    const maxSX = sw - 1.001;
    const maxSY = sh - 1.001;

    for (let v = 0; v < outH; v++) {
      const h1v = h1 * v + h2;
      const h4v = h4 * v + h5;
      const h7v = h7 * v + 1;
      for (let u = 0; u < outW; u++) {
        const w = h6 * u + h7v;
        const sx = (h0 * u + h1v) / w;
        const sy = (h3 * u + h4v) / w;
        const di = (v * outW + u) * 4;

        if (sx < 0 || sy < 0 || sx > maxSX || sy > maxSY) {
          dst[di] = dst[di + 1] = dst[di + 2] = 255;
          dst[di + 3] = 255;
          continue;
        }
        // Bilinear interpolation
        const x0 = sx | 0;
        const y0 = sy | 0;
        const fx = sx - x0;
        const fy = sy - y0;
        const i00 = (y0 * sw + x0) * 4;
        const i10 = i00 + 4;
        const i01 = i00 + sw * 4;
        const i11 = i01 + 4;

        const w00 = (1 - fx) * (1 - fy);
        const w10 = fx * (1 - fy);
        const w01 = (1 - fx) * fy;
        const w11 = fx * fy;

        dst[di]     = srcPixels[i00]     * w00 + srcPixels[i10]     * w10 + srcPixels[i01]     * w01 + srcPixels[i11]     * w11;
        dst[di + 1] = srcPixels[i00 + 1] * w00 + srcPixels[i10 + 1] * w10 + srcPixels[i01 + 1] * w01 + srcPixels[i11 + 1] * w11;
        dst[di + 2] = srcPixels[i00 + 2] * w00 + srcPixels[i10 + 2] * w10 + srcPixels[i01 + 2] * w01 + srcPixels[i11 + 2] * w11;
        dst[di + 3] = 255;
      }
    }

    dctx.putImageData(outImg, 0, 0);
    return {
      dataUrl: dstCanvas.toDataURL('image/jpeg', 0.93),
      width: outW,
      height: outH
    };
  }

  // Modal UI state
  let modal, stage, imgEl, svgPoly, handles, onApplyCb, currentSrc;
  let corners = [];

  function defaultCorners() {
    return [
      { x: 0.08, y: 0.08 }, // TL
      { x: 0.92, y: 0.08 }, // TR
      { x: 0.92, y: 0.92 }, // BR
      { x: 0.08, y: 0.92 }  // BL
    ];
  }

  function updateOverlay() {
    if (!svgPoly || !handles) return;
    const pts = corners.map(c => `${(c.x * 100).toFixed(2)},${(c.y * 100).toFixed(2)}`).join(' ');
    svgPoly.setAttribute('points', pts);
    handles.forEach((h, i) => {
      h.style.left = `${(corners[i].x * 100).toFixed(2)}%`;
      h.style.top = `${(corners[i].y * 100).toFixed(2)}%`;
    });
  }

  function ensureBound() {
    if (modal) return;
    modal = document.getElementById('cropModal');
    stage = document.getElementById('cropStage');
    imgEl = document.getElementById('cropPreviewImg');
    svgPoly = document.getElementById('cropPolygon');
    handles = Array.from(modal.querySelectorAll('.crop-handle'));

    let draggingIdx = -1;
    modal.addEventListener('pointerdown', e => {
      const h = e.target.closest('.crop-handle');
      if (!h) return;
      draggingIdx = Number(h.dataset.corner);
      e.preventDefault();
      try { h.setPointerCapture(e.pointerId); } catch (_) {}
    });

    modal.addEventListener('pointermove', e => {
      if (draggingIdx < 0) return;
      const rect = stage.getBoundingClientRect();
      corners[draggingIdx] = {
        x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
        y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))
      };
      updateOverlay();
    });

    const stop = () => { draggingIdx = -1; };
    modal.addEventListener('pointerup', stop);
    modal.addEventListener('pointercancel', stop);

    document.getElementById('cropResetBtn').addEventListener('click', () => {
      corners = defaultCorners();
      updateOverlay();
    });

    document.getElementById('cropCancelBtn').addEventListener('click', close);

    document.getElementById('cropApplyBtn').addEventListener('click', async () => {
      const btn = document.getElementById('cropApplyBtn');
      const prevText = btn.textContent;
      btn.disabled = true;
      btn.textContent = 'Flattening...';
      try {
        const res = await warpImage(currentSrc, corners);
        if (onApplyCb) onApplyCb(res);
        close();
      } catch (err) {
        alert(err.message || 'Perspective crop failed.');
      } finally {
        btn.disabled = false;
        btn.textContent = prevText;
      }
    });
  }

  function open(srcDataUrl, onApply) {
    ensureBound();
    currentSrc = srcDataUrl;
    onApplyCb = onApply;
    corners = defaultCorners();
    imgEl.src = srcDataUrl;
    modal.classList.add('active');
    updateOverlay();
  }

  function close() {
    if (modal) modal.classList.remove('active');
    onApplyCb = null;
    currentSrc = null;
  }

  return { open, close, warpImage };
})();
