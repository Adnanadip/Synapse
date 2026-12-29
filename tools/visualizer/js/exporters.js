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
    } else {
      svgToRaster(svgEl, format, Math.min(scale, 4), name, bg);
    }
  }

  function exportCSV(dataset, title) {
    const csv = window.SynapseViz.Data.toCSV(dataset);
    downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `${safeName(title)}.csv`);
  }

  return { exportChart, exportCSV };
})();
