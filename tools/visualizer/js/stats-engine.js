/* Statistical & Computational Engine for Synapse Data Visualizer */
window.SynapseViz = window.SynapseViz || {};

window.SynapseViz.Stats = (() => {
  const numOnly = arr => arr.map(Number).filter(v => Number.isFinite(v));

  function mean(arr) {
    const a = numOnly(arr);
    return a.length ? a.reduce((s, v) => s + v, 0) / a.length : NaN;
  }

  function std(arr, sample = true) {
    const a = numOnly(arr);
    if (a.length < 2) return 0;
    const m = mean(a);
    const v = a.reduce((s, x) => s + (x - m) ** 2, 0) / (sample ? a.length - 1 : a.length);
    return Math.sqrt(v);
  }

  function sem(arr) {
    const a = numOnly(arr);
    return a.length > 1 ? std(a) / Math.sqrt(a.length) : 0;
  }

  function median(arr) {
    const a = numOnly(arr).sort((x, y) => x - y);
    if (!a.length) return NaN;
    const mid = Math.floor(a.length / 2);
    return a.length % 2 ? a[mid] : (a[mid - 1] + a[mid]) / 2;
  }

  function linearRegression(xs, ys) {
    const pairs = [];
    for (let i = 0; i < Math.min(xs.length, ys.length); i++) {
      const x = Number(xs[i]), y = Number(ys[i]);
      if (Number.isFinite(x) && Number.isFinite(y)) pairs.push([x, y]);
    }
    const n = pairs.length;
    if (n < 2) return null;
    const mx = mean(pairs.map(p => p[0]));
    const my = mean(pairs.map(p => p[1]));
    let num = 0, den = 0;
    for (const [x, y] of pairs) {
      num += (x - mx) * (y - my);
      den += (x - mx) ** 2;
    }
    if (den === 0) return null;
    const slope = num / den;
    const intercept = my - slope * mx;
    let ssRes = 0, ssTot = 0;
    for (const [x, y] of pairs) {
      const pred = slope * x + intercept;
      ssRes += (y - pred) ** 2;
      ssTot += (y - my) ** 2;
    }
    const r2 = ssTot === 0 ? 1 : 1 - ssRes / ssTot;
    const minX = Math.min(...pairs.map(p => p[0]));
    const maxX = Math.max(...pairs.map(p => p[0]));
    const sign = intercept >= 0 ? '+' : '−';
    return {
      slope,
      intercept,
      r2,
      eq: `y = ${slope.toFixed(3)}x ${sign} ${Math.abs(intercept).toFixed(3)}  (R² = ${r2.toFixed(4)})`,
      lineX: [minX, maxX],
      lineY: [slope * minX + intercept, slope * maxX + intercept]
    };
  }

  // Gaussian KDE using Silverman's rule of thumb
  function kde(values, points = 80) {
    const a = numOnly(values);
    if (a.length < 2) return { x: [], y: [] };
    const n = a.length;
    const s = std(a) || 1;
    const h = Math.max(1.06 * s * Math.pow(n, -0.2), 1e-6);
    const minV = Math.min(...a) - h * 2.5;
    const maxV = Math.max(...a) + h * 2.5;
    const step = (maxV - minV) / (points - 1);
    const x = [], y = [];
    const coef = 1 / (n * h * Math.sqrt(2 * Math.PI));
    for (let i = 0; i < points; i++) {
      const xi = minV + i * step;
      let sum = 0;
      for (let j = 0; j < n; j++) {
        const u = (xi - a[j]) / h;
        sum += Math.exp(-0.5 * u * u);
      }
      x.push(xi);
      y.push(coef * sum);
    }
    return { x, y };
  }

  // Beasley-Springer-Moro inverse normal CDF approximation
  function normInv(p) {
    if (p <= 0) return -4;
    if (p >= 1) return 4;
    const a = [-3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02, 1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239e+00];
    const b = [-5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02, 6.680131188771972e+01, -1.328068155288572e+01];
    const c = [-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00, -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00];
    const d = [7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00, 3.754408661907416e+00];
    const plow = 0.02425, phigh = 1 - plow;
    let q, r;
    if (p < plow) {
      q = Math.sqrt(-2 * Math.log(p));
      return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
        ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
    }
    if (p <= phigh) {
      q = p - 0.5;
      r = q * q;
      return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q /
        (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
    }
    q = Math.sqrt(-2 * Math.log(1 - p));
    return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }

  // Kaplan-Meier survival curve for a single group
  function kaplanMeier(records) {
    // records: [{ time, event (1=event, 0=censored) }]
    const clean = records
      .map(r => ({ time: Number(r.time), event: Number(r.event) ? 1 : 0 }))
      .filter(r => Number.isFinite(r.time))
      .sort((a, b) => a.time - b.time);

    const times = [0], survival = [1];
    const censorX = [], censorY = [];
    let atRisk = clean.length;
    let s = 1;
    let i = 0;

    while (i < clean.length) {
      const t = clean[i].time;
      let events = 0, censored = 0;
      while (i < clean.length && clean[i].time === t) {
        if (clean[i].event === 1) events++; else censored++;
        i++;
      }
      if (events > 0) {
        s *= (1 - events / atRisk);
        times.push(t);
        survival.push(s);
      }
      if (censored > 0) {
        censorX.push(t);
        censorY.push(s);
      }
      atRisk -= (events + censored);
    }

    return { times, survival, censorX, censorY, n: clean.length };
  }

  // Error function approximation for p-values
  function erfc(x) {
    const z = Math.abs(x);
    const t = 1 / (1 + 0.5 * z);
    const r = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 +
      t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 +
      t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
    return x >= 0 ? r : 2 - r;
  }

  // 2-group Log-Rank test
  function logRank2Group(g1, g2) {
    const allTimes = Array.from(new Set(g1.concat(g2).filter(r => r.event === 1).map(r => r.time))).sort((a, b) => a - b);
    let O1 = 0, E1 = 0, V1 = 0;
    for (const t of allTimes) {
      const n1 = g1.filter(r => r.time >= t).length;
      const n2 = g2.filter(r => r.time >= t).length;
      const d1 = g1.filter(r => r.time === t && r.event === 1).length;
      const d2 = g2.filter(r => r.time === t && r.event === 1).length;
      const n = n1 + n2, d = d1 + d2;
      if (n <= 1) continue;
      O1 += d1;
      E1 += (n1 * d) / n;
      V1 += (n1 * n2 * d * (n - d)) / (n * n * (n - 1));
    }
    if (V1 <= 0) return { chi2: 0, p: 1 };
    const chi2 = ((O1 - E1) ** 2) / V1;
    const p = erfc(Math.sqrt(chi2 / 2));
    return { chi2, p };
  }

  // Average-linkage hierarchical clustering returning leaf order
  function clusterOrder(matrix) {
    const n = matrix.length;
    if (n <= 2) return matrix.map((_, i) => i);

    const dist = (a, b) => {
      let s = 0;
      for (let i = 0; i < a.length; i++) {
        const d = (a[i] || 0) - (b[i] || 0);
        s += d * d;
      }
      return Math.sqrt(s);
    };

    const clusters = matrix.map((_, i) => ({ indices: [i], vec: matrix[i] }));
    while (clusters.length > 1) {
      let bestI = 0, bestJ = 1, bestD = Infinity;
      for (let i = 0; i < clusters.length; i++) {
        for (let j = i + 1; j < clusters.length; j++) {
          const d = dist(clusters[i].vec, clusters[j].vec);
          if (d < bestD) { bestD = d; bestI = i; bestJ = j; }
        }
      }
      const cA = clusters[bestI], cB = clusters[bestJ];
      const lenA = cA.indices.length, lenB = cB.indices.length;
      const mergedVec = cA.vec.map((v, k) => (v * lenA + cB.vec[k] * lenB) / (lenA + lenB));
      clusters[bestI] = { indices: cA.indices.concat(cB.indices), vec: mergedVec };
      clusters.splice(bestJ, 1);
    }
    return clusters[0].indices;
  }

  // Jacobi eigendecomposition for small symmetric matrices (PCA)
  function jacobiEigen(A, maxIter = 80) {
    const n = A.length;
    const M = A.map(row => row.slice());
    const V = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));

    for (let iter = 0; iter < maxIter; iter++) {
      let p = 0, q = 1, maxOff = 0;
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          if (Math.abs(M[i][j]) > maxOff) {
            maxOff = Math.abs(M[i][j]);
            p = i; q = j;
          }
        }
      }
      if (maxOff < 1e-10) break;
      const theta = 0.5 * Math.atan2(2 * M[p][q], M[q][q] - M[p][p]);
      const c = Math.cos(theta), s = Math.sin(theta);
      for (let i = 0; i < n; i++) {
        if (i !== p && i !== q) {
          const mip = M[i][p], miq = M[i][q];
          M[i][p] = M[p][i] = c * mip - s * miq;
          M[i][q] = M[q][i] = s * mip + c * miq;
        }
      }
      const mpp = M[p][p], mqq = M[q][q], mpq = M[p][q];
      M[p][p] = c * c * mpp - 2 * s * c * mpq + s * s * mqq;
      M[q][q] = s * s * mpp + 2 * s * c * mpq + c * c * mqq;
      M[p][q] = M[q][p] = 0;
      for (let i = 0; i < n; i++) {
        const vip = V[i][p], viq = V[i][q];
        V[i][p] = c * vip - s * viq;
        V[i][q] = s * vip + c * viq;
      }
    }

    const eigen = Array.from({ length: n }, (_, i) => ({
      val: Math.max(0, M[i][i]),
      vec: V.map(row => row[i])
    })).sort((a, b) => b.val - a.val);

    return eigen;
  }

  function computePCA(rows, cols, standardize = true) {
    const p = cols.length;
    const raw = rows.map(r => cols.map(c => Number(r[c])));
    const validMask = raw.map(vec => vec.every(Number.isFinite));
    const X = raw.filter((_, i) => validMask[i]);
    const n = X.length;
    if (n < 2 || p < 2) return null;

    const means = Array.from({ length: p }, (_, j) => mean(X.map(r => r[j])));
    const stds = Array.from({ length: p }, (_, j) => standardize ? (std(X.map(r => r[j])) || 1) : 1);
    const Z = X.map(r => r.map((v, j) => (v - means[j]) / stds[j]));

    // Covariance matrix (p x p)
    const cov = Array.from({ length: p }, () => Array(p).fill(0));
    for (let i = 0; i < p; i++) {
      for (let j = i; j < p; j++) {
        let s = 0;
        for (let k = 0; k < n; k++) s += Z[k][i] * Z[k][j];
        cov[i][j] = cov[j][i] = s / (n - 1);
      }
    }

    const eigen = jacobiEigen(cov);
    const totalVar = eigen.reduce((s, e) => s + e.val, 0) || 1;
    const scores = Z.map(row => eigen.slice(0, Math.min(3, p)).map(e => row.reduce((s, v, j) => s + v * e.vec[j], 0)));
    const variance = eigen.slice(0, Math.min(3, p)).map(e => (e.val / totalVar) * 100);
    return { scores, variance, validMask };
  }

  function fitRegression(xs, ys, type = 'linear') {
    const pairs = [];
    for (let i = 0; i < Math.min(xs.length, ys.length); i++) {
      const x = Number(xs[i]), y = Number(ys[i]);
      if (Number.isFinite(x) && Number.isFinite(y)) pairs.push([x, y]);
    }
    if (pairs.length < 2 || type === 'none') return null;

    const minX = Math.min(...pairs.map(p => p[0]));
    const maxX = Math.max(...pairs.map(p => p[0]));
    const evalStats = (fn, eq) => {
      const my = mean(pairs.map(p => p[1]));
      let ssRes = 0, ssTot = 0;
      for (const [x, y] of pairs) {
        const pred = fn(x);
        if (!Number.isFinite(pred)) return null;
        ssRes += (y - pred) ** 2;
        ssTot += (y - my) ** 2;
      }
      const r2 = ssTot === 0 ? 1 : 1 - ssRes / ssTot;
      const rmse = Math.sqrt(ssRes / pairs.length);
      const steps = 60;
      const lineX = [], lineY = [];
      for (let i = 0; i <= steps; i++) {
        const xi = minX + ((maxX - minX) * i) / steps;
        const yi = fn(xi);
        if (Number.isFinite(yi)) { lineX.push(xi); lineY.push(yi); }
      }
      return { type, r2, rmse, eq, lineX, lineY };
    };

    if (type === 'linear') {
      const reg = linearRegression(xs, ys);
      if (!reg) return null;
      return evalStats(x => reg.slope * x + reg.intercept, `y = ${reg.slope.toFixed(3)}x ${reg.intercept >= 0 ? '+' : '−'} ${Math.abs(reg.intercept).toFixed(3)}`);
    }

    if (type === 'poly2' || type === 'poly3') {
      const deg = type === 'poly2' ? 2 : 3;
      if (pairs.length <= deg) return null;
      const m = deg + 1;
      const A = Array.from({ length: m }, () => Array(m).fill(0));
      const b = Array(m).fill(0);
      for (const [x, y] of pairs) {
        for (let r = 0; r < m; r++) {
          b[r] += y * Math.pow(x, r);
          for (let c = 0; c < m; c++) A[r][c] += Math.pow(x, r + c);
        }
      }
      const coef = solveLinearSystem(A, b);
      if (!coef) return null;
      const fn = x => coef.reduce((s, c, p) => s + c * Math.pow(x, p), 0);
      const fmt = (c, p) => {
        const sgn = c >= 0 ? '+' : '−';
        const val = Math.abs(c).toFixed(3);
        return p === 0 ? `${sgn} ${val}` : p === 1 ? `${sgn} ${val}x` : `${sgn} ${val}x^${p}`;
      };
      const eqParts = coef.map((c, p) => fmt(c, p)).reverse();
      return evalStats(fn, `y = ${eqParts.join(' ').replace(/^\+\s*/, '')}`);
    }

    if (type === 'exp') {
      const pos = pairs.filter(p => p[1] > 0);
      if (pos.length < 2) return null;
      const lin = linearRegression(pos.map(p => p[0]), pos.map(p => Math.log(p[1])));
      if (!lin) return null;
      const a = Math.exp(lin.intercept), b = lin.slope;
      return evalStats(x => a * Math.exp(b * x), `y = ${a.toFixed(3)}·e^(${b.toFixed(3)}x)`);
    }

    if (type === 'log') {
      const pos = pairs.filter(p => p[0] > 0);
      if (pos.length < 2) return null;
      const lin = linearRegression(pos.map(p => Math.log(p[0])), pos.map(p => p[1]));
      if (!lin) return null;
      const a = lin.slope, b = lin.intercept;
      return evalStats(x => x > 0 ? a * Math.log(x) + b : NaN, `y = ${a.toFixed(3)}·ln(x) ${b >= 0 ? '+' : '−'} ${Math.abs(b).toFixed(3)}`);
    }

    if (type === 'power') {
      const pos = pairs.filter(p => p[0] > 0 && p[1] > 0);
      if (pos.length < 2) return null;
      const lin = linearRegression(pos.map(p => Math.log(p[0])), pos.map(p => Math.log(p[1])));
      if (!lin) return null;
      const a = Math.exp(lin.intercept), b = lin.slope;
      return evalStats(x => x > 0 ? a * Math.pow(x, b) : NaN, `y = ${a.toFixed(3)}·x^(${b.toFixed(3)})`);
    }

    return null;
  }

  function solveLinearSystem(A, b) {
    const n = b.length;
    const M = A.map((row, i) => row.concat([b[i]]));
    for (let i = 0; i < n; i++) {
      let maxRow = i;
      for (let k = i + 1; k < n; k++) {
        if (Math.abs(M[k][i]) > Math.abs(M[maxRow][i])) maxRow = k;
      }
      [M[i], M[maxRow]] = [M[maxRow], M[i]];
      if (Math.abs(M[i][i]) < 1e-12) return null;
      const piv = M[i][i];
      for (let j = i; j <= n; j++) M[i][j] /= piv;
      for (let k = 0; k < n; k++) {
        if (k === i) continue;
        const factor = M[k][i];
        for (let j = i; j <= n; j++) M[k][j] -= factor * M[i][j];
      }
    }
    return M.map(row => row[n]);
  }

  function errorValue(values, mode = 'none') {
    const a = numOnly(values);
    if (a.length < 2 || mode === 'none') return 0;
    if (mode === 'sd') return std(a);
    if (mode === 'sem') return sem(a);
    if (mode === 'ci95') return 1.96 * sem(a);
    return 0;
  }

  function findExtrema(xs, ys) {
    let maxPt = null, minPt = null;
    for (let i = 0; i < Math.min(xs.length, ys.length); i++) {
      const y = Number(ys[i]);
      if (!Number.isFinite(y)) continue;
      const x = xs[i];
      if (!maxPt || y > maxPt.y) maxPt = { x, y, i };
      if (!minPt || y < minPt.y) minPt = { x, y, i };
    }
    return { maxPt, minPt };
  }

  function computeAUC(xs, ys) {
    const pairs = [];
    for (let i = 0; i < Math.min(xs.length, ys.length); i++) {
      const x = Number(xs[i]), y = Number(ys[i]);
      if (Number.isFinite(x) && Number.isFinite(y)) pairs.push({ x, y });
    }
    if (pairs.length < 2) return null;
    pairs.sort((a, b) => a.x - b.x);
    let area = 0;
    for (let i = 1; i < pairs.length; i++) {
      area += 0.5 * (pairs[i].y + pairs[i - 1].y) * (pairs[i].x - pairs[i - 1].x);
    }
    return { area, x: pairs.map(p => p.x), y: pairs.map(p => p.y) };
  }

  // Safe allowlisted math formula evaluator for computed columns
  function evalFormula(expr, row, map = {}) {
    let s = String(expr || '').trim();
    if (!s) return NaN;
    // Replace ^ with ** for exponentiation
    s = s.replace(/\^/g, '**');
    // Build variable map: X, Y, plus exact column names (longest first)
    const vars = {};
    Object.keys(row || {}).forEach(col => {
      const v = Number(row[col]);
      if (Number.isFinite(v)) vars[col] = v;
    });
    if (map.x && Number.isFinite(Number(row[map.x]))) vars.X = Number(row[map.x]);
    if (map.y && Number.isFinite(Number(row[map.y]))) vars.Y = Number(row[map.y]);

    // Substitute variables safely using regex word boundaries
    const sortedKeys = Object.keys(vars).sort((a, b) => b.length - a.length);
    for (const k of sortedKeys) {
      const escaped = k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      s = s.replace(new RegExp(`\\b${escaped}\\b`, 'g'), `(${vars[k]})`);
    }
    // Lowercase case-insensitive math alias X/Y already handled
    s = s.replace(/\bln\s*\(/gi, 'Math.log(')
         .replace(/\blog10\s*\(/gi, 'Math.log10(')
         .replace(/\blog\s*\(/gi, 'Math.log10(')
         .replace(/\bsqrt\s*\(/gi, 'Math.sqrt(')
         .replace(/\babs\s*\(/gi, 'Math.abs(')
         .replace(/\bsin\s*\(/gi, 'Math.sin(')
         .replace(/\bcos\s*\(/gi, 'Math.cos(')
         .replace(/\btan\s*\(/gi, 'Math.tan(')
         .replace(/\bexp\s*\(/gi, 'Math.exp(')
         .replace(/\bpow\s*\(/gi, 'Math.pow(')
         .replace(/\bround\s*\(/gi, 'Math.round(')
         .replace(/\bpi\b/gi, '(Math.PI)')
         .replace(/\be\b/g, '(Math.E)');

    // Reject anything outside safe numeric/Math tokens
    const stripped = s.replace(/Math\.(log|log10|sqrt|abs|sin|cos|tan|exp|pow|round|PI|E)/g, '');
    if (/[^0-9+\-*/().,\s]/.test(stripped)) return NaN;

    try {
      // eslint-disable-next-line no-new-func
      const val = Function(`"use strict"; return (${s});`)();
      return Number.isFinite(val) ? Number(val.toFixed(6)) : NaN;
    } catch (_) {
      return NaN;
    }
  }

  return { mean, std, sem, median, linearRegression, fitRegression, errorValue, findExtrema, computeAUC, evalFormula, kde, normInv, kaplanMeier, logRank2Group, clusterOrder, computePCA };
})();
