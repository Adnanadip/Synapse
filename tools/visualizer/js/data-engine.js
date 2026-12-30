/* Data Parsing, Type Detection, Auto-Mapping & BME Sample Datasets */
window.SynapseViz = window.SynapseViz || {};

window.SynapseViz.Data = (() => {
  function detectDelimiter(text) {
    const line = (text.split(/\r?\n/).find(l => l.trim().length > 0)) || '';
    const counts = { '\t': (line.match(/\t/g) || []).length, ',': (line.match(/,/g) || []).length, ';': (line.match(/;/g) || []).length };
    if (counts['\t'] >= counts[','] && counts['\t'] >= counts[';'] && counts['\t'] > 0) return '\t';
    if (counts[';'] > counts[',']) return ';';
    return ',';
  }

  function parseCSVLine(line, delim) {
    const out = [];
    let cur = '', inQ = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQ && line[i + 1] === '"') { cur += '"'; i++; }
        else inQ = !inQ;
      } else if (ch === delim && !inQ) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  }

  function parseDelimited(text) {
    const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim().length > 0);
    if (!lines.length) return { columns: [], rows: [] };
    const delim = detectDelimiter(text);
    const columns = parseCSVLine(lines[0], delim).map((c, i) => c || `Col_${i + 1}`);
    const rows = lines.slice(1).map(line => {
      const vals = parseCSVLine(line, delim);
      const obj = {};
      columns.forEach((col, i) => {
        const raw = vals[i] !== undefined ? vals[i] : '';
        const n = Number(raw);
        obj[col] = (raw !== '' && Number.isFinite(n) && !/^0\d+$/.test(raw)) ? n : raw;
      });
      return obj;
    });
    return { columns, rows };
  }

  function parseJSON(text) {
    const parsed = JSON.parse(text);
    const arr = Array.isArray(parsed) ? parsed : (parsed.data || [parsed]);
    const colSet = new Set();
    arr.forEach(r => Object.keys(r || {}).forEach(k => colSet.add(k)));
    return { columns: Array.from(colSet), rows: arr };
  }

  function parseFASTA(text) {
    const seqs = [];
    let curId = 'Seq1', curSeq = '';
    for (const raw of text.split(/\r?\n/)) {
      const line = raw.trim();
      if (!line) continue;
      if (line.startsWith('>')) {
        if (curSeq) seqs.push({ id: curId, sequence: curSeq.toUpperCase() });
        curId = line.slice(1).split(/\s+/)[0] || `Seq${seqs.length + 1}`;
        curSeq = '';
      } else {
        curSeq += line.replace(/\s+/g, '');
      }
    }
    if (curSeq) seqs.push({ id: curId, sequence: curSeq.toUpperCase() });
    return { columns: ['id', 'sequence'], rows: seqs };
  }

  function parseNewick(text) {
    return { columns: ['newick'], rows: [{ newick: text.trim() }] };
  }

  function parseFile(file) {
    return new Promise((resolve, reject) => {
      const name = file.name.toLowerCase();
      if (/\.(xlsx|xls)$/.test(name)) {
        if (!window.XLSX) return reject(new Error('Excel parser (SheetJS) is not loaded. Check internet connection or upload CSV.'));
        const reader = new FileReader();
        reader.onload = e => {
          try {
            const wb = window.XLSX.read(new Uint8Array(e.target.result), { type: 'array' });
            const sheet = wb.Sheets[wb.SheetNames[0]];
            const arr = window.XLSX.utils.sheet_to_json(sheet, { defval: '' });
            const cols = arr.length ? Object.keys(arr[0]) : [];
            resolve({ columns: cols, rows: arr });
          } catch (err) { reject(err); }
        };
        reader.onerror = () => reject(new Error('Could not read file.'));
        reader.readAsArrayBuffer(file);
        return;
      }

      const reader = new FileReader();
      reader.onload = e => {
        try {
          const text = String(e.target.result || '');
          if (name.endsWith('.json')) return resolve(parseJSON(text));
          if (/\.(fasta|fa|fna|faa)$/.test(name) || text.trim().startsWith('>')) return resolve(parseFASTA(text));
          if (/\.(nwk|newick|tree)$/.test(name)) return resolve(parseNewick(text));
          resolve(parseDelimited(text));
        } catch (err) { reject(err); }
      };
      reader.onerror = () => reject(new Error('Could not read file.'));
      reader.readAsText(file);
    });
  }

  function detectColumnTypes(dataset) {
    const types = {};
    for (const col of dataset.columns) {
      let numCount = 0, dateCount = 0, nonEmpty = 0;
      for (const r of dataset.rows.slice(0, 100)) {
        const v = r[col];
        if (v === '' || v === null || v === undefined) continue;
        nonEmpty++;
        if (Number.isFinite(Number(v))) numCount++;
        else if (/^\d{4}-\d{2}-\d{2}/.test(String(v))) dateCount++;
      }
      if (nonEmpty > 0 && numCount / nonEmpty >= 0.75) types[col] = 'numeric';
      else if (nonEmpty > 0 && dateCount / nonEmpty >= 0.75) types[col] = 'date';
      else types[col] = 'categorical';
    }
    return types;
  }

  function autoMap(chartId, dataset) {
    const cols = dataset.columns;
    const types = detectColumnTypes(dataset);
    const nums = cols.filter(c => types[c] === 'numeric');
    const cats = cols.filter(c => types[c] !== 'numeric');
    const find = re => cols.find(c => re.test(c));

    const map = {
      x: cols[0] || '',
      y: nums[0] || cols[1] || cols[0] || '',
      y2: nums[1] || '',
      size: nums[2] || nums[1] || '',
      color: cats[0] || '',
      label: find(/gene|name|label|task|id/i) || cats[0] || ''
    };

    if (chartId === 'scatter' || chartId === 'bubble') {
      map.x = nums[0] || cols[0] || '';
      map.y = nums[1] || nums[0] || cols[1] || '';
      map.size = nums[2] || '';
      map.color = cats[0] || '';
    } else if (chartId === 'line') {
      map.x = find(/time|day|hour|sec|t$|date/i) || cols[0] || '';
      map.y = nums.filter(c => c !== map.x)[0] || cols[1] || '';
    } else if (chartId === 'multiaxis') {
      map.x = cols[0] || '';
      map.y = nums.filter(c => c !== map.x)[0] || cols[1] || '';
      map.y2 = nums.filter(c => c !== map.x && c !== map.y)[0] || cols[2] || '';
    } else if (chartId === 'bar' || chartId === 'pie') {
      map.x = cats[0] || cols[0] || '';
      map.y = nums[0] || cols[1] || '';
      map.color = cats[1] || '';
    } else if (chartId === 'boxviolin') {
      map.x = cats[0] || '';
      map.y = nums[0] || cols[0] || '';
    } else if (chartId === 'histkde' || chartId === 'qq') {
      map.y = nums[0] || cols[0] || '';
      map.color = cats[0] || '';
    } else if (chartId === 'volcano') {
      map.label = find(/gene|symbol|id|name/i) || cols[0] || '';
      map.x = find(/fc|fold|log2/i) || nums[0] || '';
      map.y = find(/pval|p_val|p\.val|adj|fdr/i) || nums[1] || '';
    } else if (chartId === 'km') {
      map.x = find(/time|month|day|surv/i) || nums[0] || '';
      map.y = find(/event|status|dead|censor/i) || nums[1] || '';
      map.color = find(/group|arm|treat|cohort/i) || cats[0] || '';
    } else if (chartId === 'manhattan') {
      map.label = find(/snp|rs|id|variant/i) || cols[0] || '';
      map.color = find(/chr|chrom/i) || cols[1] || '';
      map.x = find(/pos|bp|loc/i) || nums[0] || '';
      map.y = find(/p|pval/i) || nums[1] || '';
    } else if (chartId === 'sankey') {
      map.x = find(/source|from/i) || cols[0] || '';
      map.color = find(/target|to/i) || cols[1] || '';
      map.y = find(/value|count|weight/i) || nums[0] || cols[2] || '';
    } else if (chartId === 'gantt') {
      map.label = find(/task|name|activity/i) || cols[0] || '';
      map.x = find(/start|begin/i) || cols[1] || '';
      map.y = find(/end|finish/i) || cols[2] || '';
      map.color = find(/phase|group|status/i) || cols[3] || '';
    }
    return map;
  }

  function toCSV(dataset) {
    const esc = v => {
      const s = v === null || v === undefined ? '' : String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    return [dataset.columns.map(esc).join(',')]
      .concat(dataset.rows.map(r => dataset.columns.map(c => esc(r[c])).join(',')))
      .join('\n');
  }

  // Curated BME / University sample datasets for all 22 charts
  const SAMPLES = {
    scatter: {
      title: 'Drug Concentration vs Cell Viability',
      xLabel: 'Concentration (µM)', yLabel: 'Cell Viability (%)',
      columns: ['Concentration_uM', 'Viability_pct', 'CellLine'],
      rows: [
        { Concentration_uM: 0.5, Viability_pct: 98.2, CellLine: 'HeLa' },
        { Concentration_uM: 1.0, Viability_pct: 94.5, CellLine: 'HeLa' },
        { Concentration_uM: 2.5, Viability_pct: 86.1, CellLine: 'HeLa' },
        { Concentration_uM: 5.0, Viability_pct: 72.4, CellLine: 'HeLa' },
        { Concentration_uM: 10.0, Viability_pct: 51.8, CellLine: 'HeLa' },
        { Concentration_uM: 20.0, Viability_pct: 29.3, CellLine: 'HeLa' },
        { Concentration_uM: 40.0, Viability_pct: 12.6, CellLine: 'HeLa' },
        { Concentration_uM: 0.5, Viability_pct: 96.8, CellLine: 'MCF-7' },
        { Concentration_uM: 1.0, Viability_pct: 91.2, CellLine: 'MCF-7' },
        { Concentration_uM: 2.5, Viability_pct: 81.4, CellLine: 'MCF-7' },
        { Concentration_uM: 5.0, Viability_pct: 64.9, CellLine: 'MCF-7' },
        { Concentration_uM: 10.0, Viability_pct: 44.2, CellLine: 'MCF-7' },
        { Concentration_uM: 20.0, Viability_pct: 22.0, CellLine: 'MCF-7' },
        { Concentration_uM: 40.0, Viability_pct: 8.7, CellLine: 'MCF-7' }
      ]
    },
    bubble: {
      title: 'Biomaterial Scaffold Comparison',
      xLabel: 'Elastic Modulus (MPa)', yLabel: 'Cell Adhesion (%)',
      columns: ['Modulus_MPa', 'Adhesion_pct', 'Porosity_pct', 'Scaffold'],
      rows: [
        { Modulus_MPa: 12, Adhesion_pct: 82, Porosity_pct: 78, Scaffold: 'Collagen' },
        { Modulus_MPa: 25, Adhesion_pct: 91, Porosity_pct: 85, Scaffold: 'Chitosan' },
        { Modulus_MPa: 48, Adhesion_pct: 74, Porosity_pct: 62, Scaffold: 'PCL' },
        { Modulus_MPa: 65, Adhesion_pct: 68, Porosity_pct: 55, Scaffold: 'PLGA' },
        { Modulus_MPa: 18, Adhesion_pct: 88, Porosity_pct: 90, Scaffold: 'GelMA' },
        { Modulus_MPa: 38, Adhesion_pct: 79, Porosity_pct: 72, Scaffold: 'Silk Fibroin' },
        { Modulus_MPa: 82, Adhesion_pct: 52, Porosity_pct: 40, Scaffold: 'Hydroxyapatite' },
        { Modulus_MPa: 55, Adhesion_pct: 84, Porosity_pct: 68, Scaffold: 'PCL/Gelatin' }
      ]
    },
    line: {
      title: 'Simulated Action Potential & ECG Trace',
      xLabel: 'Time (ms)', yLabel: 'Voltage (mV)',
      columns: ['Time_ms', 'Neuron_mV', 'Cardiac_mV'],
      rows: [
        { Time_ms: 0, Neuron_mV: -70, Cardiac_mV: -90 },
        { Time_ms: 2, Neuron_mV: -68, Cardiac_mV: -88 },
        { Time_ms: 4, Neuron_mV: -55, Cardiac_mV: -60 },
        { Time_ms: 6, Neuron_mV: 35, Cardiac_mV: 20 },
        { Time_ms: 8, Neuron_mV: 12, Cardiac_mV: 18 },
        { Time_ms: 10, Neuron_mV: -62, Cardiac_mV: 14 },
        { Time_ms: 12, Neuron_mV: -82, Cardiac_mV: 8 },
        { Time_ms: 14, Neuron_mV: -74, Cardiac_mV: -25 },
        { Time_ms: 16, Neuron_mV: -70, Cardiac_mV: -82 },
        { Time_ms: 18, Neuron_mV: -70, Cardiac_mV: -90 },
        { Time_ms: 20, Neuron_mV: -70, Cardiac_mV: -90 }
      ]
    },
    multiaxis: {
      title: 'Heart Rate vs Blood Oxygen Saturation (SpO₂)',
      xLabel: 'Exercise Minute', yLabel: 'Heart Rate (bpm)',
      columns: ['Minute', 'HeartRate_bpm', 'SpO2_pct'],
      rows: [
        { Minute: 0, HeartRate_bpm: 72, SpO2_pct: 99 },
        { Minute: 5, HeartRate_bpm: 104, SpO2_pct: 98.5 },
        { Minute: 10, HeartRate_bpm: 132, SpO2_pct: 97.8 },
        { Minute: 15, HeartRate_bpm: 158, SpO2_pct: 96.4 },
        { Minute: 20, HeartRate_bpm: 168, SpO2_pct: 95.6 },
        { Minute: 25, HeartRate_bpm: 142, SpO2_pct: 97.1 },
        { Minute: 30, HeartRate_bpm: 96, SpO2_pct: 98.8 }
      ]
    },
    parcoords: {
      title: 'Clinical Biomarker Profiles',
      columns: ['Age', 'Systolic_BP', 'Glucose', 'Cholesterol', 'BMI', 'RiskScore'],
      rows: [
        { Age: 24, Systolic_BP: 112, Glucose: 84, Cholesterol: 162, BMI: 21.4, RiskScore: 1 },
        { Age: 35, Systolic_BP: 124, Glucose: 94, Cholesterol: 188, BMI: 24.8, RiskScore: 2 },
        { Age: 48, Systolic_BP: 138, Glucose: 112, Cholesterol: 218, BMI: 27.6, RiskScore: 3 },
        { Age: 62, Systolic_BP: 154, Glucose: 136, Cholesterol: 248, BMI: 31.2, RiskScore: 5 },
        { Age: 55, Systolic_BP: 142, Glucose: 122, Cholesterol: 230, BMI: 29.0, RiskScore: 4 },
        { Age: 29, Systolic_BP: 116, Glucose: 88, Cholesterol: 174, BMI: 22.1, RiskScore: 1 },
        { Age: 41, Systolic_BP: 130, Glucose: 102, Cholesterol: 204, BMI: 26.3, RiskScore: 3 },
        { Age: 67, Systolic_BP: 162, Glucose: 148, Cholesterol: 258, BMI: 32.8, RiskScore: 5 }
      ]
    },
    pie: {
      title: 'White Blood Cell Differential Count',
      columns: ['CellType', 'Percentage'],
      rows: [
        { CellType: 'Neutrophils', Percentage: 62 },
        { CellType: 'Lymphocytes', Percentage: 28 },
        { CellType: 'Monocytes', Percentage: 6 },
        { CellType: 'Eosinophils', Percentage: 3 },
        { CellType: 'Basophils', Percentage: 1 }
      ]
    },
    bar: {
      title: 'Absorbance Reading by Assay Group',
      xLabel: 'Assay Group', yLabel: 'OD 450 nm',
      columns: ['Group', 'Mean_OD', 'Batch'],
      rows: [
        { Group: 'Control', Mean_OD: 0.14, Batch: 'Day 1' },
        { Group: 'Low Dose', Mean_OD: 0.42, Batch: 'Day 1' },
        { Group: 'Mid Dose', Mean_OD: 0.78, Batch: 'Day 1' },
        { Group: 'High Dose', Mean_OD: 1.24, Batch: 'Day 1' },
        { Group: 'Control', Mean_OD: 0.16, Batch: 'Day 3' },
        { Group: 'Low Dose', Mean_OD: 0.49, Batch: 'Day 3' },
        { Group: 'Mid Dose', Mean_OD: 0.91, Batch: 'Day 3' },
        { Group: 'High Dose', Mean_OD: 1.48, Batch: 'Day 3' }
      ]
    },
    boxviolin: {
      title: 'Tensile Strength Across Hydrogel Formulations',
      xLabel: 'Formulation', yLabel: 'Tensile Strength (kPa)',
      columns: ['Group', 'Value'],
      rows: [
        { Group: 'Control', Value: 18 }, { Group: 'Control', Value: 21 }, { Group: 'Control', Value: 19 }, { Group: 'Control', Value: 23 }, { Group: 'Control', Value: 20 }, { Group: 'Control', Value: 22 },
        { Group: '5% PEG', Value: 34 }, { Group: '5% PEG', Value: 38 }, { Group: '5% PEG', Value: 36 }, { Group: '5% PEG', Value: 41 }, { Group: '5% PEG', Value: 33 }, { Group: '5% PEG', Value: 39 },
        { Group: '10% PEG', Value: 52 }, { Group: '10% PEG', Value: 58 }, { Group: '10% PEG', Value: 55 }, { Group: '10% PEG', Value: 61 }, { Group: '10% PEG', Value: 49 }, { Group: '10% PEG', Value: 57 }
      ]
    },
    histkde: {
      title: 'RR Interval Distribution (HRV Analysis)',
      xLabel: 'RR Interval (ms)', yLabel: 'Density',
      columns: ['RR_ms'],
      rows: [790, 812, 825, 840, 842, 855, 860, 864, 871, 875, 880, 882, 885, 890, 895, 902, 905, 912, 918, 925, 932, 940, 955, 970, 988, 765, 848, 868, 878, 892, 900, 910, 835, 852, 888, 920].map(v => ({ RR_ms: v }))
    },
    qq: {
      title: 'Normality Check — Fasting Glucose (mg/dL)',
      xLabel: 'Theoretical Normal Quantiles', yLabel: 'Sample Quantiles',
      columns: ['Glucose_mgdL'],
      rows: [78, 82, 85, 88, 90, 91, 93, 94, 95, 97, 98, 99, 101, 103, 105, 107, 110, 112, 115, 119, 124].map(v => ({ Glucose_mgdL: v }))
    },
    volcano: {
      title: 'Differential Gene Expression (Tumor vs Normal)',
      xLabel: 'log₂(Fold Change)', yLabel: '−log₁₀(p-value)',
      columns: ['Gene', 'log2FC', 'pvalue'],
      rows: [
        { Gene: 'TP53', log2FC: -2.4, pvalue: 0.00008 },
        { Gene: 'BRCA1', log2FC: -1.8, pvalue: 0.0012 },
        { Gene: 'EGFR', log2FC: 2.9, pvalue: 0.00003 },
        { Gene: 'VEGFA', log2FC: 2.1, pvalue: 0.0004 },
        { Gene: 'MYC', log2FC: 1.7, pvalue: 0.0025 },
        { Gene: 'CDKN1A', log2FC: -2.9, pvalue: 0.00001 },
        { Gene: 'GAPDH', log2FC: 0.1, pvalue: 0.72 },
        { Gene: 'ACTB', log2FC: -0.2, pvalue: 0.54 },
        { Gene: 'IL6', log2FC: 3.3, pvalue: 0.000005 },
        { Gene: 'PTEN', log2FC: -1.6, pvalue: 0.006 },
        { Gene: 'TNF', log2FC: 1.3, pvalue: 0.022 },
        { Gene: 'SOD2', log2FC: 0.8, pvalue: 0.14 },
        { Gene: 'BAX', log2FC: -0.9, pvalue: 0.09 },
        { Gene: 'BCL2', log2FC: 1.5, pvalue: 0.009 },
        { Gene: 'MMP9', log2FC: 2.5, pvalue: 0.0002 },
        { Gene: 'COL1A1', log2FC: 0.4, pvalue: 0.38 },
        { Gene: 'APOE', log2FC: -0.3, pvalue: 0.61 },
        { Gene: 'HIF1A', log2FC: 1.9, pvalue: 0.0009 }
      ]
    },
    km: {
      title: 'Kaplan-Meier Survival Curve (Simulated Cohort)',
      xLabel: 'Time (Months)', yLabel: 'Survival Probability',
      columns: ['Time', 'Event', 'Group'],
      rows: [
        { Time: 4, Event: 1, Group: 'Control' }, { Time: 7, Event: 1, Group: 'Control' },
        { Time: 9, Event: 0, Group: 'Control' }, { Time: 11, Event: 1, Group: 'Control' },
        { Time: 14, Event: 1, Group: 'Control' }, { Time: 18, Event: 1, Group: 'Control' },
        { Time: 21, Event: 0, Group: 'Control' }, { Time: 24, Event: 1, Group: 'Control' },
        { Time: 8, Event: 0, Group: 'Treatment' }, { Time: 12, Event: 1, Group: 'Treatment' },
        { Time: 16, Event: 0, Group: 'Treatment' }, { Time: 20, Event: 1, Group: 'Treatment' },
        { Time: 25, Event: 0, Group: 'Treatment' }, { Time: 29, Event: 1, Group: 'Treatment' },
        { Time: 34, Event: 0, Group: 'Treatment' }, { Time: 38, Event: 0, Group: 'Treatment' }
      ]
    },
    manhattan: {
      title: 'GWAS Manhattan Plot (Demo SNPs)',
      xLabel: 'Chromosome Position', yLabel: '−log₁₀(p-value)',
      columns: ['SNP', 'Chr', 'Pos', 'pvalue'],
      rows: [
        { SNP: 'rs101', Chr: '1', Pos: 120, pvalue: 0.04 }, { SNP: 'rs102', Chr: '1', Pos: 340, pvalue: 0.008 }, { SNP: 'rs103', Chr: '1', Pos: 610, pvalue: 0.21 },
        { SNP: 'rs201', Chr: '2', Pos: 90, pvalue: 0.0002 }, { SNP: 'rs202', Chr: '2', Pos: 280, pvalue: 0.00000003 }, { SNP: 'rs203', Chr: '2', Pos: 520, pvalue: 0.004 },
        { SNP: 'rs301', Chr: '3', Pos: 180, pvalue: 0.12 }, { SNP: 'rs302', Chr: '3', Pos: 440, pvalue: 0.03 }, { SNP: 'rs303', Chr: '3', Pos: 690, pvalue: 0.09 },
        { SNP: 'rs401', Chr: '4', Pos: 150, pvalue: 0.002 }, { SNP: 'rs402', Chr: '4', Pos: 390, pvalue: 0.000004 }, { SNP: 'rs403', Chr: '4', Pos: 610, pvalue: 0.05 },
        { SNP: 'rs501', Chr: '5', Pos: 210, pvalue: 0.19 }, { SNP: 'rs502', Chr: '5', Pos: 480, pvalue: 0.0000002 }, { SNP: 'rs503', Chr: '5', Pos: 720, pvalue: 0.07 }
      ]
    },
    seqlogo: {
      title: 'TATA-Box DNA Binding Motif',
      columns: ['id', 'sequence'],
      rows: [
        { id: 'Seq1', sequence: 'GCCTATAAAAGG' },
        { id: 'Seq2', sequence: 'GGGTATATAAGG' },
        { id: 'Seq3', sequence: 'AGCTATAAAAGT' },
        { id: 'Seq4', sequence: 'TCCTATAAATGC' },
        { id: 'Seq5', sequence: 'GGCTATAAAAGG' },
        { id: 'Seq6', sequence: 'ACCTATATAACG' },
        { id: 'Seq7', sequence: 'GCCTATAAAAGG' },
        { id: 'Seq8', sequence: 'CGCTATAAAAGT' }
      ]
    },
    network: {
      title: 'Protein–Protein Interaction Subnetwork',
      columns: ['Source', 'Target', 'Weight'],
      rows: [
        { Source: 'TP53', Target: 'MDM2', Weight: 5 },
        { Source: 'TP53', Target: 'CDKN1A', Weight: 4 },
        { Source: 'TP53', Target: 'BAX', Weight: 4 },
        { Source: 'TP53', Target: 'ATM', Weight: 3 },
        { Source: 'ATM', Target: 'BRCA1', Weight: 4 },
        { Source: 'BRCA1', Target: 'RAD51', Weight: 5 },
        { Source: 'MDM2', Target: 'PTEN', Weight: 2 },
        { Source: 'PTEN', Target: 'AKT1', Weight: 5 },
        { Source: 'AKT1', Target: 'MTOR', Weight: 4 },
        { Source: 'EGFR', Target: 'AKT1', Weight: 3 },
        { Source: 'EGFR', Target: 'KRAS', Weight: 4 },
        { Source: 'KRAS', Target: 'BRAF', Weight: 4 }
      ]
    },
    heatdendro: {
      title: 'Clustered Gene Expression Matrix (Z-score)',
      columns: ['Gene', 'Ctrl_1', 'Ctrl_2', 'Drug_1', 'Drug_2', 'Drug_3'],
      rows: [
        { Gene: 'IL6', Ctrl_1: -1.2, Ctrl_2: -1.0, Drug_1: 1.1, Drug_2: 1.5, Drug_3: 1.8 },
        { Gene: 'TNF', Ctrl_1: -0.9, Ctrl_2: -1.1, Drug_1: 0.9, Drug_2: 1.3, Drug_3: 1.4 },
        { Gene: 'EGFR', Ctrl_1: 1.4, Ctrl_2: 1.2, Drug_1: -0.8, Drug_2: -1.2, Drug_3: -1.5 },
        { Gene: 'MYC', Ctrl_1: 1.1, Ctrl_2: 1.3, Drug_1: -0.6, Drug_2: -1.0, Drug_3: -1.2 },
        { Gene: 'TP53', Ctrl_1: -0.5, Ctrl_2: -0.4, Drug_1: 0.7, Drug_2: 1.0, Drug_3: 1.2 },
        { Gene: 'GAPDH', Ctrl_1: 0.1, Ctrl_2: -0.1, Drug_1: 0.0, Drug_2: 0.2, Drug_3: -0.1 }
      ]
    },
    sankey: {
      title: 'Clinical Trial Patient Flow',
      columns: ['Source', 'Target', 'Value'],
      rows: [
        { Source: 'Screened', Target: 'Enrolled', Value: 120 },
        { Source: 'Screened', Target: 'Excluded', Value: 30 },
        { Source: 'Enrolled', Target: 'Treatment', Value: 60 },
        { Source: 'Enrolled', Target: 'Placebo', Value: 60 },
        { Source: 'Treatment', Target: 'Recovered', Value: 46 },
        { Source: 'Treatment', Target: 'No Change', Value: 10 },
        { Source: 'Treatment', Target: 'Dropout', Value: 4 },
        { Source: 'Placebo', Target: 'Recovered', Value: 22 },
        { Source: 'Placebo', Target: 'No Change', Value: 32 },
        { Source: 'Placebo', Target: 'Dropout', Value: 6 }
      ]
    },
    phylo: {
      title: 'Sample Phylogenetic Tree (Newick)',
      columns: ['newick'],
      rows: [{ newick: '(((Human:0.08,Chimp:0.09):0.14,Gorilla:0.22):0.25,(Mouse:0.35,Rat:0.32):0.28):0.1;' }]
    },
    dimred: {
      title: 'PCA of Cellular Morphometry Features',
      columns: ['Sample', 'Group', 'Area', 'Perimeter', 'Eccentricity', 'Circularity'],
      rows: [
        { Sample: 'C1', Group: 'Healthy', Area: 120, Perimeter: 40, Eccentricity: 0.31, Circularity: 0.89 },
        { Sample: 'C2', Group: 'Healthy', Area: 128, Perimeter: 42, Eccentricity: 0.28, Circularity: 0.91 },
        { Sample: 'C3', Group: 'Healthy', Area: 115, Perimeter: 39, Eccentricity: 0.33, Circularity: 0.88 },
        { Sample: 'C4', Group: 'Healthy', Area: 132, Perimeter: 43, Eccentricity: 0.29, Circularity: 0.90 },
        { Sample: 'T1', Group: 'Treated', Area: 168, Perimeter: 56, Eccentricity: 0.62, Circularity: 0.68 },
        { Sample: 'T2', Group: 'Treated', Area: 175, Perimeter: 59, Eccentricity: 0.65, Circularity: 0.65 },
        { Sample: 'T3', Group: 'Treated', Area: 160, Perimeter: 54, Eccentricity: 0.59, Circularity: 0.70 },
        { Sample: 'T4', Group: 'Treated', Area: 182, Perimeter: 61, Eccentricity: 0.68, Circularity: 0.62 },
        { Sample: 'D1', Group: 'Stressed', Area: 92, Perimeter: 46, Eccentricity: 0.78, Circularity: 0.52 },
        { Sample: 'D2', Group: 'Stressed', Area: 88, Perimeter: 44, Eccentricity: 0.81, Circularity: 0.49 },
        { Sample: 'D3', Group: 'Stressed', Area: 95, Perimeter: 48, Eccentricity: 0.76, Circularity: 0.54 }
      ]
    },
    confusion: {
      title: 'Arrhythmia Classifier Confusion Matrix',
      columns: ['Actual_Class', 'Normal', 'AFib', 'PVC'],
      rows: [
        { Actual_Class: 'Normal', Normal: 94, AFib: 3, PVC: 3 },
        { Actual_Class: 'AFib', Normal: 4, AFib: 82, PVC: 4 },
        { Actual_Class: 'PVC', Normal: 2, AFib: 5, PVC: 73 }
      ]
    },
    wordcloud: {
      title: 'Biomedical Research Abstract Keywords',
      columns: ['Term', 'Count'],
      rows: [
        { Term: 'Biosensor', Count: 42 }, { Term: 'Hydrogel', Count: 36 }, { Term: 'ECG', Count: 34 },
        { Term: 'Biocompatible', Count: 30 }, { Term: 'Imaging', Count: 28 }, { Term: 'Neural', Count: 26 },
        { Term: 'Scaffold', Count: 24 }, { Term: 'Microfluidics', Count: 22 }, { Term: 'MRI', Count: 21 },
        { Term: 'Polymer', Count: 19 }, { Term: 'Wearable', Count: 18 }, { Term: 'Signal', Count: 17 },
        { Term: 'Cytotoxicity', Count: 16 }, { Term: 'Collagen', Count: 15 }, { Term: 'Diagnostics', Count: 14 },
        { Term: 'Prosthetics', Count: 12 }, { Term: 'Biomarker', Count: 11 }, { Term: 'Algorithm', Count: 10 }
      ]
    },
    gantt: {
      title: 'BME Senior Thesis Timeline',
      xLabel: 'Timeline', yLabel: 'Milestone',
      columns: ['Task', 'Start', 'End', 'Phase'],
      rows: [
        { Task: 'Literature Review', Start: '2026-09-01', End: '2026-09-25', Phase: 'Planning' },
        { Task: 'Dataset Acquisition', Start: '2026-09-20', End: '2026-10-15', Phase: 'Data' },
        { Task: 'Signal Preprocessing', Start: '2026-10-10', End: '2026-11-05', Phase: 'Engineering' },
        { Task: 'Model Training', Start: '2026-11-01', End: '2026-11-30', Phase: 'Engineering' },
        { Task: 'Validation Tests', Start: '2026-11-25', End: '2026-12-15', Phase: 'Validation' },
        { Task: 'Final Report & Slides', Start: '2026-12-10', End: '2026-12-30', Phase: 'Writing' }
      ]
    }
  };

  function getSample(chartId) {
    const s = SAMPLES[chartId] || SAMPLES.scatter;
    return {
      title: s.title || '',
      xLabel: s.xLabel || '',
      yLabel: s.yLabel || '',
      columns: s.columns.slice(),
      rows: s.rows.map(r => Object.assign({}, r))
    };
  }

  return { parseDelimited, parseJSON, parseFASTA, parseNewick, parseFile, detectColumnTypes, autoMap, toCSV, getSample };
})();
