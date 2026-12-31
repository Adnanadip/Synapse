/* Synapse PWA Registration & Clear Local Data Utility */
window.SynapseData = (() => {
  function registerServiceWorker(swPath = './sw.js') {
    if (!('serviceWorker' in navigator)) return;
    if (!/^https?:$/.test(window.location.protocol)) return;
    window.addEventListener('load', () => {
      navigator.serviceWorker.register(swPath).catch(() => {});
    });
  }

  function updateOfflineBadge() {
    const el = document.getElementById('offlineStatusBadge');
    if (!el) return;
    const online = navigator.onLine;
    el.textContent = online ? 'Offline-ready' : 'Offline mode';
    el.className = online ? 'badge badge-live' : 'badge badge-amber';
  }

  async function clearAllLocalData() {
    const ok = window.confirm(
      'Clear all locally saved Synapse data?\n\nThis removes saved Cover Page profiles & groups, saved charts, reference lists, Text Analytics drafts, and cached cover pages. Your theme preference is kept.'
    );
    if (!ok) return false;

    const savedTheme = localStorage.getItem('synapse-theme');
    const keysToRemove = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('synapse-') && k !== 'synapse-theme') {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach(k => localStorage.removeItem(k));
    if (savedTheme) localStorage.setItem('synapse-theme', savedTheme);

    // Clear IndexedDB cover page bridge
    if (window.indexedDB) {
      try {
        await new Promise(resolve => {
          const req = window.indexedDB.deleteDatabase('synapse-bridge-db');
          req.onsuccess = req.onerror = req.onblocked = () => resolve();
        });
      } catch (_) {}
    }

    window.location.reload();
    return true;
  }

  document.addEventListener('DOMContentLoaded', () => {
    updateOfflineBadge();
    window.addEventListener('online', updateOfflineBadge);
    window.addEventListener('offline', updateOfflineBadge);
    document.querySelectorAll('[data-clear-local-data]').forEach(btn => {
      btn.addEventListener('click', clearAllLocalData);
    });
  });

  return { registerServiceWorker, clearAllLocalData };
})();
