/* Only this feature's versioned form state is stored. */
(function () {
  'use strict';
  const key = 'stacklab:upgrade-form:v1';
  function load() {
    try {
      const state = JSON.parse(localStorage.getItem(key));
      return state && typeof state === 'object' && !Array.isArray(state) ? state : null;
    } catch {
      return null;
    }
  }
  function save(state) {
    try { localStorage.setItem(key, JSON.stringify(state)); } catch { /* Storage is optional. */ }
  }
  window.StackUpgradeStore = { load, save };
})();
