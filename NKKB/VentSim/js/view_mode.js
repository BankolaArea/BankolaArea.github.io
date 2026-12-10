// Shared Desktop / Mobile View Mode Controller for MineVent3D Studio, Plan Digitizer, and Walkthrough
(function () {
  const STORAGE_KEY = 'mv3d_view_mode_pref'; // 'auto' | 'desktop' | 'mobile'
  const root = document.documentElement;

  function detectAutoMode() {
    const w = window.innerWidth || root.clientWidth || 1024;
    const h = window.innerHeight || root.clientHeight || 768;
    const aspect = w / Math.max(1, h);
    const coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);

    if (w <= 900) return 'mobile';
    if (aspect < 0.95 && w <= 1150) return 'mobile';
    if (coarse && w <= 1024 && aspect < 1.15) return 'mobile';
    return 'desktop';
  }

  function getPref() {
    try {
      const v = localStorage.getItem(STORAGE_KEY);
      if (v === 'mobile' || v === 'desktop' || v === 'auto') return v;
    } catch (_) {}
    return 'auto';
  }

  function getMode() {
    const pref = getPref();
    return pref === 'auto' ? detectAutoMode() : pref;
  }

  function updateToggleButtons(mode, pref) {
    document.querySelectorAll('[data-view-mode-toggle]').forEach(btn => {
      const isMobile = mode === 'mobile';
      const icon = isMobile ? '📱' : '🖥️';
      const label = isMobile ? 'Mobile' : 'Desktop';
      const suffix = pref === 'auto' ? ' (Auto)' : '';
      btn.textContent = `${icon} ${label}`;
      btn.setAttribute('aria-pressed', isMobile ? 'true' : 'false');
      btn.title = `Current: ${label} Mode${suffix}. Click to switch to ${isMobile ? 'Desktop' : 'Mobile'} Mode (Right-click or Alt+Click to reset to Auto).`;
      btn.classList.toggle('view-mode-mobile', isMobile);
      btn.classList.toggle('view-mode-desktop', !isMobile);
    });
  }

  function applyMode(triggerResize = true) {
    const pref = getPref();
    const mode = pref === 'auto' ? detectAutoMode() : pref;
    const prev = root.dataset.viewMode;

    root.dataset.viewMode = mode;
    root.dataset.viewPref = pref;

    updateToggleButtons(mode, pref);

    if (prev !== mode) {
      window.dispatchEvent(new CustomEvent('mv3d:viewmodechange', { detail: { mode, pref } }));
    }
    if (triggerResize) {
      requestAnimationFrame(() => {
        window.dispatchEvent(new Event('resize'));
        setTimeout(() => window.dispatchEvent(new Event('resize')), 60);
      });
    }
    return mode;
  }

  function setPref(pref) {
    try {
      localStorage.setItem(STORAGE_KEY, pref);
    } catch (_) {}
    return applyMode(true);
  }

  function toggle() {
    const current = getMode();
    return setPref(current === 'mobile' ? 'desktop' : 'mobile');
  }

  function bindToggleButton(btn) {
    if (!btn || btn.dataset.viewModeBound) return;
    btn.dataset.viewModeBound = '1';
    btn.setAttribute('data-view-mode-toggle', '1');
    btn.addEventListener('click', (e) => {
      if (e.altKey) {
        setPref('auto');
      } else {
        toggle();
      }
    });
    btn.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      setPref('auto');
    });
    updateToggleButtons(getMode(), getPref());
  }

  function createToggleButton(extraClass = '') {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `btn btn-secondary mv3d-view-toggle ${extraClass}`.trim();
    bindToggleButton(btn);
    return btn;
  }

  // Apply immediately before paint to minimize layout flash
  applyMode(false);

  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (getPref() === 'auto') {
        applyMode(false);
      }
    }, 80);
  });

  window.addEventListener('orientationchange', () => {
    setTimeout(() => {
      if (getPref() === 'auto') applyMode(true);
    }, 120);
  });

  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY) applyMode(true);
  });

  window.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-view-mode-toggle]').forEach(bindToggleButton);
    applyMode(true);
  });

  window.MV3D_VIEW_MODE = {
    getMode,
    getPref,
    setPref,
    toggle,
    applyMode,
    bindToggleButton,
    createToggleButton,
  };
})();

