/* Synapse Cross-Tool IndexedDB Bridge (Cover Page & Data Visualizer → PDF Studio) */
window.SynapseBridge = (() => {
  const DB_NAME = 'synapse-bridge-db';
  const STORE = 'blobs';
  const COVER_KEY = 'latest-coverpage';
  const IMAGE_KEY = 'pending-image';

  function openDB() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) return reject(new Error('IndexedDB unavailable'));
      const req = window.indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
    });
  }

  async function saveCoverPage(pdfBytes, name) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put({ bytes: pdfBytes, name: name || 'CoverPage.pdf', savedAt: Date.now() }, COVER_KEY);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  async function loadCoverPage() {
    try {
      const db = await openDB();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, 'readonly');
        const req = tx.objectStore(STORE).get(COVER_KEY);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    } catch (_) {
      return null;
    }
  }

  async function savePendingImage(dataUrl, name) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put({ dataUrl, name: name || 'Synapse_Chart.png', savedAt: Date.now() }, IMAGE_KEY);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  async function consumePendingImage() {
    try {
      const db = await openDB();
      const item = await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, 'readonly');
        const req = tx.objectStore(STORE).get(IMAGE_KEY);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
      if (item) {
        const delTx = db.transaction(STORE, 'readwrite');
        delTx.objectStore(STORE).delete(IMAGE_KEY);
      }
      return item;
    } catch (_) {
      return null;
    }
  }

  return { saveCoverPage, loadCoverPage, savePendingImage, consumePendingImage };
})();
