/* Plotly Chart Builders for Synapse Data Visualizer */
window.SynapseViz = window.SynapseViz || {};

window.SynapseViz.Builders = (() => {
  const S = () => window.SynapseViz.Stats;
  const T = () => window.SynapseViz.THEMES;

  function groupRows(rows, col) {
    if (!col) return { All: rows };
    const groups = {};
    for (const r of rows) {
      const k = r[col] !== undefined && r[col] !== '' ? String(r[col]) : 'Other';
      if (!groups[k]) groups[k] = [];
      groups[k].push(r);
    }
    return groups;
  }

  function build(chartId, state) {
    const { dataset, map } = state;
    const rows = dataset.rows;
    const layout = T().basePlotlyLayout(state);
    const pal = T().getPalette(state.palette);
    const canvas = T().getCanvas(state.canvasMode);
    let data = [];
    let summaryHtml = '';

    if (state.logX) layout.xaxis.type = 'log';
    if (state.logY) layout.yaxis.type = 'log';

    const markerSize = Number(state.markerSize) || 9;
    const opacity = state.opacity !== undefined ? Number(state.opacity) : 0.9;
    const showValues = !!state.showValues;

    if (chartId === 'scatter') {
      const groups = groupRows(rows, map.color);
      Object.entries(groups).forEach(([gName, gRows], idx) => {
        const trace = {
          type: 'scatter', mode: showValues ? 'markers+text' : 'markers', name: gName,
          x: gRows.map(r => r[map.x]), y: gRows.map(r => r[map.y]),
          text: map.label ? gRows.map(r => r[map.label]) : gRows.map(r => r[map.y]),
          textposition: 'top center',
          textfont: { size: 10, color: canvas.text },
          marker: { size: markerSize, color: pal[idx % pal.length], opacity, line: { width: 1, color: canvas.bg } }
        };
        if (map.error) {
          trace.error_y = { type: 'data', array: gRows.map(r => Math.abs(Number(r[map.error]) || 0)), visible: true, color: canvas.text, thickness: 1.4 };
        }
        data.push(trace);
      });
      const regType = state.regType || (state.showTrendline ? 'linear' : 'none');
      if (regType !== 'none') {
        const reg = S().fitRegression(rows.map(r => r[map.x]), rows.map(r => r[map.y]), regType);
        if (reg) {
          data.push({
            type: 'scatter', mode: 'lines', name: `Fit (${regType})`,
            x: reg.lineX, y: reg.lineY,
            line: { color: '#FFC72C', width: 2.5, dash: 'dash' }
          });
          summaryHtml = `<span class="stat-pill">${reg.eq}</span><span class="stat-pill">R² = <strong>${reg.r2.toFixed(4)}</strong></span><span class="stat-pill">RMSE = <strong>${reg.rmse.toFixed(3)}</strong></span>`;
          if (state.showEqOnChart) {
            const isLight = state.canvasMode === 'light';
            layout.annotations = (layout.annotations || []).concat([{
              xref: 'paper', yref: 'paper', x: 0.98, xanchor: 'right', y: 0.96, yanchor: 'top', showarrow: false,
              text: `<b>${reg.eq}</b><br>R² = ${reg.r2.toFixed(4)}  ·  RMSE = ${reg.rmse.toFixed(3)}`,
              align: 'right',
              font: { size: 11, color: isLight ? '#0F172A' : '#F1F5F9', family: 'JetBrains Mono, monospace' },
              bgcolor: isLight ? 'rgba(255,255,255,0.95)' : 'rgba(18,24,33,0.92)',
              bordercolor: isLight ? '#CBD5E1' : '#334155',
              borderwidth: 1,
              borderpad: 8
            }]);
          }
        }
      } else {
        const ys = rows.map(r => Number(r[map.y])).filter(Number.isFinite);
        if (ys.length) summaryHtml = `<span class="stat-pill">n = <strong>${ys.length}</strong></span><span class="stat-pill">Mean Y = <strong>${S().mean(ys).toFixed(2)}</strong></span><span class="stat-pill">SD Y = <strong>${S().std(ys).toFixed(2)}</strong></span>`;
      }
    } else if (chartId === 'bubble') {
      const sizes = rows.map(r => Math.max(0.1, Number(r[map.size]) || 1));
      const maxS = Math.max(...sizes, 1);
      const groups = groupRows(rows, map.color);
      Object.entries(groups).forEach(([gName, gRows], idx) => {
        data.push({
          type: 'scatter', mode: showValues ? 'markers+text' : 'markers', name: gName,
          x: gRows.map(r => r[map.x]), y: gRows.map(r => r[map.y]),
          text: gRows.map(r => `${map.size}: ${r[map.size]}`),
          textposition: 'top center',
          marker: {
            size: gRows.map(r => 10 + (Math.max(0, Number(r[map.size]) || 0) / maxS) * (markerSize * 3.8)),
            color: pal[idx % pal.length], opacity, line: { width: 1.2, color: canvas.bg }
          }
        });
      });
    } else if (chartId === 'line') {
      const hidden = state.hiddenSeries || [];
      const yCols = dataset.columns.filter(c => c !== map.x && !hidden.includes(c) && rows.some(r => Number.isFinite(Number(r[c]))));
      const colsToPlot = yCols.length ? yCols : (hidden.includes(map.y) ? [] : [map.y]);
      colsToPlot.forEach((yc, idx) => {
        const trace = {
          type: 'scatter', mode: 'lines+markers', name: yc,
          x: rows.map(r => r[map.x]), y: rows.map(r => r[yc]),
          fill: state.fillArea ? 'tozeroy' : 'none',
          line: { width: 2.5, shape: state.smooth ? 'spline' : 'linear', color: pal[idx % pal.length] },
          marker: { size: Math.max(4, markerSize - 2), opacity }
        };
        if (map.error && idx === 0) {
          trace.error_y = { type: 'data', array: rows.map(r => Math.abs(Number(r[map.error]) || 0)), visible: true, color: pal[idx % pal.length], thickness: 1.3 };
        }
        data.push(trace);
      });
    } else if (chartId === 'multiaxis') {
      const y1 = map.y, y2 = map.y2 || dataset.columns.find(c => c !== map.x && c !== map.y);
      data.push({
        type: 'scatter', mode: 'lines+markers', name: y1,
        x: rows.map(r => r[map.x]), y: rows.map(r => r[y1]),
        line: { width: 2.5, color: pal[0] }
      });
      if (y2) {
        data.push({
          type: 'scatter', mode: 'lines+markers', name: y2, yaxis: 'y2',
          x: rows.map(r => r[map.x]), y: rows.map(r => r[y2]),
          line: { width: 2.5, color: pal[1] || '#FF5C5C' }
        });
        layout.yaxis.title = { text: state.yLabel || y1, font: { color: pal[0] } };
        layout.yaxis2 = {
          title: { text: y2, font: { color: pal[1] || '#FF5C5C' } },
          overlaying: 'y', side: 'right', showgrid: false,
          tickfont: { color: pal[1] || '#FF5C5C' }
        };
        layout.margin.r = 68;
      }
    } else if (chartId === 'parcoords') {
      const numCols = dataset.columns.filter(c => rows.some(r => Number.isFinite(Number(r[c]))));
      const dims = numCols.map(c => ({ label: c, values: rows.map(r => Number(r[c]) || 0) }));
      const colorVals = numCols.length ? rows.map(r => Number(r[numCols[numCols.length - 1]]) || 0) : [];
      data.push({
        type: 'parcoords',
        labelfont: { size: 10, color: canvas.text },
        tickfont: { size: 9, color: canvas.muted },
        line: { color: colorVals, colorscale: canvas.colorscale, showscale: true },
        dimensions: dims
      });
      layout.margin.t = state.title ? 78 : 54;
      layout.margin.l = 36;
      layout.margin.r = 36;
    } else if (chartId === 'pie') {
      data.push({
        type: 'pie',
        labels: rows.map(r => r[map.x]),
        values: rows.map(r => Number(r[map.y]) || 0),
        hole: state.donut ? 0.52 : 0,
        marker: { colors: pal },
        textinfo: 'label+percent',
        textfont: { color: canvas.text }
      });
    } else if (chartId === 'bar') {
      const groups = groupRows(rows, map.color);
      const horiz = !!state.horizontal;
      const errMode = state.errorBarMode || 'none';
      layout.barmode = state.stacked ? 'stack' : 'group';
      Object.entries(groups).forEach(([gName, gRows], idx) => {
        // Aggregate duplicate X categories so SD/SEM/CI95 error bars work automatically!
        const byX = {};
        gRows.forEach(r => {
          const xk = String(r[map.x]);
          const yv = Number(r[map.y]);
          if (!byX[xk]) byX[xk] = [];
          if (Number.isFinite(yv)) byX[xk].push(yv);
        });
        const xs = Object.keys(byX);
        const ys = xs.map(k => S().mean(byX[k]));
        const errs = errMode !== 'none' ? xs.map(k => S().errorValue(byX[k], errMode)) : null;
        const trace = {
          type: 'bar', name: gName,
          orientation: horiz ? 'h' : 'v',
          x: horiz ? ys : xs, y: horiz ? xs : ys,
          text: showValues ? ys.map(v => Number.isFinite(v) ? v.toFixed(2) : '') : undefined,
          textposition: showValues ? 'outside' : 'none',
          marker: { color: pal[idx % pal.length], opacity }
        };
        if (map.error) {
          const customErr = xs.map(k => {
            const match = gRows.find(r => String(r[map.x]) === k);
            return match ? Math.abs(Number(match[map.error]) || 0) : 0;
          });
          const errObj = { type: 'data', array: customErr, visible: true, color: canvas.text, thickness: 1.5 };
          if (horiz) trace.error_x = errObj; else trace.error_y = errObj;
        } else if (errs && errs.some(e => e > 0)) {
          const errObj = { type: 'data', array: errs, visible: true, color: canvas.text, thickness: 1.5 };
          if (horiz) trace.error_x = errObj; else trace.error_y = errObj;
        }
        data.push(trace);
      });
      const allY = rows.map(r => Number(r[map.y])).filter(Number.isFinite);
      if (allY.length) {
        summaryHtml = `<span class="stat-pill">n = <strong>${allY.length}</strong></span><span class="stat-pill">Mean = <strong>${S().mean(allY).toFixed(2)}</strong></span><span class="stat-pill">SD = <strong>${S().std(allY).toFixed(2)}</strong></span>`;
        if (errMode !== 'none') summaryHtml += `<span class="stat-pill">Error = <strong>${errMode.toUpperCase()}</strong></span>`;
      }
    } else if (chartId === 'boxviolin') {
      const groups = groupRows(rows, map.x);
      Object.entries(groups).forEach(([gName, gRows], idx) => {
        const vals = gRows.map(r => Number(r[map.y])).filter(Number.isFinite);
        data.push(state.violinMode ? {
          type: 'violin', name: gName, y: vals,
          box: { visible: true }, meanline: { visible: true },
          fillcolor: pal[idx % pal.length], line: { color: canvas.text, width: 1 }, opacity: 0.78
        } : {
          type: 'box', name: gName, y: vals, boxpoints: 'all', jitter: 0.35, pointpos: -1.5,
          marker: { color: pal[idx % pal.length], size: 5 }, line: { color: pal[idx % pal.length] }
        });
      });
    } else if (chartId === 'histkde') {
      const vals = rows.map(r => Number(r[map.y])).filter(Number.isFinite);
      data.push({
        type: 'histogram', name: 'Histogram', x: vals, histnorm: 'probability density',
        nbinsx: Number(state.bins) || 12,
        marker: { color: pal[0], opacity: 0.65, line: { color: canvas.bg, width: 1 } }
      });
      const curve = S().kde(vals, 80);
      if (curve.x.length) {
        data.push({
          type: 'scatter', mode: 'lines', name: 'KDE Curve',
          x: curve.x, y: curve.y, line: { color: pal[1] || '#FFC72C', width: 2.5 }
        });
      }
      summaryHtml = `<span class="stat-pill">n = <strong>${vals.length}</strong></span><span class="stat-pill">Mean = <strong>${S().mean(vals).toFixed(2)}</strong></span><span class="stat-pill">SD = <strong>${S().std(vals).toFixed(2)}</strong></span>`;
    } else if (chartId === 'qq') {
      const vals = rows.map(r => Number(r[map.y])).filter(Number.isFinite).sort((a, b) => a - b);
      const n = vals.length;
      const theo = vals.map((_, i) => S().normInv((i + 0.5) / n));
      const reg = S().linearRegression(theo, vals);
      data.push({
        type: 'scatter', mode: 'markers', name: 'Sample Quantiles',
        x: theo, y: vals, marker: { size: 8, color: pal[0] }
      });
      if (reg) {
        data.push({
          type: 'scatter', mode: 'lines', name: 'Normal Reference',
          x: reg.lineX, y: reg.lineY, line: { color: '#FF5C5C', dash: 'dash', width: 2 }
        });
        summaryHtml = `<span class="stat-pill">R² (normality fit) = <strong>${reg.r2.toFixed(4)}</strong></span>`;
      }
    } else if (chartId === 'volcano') {
      const fcT = Number(state.fcThreshold ?? 1.0);
      const pT = Number(state.pThreshold ?? 0.05);
      const negLogP = -Math.log10(Math.max(pT, 1e-12));
      const up = [], down = [], ns = [];
      rows.forEach(r => {
        const fc = Number(r[map.x]), p = Number(r[map.y]);
        if (!Number.isFinite(fc) || !Number.isFinite(p) || p <= 0) return;
        const pt = { x: fc, y: -Math.log10(p), label: r[map.label] || '' };
        if (fc >= fcT && p <= pT) up.push(pt);
        else if (fc <= -fcT && p <= pT) down.push(pt);
        else ns.push(pt);
      });
      const mk = (arr, name, col) => ({
        type: 'scatter', mode: 'markers', name,
        x: arr.map(p => p.x), y: arr.map(p => p.y), text: arr.map(p => p.label),
        hovertemplate: '<b>%{text}</b><br>log2FC: %{x:.2f}<br>-log10(p): %{y:.2f}<extra></extra>',
        marker: { color: col, size: 9, opacity: 0.9 }
      });
      data = [mk(up, `Up (${up.length})`, '#FF5C5C'), mk(down, `Down (${down.length})`, '#00D2EF'), mk(ns, `NS (${ns.length})`, '#6B7280')];
      layout.shapes = [
        { type: 'line', x0: -fcT, x1: -fcT, y0: 0, y1: 1, yref: 'paper', line: { color: canvas.muted, dash: 'dot', width: 1.2 } },
        { type: 'line', x0: fcT, x1: fcT, y0: 0, y1: 1, yref: 'paper', line: { color: canvas.muted, dash: 'dot', width: 1.2 } },
        { type: 'line', x0: 0, x1: 1, xref: 'paper', y0: negLogP, y1: negLogP, line: { color: canvas.muted, dash: 'dot', width: 1.2 } }
      ];
      summaryHtml = `<span class="stat-pill">Up: <strong>${up.length}</strong></span><span class="stat-pill">Down: <strong>${down.length}</strong></span><span class="stat-pill">Cutoff: <strong>|FC|≥${fcT}, p≤${pT}</strong></span>`;
    } else if (chartId === 'km') {
      const groups = groupRows(rows, map.color);
      const keys = Object.keys(groups);
      const recsList = [];
      keys.forEach((gName, idx) => {
        const recs = groups[gName].map(r => ({ time: Number(r[map.x]), event: Number(r[map.y]) }));
        recsList.push(recs);
        const km = S().kaplanMeier(recs);
        data.push({
          type: 'scatter', mode: 'lines', name: `${gName} (n=${km.n})`,
          x: km.times, y: km.survival, line: { shape: 'hv', width: 2.5, color: pal[idx % pal.length] }
        });
        if (km.censorX.length) {
          data.push({
            type: 'scatter', mode: 'markers', name: `${gName} censored`, showlegend: false,
            x: km.censorX, y: km.censorY, marker: { symbol: 'line-ns-open', size: 10, color: pal[idx % pal.length], line: { width: 2 } }
          });
        }
      });
      layout.yaxis.range = [0, 1.05];
      if (recsList.length === 2) {
        const lr = S().logRank2Group(recsList[0], recsList[1]);
        summaryHtml = `<span class="stat-pill">Log-rank χ² = <strong>${lr.chi2.toFixed(2)}</strong></span><span class="stat-pill">p = <strong>${lr.p < 0.001 ? lr.p.toExponential(2) : lr.p.toFixed(4)}</strong></span>`;
      }
    } else if (chartId === 'manhattan') {
      const chrs = Array.from(new Set(rows.map(r => String(r[map.color] || '1'))));
      let offset = 0;
      const tickVals = [], tickText = [];
      chrs.forEach((ch, idx) => {
        const sub = rows.filter(r => String(r[map.color]) === ch).sort((a, b) => Number(a[map.x]) - Number(b[map.x]));
        const xs = sub.map(r => offset + (Number(r[map.x]) || 0));
        const ys = sub.map(r => -Math.log10(Math.max(Number(r[map.y]) || 1, 1e-15)));
        data.push({
          type: 'scatter', mode: 'markers', name: `Chr ${ch}`, x: xs, y: ys,
          text: sub.map(r => r[map.label] || ''), marker: { size: 9, color: pal[idx % 2] }
        });
        const maxPos = Math.max(...sub.map(r => Number(r[map.x]) || 0), 100);
        tickVals.push(offset + maxPos / 2);
        tickText.push(`Chr ${ch}`);
        offset += maxPos + 120;
      });
      layout.xaxis.tickvals = tickVals;
      layout.xaxis.ticktext = tickText;
      layout.shapes = [{ type: 'line', x0: 0, x1: 1, xref: 'paper', y0: 5, y1: 5, line: { color: '#FF5C5C', dash: 'dash', width: 1.5 } }];
    } else if (chartId === 'heatdendro') {
      const rowCol = dataset.columns[0];
      const numCols = dataset.columns.slice(1).filter(c => rows.some(r => Number.isFinite(Number(r[c]))));
      const matrix = rows.map(r => numCols.map(c => Number(r[c]) || 0));
      const order = S().clusterOrder(matrix);
      const zOrdered = order.map(i => matrix[i]);
      const yOrdered = order.map(i => String(rows[i][rowCol] || `R${i}`));
      data.push({
        type: 'heatmap', z: zOrdered, x: numCols, y: yOrdered,
        colorscale: canvas.colorscale, hoverongaps: false
      });
      summaryHtml = `<span class="stat-pill">Clustered: <strong>${rows.length} × ${numCols.length}</strong> matrix</span>`;
    } else if (chartId === 'sankey') {
      const nodes = [];
      const idxOf = label => {
        const s = String(label || 'Unknown');
        let i = nodes.indexOf(s);
        if (i === -1) { i = nodes.length; nodes.push(s); }
        return i;
      };
      const source = rows.map(r => idxOf(r[map.x]));
      const target = rows.map(r => idxOf(r[map.color]));
      const value = rows.map(r => Number(r[map.y]) || 1);
      data.push({
        type: 'sankey',
        node: { pad: 18, thickness: 18, label: nodes, color: nodes.map((_, i) => pal[i % pal.length]) },
        link: { source, target, value, color: 'rgba(138,148,160,0.32)' }
      });
    } else if (chartId === 'dimred') {
      const numCols = dataset.columns.filter(c => rows.some(r => Number.isFinite(Number(r[c]))));
      const pca = S().computePCA(rows, numCols, true);
      if (pca) {
        const groupCol = dataset.columns.find(c => !numCols.includes(c) && !/sample|id/i.test(c)) || '';
        const validRows = rows.filter((_, i) => pca.validMask[i]);
        const groups = {};
        validRows.forEach((r, i) => {
          const g = groupCol ? String(r[groupCol]) : 'Samples';
          if (!groups[g]) groups[g] = { x: [], y: [], z: [], text: [] };
          groups[g].x.push(pca.scores[i][0]);
          groups[g].y.push(pca.scores[i][1]);
          groups[g].z.push(pca.scores[i][2] || 0);
          groups[g].text.push(r[dataset.columns[0]] || `Row ${i + 1}`);
        });
        Object.entries(groups).forEach(([gName, g], idx) => {
          data.push(state.pca3d && pca.variance.length >= 3 ? {
            type: 'scatter3d', mode: 'markers', name: gName, x: g.x, y: g.y, z: g.z, text: g.text,
            marker: { size: 6, color: pal[idx % pal.length] }
          } : {
            type: 'scatter', mode: 'markers', name: gName, x: g.x, y: g.y, text: g.text,
            marker: { size: 10, color: pal[idx % pal.length], line: { width: 1, color: canvas.bg } }
          });
        });
        layout.xaxis.title = { text: `PC1 (${pca.variance[0].toFixed(1)}%)` };
        layout.yaxis.title = { text: `PC2 (${pca.variance[1].toFixed(1)}%)` };
        summaryHtml = `<span class="stat-pill">PC1: <strong>${pca.variance[0].toFixed(1)}%</strong></span><span class="stat-pill">PC2: <strong>${pca.variance[1].toFixed(1)}%</strong></span>`;
      }
    } else if (chartId === 'confusion') {
      const classes = dataset.columns.slice(1);
      const z = rows.map(r => classes.map(c => Number(r[c]) || 0));
      const yLabels = rows.map(r => String(r[dataset.columns[0]]));
      let total = 0, correct = 0;
      z.forEach((row, i) => row.forEach((v, j) => { total += v; if (i === j) correct += v; }));
      data.push({
        type: 'heatmap', z, x: classes, y: yLabels,
        colorscale: state.canvasMode === 'light' ? 'Blues' : 'Teal',
        text: z.map(r => r.map(String)), texttemplate: '%{text}', textfont: { size: 15 }
      });
      layout.xaxis.title = { text: 'Predicted Class' };
      layout.yaxis.title = { text: 'Actual Class' };
      layout.yaxis.autorange = 'reversed';
      summaryHtml = `<span class="stat-pill">Accuracy: <strong>${total ? ((correct / total) * 100).toFixed(1) : '0.0'}%</strong></span><span class="stat-pill">Total n = <strong>${total}</strong></span>`;
    } else if (chartId === 'gantt') {
      const groups = groupRows(rows, map.color);
      Object.entries(groups).forEach(([gName, gRows], idx) => {
        const starts = gRows.map(r => new Date(r[map.x]).getTime());
        const durs = gRows.map(r => Math.max(86400000, new Date(r[map.y]).getTime() - new Date(r[map.x]).getTime()));
        data.push({
          type: 'bar', orientation: 'h', name: gName,
          y: gRows.map(r => r[map.label]),
          base: starts.map(ms => new Date(ms).toISOString().slice(0, 10)),
          x: durs,
          marker: { color: pal[idx % pal.length] },
          hovertemplate: '<b>%{y}</b><br>Duration: %{x:.0f} ms<extra></extra>'
        });
      });
      layout.barmode = 'overlay';
      layout.xaxis.type = 'date';
      layout.yaxis.autorange = 'reversed';
      layout.margin.l = 140;
    }

    // Peak / Min / AUC analysis overlay (for scatter, line, multiaxis, bar)
    if (['scatter', 'line', 'multiaxis', 'bar'].includes(chartId) && (state.showMaxPeak || state.showMinVal || state.showAUC)) {
      const xs = rows.map(r => r[map.x]);
      const ys = rows.map(r => r[map.y]);
      const { maxPt, minPt } = S().findExtrema(xs, ys);
      const isLight = state.canvasMode === 'light';
      const pillBg = isLight ? 'rgba(255,255,255,0.92)' : 'rgba(18,24,33,0.9)';
      const pills = [];

      if (state.showAUC) {
        const auc = S().computeAUC(xs, ys);
        if (auc) {
          data.unshift({
            type: 'scatter', mode: 'lines', name: 'AUC',
            x: auc.x, y: auc.y, fill: 'tozeroy',
            fillcolor: isLight ? 'rgba(2,132,199,0.12)' : 'rgba(56,189,248,0.16)',
            line: { color: 'transparent', width: 0 },
            hoverinfo: 'skip'
          });
          pills.push(`<span class="stat-pill">AUC = <strong>${auc.area.toFixed(3)}</strong></span>`);
        }
      }
      if (state.showMaxPeak && maxPt) {
        data.push({
          type: 'scatter', mode: 'markers', name: 'Max Peak',
          x: [maxPt.x], y: [maxPt.y],
          marker: { size: 12, color: '#059669', symbol: 'diamond', line: { width: 2, color: '#FFFFFF' } }
        });
        layout.annotations = (layout.annotations || []).concat([{
          x: maxPt.x, y: maxPt.y, text: `Max: ${Number(maxPt.y).toFixed(2)}`,
          showarrow: true, arrowhead: 2, ax: 0, ay: -28,
          font: { size: 10, color: '#047857', family: 'JetBrains Mono, monospace' },
          bgcolor: pillBg, bordercolor: '#059669', borderwidth: 1, borderpad: 4
        }]);
        pills.push(`<span class="stat-pill">Max = <strong>${Number(maxPt.y).toFixed(2)}</strong></span>`);
      }
      if (state.showMinVal && minPt) {
        data.push({
          type: 'scatter', mode: 'markers', name: 'Min Value',
          x: [minPt.x], y: [minPt.y],
          marker: { size: 12, color: '#E11D48', symbol: 'diamond', line: { width: 2, color: '#FFFFFF' } }
        });
        layout.annotations = (layout.annotations || []).concat([{
          x: minPt.x, y: minPt.y, text: `Min: ${Number(minPt.y).toFixed(2)}`,
          showarrow: true, arrowhead: 2, ax: 0, ay: 28,
          font: { size: 10, color: '#BE123C', family: 'JetBrains Mono, monospace' },
          bgcolor: pillBg, bordercolor: '#E11D48', borderwidth: 1, borderpad: 4
        }]);
        pills.push(`<span class="stat-pill">Min = <strong>${Number(minPt.y).toFixed(2)}</strong></span>`);
      }
      if (pills.length) summaryHtml = (summaryHtml ? summaryHtml + ' ' : '') + pills.join('');
    }

    return { data, layout, summaryHtml };
  }

  return { build };
})();
