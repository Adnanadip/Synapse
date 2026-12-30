/* Synapse Segmented Light / Dark Theme Controller (Defaults to Minimalist Light Mode) */
(() => {
  const KEY = 'synapse-theme';

  function getTheme() {
    return localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light';
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(KEY, theme);
    document.querySelectorAll('[data-theme-choice]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.themeChoice === theme);
      btn.setAttribute('aria-pressed', String(btn.dataset.themeChoice === theme));
    });
    window.dispatchEvent(new CustomEvent('synapse:themechange', { detail: { theme } }));
  }

  // Apply immediately to prevent flash of wrong theme
  applyTheme(getTheme());

  document.addEventListener('DOMContentLoaded', () => {
    applyTheme(getTheme());
    document.querySelectorAll('[data-theme-choice]').forEach(btn => {
      btn.addEventListener('click', () => applyTheme(btn.dataset.themeChoice));
    });
  });

  window.SynapseTheme = { get: getTheme, set: applyTheme };
})();
