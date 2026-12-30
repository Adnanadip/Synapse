/* Free Browser-Side Academic Metadata Fetchers (Crossref DOI + PubMed PMID, zero API key) */
window.SynapseCite = window.SynapseCite || {};

window.SynapseCite.Fetchers = (() => {
  function cleanDoi(raw) {
    return String(raw || '')
      .trim()
      .replace(/^https?:\/\/(dx\.)?doi\.org\//i, '')
      .replace(/^doi:\s*/i, '')
      .trim();
  }

  function cleanPmid(raw) {
    return String(raw || '')
      .trim()
      .replace(/^https?:\/\/pubmed\.ncbi\.nlm\.nih\.gov\//i, '')
      .replace(/\/.*$/, '')
      .replace(/\D/g, '');
  }

  function stripHtml(str) {
    return String(str || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  }

  async function fetchDOI(input) {
    const doi = cleanDoi(input);
    if (!doi) throw new Error('Enter a valid DOI (e.g. 10.1038/s41586-020-2649-2).');
    const res = await fetch(`https://api.crossref.org/works/${encodeURIComponent(doi)}`);
    if (!res.ok) throw new Error(`DOI not found (HTTP ${res.status}). Check the DOI and try again.`);
    const json = await res.json();
    const m = json && json.message;
    if (!m) throw new Error('Unexpected Crossref response.');

    const authors = (m.author || []).map(a => ({
      first: a.given || '',
      last: a.family || a.name || ''
    })).filter(a => a.last || a.first);

    const dateParts = (m.issued && m.issued['date-parts'] && m.issued['date-parts'][0])
      || (m['published-print'] && m['published-print']['date-parts'] && m['published-print']['date-parts'][0])
      || (m['published-online'] && m['published-online']['date-parts'] && m['published-online']['date-parts'][0])
      || [];

    let type = 'journal';
    if (m.type === 'proceedings-article') type = 'conference';
    else if (m.type === 'book' || m.type === 'monograph' || m.type === 'book-chapter') type = 'book';
    else if (m.type === 'dissertation') type = 'thesis';

    return {
      type,
      title: stripHtml((m.title && m.title[0]) || ''),
      authors,
      journal: stripHtml((m['container-title'] && m['container-title'][0]) || ''),
      year: dateParts[0] ? String(dateParts[0]) : '',
      volume: m.volume || '',
      issue: m.issue || '',
      pages: m.page || '',
      publisher: m.publisher || '',
      doi,
      url: m.URL || `https://doi.org/${doi}`
    };
  }

  async function fetchPMID(input) {
    const pmid = cleanPmid(input);
    if (!pmid) throw new Error('Enter a valid PubMed ID (digits only, e.g. 32814900).');
    const url = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&id=${pmid}&retmode=json`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`PubMed lookup failed (HTTP ${res.status}).`);
    const json = await res.json();
    const doc = json && json.result && json.result[pmid];
    if (!doc || doc.error) throw new Error(`PMID ${pmid} not found.`);

    const authors = (doc.authors || []).map(a => {
      const name = String(a.name || '').trim();
      const parts = name.split(/\s+/);
      const last = parts[0] || '';
      const initials = parts.slice(1).join(' ');
      return { first: initials, last };
    }).filter(a => a.last);

    const doiObj = (doc.articleids || []).find(id => id.idtype === 'doi');
    const doi = doiObj ? doiObj.value : '';
    const yearMatch = String(doc.pubdate || '').match(/\d{4}/);

    return {
      type: 'journal',
      title: stripHtml(String(doc.title || '').replace(/\.$/, '')),
      authors,
      journal: doc.fulljournalname || doc.source || '',
      year: yearMatch ? yearMatch[0] : '',
      volume: doc.volume || '',
      issue: doc.issue || '',
      pages: doc.pages || '',
      publisher: '',
      doi,
      url: doi ? `https://doi.org/${doi}` : `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`
    };
  }

  function parseAuthorsText(text) {
    return String(text || '')
      .split(/[,;\n]+/)
      .map(s => s.trim())
      .filter(Boolean)
      .map(token => {
        const parts = token.split(/\s+/);
        if (parts.length === 1) return { first: '', last: parts[0] };
        const last = parts.pop();
        return { first: parts.join(' '), last };
      });
  }

  function authorsToText(authors) {
    return (authors || []).map(a => [a.first, a.last].filter(Boolean).join(' ')).join('; ');
  }

  return { fetchDOI, fetchPMID, parseAuthorsText, authorsToText };
})();
