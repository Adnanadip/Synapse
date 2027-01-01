/* High-DPI Image, Vector SVG & CSV Exporters for Synapse Data Visualizer */
window.SynapseViz = window.SynapseViz || {};

window.SynapseViz.Exporter = (() => {
  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function safeName(str) {
    return (str || 'synapse-chart').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'synapse-chart';
  }

  function serializeSvg(svgEl) {
    const clone = svgEl.cloneNode(true);
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    return new XMLSerializer().serializeToString(clone);
  }

  function svgToRaster(svgEl, format, scale, filename, bg) {
    const rect = svgEl.getBoundingClientRect();
    const w = Math.max(rect.width || Number(svgEl.getAttribute('width')) || 800, 320);
    const h = Math.max(rect.height || Number(svgEl.getAttribute('height')) || 500, 240);
    const xml = serializeSvg(svgEl);
    const svgBlob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = bg || '#121417';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      const mime = format === 'jpeg' ? 'image/jpeg' : 'image/png';
      canvas.toBlob(blob => {
        if (blob) downloadBlob(blob, `${filename}.${format === 'jpeg' ? 'jpg' : 'png'}`);
      }, mime, 0.95);
    };
    img.src = url;
  }

  async function rasterToPdf(dataUrl, width, height, filename, bg) {
    if (!window.jspdf || !window.jspdf.jsPDF) {
      throw new Error('PDF engine (jsPDF) is not loaded. Check your internet connection or export PNG/SVG.');
    }
    const { jsPDF } = window.jspdf;
    const isLandscape = width >= height;
    const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: isLandscape ? 'landscape' : 'portrait' });
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const margin = 12;
    const availW = pageW - margin * 2;
    const availH = pageH - margin * 2;
    const ratio = Math.min(availW / width, availH / height);
    const drawW = width * ratio;
    const drawH = height * ratio;
    const x = (pageW - drawW) / 2;
    const y = (pageH - drawH) / 2;
    if (bg && bg !== '#FFFFFF') {
      pdf.setFillColor(bg);
      pdf.rect(0, 0, pageW, pageH, 'F');
    }
    pdf.addImage(dataUrl, 'PNG', x, y, drawW, drawH, undefined, 'FAST');
    pdf.save(`${filename}.pdf`);
  }

  async function exportChart(container, engine, format, dpi, title, canvasMode) {
    const scale = Math.max(1, (Number(dpi) || 300) / 96);
    const name = safeName(title);
    const bg = canvasMode === 'light' ? '#FFFFFF' : '#121417';

    if (engine === 'plotly' && window.Plotly) {
      const rect = container.getBoundingClientRect();
      const width = Math.max(Math.round(rect.width), 720);
      const height = Math.max(Math.round(rect.height), 480);
      if (format === 'svg') {
        const dataUrl = await window.Plotly.toImage(container, { format: 'svg', width, height });
        const svgText = decodeURIComponent(dataUrl.replace(/^data:image\/svg\+xml,/, ''));
        downloadBlob(new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' }), `${name}.svg`);
        return;
      }
      if (format === 'pdf') {
        const pngUrl = await window.Plotly.toImage(container, { format: 'png', width, height, scale: Math.min(scale, 3) });
        await rasterToPdf(pngUrl, width, height, name, bg);
        return;
      }
      const imgFormat = format === 'jpeg' ? 'jpeg' : 'png';
      const dataUrl = await window.Plotly.toImage(container, { format: imgFormat, width, height, scale: Math.min(scale, 4) });
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `${name}.${imgFormat === 'jpeg' ? 'jpg' : 'png'}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      return;
    }

    const svgEl = container.querySelector('svg');
    if (!svgEl) throw new Error('No chart rendered to export.');
    if (format === 'svg') {
      downloadBlob(new Blob([serializeSvg(svgEl)], { type: 'image/svg+xml;charset=utf-8' }), `${name}.svg`);
    } else if (format === 'pdf') {
      const rect = svgEl.getBoundingClientRect();
      const w = Math.max(rect.width || 800, 320);
      const h = Math.max(rect.height || 500, 240);
      const xml = serializeSvg(svgEl);
      const svgBlob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(svgBlob);
      await new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = async () => {
          try {
            const canvas = document.createElement('canvas');
            const s = Math.min(scale, 3);
            canvas.width = Math.round(w * s);
            canvas.height = Math.round(h * s);
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = bg;
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            URL.revokeObjectURL(url);
            await rasterToPdf(canvas.toDataURL('image/png'), w, h, name, bg);
            resolve();
          } catch (err) { reject(err); }
        };
        img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not rasterize SVG for PDF.')); };
        img.src = url;
      });
    } else {
      svgToRaster(svgEl, format, Math.min(scale, 4), name, bg);
    }
  }

  function exportCSV(dataset, title) {
    const csv = window.SynapseViz.Data.toCSV(dataset);
    downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `${safeName(title)}.csv`);
  }

  async function renderChartToDataUrl(container, engine, dpi, canvasMode) {
    const scale = Math.min(3, Math.max(1, (Number(dpi) || 300) / 96));
    const bg = canvasMode === 'light' ? '#FFFFFF' : '#121417';

    if (engine === 'plotly' && window.Plotly) {
      const rect = container.getBoundingClientRect();
      const width = Math.max(Math.round(rect.width), 720);
      const height = Math.max(Math.round(rect.height), 480);
      return window.Plotly.toImage(container, { format: 'png', width, height, scale });
    }

    const svgEl = container.querySelector('svg');
    if (!svgEl) throw new Error('No chart rendered to send.');
    const rect = svgEl.getBoundingClientRect();
    const w = Math.max(rect.width || 800, 320);
    const h = Math.max(rect.height || 500, 240);
    const xml = serializeSvg(svgEl);
    const svgBlob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(w * scale);
        canvas.height = Math.round(h * scale);
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        resolve(canvas.toDataURL('image/png'));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not convert SVG chart.')); };
      img.src = url;
    });
  }

  return { exportChart, exportCSV, renderChartToDataUrl };
})();
