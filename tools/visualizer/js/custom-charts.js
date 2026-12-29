/* Pure SVG Renderers for Bioinformatics & Network Charts */
window.SynapseViz = window.SynapseViz || {};

window.SynapseViz.CustomCharts = (() => {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function renderSequenceLogo(container, state) {
    const T = window.SynapseViz.THEMES;
    const c = T.getCanvas(state.canvasMode);
    const seqCol = state.dataset.columns.find(col => /seq/i.test(col)) || state.dataset.columns[state.dataset.columns.length - 1];
    const seqs = state.dataset.rows.map(r => String(r[seqCol] || '').trim().toUpperCase()).filter(s => s.length > 0);
    if (!seqs.length) {
      container.innerHTML = '<div class="empty-chart">No sequences found. Upload a FASTA file or add a "sequence" column.</div>';
      return { summaryHtml: '' };
    }

    const L = Math.min(Math.max(...seqs.map(s => s.length)), 40);
    const isProtein = seqs.some(s => /[EFILPQZ]/.test(s));
    const maxBits = isProtein ? Math.log2(20) : 2;
    const colors = {
      A: '#00C853', C: '#2979FF', G: '#FFB300', T: '#FF5252', U: '#FF5252',
      D: '#E53935', E: '#E53935', K: '#1E88E5', R: '#1E88E5', H: '#3949AB',
      F: '#43A047', Y: '#43A047', W: '#43A047', L: '#757575', I: '#757575', V: '#757575', M: '#757575', P: '#FB8C00'
    };

    const colW = Math.max(28, Math.min(54, Math.floor(720 / L)));
    const padL = 54, padR = 24, padT = state.title ? 54 : 28, padB = 46;
    const plotH = 280;
    const W = Math.max(padL + padR + L * colW, 420);
    const H = padT + plotH + padB;

    let bars = '';
    for (let pos = 0; pos < L; pos++) {
      const counts = {};
      let total = 0;
      for (const s of seqs) {
        const ch = s[pos];
        if (ch && ch !== '-') { counts[ch] = (counts[ch] || 0) + 1; total++; }
      }
      if (!total) continue;
      let entropy = 0;
      for (const ch in counts) {
        const p = counts[ch] / total;
        entropy -= p * Math.log2(p);
      }
      const infoContent = Math.max(0, maxBits - entropy);
      const stack = Object.keys(counts)
        .map(ch => ({ ch, h: (counts[ch] / total) * infoContent }))
        .sort((a, b) => a.h - b.h);

      let yCursor = padT + plotH;
      const cx = padL + pos * colW + colW / 2;
      for (const item of stack) {
        const pxH = (item.h / maxBits) * plotH;
        if (pxH < 2) continue;
        const scaleY = pxH / 26;
        const fill = colors[item.ch] || '#00D2EF';
        bars += `<g transform="translate(${cx},${yCursor}) scale(${(colW * 0.85) / 22}, ${scaleY})">
          <text text-anchor="middle" y="-2" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="32" fill="${fill}">${esc(item.ch)}</text>
        </g>`;
        yCursor -= pxH;
      }
      bars += `<text x="${cx}" y="${padT + plotH + 18}" text-anchor="middle" font-size="11" fill="${c.muted}" font-family="JetBrains Mono, monospace">${pos + 1}</text>`;
    }

    const titleSvg = state.title ? `<text x="${padL}" y="30" font-size="16" font-weight="600" fill="${c.text}" font-family="Inter, sans-serif">${esc(state.title)}</text>` : '';
    container.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="100%" style="background:${c.bg};max-height:520px;display:block;border-radius:6px;">
      ${titleSvg}
      <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" stroke="${c.axis}" stroke-width="1.2"/>
      <line x1="${padL}" y1="${padT + plotH}" x2="${padL + L * colW}" y2="${padT + plotH}" stroke="${c.axis}" stroke-width="1.2"/>
      <text x="${padL - 10}" y="${padT + 8}" text-anchor="end" font-size="11" fill="${c.muted}">${maxBits.toFixed(1)}</text>
      <text x="${padL - 10}" y="${padT + plotH / 2 + 4}" text-anchor="end" font-size="11" fill="${c.muted}">${(maxBits / 2).toFixed(1)}</text>
      <text x="${padL - 10}" y="${padT + plotH}" text-anchor="end" font-size="11" fill="${c.muted}">0.0</text>
      <text transform="translate(18,${padT + plotH / 2}) rotate(-90)" text-anchor="middle" font-size="12" fill="${c.text}">Bits</text>
      <text x="${padL + (L * colW) / 2}" y="${H - 10}" text-anchor="middle" font-size="12" fill="${c.text}">Position</text>
      ${bars}
    </svg>`;

    return { summaryHtml: `<span class="stat-pill">Sequences: <strong>${seqs.length}</strong></span><span class="stat-pill">Length: <strong>${L}</strong></span><span class="stat-pill">Alphabet: <strong>${isProtein ? 'Protein' : 'DNA / RNA'}</strong></span>` };
  }

  function parseNewick(str) {
    const s = str.trim().replace(/;$/, '');
    let i = 0;
    function readNode() {
      const node = { name: '', length: 0, children: [] };
      if (s[i] === '(') {
        i++;
        while (true) {
          node.children.push(readNode());
          if (s[i] === ',') { i++; continue; }
          if (s[i] === ')') { i++; break; }
          break;
        }
      }
      let name = '';
      while (i < s.length && !'(),:;'.includes(s[i])) name += s[i++];
      node.name = name.trim();
      if (s[i] === ':') {
        i++;
        let len = '';
        while (i < s.length && !'(),;'.includes(s[i])) len += s[i++];
        node.length = parseFloat(len) || 0;
      }
      return node;
    }
    return readNode();
  }

  function renderPhyloTree(container, state) {
    const T = window.SynapseViz.THEMES;
    const c = T.getCanvas(state.canvasMode);
    const pal = T.getPalette(state.palette);
    const raw = (state.dataset.rows[0] && (state.dataset.rows[0].newick || Object.values(state.dataset.rows[0])[0])) || '';
    if (!raw || !raw.includes('(')) {
      container.innerHTML = '<div class="empty-chart">Invalid Newick string. Example: ((Human:0.1,Chimp:0.1):0.2,Mouse:0.3);</div>';
      return { summaryHtml: '' };
    }

    const root = parseNewick(String(raw));
    const leaves = [];
    function collect(n, depth) {
      n.depth = depth + (n.length || (n.children.length ? 0.1 : 0.1));
      if (!n.children.length) leaves.push(n);
      else n.children.forEach(ch => collect(ch, n.depth));
    }
    collect(root, 0);
    const maxDepth = Math.max(...leaves.map(l => l.depth), 0.1);
    leaves.forEach((l, idx) => { l.yIdx = idx; });
    function assignY(n) {
      if (n.children.length) {
        n.children.forEach(assignY);
        n.yIdx = n.children.reduce((s, ch) => s + ch.yIdx, 0) / n.children.length;
      }
    }
    assignY(root);

    const W = 780, padL = 40, padR = 160, padT = state.title ? 60 : 34, padB = 34;
    const H = Math.max(360, padT + padB + leaves.length * 46);
    const xScale = d => padL + (d / maxDepth) * (W - padL - padR);
    const yScale = idx => padT + (leaves.length === 1 ? (H - padT - padB) / 2 : (idx / (leaves.length - 1)) * (H - padT - padB));

    let lines = '', labels = '';
    function draw(n) {
      const x = xScale(n.depth), y = yScale(n.yIdx);
      if (n.children.length) {
        const ys = n.children.map(ch => yScale(ch.yIdx));
        lines += `<line x1="${x}" y1="${Math.min(...ys)}" x2="${x}" y2="${Math.max(...ys)}" stroke="${pal[0]}" stroke-width="2"/>`;
        n.children.forEach(ch => {
          const cx = xScale(ch.depth), cy = yScale(ch.yIdx);
          lines += `<line x1="${x}" y1="${cy}" x2="${cx}" y2="${cy}" stroke="${pal[0]}" stroke-width="2"/>`;
          draw(ch);
        });
      } else {
        lines += `<circle cx="${x}" cy="${y}" r="4.5" fill="${pal[1] || pal[0]}"/>`;
        labels += `<text x="${x + 12}" y="${y + 4}" font-size="13" fill="${c.text}" font-family="Inter, sans-serif">${esc(n.name || 'Taxon')}</text>`;
      }
    }
    draw(root);

    const titleSvg = state.title ? `<text x="${padL}" y="30" font-size="16" font-weight="600" fill="${c.text}" font-family="Inter, sans-serif">${esc(state.title)}</text>` : '';
    container.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="100%" style="background:${c.bg};max-height:520px;display:block;border-radius:6px;">
      ${titleSvg}${lines}${labels}
    </svg>`;

    return { summaryHtml: `<span class="stat-pill">Taxa: <strong>${leaves.length}</strong></span><span class="stat-pill">Max depth: <strong>${maxDepth.toFixed(3)}</strong></span>` };
  }

  function renderNetwork(container, state) {
    const T = window.SynapseViz.THEMES;
    const c = T.getCanvas(state.canvasMode);
    const pal = T.getPalette(state.palette);
    const srcCol = state.map.x || state.dataset.columns[0];
    const tgtCol = state.map.color || state.dataset.columns[1];
    const wCol = state.map.y || state.dataset.columns[2];

    const nodeMap = new Map();
    const links = [];
    state.dataset.rows.forEach(r => {
      const s = String(r[srcCol] || '').trim();
      const t = String(r[tgtCol] || '').trim();
      if (!s || !t) return;
      if (!nodeMap.has(s)) nodeMap.set(s, { id: s, degree: 0 });
      if (!nodeMap.has(t)) nodeMap.set(t, { id: t, degree: 0 });
      nodeMap.get(s).degree++;
      nodeMap.get(t).degree++;
      links.push({ source: nodeMap.get(s), target: nodeMap.get(t), weight: Number(r[wCol]) || 1 });
    });

    const nodes = Array.from(nodeMap.values());
    if (!nodes.length) {
      container.innerHTML = '<div class="empty-chart">Map Source and Target columns to render a network.</div>';
      return { summaryHtml: '' };
    }

    const W = 760, H = 480;
    nodes.forEach((n, idx) => {
      const angle = (idx / nodes.length) * Math.PI * 2;
      n.x = W / 2 + Math.cos(angle) * 140;
      n.y = H / 2 + Math.sin(angle) * 120;
      n.vx = 0; n.vy = 0;
    });

    // Simple deterministic force simulation
    for (let iter = 0; iter < 160; iter++) {
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const dx = nodes[j].x - nodes[i].x, dy = nodes[j].y - nodes[i].y;
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;
          const rep = 4200 / (dist * dist);
          nodes[i].vx -= (dx / dist) * rep;
          nodes[i].vy -= (dy / dist) * rep;
          nodes[j].vx += (dx / dist) * rep;
          nodes[j].vy += (dy / dist) * rep;
        }
      }
      for (const l of links) {
        const dx = l.target.x - l.source.x, dy = l.target.y - l.source.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const pull = (dist - 95) * 0.045;
        l.source.vx += (dx / dist) * pull;
        l.source.vy += (dy / dist) * pull;
        l.target.vx -= (dx / dist) * pull;
        l.target.vy -= (dy / dist) * pull;
      }
      for (const n of nodes) {
        n.vx += (W / 2 - n.x) * 0.015;
        n.vy += (H / 2 - n.y) * 0.015;
        n.vx *= 0.82; n.vy *= 0.82;
        n.x = Math.max(48, Math.min(W - 48, n.x + n.vx));
        n.y = Math.max(58, Math.min(H - 36, n.y + n.vy));
      }
    }

    const linkSvg = links.map(l =>
      `<line x1="${l.source.x.toFixed(1)}" y1="${l.source.y.toFixed(1)}" x2="${l.target.x.toFixed(1)}" y2="${l.target.y.toFixed(1)}" stroke="${c.axis}" stroke-opacity="0.7" stroke-width="${Math.min(5, Math.max(1.2, l.weight * 0.6))}"/>`
    ).join('');

    const nodeSvg = nodes.map((n, i) => {
      const r = 10 + Math.min(12, n.degree * 2.5);
      const col = pal[i % pal.length];
      return `<g>
        <circle cx="${n.x.toFixed(1)}" cy="${n.y.toFixed(1)}" r="${r}" fill="${col}" fill-opacity="0.9" stroke="${c.bg}" stroke-width="2">
          <title>${esc(n.id)} (degree: ${n.degree})</title>
        </circle>
        <text x="${n.x.toFixed(1)}" y="${(n.y - r - 5).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="600" fill="${c.text}" font-family="Inter, sans-serif">${esc(n.id)}</text>
      </g>`;
    }).join('');

    const titleSvg = state.title ? `<text x="24" y="30" font-size="16" font-weight="600" fill="${c.text}" font-family="Inter, sans-serif">${esc(state.title)}</text>` : '';
    container.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="100%" style="background:${c.bg};max-height:520px;display:block;border-radius:6px;">
      ${titleSvg}${linkSvg}${nodeSvg}
    </svg>`;

    return { summaryHtml: `<span class="stat-pill">Nodes: <strong>${nodes.length}</strong></span><span class="stat-pill">Edges: <strong>${links.length}</strong></span>` };
  }

  function renderWordCloud(container, state) {
    const T = window.SynapseViz.THEMES;
    const c = T.getCanvas(state.canvasMode);
    const pal = T.getPalette(state.palette);
    const termCol = state.map.x || state.dataset.columns[0];
    const cntCol = state.map.y || state.dataset.columns[1];

    const items = state.dataset.rows
      .map(r => ({ word: String(r[termCol] || '').trim(), count: Math.max(1, Number(r[cntCol]) || 1) }))
      .filter(i => i.word)
      .sort((a, b) => b.count - a.count)
      .slice(0, 45);

    if (!items.length) {
      container.innerHTML = '<div class="empty-chart">Add Term and Count columns to render a word cloud.</div>';
      return { summaryHtml: '' };
    }

    const maxC = items[0].count, minC = items[items.length - 1].count;
    const W = 760, H = 440;
    const placed = [];
    const collides = box => placed.some(p => !(box.x + box.w < p.x || box.x > p.x + p.w || box.y + box.h < p.y || box.y > p.y + p.h));

    let texts = '';
    items.forEach((it, idx) => {
      const ratio = maxC === minC ? 1 : (it.count - minC) / (maxC - minC);
      const size = Math.round(14 + ratio * 38);
      const estW = it.word.length * size * 0.58 + 10;
      const estH = size * 1.15;
      let fx = W / 2, fy = H / 2, ok = false;
      for (let t = 0; t < 360; t += 0.25) {
        const rx = Math.cos(t) * t * 3.2;
        const ry = Math.sin(t) * t * 2.1;
        const box = { x: W / 2 + rx - estW / 2, y: H / 2 + ry - estH / 2, w: estW, h: estH };
        if (box.x > 16 && box.y > 46 && box.x + box.w < W - 16 && box.y + box.h < H - 16 && !collides(box)) {
          placed.push(box);
          fx = box.x + estW / 2;
          fy = box.y + estH * 0.78;
          ok = true;
          break;
        }
      }
      if (ok) {
        texts += `<text x="${fx.toFixed(1)}" y="${fy.toFixed(1)}" text-anchor="middle" font-size="${size}" font-weight="${ratio > 0.5 ? 700 : 500}" fill="${pal[idx % pal.length]}" font-family="Inter, sans-serif"><title>${esc(it.word)}: ${it.count}</title>${esc(it.word)}</text>`;
      }
    });

    const titleSvg = state.title ? `<text x="24" y="30" font-size="16" font-weight="600" fill="${c.text}" font-family="Inter, sans-serif">${esc(state.title)}</text>` : '';
    container.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="100%" style="background:${c.bg};max-height:520px;display:block;border-radius:6px;">
      ${titleSvg}${texts}
    </svg>`;

    return { summaryHtml: `<span class="stat-pill">Terms: <strong>${items.length}</strong></span><span class="stat-pill">Top: <strong>${esc(items[0].word)} (${items[0].count})</strong></span>` };
  }

  return { renderSequenceLogo, renderPhyloTree, renderNetwork, renderWordCloud };
})();
