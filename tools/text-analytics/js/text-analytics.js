/* Synapse Text Analytics Controller */
(() => {
  const A = window.SynapseText.Analyzer;
  const DRAFT_KEY = 'synapse-text-draft';
  const TERMS_KEY = 'synapse-text-terms';
  const TARGET_KEY = 'synapse-text-target';

  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const undoStack = [];
  let timer = null;
  let lastStats = null;
  let lastKeywords = [];

  function flash(msg, isError = false) {
    const el = $('#textStatus');
    if (!el) return;
    if (!msg) { el.classList.add('hidden'); return; }
    el.textContent = msg;
    el.className = isError ? 'status-banner error' : 'status-banner';
    clearTimeout(flash._t);
    flash._t = setTimeout(() => el.classList.add('hidden'), 2600);
  }

  function pushUndo() {
    const val = $('#textInput').value;
    if (!undoStack.length || undoStack[undoStack.length - 1] !== val) {
      undoStack.push(val);
      if (undoStack.length > 25) undoStack.shift();
    }
    $('#undoBtn').disabled = undoStack.length === 0;
  }

  function saveDraft() {
    try {
      localStorage.setItem(DRAFT_KEY, $('#textInput').value);
      localStorage.setItem(TERMS_KEY, $('#coverageTerms').value);
      localStorage.setItem(TARGET_KEY, $('#wordTargetInput').value);
    } catch (_) {}
  }

  function updateTargetBar(wordCount) {
    const target = Math.max(0, parseInt($('#wordTargetInput').value, 10) || 0);
    const barWrap = $('#targetBarWrap');
    if (!target) {
      barWrap.classList.add('hidden');
      return;
    }
    barWrap.classList.remove('hidden');
    const pct = Math.min(100, (wordCount / target) * 100);
    const fill = $('#targetBarFill');
    fill.style.width = `${pct.toFixed(1)}%`;
    fill.classList.toggle('warn', wordCount > target * 0.9 && wordCount <= target);
    fill.classList.toggle('over', wordCount > target);
    const diff = target - wordCount;
    $('#targetBarLabel').textContent = diff >= 0
      ? `${wordCount} / ${target} words (${diff} left)`
      : `${wordCount} / ${target} words (${Math.abs(diff)} over limit)`;
  }

  function renderKeywords(text) {
    const hideStop = $('#hideStopwords').checked;
    const kws = A.getKeywords(text, hideStop, 14);
    lastKeywords = kws;
    const kBox = $('#keywordList');
    if (!kws.length) {
      kBox.innerHTML = '<p class="empty-msg">Start typing to see top repeated words.</p>';
    } else {
      const maxC = kws[0].count;
      kBox.innerHTML = kws.map(k => `
        <div class="kw-row">
          <span class="kw-term">${esc(k.term)}</span>
          <div class="kw-bar-wrap"><div class="kw-bar" style="width:${((k.count / maxC) * 100).toFixed(1)}%"></div></div>
          <span class="kw-count tabular">${k.count} (${k.pct.toFixed(1)}%)</span>
        </div>
      `).join('');
    }

    const bigrams = A.getBigrams(text, hideStop, 8);
    const bBox = $('#bigramList');
    bBox.innerHTML = bigrams.length
      ? bigrams.map(b => `<span class="badge tabular">${esc(b.term)} · ${b.count}×</span>`).join('')
      : '<span class="muted-text">Repeated 2-word phrases will appear here.</span>';
  }

  function renderCoverage(text) {
    const res = A.checkCoverage(text, $('#coverageTerms').value);
    const badge = $('#coverageBadge');
    const out = $('#coverageResults');
    if (!res.total) {
      badge.textContent = '0 terms';
      badge.className = 'badge tabular';
      out.innerHTML = '<p class="empty-msg">Paste rubric or abstract keywords above (comma or line separated) to check coverage.</p>';
      return;
    }
    badge.textContent = `${res.covered}/${res.total} covered (${res.pct}%)`;
    badge.className = res.pct === 100 ? 'badge badge-live tabular' : (res.pct >= 50 ? 'badge badge-amber tabular' : 'badge tabular');
    out.innerHTML = res.terms.map(t => `
      <span class="cov-pill ${t.found ? 'found' : 'missing'} tabular">
        ${t.found ? '✓' : '✗'} ${esc(t.term)}${t.found ? ` · ${t.count}× (${t.density.toFixed(1)}%)` : ''}
      </span>
    `).join('');
  }

  function renderQuality(stats) {
    $('#readabilityGrade').textContent = stats.wordCount && stats.sentenceCount ? stats.fkGrade.toFixed(1) : '—';
    $('#readingEaseVal').textContent = stats.wordCount && stats.sentenceCount ? stats.readingEase.toFixed(0) : '—';
    $('#avgSentVal').textContent = stats.sentenceCount ? `${stats.avgSentenceLen.toFixed(1)} w` : '—';
    $('#longSentCount').textContent = String(stats.longSentenceCount);
    $('#passiveCount').textContent = String(stats.passiveCount);

    const longBox = $('#longSentencesList');
    longBox.innerHTML = stats.longSentences.length
      ? stats.longSentences.map(s => `<div class="flag-item">${esc(s.slice(0, 140))}${s.length > 140 ? '…' : ''}</div>`).join('')
      : '<p class="muted-text">No overly long sentences (&gt; 30 words) detected.</p>';

    const passBox = $('#passiveSamplesList');
    passBox.innerHTML = stats.passiveSamples.length
      ? stats.passiveSamples.map(p => `<span class="badge">${esc(p)}</span>`).join('')
      : '<span class="muted-text">No common passive phrases flagged.</span>';
  }

  function updateMatchCount() {
    const findStr = $('#findInput').value;
    const text = $('#textInput').value;
    if (!findStr) { $('#findCount').textContent = '0 matches'; return; }
    const escStr = findStr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const flags = $('#matchCaseToggle').checked ? 'g' : 'gi';
    const m = text.match(new RegExp(escStr, flags)) || [];
    $('#findCount').textContent = `${m.length} ${m.length === 1 ? 'match' : 'matches'}`;
  }

  function renderAll() {
    const text = $('#textInput').value;
    const stats = A.analyze(text);
    lastStats = stats;

    $('#statWords').textContent = String(stats.wordCount);
    $('#statChars').textContent = String(stats.charsWithSpaces);
    $('#statCharsNoSpace').textContent = `${stats.charsNoSpaces} no spaces`;
    $('#statSentences').textContent = String(stats.sentenceCount);
    $('#statParagraphs').textContent = String(stats.paragraphCount);
    $('#statReadTime').textContent = stats.readingTime;
    $('#statSpeakTime').textContent = stats.speakingTime;
    $('#statUnique').textContent = String(stats.uniqueCount);
    $('#statTtr').textContent = stats.wordCount ? `${stats.ttr.toFixed(1)}%` : '—';
    $('#statDivLabel').textContent = stats.diversityLabel;

    updateTargetBar(stats.wordCount);
    renderKeywords(text);
    renderCoverage(text);
    renderQuality(stats);
    updateMatchCount();
    saveDraft();
  }

  const scheduleRender = () => {
    clearTimeout(timer);
    timer = setTimeout(renderAll, 90);
  };

  // Tabs
  document.querySelectorAll('.inspector-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      const target = tab.dataset.tab;
      document.querySelectorAll('.inspector-tab').forEach(t => t.classList.toggle('active', t === tab));
      document.querySelectorAll('.inspector-pane').forEach(p => p.classList.toggle('active', p.dataset.pane === target));
    });
  });

  // Editor Events
  $('#textInput').addEventListener('input', scheduleRender);
  $('#wordTargetInput').addEventListener('input', scheduleRender);
  $('#hideStopwords').addEventListener('change', renderAll);
  $('#coverageTerms').addEventListener('input', scheduleRender);
  $('#findInput').addEventListener('input', updateMatchCount);
  $('#matchCaseToggle').addEventListener('change', updateMatchCount);

  // Cleanup Helpers (all backed by Undo)
  function applyTransform(fn, label) {
    const inp = $('#textInput');
    if (!inp.value) return;
    pushUndo();
    inp.value = fn(inp.value);
    renderAll();
    flash(label);
  }

  $('#fixPdfBtn').addEventListener('click', () => applyTransform(A.fixPdfPaste, 'Fixed PDF line breaks & hyphens.'));
  $('#normSpaceBtn').addEventListener('click', () => applyTransform(A.normalizeWhitespace, 'Normalized whitespace.'));
  $('#caseSelect').addEventListener('change', e => {
    const mode = e.target.value;
    if (!mode) return;
    applyTransform(v => A.convertCase(v, mode), `Converted to ${mode} case.`);
    e.target.value = '';
  });

  $('#undoBtn').addEventListener('click', () => {
    if (!undoStack.length) return;
    $('#textInput').value = undoStack.pop();
    $('#undoBtn').disabled = undoStack.length === 0;
    renderAll();
    flash('Undid last change.');
  });

  $('#clearTextBtn').addEventListener('click', () => {
    if (!$('#textInput').value) return;
    pushUndo();
    $('#textInput').value = '';
    renderAll();
  });

  // Find & Replace All
  $('#replaceAllBtn').addEventListener('click', () => {
    const findStr = $('#findInput').value;
    if (!findStr) return flash('Enter text to find.', true);
    const repl = $('#replaceInput').value;
    const escStr = findStr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const flags = $('#matchCaseToggle').checked ? 'g' : 'gi';
    const re = new RegExp(escStr, flags);
    const hits = ($('#textInput').value.match(re) || []).length;
    if (!hits) return flash('No matches found.', true);
    pushUndo();
    $('#textInput').value = $('#textInput').value.replace(re, repl);
    renderAll();
    flash(`Replaced ${hits} match(es).`);
  });

  // File Upload (.txt / .md)
  const fi = $('#fileUploadInput');
  $('#uploadTextBtn').addEventListener('click', () => fi.click());
  fi.addEventListener('change', () => {
    const file = fi.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      pushUndo();
      $('#textInput').value = String(reader.result || '');
      renderAll();
      flash(`Loaded "${file.name}".`);
    };
    reader.readAsText(file);
    fi.value = '';
  });

  // Copy & Exports
  function download(content, filename, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  $('#copyTextBtn').addEventListener('click', async () => {
    if (!$('#textInput').value) return;
    try { await navigator.clipboard.writeText($('#textInput').value); flash('Copied text.'); }
    catch (_) { flash('Clipboard unavailable.', true); }
  });

  $('#copySummaryBtn').addEventListener('click', async () => {
    const summary = A.buildSummaryText(lastStats || A.analyze($('#textInput').value), lastKeywords);
    try { await navigator.clipboard.writeText(summary); flash('Copied metrics summary.'); }
    catch (_) { flash('Clipboard unavailable.', true); }
  });

  $('#exportTxtBtn').addEventListener('click', () => {
    const body = `${A.buildSummaryText(lastStats || A.analyze($('#textInput').value), lastKeywords)}\n\n---\n\n${$('#textInput').value}`;
    download(body, 'synapse-text-report.txt', 'text/plain;charset=utf-8');
  });

  const wcBtn = $('#sendWordCloudBtn');
  if (wcBtn) {
    wcBtn.addEventListener('click', () => {
      if (!lastKeywords.length) return flash('Type or paste some text first to extract keywords.', true);
      const rows = lastKeywords.slice(0, 40).map(k => ({ Term: k.term, Count: k.count }));
      try {
        localStorage.setItem('synapse-handoff-wordcloud', JSON.stringify({ title: 'Text Analytics Keywords', rows }));
        window.location.href = '../visualizer/workspace.html?chart=wordcloud&import=text';
      } catch (_) {
        flash('Could not hand off keywords to Data Visualizer.', true);
      }
    });
  }

  $('#exportJsonBtn').addEventListener('click', () => {
    const stats = lastStats || A.analyze($('#textInput').value);
    const payload = {
      generatedAt: new Date().toISOString(),
      words: stats.wordCount,
      characters: stats.charsWithSpaces,
      charactersNoSpaces: stats.charsNoSpaces,
      sentences: stats.sentenceCount,
      paragraphs: stats.paragraphCount,
      readingTime: stats.readingTime,
      speakingTime: stats.speakingTime,
      uniqueWords: stats.uniqueCount,
      lexicalDiversityPct: Number(stats.ttr.toFixed(2)),
      diversityLabel: stats.diversityLabel,
      fleschKincaidGrade: Number(stats.fkGrade.toFixed(2)),
      fleschReadingEase: Number(stats.readingEase.toFixed(2)),
      avgSentenceLength: Number(stats.avgSentenceLen.toFixed(2)),
      longSentences: stats.longSentenceCount,
      passiveFlags: stats.passiveCount,
      topKeywords: lastKeywords
    };
    download(JSON.stringify(payload, null, 2), 'synapse-text-analytics.json', 'application/json;charset=utf-8');
  });

  // Load saved draft on boot
  try {
    const saved = localStorage.getItem(DRAFT_KEY);
    if (saved) $('#textInput').value = saved;
    const savedTerms = localStorage.getItem(TERMS_KEY);
    if (savedTerms) $('#coverageTerms').value = savedTerms;
    const savedTarget = localStorage.getItem(TARGET_KEY);
    if (savedTarget) $('#wordTargetInput').value = savedTarget;
  } catch (_) {}
  renderAll();
})();
