/* Lightweight Multi-Page A4 Visual Layout Builder (Pointer Events: mouse, touch, S Pen) */
window.SynapsePDF = window.SynapsePDF || {};

window.SynapsePDF.LayoutBuilder = (() => {
  const A4_RATIO = 210 / 297; // width / height
  const FILTER_CYCLE = ['original', 'magic', 'bw', 'gray'];
  const FILTER_LABELS = { original: 'Orig', magic: 'Magic', bw: 'B&W', gray: 'Gray' };

  const pages = [{ id: 'lp_1', items: [] }];
  let activePageIdx = 0;
  let selectedId = null;
  let nextZ = 1;
  let showGuides = true;
  let els = {};

  const activePage = () => pages[activePageIdx];
  const findSelected = () => activePage().items.find(it => it.id === selectedId) || null;

  function init(config) {
    els = config;
    bindEvents();
    render();
  }

  function addImages(files) {
    const arr = Array.from(files || []).filter(f => /^image\//i.test(f.type));
    if (!arr.length) return;
    let loaded = 0;
    arr.forEach(file => {
      const reader = new FileReader();
      reader.onload = async e => {
        const src = e.target.result;
        try {
          const img = await window.SynapsePDF.Filters.loadImage(src);
          const natW = img.naturalWidth || 800;
          const natH = img.naturalHeight || 600;
          const ratio = natW / natH; // w / h in real units
          // Fit nicely around 55% of page width
          let w = 0.56;
          let h = (w * A4_RATIO) / ratio;
          if (h > 0.45) {
            h = 0.45;
            w = (h * ratio) / A4_RATIO;
          }
          const offset = (activePage().items.length % 5) * 0.035;
          const item = {
            id: `img_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            name: file.name,
            src,
            natRatio: ratio,
            rotation: 0,
            filter: 'original',
            x: Math.min(1 - w - 0.05, 0.08 + offset),
            y: Math.min(1 - h - 0.05, 0.08 + offset),
            w,
            h,
            z: nextZ++
          };
          activePage().items.push(item);
          selectedId = item.id;
        } catch (_) {}
        loaded++;
        if (loaded === arr.length) render();
      };
      reader.readAsDataURL(file);
    });
  }

  function effectiveRatio(item) {
    const swapped = ((item.rotation || 0) % 180) !== 0;
    return swapped ? (1 / item.natRatio) : item.natRatio;
  }

  function fitItemInBox(item, bx, by, bw, bh) {
    const r = effectiveRatio(item);
    // In normalized A4 coordinates, box physical aspect = (bw / bh) * A4_RATIO
    const boxPhysicalRatio = (bw / bh) * A4_RATIO;
    let w, h;
    if (r > boxPhysicalRatio) {
      w = bw;
      h = (bw * A4_RATIO) / r;
    } else {
      h = bh;
      w = (bh * r) / A4_RATIO;
    }
    item.w = w;
    item.h = h;
    item.x = bx + (bw - w) / 2;
    item.y = by + (bh - h) / 2;
  }

  function applyPreset(preset) {
    const items = activePage().items;
    if (!items.length) return;
    const m = 0.055; // clean ~11mm margin
    const g = 0.025; // clean gutter
    const uw = 1 - m * 2;
    const uh = 1 - m * 2;
    let boxes = [];

    if (preset === '1-up') {
      boxes = [{ x: m, y: m, w: uw, h: uh }];
    } else if (preset === '2-up-stack') {
      const ch = (uh - g) / 2;
      boxes = [{ x: m, y: m, w: uw, h: ch }, { x: m, y: m + ch + g, w: uw, h: ch }];
    } else if (preset === '2-up-side') {
      const cw = (uw - g) / 2;
      boxes = [{ x: m, y: m, w: cw, h: uh }, { x: m + cw + g, y: m, w: cw, h: uh }];
    } else if (preset === '4-up') {
      const cw = (uw - g) / 2;
      const ch = (uh - g) / 2;
      boxes = [
        { x: m, y: m, w: cw, h: ch },
        { x: m + cw + g, y: m, w: cw, h: ch },
        { x: m, y: m + ch + g, w: cw, h: ch },
        { x: m + cw + g, y: m + ch + g, w: cw, h: ch }
      ];
    }

    items.forEach((it, idx) => {
      const b = boxes[idx % boxes.length];
      fitItemInBox(it, b.x, b.y, b.w, b.h);
    });
    render();
  }

  function renderPageTabs() {
    if (!els.pageTabs) return;
    els.pageTabs.innerHTML = pages.map((p, i) => `
      <span class="lp-page-pill${i === activePageIdx ? ' active' : ''}">
        <button type="button" data-lp-idx="${i}">Page ${i + 1}</button>
        ${pages.length > 1 ? `<button type="button" class="del-lp" data-lp-del="${i}" title="Delete page">&times;</button>` : ''}
      </span>
    `).join('');
  }

  function renderToolbar() {
    const sel = findSelected();
    if (!els.toolbar) return;
    els.toolbar.classList.toggle('hidden', !sel);
    if (sel && els.filterBtn) {
      els.filterBtn.textContent = `Filter: ${FILTER_LABELS[sel.filter || 'original']}`;
    }
  }

  function render() {
    renderPageTabs();
    renderToolbar();
    const sheet = els.sheet;
    if (!sheet) return;
    sheet.classList.toggle('show-guides', showGuides);

    const items = activePage().items.slice().sort((a, b) => (a.z || 0) - (b.z || 0));
    const guideHtml = `
      <div class="a4-margin-guide"></div>
      <div class="a4-center-v" id="snapV"></div>
      <div class="a4-center-h" id="snapH"></div>
      ${!items.length ? '<div class="a4-empty">Drop or add lab images here.<br>Use 1-up, 2-up, or 4-up presets or drag freely.</div>' : ''}
    `;

    const itemsHtml = items.map(it => {
      const cssF = window.SynapsePDF.Filters.cssFilter(it.filter);
      const isSel = it.id === selectedId;
      const rot = ((it.rotation || 0) % 360 + 360) % 360;
      const swapped = rot === 90 || rot === 270;
      // Scale inner rotated container proportionally so 90°/270° preview matches exported PDF
      const innerStyle = swapped
        ? `position:absolute;left:50%;top:50%;width:${((it.h / (it.w * A4_RATIO)) * 100).toFixed(2)}%;height:${(((it.w * A4_RATIO) / it.h) * 100).toFixed(2)}%;transform:translate(-50%,-50%) rotate(${rot}deg);`
        : `transform:rotate(${rot}deg);`;
      return `<div class="a4-item${isSel ? ' selected' : ''}" data-item-id="${it.id}"
        style="left:${(it.x * 100).toFixed(3)}%;top:${(it.y * 100).toFixed(3)}%;width:${(it.w * 100).toFixed(3)}%;height:${(it.h * 100).toFixed(3)}%;z-index:${it.z || 1};">
        <div class="a4-item-inner" style="${innerStyle}">
          <img src="${it.src}" alt="${it.name || 'Image'}" draggable="false" style="filter:${cssF};">
        </div>
        ${isSel ? `
          <span class="a4-handle" data-handle="nw"></span>
          <span class="a4-handle" data-handle="ne"></span>
          <span class="a4-handle" data-handle="sw"></span>
          <span class="a4-handle" data-handle="se"></span>
        ` : ''}
      </div>`;
    }).join('');

    sheet.innerHTML = guideHtml + itemsHtml;
  }

  function bindEvents() {
    // Page tab switching & deleting
    if (els.pageTabs) {
      els.pageTabs.addEventListener('click', e => {
        const del = e.target.closest('button[data-lp-del]');
        if (del) {
          const idx = Number(del.dataset.lpDel);
          pages.splice(idx, 1);
          activePageIdx = Math.max(0, Math.min(activePageIdx, pages.length - 1));
          selectedId = null;
          render();
          return;
        }
        const btn = e.target.closest('button[data-lp-idx]');
        if (btn) {
          activePageIdx = Number(btn.dataset.lpIdx);
          selectedId = null;
          render();
        }
      });
    }

    if (els.addPageBtn) {
      els.addPageBtn.addEventListener('click', () => {
        pages.push({ id: `lp_${Date.now()}`, items: [] });
        activePageIdx = pages.length - 1;
        selectedId = null;
        render();
      });
    }

    if (els.guidesToggle) {
      els.guidesToggle.addEventListener('change', e => {
        showGuides = e.target.checked;
        if (els.sheet) els.sheet.classList.toggle('show-guides', showGuides);
      });
    }

    // Floating toolbar actions
    if (els.rotateBtn) {
      els.rotateBtn.addEventListener('click', () => {
        const sel = findSelected();
        if (!sel) return;
        sel.rotation = ((sel.rotation || 0) + 90) % 360;
        // Swap effective w/h proportionally preserving center
        const cx = sel.x + sel.w / 2;
        const cy = sel.y + sel.h / 2;
        const rawW = sel.h / A4_RATIO;
        const rawH = sel.w * A4_RATIO;
        const fit = Math.min(1, 0.92 / Math.max(rawW, rawH));
        sel.w = rawW * fit;
        sel.h = rawH * fit;
        sel.x = Math.max(0, Math.min(1 - sel.w, cx - sel.w / 2));
        sel.y = Math.max(0, Math.min(1 - sel.h, cy - sel.h / 2));
        render();
      });
    }
    if (els.forwardBtn) {
      els.forwardBtn.addEventListener('click', () => {
        const sel = findSelected();
        if (!sel) return;
        sel.z = ++nextZ;
        render();
      });
    }
    if (els.backwardBtn) {
      els.backwardBtn.addEventListener('click', () => {
        const sel = findSelected();
        if (!sel) return;
        const minZ = Math.min(...activePage().items.map(i => i.z || 1));
        sel.z = Math.max(0, minZ - 1);
        render();
      });
    }
    if (els.filterBtn) {
      els.filterBtn.addEventListener('click', () => {
        const sel = findSelected();
        if (!sel) return;
        const idx = FILTER_CYCLE.indexOf(sel.filter || 'original');
        sel.filter = FILTER_CYCLE[(idx + 1) % FILTER_CYCLE.length];
        render();
      });
    }
    if (els.cropBtn) {
      els.cropBtn.addEventListener('click', () => {
        const sel = findSelected();
        if (!sel || !window.SynapsePDF.Cropper) return;
        window.SynapsePDF.Cropper.open(sel.src, res => {
          sel.src = res.dataUrl;
          sel.natRatio = res.width / res.height;
          sel.rotation = 0;
          const cx = sel.x + sel.w / 2;
          const cy = sel.y + sel.h / 2;
          fitItemInBox(sel, Math.max(0.02, cx - sel.w / 2), Math.max(0.02, cy - sel.h / 2), sel.w, sel.h);
          render();
        });
      });
    }
    if (els.deleteBtn) {
      els.deleteBtn.addEventListener('click', () => {
        if (!selectedId) return;
        activePage().items = activePage().items.filter(i => i.id !== selectedId);
        selectedId = null;
        render();
      });
    }

    // Drag & Aspect-Locked Corner Resize (Pointer Events)
    let drag = null;
    els.sheet.addEventListener('pointerdown', e => {
      const handle = e.target.closest('.a4-handle');
      const itemEl = e.target.closest('.a4-item');
      if (!itemEl) {
        if (selectedId) { selectedId = null; render(); }
        return;
      }
      const id = itemEl.dataset.itemId;
      const item = activePage().items.find(i => i.id === id);
      if (!item) return;

      if (selectedId !== id) {
        selectedId = id;
        render();
      }
      const rect = els.sheet.getBoundingClientRect();
      drag = {
        id,
        mode: handle ? 'resize' : 'move',
        corner: handle ? handle.dataset.handle : null,
        startX: e.clientX,
        startY: e.clientY,
        rectW: rect.width,
        rectH: rect.height,
        origX: item.x,
        origY: item.y,
        origW: item.w,
        origH: item.h,
        ratio: effectiveRatio(item)
      };
      e.preventDefault();
      try { els.sheet.setPointerCapture(e.pointerId); } catch (_) {}
    });

    els.sheet.addEventListener('pointermove', e => {
      if (!drag) return;
      const item = activePage().items.find(i => i.id === drag.id);
      if (!item) return;
      const dx = (e.clientX - drag.startX) / drag.rectW;
      const dy = (e.clientY - drag.startY) / drag.rectH;

      const snapV = document.getElementById('snapV');
      const snapH = document.getElementById('snapH');

      if (drag.mode === 'move') {
        let nx = Math.max(0, Math.min(1 - item.w, drag.origX + dx));
        let ny = Math.max(0, Math.min(1 - item.h, drag.origY + dy));
        const cx = nx + item.w / 2;
        const cy = ny + item.h / 2;
        const nearV = Math.abs(cx - 0.5) < 0.018;
        const nearH = Math.abs(cy - 0.5) < 0.018;
        if (nearV) nx = 0.5 - item.w / 2;
        if (nearH) ny = 0.5 - item.h / 2;
        if (snapV) snapV.classList.toggle('snap', nearV);
        if (snapH) snapH.classList.toggle('snap', nearH);
        item.x = nx;
        item.y = ny;
      } else {
        // Aspect-locked corner resize
        const signX = drag.corner.includes('w') ? -1 : 1;
        let nw = Math.max(0.08, Math.min(1, drag.origW + dx * signX));
        let nh = (nw * A4_RATIO) / drag.ratio;
        if (nh > 1) { nh = 1; nw = (nh * drag.ratio) / A4_RATIO; }
        let nx = drag.corner.includes('w') ? drag.origX + (drag.origW - nw) : drag.origX;
        let ny = drag.corner.includes('n') ? drag.origY + (drag.origH - nh) : drag.origY;
        nx = Math.max(0, Math.min(1 - nw, nx));
        ny = Math.max(0, Math.min(1 - nh, ny));
        item.x = nx; item.y = ny; item.w = nw; item.h = nh;
      }

      const dom = els.sheet.querySelector(`.a4-item[data-item-id="${drag.id}"]`);
      if (dom) {
        dom.style.left = `${(item.x * 100).toFixed(3)}%`;
        dom.style.top = `${(item.y * 100).toFixed(3)}%`;
        dom.style.width = `${(item.w * 100).toFixed(3)}%`;
        dom.style.height = `${(item.h * 100).toFixed(3)}%`;
      }
    });

    const endDrag = () => {
      if (!drag) return;
      drag = null;
      const snapV = document.getElementById('snapV');
      const snapH = document.getElementById('snapH');
      if (snapV) snapV.classList.remove('snap');
      if (snapH) snapH.classList.remove('snap');
    };
    els.sheet.addEventListener('pointerup', endDrag);
    els.sheet.addEventListener('pointercancel', endDrag);
  }

  function getPages() {
    return pages.filter(p => p.items.length > 0);
  }

  return { init, addImages, applyPreset, getPages, render };
})();
