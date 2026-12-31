/* Pure-JS Text Analytics Engine (zero dependencies, runs instantly on phone) */
window.SynapseText = window.SynapseText || {};

window.SynapseText.Analyzer = (() => {
  const STOPWORDS = new Set([
    'a', 'an', 'the', 'and', 'or', 'but', 'if', 'then', 'else', 'when', 'at', 'by', 'for', 'with',
    'about', 'against', 'between', 'into', 'through', 'during', 'before', 'after', 'above', 'below',
    'to', 'from', 'up', 'down', 'in', 'out', 'on', 'off', 'over', 'under', 'again', 'further', 'once',
    'here', 'there', 'where', 'why', 'how', 'all', 'any', 'both', 'each', 'few', 'more', 'most',
    'other', 'some', 'such', 'no', 'nor', 'not', 'only', 'own', 'same', 'so', 'than', 'too', 'very',
    'can', 'will', 'just', 'should', 'now', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
    'have', 'has', 'had', 'do', 'does', 'did', 'of', 'as', 'it', 'its', 'this', 'that', 'these',
    'those', 'we', 'our', 'you', 'your', 'they', 'their', 'he', 'she', 'his', 'her', 'which', 'who'
  ]);

  const PASSIVE_RE = /\b(?:am|is|are|was|were|be|been|being)\s+(?:\w+ly\s+)?(?:\w+ed|shown|found|seen|given|taken|made|done|known|used|measured|observed|reported|performed|obtained|calculated|recorded|analyzed)\b/gi;

  function countSyllables(word) {
    const w = String(word || '').toLowerCase().replace(/[^a-z]/g, '');
    if (!w) return 0;
    if (w.length <= 3) return 1;
    const trimmed = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
    const groups = trimmed.match(/[aeiouy]{1,2}/g);
    return groups ? Math.max(1, groups.length) : 1;
  }

  function getWords(text) {
    return (String(text || '').match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g) || []);
  }

  function getSentences(text) {
    const trimmed = String(text || '').trim();
    if (!trimmed) return [];
    return trimmed
      .split(/(?<=[.!?])\s+|\n{2,}/)
      .map(s => s.trim())
      .filter(s => /[A-Za-z0-9]/.test(s));
  }

  function formatDuration(minutesFloat) {
    const totalSec = Math.max(0, Math.round(minutesFloat * 60));
    if (totalSec === 0) return '0s';
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    if (m === 0) return `${s}s`;
    if (s === 0) return `${m}m`;
    return `${m}m ${s}s`;
  }

  function analyze(text) {
    const raw = String(text || '');
    const words = getWords(raw);
    const wordCount = words.length;
    const charsWithSpaces = raw.length;
    const charsNoSpaces = raw.replace(/\s+/g, '').length;
    const sentences = getSentences(raw);
    const sentenceCount = sentences.length;
    const paragraphs = raw.trim()
      ? raw.trim().split(/\n\s*\n+/).map(p => p.trim()).filter(Boolean)
      : [];
    const paragraphCount = paragraphs.length;

    const lowerWords = words.map(w => w.toLowerCase());
    const uniqueSet = new Set(lowerWords);
    const uniqueCount = uniqueSet.size;
    const ttr = wordCount ? (uniqueCount / wordCount) * 100 : 0;
    let diversityLabel = '—';
    if (wordCount >= 10) {
      if (ttr >= 62) diversityLabel = 'Varied';
      else if (ttr >= 42) diversityLabel = 'Balanced';
      else diversityLabel = 'Repetitive';
    }

    // Readability (Flesch Reading Ease & Flesch-Kincaid Grade)
    let syllables = 0;
    lowerWords.forEach(w => { syllables += countSyllables(w); });
    const avgSentenceLen = sentenceCount ? wordCount / sentenceCount : 0;
    const avgSyllables = wordCount ? syllables / wordCount : 0;
    const readingEase = (wordCount && sentenceCount)
      ? Math.max(0, Math.min(100, 206.835 - 1.015 * avgSentenceLen - 84.6 * avgSyllables))
      : 0;
    const fkGrade = (wordCount && sentenceCount)
      ? Math.max(0, 0.39 * avgSentenceLen + 11.8 * avgSyllables - 15.59)
      : 0;

    // Quality flags
    const longSentences = sentences.filter(s => getWords(s).length > 30);
    const passiveMatches = raw.match(PASSIVE_RE) || [];

    return {
      wordCount,
      charsWithSpaces,
      charsNoSpaces,
      sentenceCount,
      paragraphCount,
      readingTime: formatDuration(wordCount / 225),
      speakingTime: formatDuration(wordCount / 135),
      uniqueCount,
      ttr,
      diversityLabel,
      avgSentenceLen,
      readingEase,
      fkGrade,
      longSentenceCount: longSentences.length,
      longSentences: longSentences.slice(0, 5),
      passiveCount: passiveMatches.length,
      passiveSamples: Array.from(new Set(passiveMatches.map(m => m.toLowerCase()))).slice(0, 8),
      lowerWords
    };
  }

  function getKeywords(text, hideStopwords = true, limit = 15) {
    const words = getWords(text).map(w => w.toLowerCase()).filter(w => w.length >= 2 && !/^\d+$/.test(w));
    const total = Math.max(1, words.length);
    const counts = {};
    words.forEach(w => {
      if (hideStopwords && STOPWORDS.has(w)) return;
      counts[w] = (counts[w] || 0) + 1;
    });
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([term, count]) => ({ term, count, pct: (count / total) * 100 }));
  }

  function getBigrams(text, hideStopwords = true, limit = 10) {
    const words = getWords(text).map(w => w.toLowerCase()).filter(w => w.length >= 2);
    const counts = {};
    for (let i = 0; i < words.length - 1; i++) {
      if (hideStopwords && (STOPWORDS.has(words[i]) || STOPWORDS.has(words[i + 1]))) continue;
      const phrase = `${words[i]} ${words[i + 1]}`;
      counts[phrase] = (counts[phrase] || 0) + 1;
    }
    return Object.entries(counts)
      .filter(([, c]) => c >= 2)
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([term, count]) => ({ term, count }));
  }

  function checkCoverage(text, termsRaw) {
    const terms = Array.from(new Set(
      String(termsRaw || '')
        .split(/[\n,;]+/)
        .map(t => t.trim())
        .filter(Boolean)
    ));
    if (!terms.length) return { terms: [], covered: 0, total: 0, pct: 0 };
    const totalWords = Math.max(1, getWords(text).length);
    const results = terms.map(term => {
      const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(`\\b${escaped}\\b`, 'gi');
      const matches = String(text || '').match(re) || [];
      const count = matches.length;
      const density = (count / totalWords) * 100;
      return { term, count, found: count > 0, density };
    });
    const covered = results.filter(r => r.found).length;
    return {
      terms: results,
      covered,
      total: terms.length,
      pct: Math.round((covered / terms.length) * 100)
    };
  }

  // Cleanup helpers
  function fixPdfPaste(text) {
    return String(text || '')
      .replace(/\r\n/g, '\n')
      // Rejoin hyphenated word breaks across lines (e.g., bio-\nmedical -> biomedical)
      .replace(/([A-Za-z])-\s*\n\s*([A-Za-z])/g, '$1$2')
      // Preserve intentional paragraph breaks with a temporary token
      .replace(/\n{2,}/g, '\u0000')
      // Replace remaining single newlines with spaces
      .replace(/\n/g, ' ')
      .replace(/[ \t]{2,}/g, ' ')
      .replace(/\u0000/g, '\n\n')
      .trim();
  }

  function normalizeWhitespace(text) {
    return String(text || '')
      .replace(/\r\n/g, '\n')
      .replace(/[ \t]+$/gm, '')
      .replace(/^[ \t]+/gm, '')
      .replace(/[ \t]{2,}/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  function convertCase(text, mode) {
    const s = String(text || '');
    if (mode === 'upper') return s.toUpperCase();
    if (mode === 'lower') return s.toLowerCase();
    if (mode === 'title') {
      return s.toLowerCase().replace(/\b([a-z])/g, ch => ch.toUpperCase());
    }
    if (mode === 'sentence') {
      return s.toLowerCase().replace(/(^\s*|[.!?]\s+|\n+)([a-z])/g, (_, pre, ch) => pre + ch.toUpperCase());
    }
    return s;
  }

  function buildSummaryText(stats, keywords) {
    const topKw = keywords.slice(0, 6).map(k => `${k.term} (${k.count})`).join(', ') || '—';
    return [
      'Synapse Text Analytics Summary',
      '------------------------------',
      `Words: ${stats.wordCount}`,
      `Characters: ${stats.charsWithSpaces} (no spaces: ${stats.charsNoSpaces})`,
      `Sentences: ${stats.sentenceCount}  |  Paragraphs: ${stats.paragraphCount}`,
      `Reading Time: ${stats.readingTime}  |  Speaking Time: ${stats.speakingTime}`,
      `Lexical Diversity (TTR): ${stats.ttr.toFixed(1)}% (${stats.uniqueCount} unique · ${stats.diversityLabel})`,
      `Readability: FK Grade ${stats.fkGrade.toFixed(1)}  |  Reading Ease ${stats.readingEase.toFixed(1)}`,
      `Avg Sentence Length: ${stats.avgSentenceLen.toFixed(1)} words`,
      `Long Sentences (>30w): ${stats.longSentenceCount}  |  Passive Flags: ${stats.passiveCount}`,
      `Top Keywords: ${topKw}`
    ].join('\n');
  }

  return { analyze, getKeywords, getBigrams, checkCoverage, fixPdfPaste, normalizeWhitespace, convertCase, buildSummaryText };
})();
