(() => {
  const R = window.VIZ_REGISTRY;
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let activeCat = 'all';
  let query = '';

  function render() {
    const term = query.toLowerCase();
    const html = R.categories
      .filter(c => activeCat === 'all' || activeCat === c.id)
      .map(c => {
        const items = R.charts.filter(x =>
          x.cat === c.id &&
          `${x.name} ${x.desc} ${x.cell} ${x.tags || ''}`.toLowerCase().includes(term)
        );
        if (!items.length) return '';
        return `<section class="cat">
          <h2>
            <span>${esc(c.name)}</span>
            <span class="cat-count tabular">${items.length}</span>
          </h2>
          <div class="grid-container">
            ${items.map(x => `
              <a class="viz-card" href="./workspace.html?chart=${encodeURIComponent(x.id)}">
                <div class="viz-card-top">
                  <span class="viz-card-cell">${esc(x.cell)}</span>
                  <span class="badge">${x.engine === 'svg' ? 'SVG' : 'Interactive'}</span>
                </div>
                <h2>${esc(x.name)}</h2>
                <p>${esc(x.desc)}</p>
                <div class="viz-card-footer">
                  <span class="viz-card-cell">Open chart</span>
                  <span class="viz-card-arrow">&rarr;</span>
                </div>
              </a>`).join('')}
          </div>
        </section>`;
      }).join('');

    $('#catalog').innerHTML = html || '<p class="empty">No charts match your search.</p>';
  }

  $('#filters').innerHTML = [{ id: 'all', name: 'All charts (22)' }]
    .concat(R.categories.map(c => ({ id: c.id, name: c.name })))
    .map(c => `<button class="pill${c.id === 'all' ? ' active' : ''}" data-cat="${c.id}">${esc(c.name)}</button>`)
    .join('');

  $('#filters').addEventListener('click', e => {
    const b = e.target.closest('.pill');
    if (!b) return;
    activeCat = b.dataset.cat;
    document.querySelectorAll('.pill').forEach(p => p.classList.toggle('active', p === b));
    render();
  });

  $('#vizSearch').addEventListener('input', e => {
    query = e.target.value.trim();
    render();
  });

  document.addEventListener('keydown', e => {
    if (e.key === '/' && document.activeElement !== $('#vizSearch')) {
      e.preventDefault();
      $('#vizSearch').focus();
    }
  });

  render();
})();
