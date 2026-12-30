/* Pure-JS Citation Formatters: IEEE, Vancouver, APA 7th, MLA 9th, BibTeX & RIS */
window.SynapseCite = window.SynapseCite || {};

window.SynapseCite.Formatters = (() => {
  const initials = (first, withDot = true) =>
    String(first || '')
      .split(/[\s.-]+/)
      .filter(Boolean)
      .map(p => withDot ? `${p[0].toUpperCase()}.` : p[0].toUpperCase())
      .join(withDot ? ' ' : '');

  function fmtIEEEAuthors(authors) {
    if (!authors || !authors.length) return 'Unknown';
    if (authors.length > 6) return `${initials(authors[0].first)} ${authors[0].last} et al.`;
    const parts = authors.map(a => [initials(a.first), a.last].filter(Boolean).join(' '));
    if (parts.length === 1) return parts[0];
    if (parts.length === 2) return `${parts[0]} and ${parts[1]}`;
    return `${parts.slice(0, -1).join(', ')}, and ${parts[parts.length - 1]}`;
  }

  function fmtVancouverAuthors(authors) {
    if (!authors || !authors.length) return 'Unknown';
    const list = authors.slice(0, 6).map(a => [a.last, initials(a.first, false)].filter(Boolean).join(' '));
    return authors.length > 6 ? `${list.join(', ')}, et al` : list.join(', ');
  }

  function fmtAPAAuthors(authors) {
    if (!authors || !authors.length) return 'Unknown';
    const parts = authors.map(a => {
      const init = initials(a.first, true);
      return init ? `${a.last}, ${init}` : a.last;
    });
    if (parts.length === 1) return parts[0];
    if (parts.length <= 20) return `${parts.slice(0, -1).join(', ')}, & ${parts[parts.length - 1]}`;
    return `${parts.slice(0, 19).join(', ')}, ... ${parts[parts.length - 1]}`;
  }

  function fmtMLAAuthors(authors) {
    if (!authors || !authors.length) return 'Unknown';
    const first = authors[0].first ? `${authors[0].last}, ${authors[0].first}` : authors[0].last;
    if (authors.length === 1) return first;
    if (authors.length === 2) {
      const second = [authors[1].first, authors[1].last].filter(Boolean).join(' ');
      return `${first}, and ${second}`;
    }
    return `${first}, et al.`;
  }

  function format(entry, style, index = 1) {
    const title = entry.title || 'Untitled';
    const journal = entry.journal || '';
    const year = entry.year || 'n.d.';
    const vol = entry.volume || '';
    const iss = entry.issue || '';
    const pages = entry.pages || '';
    const pub = entry.publisher || '';
    const doi = entry.doi ? `https://doi.org/${entry.doi.replace(/^https?:\/\/(dx\.)?doi\.org\//i, '')}` : '';
    const url = entry.url || '';

    if (style === 'ieee') {
      const auth = fmtIEEEAuthors(entry.authors);
      const chunks = [`[${index}] ${auth}, "${title},"`];
      if (journal) chunks.push(journal + ',');
      if (pub && !journal) chunks.push(pub + ',');
      if (vol) chunks.push(`vol. ${vol},`);
      if (iss) chunks.push(`no. ${iss},`);
      if (pages) chunks.push(`pp. ${pages},`);
      chunks.push(`${year}.`);
      if (entry.doi) chunks.push(`doi: ${entry.doi}.`);
      else if (url) chunks.push(`Available: ${url}`);
      return chunks.join(' ');
    }

    if (style === 'vancouver') {
      const auth = fmtVancouverAuthors(entry.authors);
      let out = `${index}. ${auth}. ${title}.`;
      if (journal) out += ` ${journal}.`;
      if (pub && !journal) out += ` ${pub};`;
      out += ` ${year}`;
      if (vol) out += `;${vol}`;
      if (iss) out += `(${iss})`;
      if (pages) out += `:${pages}`;
      out += '.';
      if (doi) out += ` doi:${entry.doi}`;
      return out;
    }

    if (style === 'apa') {
      const auth = fmtAPAAuthors(entry.authors);
      let out = `${auth} (${year}). ${title}.`;
      if (journal) {
        out += ` ${journal}`;
        if (vol) out += `, ${vol}`;
        if (iss) out += `(${iss})`;
        if (pages) out += `, ${pages}`;
        out += '.';
      } else if (pub) {
        out += ` ${pub}.`;
      }
      if (doi) out += ` ${doi}`;
      else if (url) out += ` ${url}`;
      return out;
    }

    if (style === 'mla') {
      const auth = fmtMLAAuthors(entry.authors);
      let out = `${auth} "${title}."`;
      if (journal) out += ` ${journal},`;
      if (vol) out += ` vol. ${vol},`;
      if (iss) out += ` no. ${iss},`;
      out += ` ${year},`;
      if (pages) out += ` pp. ${pages}.`;
      else out = out.replace(/,$/, '.');
      if (doi) out += ` ${doi}.`;
      else if (url) out += ` ${url}.`;
      return out;
    }

    if (style === 'bibtex') {
      const last = (entry.authors && entry.authors[0] && entry.authors[0].last || 'ref').toLowerCase().replace(/[^a-z0-9]/g, '');
      const key = `${last}${year}${index}`;
      const bibType = entry.type === 'book' ? 'book' : entry.type === 'conference' ? 'inproceedings' : entry.type === 'thesis' ? 'phdthesis' : 'article';
      const authStr = (entry.authors || []).map(a => a.first ? `${a.last}, ${a.first}` : a.last).join(' and ');
      const lines = [`@${bibType}{${key},`];
      if (authStr) lines.push(`  author = {${authStr}},`);
      lines.push(`  title = {${title}},`);
      if (journal) lines.push(`  ${bibType === 'inproceedings' ? 'booktitle' : 'journal'} = {${journal}},`);
      if (pub) lines.push(`  publisher = {${pub}},`);
      if (year && year !== 'n.d.') lines.push(`  year = {${year}},`);
      if (vol) lines.push(`  volume = {${vol}},`);
      if (iss) lines.push(`  number = {${iss}},`);
      if (pages) lines.push(`  pages = {${pages}},`);
      if (entry.doi) lines.push(`  doi = {${entry.doi}},`);
      if (url && !entry.doi) lines.push(`  url = {${url}},`);
      lines.push('}');
      return lines.join('\n');
    }

    if (style === 'ris') {
      const ty = entry.type === 'book' ? 'BOOK' : entry.type === 'conference' ? 'CONF' : entry.type === 'thesis' ? 'THES' : entry.type === 'website' ? 'ELEC' : 'JOUR';
      const lines = [`TY  - ${ty}`];
      (entry.authors || []).forEach(a => lines.push(`AU  - ${a.last}${a.first ? ', ' + a.first : ''}`));
      lines.push(`TI  - ${title}`);
      if (journal) lines.push(`JO  - ${journal}`);
      if (pub) lines.push(`PB  - ${pub}`);
      if (year && year !== 'n.d.') lines.push(`PY  - ${year}`);
      if (vol) lines.push(`VL  - ${vol}`);
      if (iss) lines.push(`IS  - ${iss}`);
      if (pages) {
        const [sp, ep] = pages.split(/[-–]/);
        if (sp) lines.push(`SP  - ${sp.trim()}`);
        if (ep) lines.push(`EP  - ${ep.trim()}`);
      }
      if (entry.doi) lines.push(`DO  - ${entry.doi}`);
      if (url) lines.push(`UR  - ${url}`);
      lines.push('ER  -');
      return lines.join('\n');
    }

    return `${title} (${year})`;
  }

  function inText(entry, style, index = 1) {
    if (style === 'ieee' || style === 'vancouver') return `[${index}]`;
    const first = entry.authors && entry.authors[0] ? entry.authors[0].last : 'Unknown';
    const many = entry.authors && entry.authors.length > 2;
    if (style === 'mla') return `(${many ? first + ' et al.' : first}${entry.pages ? ' ' + entry.pages.split(/[-–]/)[0] : ''})`;
    return `(${many ? first + ' et al.' : first}, ${entry.year || 'n.d.'})`;
  }

  return { format, inText };
})();
