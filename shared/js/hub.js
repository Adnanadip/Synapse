/* Synapse Hub — Search & Status Filter */
document.addEventListener('DOMContentLoaded', () => {
    const searchInput = document.getElementById('toolSearch');
    const filterGroup = document.getElementById('statusFilter');
    const cards = document.querySelectorAll('#toolGrid article[data-status]');
    let statusFilter = 'all';

    function applyFilters() {
        const term = (searchInput ? searchInput.value : '').toLowerCase().trim();
        cards.forEach(card => {
            const matchesStatus = statusFilter === 'all' || card.dataset.status === statusFilter;
            const haystack = `${card.textContent} ${card.dataset.tags || ''}`.toLowerCase();
            const matchesTerm = !term || haystack.includes(term);
            card.style.display = (matchesStatus && matchesTerm) ? '' : 'none';
        });
    }

    if (searchInput) {
        searchInput.addEventListener('input', applyFilters);
        document.addEventListener('keydown', e => {
            if (e.key === '/' && document.activeElement !== searchInput && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) {
                e.preventDefault();
                searchInput.focus();
            }
        });
    }

    if (filterGroup) {
        filterGroup.addEventListener('click', e => {
            const btn = e.target.closest('.seg-btn');
            if (!btn) return;
            statusFilter = btn.dataset.filter;
            filterGroup.querySelectorAll('.seg-btn').forEach(b => b.classList.toggle('active', b === btn));
            applyFilters();
        });
    }
});
