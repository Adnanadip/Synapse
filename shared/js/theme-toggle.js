/* Synapse Global Light / Dark Theme Controller (Defaults to Clinical Light Mode) */
(() => {
  const KEY = 'synapse-theme';
  const SUN_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';
  const MOON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';

  function getTheme() {
    const saved = localStorage.getItem(KEY);
    return saved === 'dark' ? 'dark' : 'light';
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(KEY, theme);
    document.querySelectorAll('[data-theme-toggle]').forEach(btn => {
      const nextLabel = theme === 'dark' ? 'Light' : 'Dark';
      const icon = theme === 'dark' ? SUN_SVG : MOON_SVG;
      btn.innerHTML = `${icon}<span>${nextLabel}</span>`;
      btn.setAttribute('aria-label', `Switch to ${nextLabel.toLowerCase()} mode`);
      btn.setAttribute('title', `Switch to ${nextLabel.toLowerCase()} mode`);
    });
    window.dispatchEvent(new CustomEvent('synapse:themechange', { detail: { theme } }));
  }

  // Apply immediately to avoid FOUC
  applyTheme(getTheme());

  document.addEventListener('DOMContentLoaded', () => {
    applyTheme(getTheme());
    document.querySelectorAll('[data-theme-toggle]').forEach(btn => {
      btn.addEventListener('click', () => {
        applyTheme(getTheme() === 'dark' ? 'light' : 'dark');
      });
    });
  });

  window.SynapseTheme = { get: getTheme, set: applyTheme };
})();
