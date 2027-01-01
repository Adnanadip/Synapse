/* Synapse Data Visualizer Studio Controller */
(() => {
  const R = window.VIZ_REGISTRY;
  const Data = window.SynapseViz.Data;
  const Themes = window.SynapseViz.THEMES;
  const Builders = window.SynapseViz.Builders;
  const Custom = window.SynapseViz.CustomCharts;
  const Exporter = window.SynapseViz.Exporter;

  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let chartTimer = null;
  const scheduleChartRender = (delay = 100) => {
    clearTimeout(chartTimer);
    chartTimer = setTimeout(renderChart, delay);
  };

  const params = new URLSearchParams(window.location.search);
  const initialChart = R.getChart(params.get('chart') || 'scatter').id;

  const SAVED_CHARTS_KEY = 'synapse-saved-charts';
  const Stats = window.SynapseViz.Stats;
  const state = {
    chartId: initialChart,
    dataset: { columns: [], rows: [] },
    map: {},
    title: '',
    xLabel: '',
    yLabel: '',
    palette: 'publication',
    canvasMode: (window.SynapseTheme ? window.SynapseTheme.get() : 'light'),
    showGrid: true,
    logX: false,
    logY: false,
    // Math & Design options
    regType: 'linear',
    showEqOnChart: true,
    errorBarMode: 'none',
    showMaxPeak: false,
    showMinVal: false,
    showAUC: false,
    dragMode: 'pan',
    aspect: 'auto',
    legendPos: 'bottom',
    fontSize: 12,
    markerSize: 9,
    opacity: 0.9,
    showValues: false,
    fillArea: false,
    // Chart-specific options
    hiddenSeries: [],
    showTrendline: true,
    smooth: true,
    donut: true,
    horizontal: false,
    stacked: false,
    violinMode: false,
    bins: 12,
    fcThreshold: 1.0,
    pThreshold: 0.05,
    pca3d: false
  };

  function showError(msg) {
    const el = $('#dataError');
    if (!msg) { el.classList.add('hidden'); el.textContent = ''; return; }
    el.textContent = msg;
    el.classList.remove('hidden');
  }

  function populateSelects() {
    const optsHtml = R.categories.map(cat => {
      const opts = R.charts.filter(c => c.cat === cat.id)
        .map(c => `<option value="${c.id}"${c.id === state.chartId ? ' selected' : ''}>${esc(c.name)}</option>`).join('');
      return `<optgroup label="${esc(cat.name)}">${opts}</optgroup>`;
    }).join('');
    $('#chartSelect').innerHTML = optsHtml;
    const mobSel = $('#mobileChartSelect');
    if (mobSel) mobSel.innerHTML = optsHtml;

    $('#paletteSelect').innerHTML = Object.entries(Themes.palettes)
      .map(([k, p]) => `<option value="${k}"${k === state.palette ? ' selected' : ''}>${esc(p.name)}</option>`).join('');
  }

  function loadSample(chartId) {
    const sample = Data.getSample(chartId);
    state.dataset = { columns: sample.columns, rows: sample.rows };
    state.title = sample.title || R.getChart(chartId).name;
    state.xLabel = sample.xLabel || '';
    state.yLabel = sample.yLabel || '';
    state.map = Data.autoMap(chartId, state.dataset);
    state.hiddenSeries = [];
    syncInputsFromState();
    renderAll();
  }

  function syncInputsFromState() {
    const meta = R.getChart(state.chartId);
    $('#chartCellBadge').textContent = meta.cell;
    $('#chartNameHeading').textContent = meta.name;
    $('#titleInput').value = state.title;
    $('#xLabelInput').value = state.xLabel;
    $('#yLabelInput').value = state.yLabel;
    $('#gridToggle').checked = state.showGrid;
    $('#logXToggle').checked = state.logX;
    $('#logYToggle').checked = state.logY;
    $('#showValuesToggle').checked = state.showValues;
    $('#regTypeSelect').value = state.regType;
    $('#eqOnChartToggle').checked = state.showEqOnChart;
    $('#errorBarSelect').value = state.errorBarMode;
    $('#showMaxToggle').checked = state.showMaxPeak;
    $('#showMinToggle').checked = state.showMinVal;
    $('#showAucToggle').checked = state.showAUC;
    $('#chartSelect').value = state.chartId;
    if ($('#mobileChartSelect')) $('#mobileChartSelect').value = state.chartId;
    $('#panModeBtn').classList.toggle('active', state.dragMode === 'pan');
    $('#aspectSelect').value = state.aspect;
    $('#legendPosSelect').value = state.legendPos;
    $('#fontSizeInput').value = state.fontSize;
    $('#fontSizeVal').textContent = state.fontSize;
    $('#markerSizeInput').value = state.markerSize;
    $('#markerSizeVal').textContent = state.markerSize;
    $('#opacityInput').value = Math.round(state.opacity * 100);
    $('#opacityVal').textContent = Math.round(state.opacity * 100);
    $('#chartAspectBox').setAttribute('data-aspect', state.aspect);
    $('#chartCard').classList.toggle('light-canvas', state.canvasMode === 'light');
    document.querySelectorAll('#quickChartSwitcher .seg-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.quickChart === state.chartId);
    });
  }

  function renderMappingControls() {
    const cols = state.dataset.columns;
    const mkSelect = (key, label, allowNone = true) => {
      const noneOpt = allowNone ? '<option value="">— None —</option>' : '';
      const opts = cols.map(c => `<option value="${esc(c)}"${state.map[key] === c ? ' selected' : ''}>${esc(c)}</option>`).join('');
      return `<div class="field"><label>${label}</label><select data-map="${key}">${noneOpt}${opts}</select></div>`;
    };

    const id = state.chartId;
    let html = '';
    if (['seqlogo', 'phylo', 'parcoords', 'heatdendro', 'confusion', 'dimred'].includes(id)) {
      html = `<p class="muted-mono">Columns are auto-detected for ${esc(R.getChart(id).name)}. Edit the table or upload a file to update.</p>`;
    } else if (id === 'volcano') {
      html = mkSelect('label', 'Gene / Label', true) + mkSelect('x', 'log₂ Fold Change', false) + mkSelect('y', 'p-value', false);
    } else if (id === 'km') {
      html = mkSelect('x', 'Time', false) + mkSelect('y', 'Event (1=event, 0=censor)', false) + mkSelect('color', 'Group / Arm', true);
    } else if (id === 'manhattan') {
      html = mkSelect('label', 'SNP ID', true) + mkSelect('color', 'Chromosome', false) + mkSelect('x', 'Position', false) + mkSelect('y', 'p-value', false);
    } else if (id === 'sankey' || id === 'network') {
      html = mkSelect('x', 'Source', false) + mkSelect('color', 'Target', false) + mkSelect('y', 'Weight / Value', true);
    } else if (id === 'gantt') {
      html = mkSelect('label', 'Task', false) + mkSelect('x', 'Start Date', false) + mkSelect('y', 'End Date', false) + mkSelect('color', 'Phase / Group', true);
    } else if (id === 'histkde' || id === 'qq') {
      html = mkSelect('y', 'Value Column', false);
    } else if (id === 'bubble') {
      html = mkSelect('x', 'X-Axis', false) + mkSelect('y', 'Y-Axis', false) + mkSelect('size', 'Bubble Size', false) + mkSelect('color', 'Color / Group', true);
    } else if (id === 'multiaxis') {
      html = mkSelect('x', 'X-Axis', false) + mkSelect('y', 'Primary Y (Left)', false) + mkSelect('y2', 'Secondary Y (Right)', false);
    } else if (id === 'pie') {
      html = mkSelect('x', 'Category', false) + mkSelect('y', 'Value', false);
    } else if (id === 'wordcloud') {
      html = mkSelect('x', 'Term', false) + mkSelect('y', 'Count / Weight', false);
    } else if (id === 'line') {
      const yCols = state.dataset.columns.filter(c => c !== state.map.x && state.dataset.rows.some(r => Number.isFinite(Number(r[c]))));
      html = mkSelect('x', 'X-Axis', false);
      if (yCols.length) {
        html += `<div class="field"><label>Visible Series (Toggle)</label><div class="toggle-grid">` +
          yCols.map(c => `<label class="toggle"><input type="checkbox" data-series="${esc(c)}"${state.hiddenSeries.includes(c) ? '' : ' checked'}> ${esc(c)}</label>`).join('') +
          `</div></div>`;
      }
    } else {
      html = mkSelect('x', 'X-Axis', false) + mkSelect('y', 'Y-Axis', false) + mkSelect('color', 'Group / Color', true);
    }

    $('#mappingControls').innerHTML = html;
  }

  function renderDynamicOptions() {
    const id = state.chartId;
    const isScatter = id === 'scatter';
    const isBar = id === 'bar';
    $('#regField').classList.toggle('hidden', !isScatter);
    $('#eqOnChartWrap').classList.toggle('hidden', !isScatter);
    $('#errorBarField').classList.toggle('hidden', !isBar);

    let mathHtml = '';
    if (id === 'histkde') {
      mathHtml = `<div class="field"><label>Histogram Bins: <strong>${state.bins}</strong></label>
        <input type="range" min="4" max="36" step="1" value="${state.bins}" data-range="bins"></div>`;
    } else if (id === 'volcano') {
      mathHtml = `<div class="field"><label>|log₂FC| Cutoff: <strong>${state.fcThreshold}</strong></label>
        <input type="range" min="0.2" max="3.0" step="0.1" value="${state.fcThreshold}" data-range="fcThreshold"></div>
        <div class="field"><label>p-value Cutoff: <strong>${state.pThreshold}</strong></label>
        <input type="range" min="0.001" max="0.1" step="0.001" value="${state.pThreshold}" data-range="pThreshold"></div>`;
    } else if (id === 'boxviolin') {
      mathHtml = `<label class="toggle"><input type="checkbox" data-opt="violinMode"${state.violinMode ? ' checked' : ''}> Violin Density Mode</label>`;
    } else if (id === 'dimred') {
      mathHtml = `<label class="toggle"><input type="checkbox" data-opt="pca3d"${state.pca3d ? ' checked' : ''}> 3D PCA Scatter</label>`;
    }
    if (!isScatter && !isBar && !mathHtml) {
      mathHtml = `<p class="muted-mono">No extra math parameters for ${esc(R.getChart(id).name)}.</p>`;
    }
    $('#dynamicOptions').innerHTML = mathHtml;

    let styleHtml = '';
    if (id === 'line') {
      styleHtml = `<div class="toggle-grid">
        <label class="toggle"><input type="checkbox" data-opt="smooth"${state.smooth ? ' checked' : ''}> Smooth Curve</label>
        <label class="toggle"><input type="checkbox" data-opt="fillArea"${state.fillArea ? ' checked' : ''}> Fill Area</label>
      </div>`;
    } else if (id === 'pie') {
      styleHtml = `<label class="toggle"><input type="checkbox" data-opt="donut"${state.donut ? ' checked' : ''}> Donut Style</label>`;
    } else if (id === 'bar') {
      styleHtml = `<div class="toggle-grid">
        <label class="toggle"><input type="checkbox" data-opt="horizontal"${state.horizontal ? ' checked' : ''}> Horizontal</label>
        <label class="toggle"><input type="checkbox" data-opt="stacked"${state.stacked ? ' checked' : ''}> Stacked</label>
      </div>`;
    }
    $('#styleOptions').innerHTML = styleHtml;
  }

  function renderTable() {
    const { columns, rows } = state.dataset;
    $('#rowStats').textContent = `${rows.length} rows × ${columns.length} cols`;
    if (!columns.length) {
      $('#dataTableWrap').innerHTML = '<div class="empty-chart">No data loaded.</div>';
      return;
    }

    const maxRender = Math.min(rows.length, 60);
    const roleFor = c => {
      const badges = [];
      if (state.map.x === c) badges.push('<span class="col-role-badge">X</span>');
      if (state.map.y === c) badges.push('<span class="col-role-badge">Y</span>');
      if (state.map.color === c) badges.push('<span class="col-role-badge">G</span>');
      if (state.map.error === c) badges.push('<span class="col-role-badge role-err">±</span>');
      return badges.join('');
    };
    const thead = `<thead><tr>${columns.map(c => `<th class="col-hdr" data-col="${esc(c)}" title="Tap to assign X, Y, Group, or Error">${esc(c)}${roleFor(c)}</th>`).join('')}<th></th></tr></thead>`;
    const tbody = `<tbody>${rows.slice(0, maxRender).map((r, ri) =>
      `<tr>${columns.map(c => `<td><input type="text" data-r="${ri}" data-c="${esc(c)}" value="${esc(r[c])}"></td>`).join('')}
       <td><button class="del-row-btn" data-del="${ri}" title="Remove row">×</button></td></tr>`
    ).join('')}</tbody>`;
    const note = rows.length > maxRender ? `<p class="muted-mono" style="padding:.4rem .5rem">Showing first ${maxRender} of ${rows.length} rows (all rows are plotted).</p>` : '';
    $('#dataTableWrap').innerHTML = `<table class="data-table">${thead}${tbody}</table>${note}`;
  }

  let isPlotlyMounted = false;

  function renderChart() {
    const container = $('#chartCanvas');
    const meta = R.getChart(state.chartId);
    let summaryHtml = '';

    const isSvg = meta.engine === 'svg';
    $('#desmosControls').classList.toggle('hidden', isSvg);

    if (isSvg) {
      if (isPlotlyMounted && window.Plotly) {
        try { window.Plotly.purge(container); } catch (_) {}
        isPlotlyMounted = false;
      }
      let res = { summaryHtml: '' };
      if (state.chartId === 'seqlogo') res = Custom.renderSequenceLogo(container, state);
      else if (state.chartId === 'phylo') res = Custom.renderPhyloTree(container, state);
      else if (state.chartId === 'network') res = Custom.renderNetwork(container, state);
      else if (state.chartId === 'wordcloud') res = Custom.renderWordCloud(container, state);
      summaryHtml = res.summaryHtml || '';
    } else {
      if (!window.Plotly) {
        container.innerHTML = '<div class="empty-chart">Chart library (Plotly.js) is loading or offline. Please check your internet connection and refresh.</div>';
        isPlotlyMounted = false;
        return;
      }
      const built = Builders.build(state.chartId, state);
      built.layout.dragmode = state.dragMode;
      summaryHtml = built.summaryHtml || '';
      const plotConfig = {
        responsive: true,
        displayModeBar: false,
        scrollZoom: true
      };
      if (!isPlotlyMounted || !container.querySelector('.plot-container')) {
        container.innerHTML = '';
        window.Plotly.newPlot(container, built.data, built.layout, plotConfig);
        isPlotlyMounted = true;
      } else {
        window.Plotly.react(container, built.data, built.layout, plotConfig);
      }
      requestAnimationFrame(() => {
        try { window.Plotly.Plots.resize(container); } catch (_) {}
      });
    }

    $('#statSummary').innerHTML = summaryHtml;
  }

  function renderAll() {
    renderMappingControls();
    renderDynamicOptions();
    renderTable();
    renderChart();
  }

  // Quick segmented chart switcher pills above preview
  const qcs = $('#quickChartSwitcher');
  if (qcs) {
    qcs.addEventListener('click', e => {
      const btn = e.target.closest('button[data-quick-chart]');
      if (!btn || btn.dataset.quickChart === state.chartId) return;
      state.chartId = btn.dataset.quickChart;
      $('#chartSelect').value = state.chartId;
      const url = new URL(window.location);
      url.searchParams.set('chart', state.chartId);
      window.history.replaceState({}, '', url);
      loadSample(state.chartId);
    });
  }

  // Event bindings
  const switchChart = nextId => {
    state.chartId = nextId;
    const url = new URL(window.location);
    url.searchParams.set('chart', state.chartId);
    window.history.replaceState({}, '', url);
    loadSample(state.chartId);
  };
  $('#chartSelect').addEventListener('change', e => switchChart(e.target.value));
  if ($('#mobileChartSelect')) {
    $('#mobileChartSelect').addEventListener('change', e => switchChart(e.target.value));
  }

  // Desmos / GeoGebra Zoom +, Zoom -, Pan, Home Controls
  function zoomPlotly(factor) {
    const container = $('#chartCanvas');
    if (!window.Plotly || !isPlotlyMounted || !container._fullLayout) return;
    const fl = container._fullLayout;
    const update = {};
    ['xaxis', 'yaxis'].forEach(axName => {
      const ax = fl[axName];
      if (!ax || !Array.isArray(ax.range) || ax.type === 'category') return;
      const [r0, r1] = ax.range.map(Number);
      if (!Number.isFinite(r0) || !Number.isFinite(r1)) return;
      const mid = (r0 + r1) / 2;
      const half = ((r1 - r0) / 2) * factor;
      update[`${axName}.range`] = [mid - half, mid + half];
    });
    if (Object.keys(update).length) window.Plotly.relayout(container, update);
  }

  $('#zoomInBtn').addEventListener('click', () => zoomPlotly(0.75));
  $('#zoomOutBtn').addEventListener('click', () => zoomPlotly(1.33));
  $('#panModeBtn').addEventListener('click', () => {
    state.dragMode = state.dragMode === 'pan' ? 'zoom' : 'pan';
    $('#panModeBtn').classList.toggle('active', state.dragMode === 'pan');
    if (window.Plotly && isPlotlyMounted) {
      window.Plotly.relayout($('#chartCanvas'), { dragmode: state.dragMode });
    }
  });
  $('#homeResetBtn').addEventListener('click', () => {
    if (window.Plotly && isPlotlyMounted) {
      window.Plotly.relayout($('#chartCanvas'), { 'xaxis.autorange': true, 'yaxis.autorange': true });
    }
  });

  // Peak / Min / AUC Analysis Toggles
  $('#showMaxToggle').addEventListener('change', e => { state.showMaxPeak = e.target.checked; renderChart(); });
  $('#showMinToggle').addEventListener('change', e => { state.showMinVal = e.target.checked; renderChart(); });
  $('#showAucToggle').addEventListener('change', e => { state.showAUC = e.target.checked; renderChart(); });

  $('#sampleBtn').addEventListener('click', () => { showError(''); loadSample(state.chartId); });
  $('#downloadCsvBtn').addEventListener('click', () => Exporter.exportCSV(state.dataset, state.title));

  // Sync chart canvas automatically with the global Light / Dark toggle
  window.addEventListener('synapse:themechange', e => {
    const mode = e.detail && e.detail.theme === 'dark' ? 'dark' : 'light';
    if (state.canvasMode === mode) return;
    state.canvasMode = mode;
    syncInputsFromState();
    renderChart();
  });

  $('#swapAxesBtn').addEventListener('click', () => {
    const tmp = state.map.x;
    state.map.x = state.map.y;
    state.map.y = tmp;
    const tmpL = state.xLabel;
    state.xLabel = state.yLabel;
    state.yLabel = tmpL;
    syncInputsFromState();
    renderMappingControls();
    renderChart();
  });

  $('#titleInput').addEventListener('input', e => { state.title = e.target.value; scheduleChartRender(120); });
  $('#xLabelInput').addEventListener('input', e => { state.xLabel = e.target.value; scheduleChartRender(120); });
  $('#yLabelInput').addEventListener('input', e => { state.yLabel = e.target.value; scheduleChartRender(120); });
  $('#paletteSelect').addEventListener('change', e => { state.palette = e.target.value; renderChart(); });
  $('#gridToggle').addEventListener('change', e => { state.showGrid = e.target.checked; renderChart(); });
  $('#logXToggle').addEventListener('change', e => { state.logX = e.target.checked; renderChart(); });
  $('#logYToggle').addEventListener('change', e => { state.logY = e.target.checked; renderChart(); });
  $('#showValuesToggle').addEventListener('change', e => { state.showValues = e.target.checked; renderChart(); });
  $('#regTypeSelect').addEventListener('change', e => { state.regType = e.target.value; renderChart(); });
  $('#eqOnChartToggle').addEventListener('change', e => { state.showEqOnChart = e.target.checked; renderChart(); });
  $('#errorBarSelect').addEventListener('change', e => { state.errorBarMode = e.target.value; renderChart(); });
  $('#legendPosSelect').addEventListener('change', e => { state.legendPos = e.target.value; renderChart(); });
  $('#aspectSelect').addEventListener('change', e => {
    state.aspect = e.target.value;
    $('#chartAspectBox').setAttribute('data-aspect', state.aspect);
    if (window.Plotly && R.getChart(state.chartId).engine === 'plotly') {
      requestAnimationFrame(() => { try { window.Plotly.Plots.resize($('#chartCanvas')); } catch (_) {} });
    }
  });
  $('#fontSizeInput').addEventListener('input', e => {
    state.fontSize = Number(e.target.value);
    $('#fontSizeVal').textContent = e.target.value;
    scheduleChartRender(80);
  });
  $('#markerSizeInput').addEventListener('input', e => {
    state.markerSize = Number(e.target.value);
    $('#markerSizeVal').textContent = e.target.value;
    scheduleChartRender(80);
  });
  $('#opacityInput').addEventListener('input', e => {
    state.opacity = Number(e.target.value) / 100;
    $('#opacityVal').textContent = e.target.value;
    scheduleChartRender(80);
  });
  $('#styleOptions').addEventListener('change', e => {
    const chk = e.target.closest('input[data-opt]');
    if (chk) { state[chk.dataset.opt] = chk.checked; renderChart(); }
  });
  $('#exportCsvSideBtn').addEventListener('click', () => Exporter.exportCSV(state.dataset, state.title));

  // Right Inspector Sub-Tabs
  document.querySelectorAll('.inspector-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      const target = tab.dataset.tab;
      document.querySelectorAll('.inspector-tab').forEach(t => t.classList.toggle('active', t === tab));
      document.querySelectorAll('.inspector-pane').forEach(p => p.classList.toggle('active', p.dataset.pane === target));
    });
  });

  $('#mappingControls').addEventListener('change', e => {
    const ser = e.target.closest('input[data-series]');
    if (ser) {
      const col = ser.dataset.series;
      if (ser.checked) state.hiddenSeries = state.hiddenSeries.filter(c => c !== col);
      else if (!state.hiddenSeries.includes(col)) state.hiddenSeries.push(col);
      renderChart();
      return;
    }
    const sel = e.target.closest('select[data-map]');
    if (!sel) return;
    state.map[sel.dataset.map] = sel.value;
    if (state.chartId === 'line' && sel.dataset.map === 'x') renderMappingControls();
    renderChart();
  });

  $('#dynamicOptions').addEventListener('change', e => {
    const chk = e.target.closest('input[data-opt]');
    if (chk) { state[chk.dataset.opt] = chk.checked; renderChart(); }
  });
  $('#dynamicOptions').addEventListener('input', e => {
    const rng = e.target.closest('input[data-range]');
    if (!rng) return;
    state[rng.dataset.range] = Number(rng.value);
    const label = rng.previousElementSibling.querySelector('strong');
    if (label) label.textContent = rng.value;
    scheduleChartRender(80);
  });

  $('#addRowBtn').addEventListener('click', () => {
    if (!state.dataset.columns.length) return;
    const row = {};
    state.dataset.columns.forEach(c => { row[c] = ''; });
    state.dataset.rows.push(row);
    renderTable();
    renderChart();
  });

  // Add Column button
  $('#addColBtn').addEventListener('click', () => {
    const rawName = prompt('New column name:', `Col_${state.dataset.columns.length + 1}`);
    if (!rawName) return;
    const col = rawName.trim();
    if (!col || state.dataset.columns.includes(col)) return;
    state.dataset.columns.push(col);
    state.dataset.rows.forEach(r => { r[col] = ''; });
    renderAll();
  });

  // Quick Formula / Computed Column
  $('#toggleFormulaBtn').addEventListener('click', () => {
    $('#formulaBox').classList.toggle('hidden');
  });

  $('#applyFormulaBtn').addEventListener('click', () => {
    const name = $('#formulaColName').value.trim();
    const expr = $('#formulaExpr').value.trim();
    if (!name || !expr) return showError('Enter both a column name and a formula (e.g. Y * 9.81).');
    showError('');
    if (!state.dataset.columns.includes(name)) state.dataset.columns.push(name);
    state.dataset.rows.forEach(r => {
      const val = Stats.evalFormula(expr, r, state.map);
      r[name] = Number.isFinite(val) ? val : '';
    });
    $('#formulaColName').value = '';
    $('#formulaExpr').value = '';
    $('#formulaBox').classList.add('hidden');
    renderAll();
  });

  // Tap Column Header -> Role Assignment Popover (X, Y, Group, Error ±, Delete)
  let activePopover = null;
  function closeColPopover() {
    if (activePopover) { activePopover.remove(); activePopover = null; }
  }
  document.addEventListener('click', e => {
    if (activePopover && !activePopover.contains(e.target) && !e.target.closest('th.col-hdr')) {
      closeColPopover();
    }
  });

  $('#dataTableWrap').addEventListener('change', e => {
    const inp = e.target.closest('input[data-r]');
    if (!inp) return;
    const ri = Number(inp.dataset.r);
    const col = inp.dataset.c;
    const raw = inp.value.trim();
    const num = Number(raw);
    state.dataset.rows[ri][col] = (raw !== '' && Number.isFinite(num)) ? num : raw;
    renderChart();
  });

  $('#dataTableWrap').addEventListener('click', e => {
    const hdr = e.target.closest('th.col-hdr');
    if (hdr) {
      e.stopPropagation();
      const col = hdr.dataset.col;
      closeColPopover();
      const rect = hdr.getBoundingClientRect();
      const pop = document.createElement('div');
      pop.className = 'col-popover';
      pop.innerHTML = `
        <div class="col-popover-title">${esc(col)}</div>
        <button type="button" data-role="x">Set as X-Axis</button>
        <button type="button" data-role="y">Set as Y-Axis</button>
        <button type="button" data-role="color">Set as Group / Color</button>
        <button type="button" data-role="error">Set as Error (±)</button>
        <button type="button" data-role="clear">Clear role</button>
        <button type="button" class="danger" data-role="delete">Delete column</button>
      `;
      pop.style.left = `${Math.min(rect.left, window.innerWidth - 170)}px`;
      pop.style.top = `${Math.min(rect.bottom + 4, window.innerHeight - 230)}px`;
      pop.addEventListener('click', ev => {
        const b = ev.target.closest('button[data-role]');
        if (!b) return;
        const role = b.dataset.role;
        if (role === 'x') { state.map.x = col; state.xLabel = col; }
        else if (role === 'y') { state.map.y = col; state.yLabel = col; }
        else if (role === 'color') state.map.color = col;
        else if (role === 'error') state.map.error = col;
        else if (role === 'clear') {
          ['x', 'y', 'color', 'error'].forEach(k => { if (state.map[k] === col) state.map[k] = ''; });
        } else if (role === 'delete' && state.dataset.columns.length > 1) {
          state.dataset.columns = state.dataset.columns.filter(c => c !== col);
          state.dataset.rows.forEach(r => { delete r[col]; });
          ['x', 'y', 'color', 'error'].forEach(k => { if (state.map[k] === col) state.map[k] = ''; });
        }
        closeColPopover();
        syncInputsFromState();
        renderAll();
      });
      document.body.appendChild(pop);
      activePopover = pop;
      return;
    }
    const btn = e.target.closest('button[data-del]');
    if (!btn) return;
    state.dataset.rows.splice(Number(btn.dataset.del), 1);
    renderTable();
    renderChart();
  });

  // Saved Charts (Dataset + Chart Snapshot in localStorage)
  function getSavedCharts() {
    try {
      const arr = JSON.parse(localStorage.getItem(SAVED_CHARTS_KEY) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch (_) { return []; }
  }
  function setSavedCharts(arr) {
    try { localStorage.setItem(SAVED_CHARTS_KEY, JSON.stringify(arr)); } catch (_) {}
  }
  function renderSavedCharts() {
    const list = $('#savedChartsList');
    const count = $('#savedChartCount');
    const items = getSavedCharts();
    if (count) count.textContent = String(items.length);
    if (!list) return;
    if (!items.length) {
      list.innerHTML = '<span class="hint-inline">No saved charts yet.</span>';
      return;
    }
    list.innerHTML = items.map(it => `
      <span class="saved-chart-pill">
        <button type="button" class="load-sc" data-load-sc="${esc(it.id)}">${esc(it.name)}</button>
        <button type="button" class="del-sc" data-del-sc="${esc(it.id)}" title="Delete">&times;</button>
      </span>
    `).join('');
  }
  $('#saveChartBtn').addEventListener('click', () => {
    const nameInput = $('#saveChartName');
    const name = nameInput.value.trim() || state.title || R.getChart(state.chartId).name;
    const snap = {
      id: `sc_${Date.now()}`,
      name,
      chartId: state.chartId,
      dataset: state.dataset,
      map: state.map,
      title: state.title,
      xLabel: state.xLabel,
      yLabel: state.yLabel,
      regType: state.regType,
      showMaxPeak: state.showMaxPeak,
      showMinVal: state.showMinVal,
      showAUC: state.showAUC
    };
    const items = getSavedCharts().filter(i => i.name.toLowerCase() !== name.toLowerCase());
    items.unshift(snap);
    setSavedCharts(items);
    nameInput.value = '';
    renderSavedCharts();
  });
  $('#savedChartsList').addEventListener('click', e => {
    const loadBtn = e.target.closest('button[data-load-sc]');
    if (loadBtn) {
      const snap = getSavedCharts().find(i => i.id === loadBtn.dataset.loadSc);
      if (!snap) return;
      state.chartId = snap.chartId;
      state.dataset = JSON.parse(JSON.stringify(snap.dataset));
      state.map = Object.assign({}, snap.map);
      state.title = snap.title || '';
      state.xLabel = snap.xLabel || '';
      state.yLabel = snap.yLabel || '';
      state.regType = snap.regType || 'linear';
      state.showMaxPeak = !!snap.showMaxPeak;
      state.showMinVal = !!snap.showMinVal;
      state.showAUC = !!snap.showAUC;
      syncInputsFromState();
      renderAll();
      return;
    }
    const delBtn = e.target.closest('button[data-del-sc]');
    if (delBtn) {
      setSavedCharts(getSavedCharts().filter(i => i.id !== delBtn.dataset.delSc));
      renderSavedCharts();
    }
  });

  // File Drop & Browse
  const dz = $('#dropZone');
  const fi = $('#fileInput');
  dz.addEventListener('click', () => fi.click());
  dz.addEventListener('dragover', e => { e.preventDefault(); dz.classList.add('dragover'); });
  dz.addEventListener('dragleave', () => dz.classList.remove('dragover'));
  dz.addEventListener('drop', async e => {
    e.preventDefault();
    dz.classList.remove('dragover');
    if (e.dataTransfer.files[0]) await handleFile(e.dataTransfer.files[0]);
  });
  fi.addEventListener('change', async () => {
    if (fi.files[0]) await handleFile(fi.files[0]);
    fi.value = '';
  });

  async function handleFile(file) {
    try {
      showError('');
      const parsed = await Data.parseFile(file);
      if (!parsed.columns.length || !parsed.rows.length) {
        return showError('The uploaded file appears to be empty.');
      }
      state.dataset = parsed;
      state.title = file.name.replace(/\.[^.]+$/, '');
      state.map = Data.autoMap(state.chartId, state.dataset);
      syncInputsFromState();
      renderAll();
    } catch (err) {
      showError(err.message || 'Could not parse file.');
    }
  }

  $('#parsePasteBtn').addEventListener('click', () => {
    const raw = $('#pasteInput').value.trim();
    if (!raw) return showError('Paste some tabular data first.');
    showError('');
    const parsed = raw.startsWith('>') ? Data.parseFASTA(raw) : Data.parseDelimited(raw);
    if (!parsed.columns.length || !parsed.rows.length) return showError('Could not detect columns/rows.');
    state.dataset = parsed;
    state.map = Data.autoMap(state.chartId, state.dataset);
    state.xLabel = state.map.x || '';
    state.yLabel = state.map.y || '';
    syncInputsFromState();
    renderAll();
  });

  async function doExport(formatOverride) {
    try {
      showError('');
      const meta = R.getChart(state.chartId);
      const format = formatOverride || $('#exportFormat').value;
      const dpi = Number($('#exportDpi').value) || 300;
      await Exporter.exportChart($('#chartCanvas'), meta.engine, format, dpi, state.title, state.canvasMode);
    } catch (err) {
      showError(err.message || 'Export failed.');
    }
  }

  $('#exportBtn').addEventListener('click', () => doExport());
  $('#quickExportBtn').addEventListener('click', () => doExport('png'));
  const sendPdfBtn = $('#sendChartToPdfBtn');
  if (sendPdfBtn) {
    sendPdfBtn.addEventListener('click', async () => {
      if (!window.SynapseBridge) return showError('Bridge unavailable.');
      const prev = sendPdfBtn.textContent;
      sendPdfBtn.disabled = true;
      sendPdfBtn.textContent = 'Sending...';
      try {
        showError('');
        const meta = R.getChart(state.chartId);
        const dpi = Number($('#exportDpi').value) || 300;
        const dataUrl = await Exporter.renderChartToDataUrl($('#chartCanvas'), meta.engine, dpi, state.canvasMode);
        const fname = `${(state.title || meta.name).toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'chart'}.png`;
        await window.SynapseBridge.savePendingImage(dataUrl, fname);
        window.location.href = '../pdf-studio/index.html?attach=image';
      } catch (err) {
        showError(err.message || 'Could not send chart to PDF Studio.');
      } finally {
        sendPdfBtn.disabled = false;
        sendPdfBtn.textContent = prev;
      }
    });
  }

  // Mobile Tab Switcher
  document.querySelectorAll('.mobile-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.mobile-tab').forEach(t => t.classList.toggle('active', t === tab));
      $('.studio-grid').setAttribute('data-active-panel', tab.dataset.panel);
      if (tab.dataset.panel === 'stage' && window.Plotly && R.getChart(state.chartId).engine === 'plotly') {
        setTimeout(() => { try { window.Plotly.Plots.resize($('#chartCanvas')); } catch (_) {} }, 60);
      }
    });
  });

  window.addEventListener('resize', () => {
    if (window.Plotly && R.getChart(state.chartId).engine === 'plotly') {
      try { window.Plotly.Plots.resize($('#chartCanvas')); } catch (_) {}
    }
  });

  // Boot (wait briefly for deferred Plotly script if still loading)
  populateSelects();
  renderSavedCharts();
  const boot = () => {
    if (params.get('import') === 'text') {
      try {
        const raw = localStorage.getItem('synapse-handoff-wordcloud');
        if (raw) {
          const payload = JSON.parse(raw);
          localStorage.removeItem('synapse-handoff-wordcloud');
          if (payload && Array.isArray(payload.rows) && payload.rows.length) {
            state.chartId = 'wordcloud';
            state.dataset = { columns: ['Term', 'Count'], rows: payload.rows };
            state.title = payload.title || 'Text Analytics Keywords';
            state.map = { x: 'Term', y: 'Count' };
            syncInputsFromState();
            renderAll();
            return;
          }
        }
      } catch (_) {}
    }
    loadSample(state.chartId);
  };
  if (document.readyState === 'complete') boot();
  else window.addEventListener('load', boot);
})();
