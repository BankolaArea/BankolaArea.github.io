// VentSim Centralized Telemetry & AI Logging Client
// Implements TELEMETRY_API_GUIDE.md (/telemetry/v1/events) and AI_LOGGING_GUIDE.md (/telemetry/v1/ai-logs)
(function () {
  'use strict';

  const PROD_BASE_URL = 'https://arpan-amp.duckdns.org';
  const LOCAL_BASE_URL = 'http://127.0.0.1:8001';
  const APP_NAME = 'VentSim';

  // Optional: set an ingest-only telemetry key here for GitHub Pages deployments,
  // or set localStorage.setItem('mv3d_telemetry_api_key', '<key>') in browser.
  const DEFAULT_TELEMETRY_API_KEY = 'mvs3d';

  const STORAGE_KEYS = {
    apiKey: 'mv3d_telemetry_api_key',
    baseUrl: 'mv3d_telemetry_url',
    disabled: 'mv3d_telemetry_disabled',
    sessionId: 'mv3d_telemetry_session_id'
  };

  function isDisabled() {
    try {
      return localStorage.getItem(STORAGE_KEYS.disabled) === '1';
    } catch {
      return false;
    }
  }

  function getBaseUrl() {
    try {
      const params = new URLSearchParams(location.search);
      if (params.get('telemetry_local') === '1') return LOCAL_BASE_URL;
      const override = window.MV3D_TELEMETRY_URL || localStorage.getItem(STORAGE_KEYS.baseUrl);
      if (override && /^https?:\/\//i.test(override)) {
        return override.replace(/\/+$/, '');
      }
    } catch { }
    return PROD_BASE_URL;
  }

  function getApiKey() {
    try {
      return (
        window.MV3D_TELEMETRY_API_KEY ||
        localStorage.getItem(STORAGE_KEYS.apiKey) ||
        DEFAULT_TELEMETRY_API_KEY ||
        ''
      ).trim();
    } catch {
      return DEFAULT_TELEMETRY_API_KEY;
    }
  }

  function getSessionId() {
    try {
      let sid = sessionStorage.getItem(STORAGE_KEYS.sessionId);
      if (!sid) {
        sid = 'sess-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
        sessionStorage.setItem(STORAGE_KEYS.sessionId, sid);
      }
      return sid;
    } catch {
      return 'sess-ephemeral';
    }
  }

  function getPageName() {
    const p = (location.pathname || '').toLowerCase();
    if (p.endsWith('plan_digitizer.html')) return '/digitizer';
    if (p.endsWith('walkthrough.html')) return '/walkthrough';
    if (p.endsWith('index.html') || p.endsWith('/')) return '/studio';
    return p || '/';
  }

  function truncate(str, maxLen) {
    const s = String(str ?? '').trim();
    if (!s) return '';
    return s.length > maxLen ? s.slice(0, maxLen - 3) + '...' : s;
  }

  function buildHeaders() {
    const headers = { 'Content-Type': 'application/json' };
    const key = getApiKey();
    if (key) headers['X-API-Key'] = key;
    return headers;
  }

  async function postJson(path, body, opts) {
    if (isDisabled()) return { ok: false, skipped: true };
    try {
      const res = await fetch(getBaseUrl() + path, {
        method: 'POST',
        headers: buildHeaders(),
        body: JSON.stringify(body),
        keepalive: Boolean(opts && opts.keepalive)
      });
      if (!res.ok) {
        return { ok: false, status: res.status };
      }
      const data = await res.json().catch(() => null);
      return { ok: true, status: res.status, data };
    } catch (err) {
      return { ok: false, error: err && err.message ? err.message : 'network_error' };
    }
  }

  function trackEvent(eventType, page, metadata, opts) {
    const meta = Object.assign(
      { session_id: getSessionId() },
      metadata && typeof metadata === 'object' ? metadata : {}
    );
    return postJson(
      '/telemetry/v1/events',
      {
        app_name: APP_NAME,
        event_type: String(eventType || 'interaction'),
        page: page || getPageName(),
        metadata: meta
      },
      opts
    );
  }

  function logAiTurn(payload) {
    if (!payload || typeof payload !== 'object') {
      return Promise.resolve({ ok: false, error: 'invalid_payload' });
    }
    const activity = truncate(payload.activitySummary, 500) || '(empty prompt)';
    const advice = truncate(payload.aiAdviceSummary, 1000) || '(no response)';
    return postJson(
      '/telemetry/v1/ai-logs',
      {
        app_name: payload.appName || APP_NAME,
        category: payload.category || 'ai_turn',
        conversation_id: String(payload.conversationId || getSessionId()),
        turn_index: Number.isInteger(payload.turnIndex) ? payload.turnIndex : 1,
        user_label: payload.userLabel ? truncate(payload.userLabel, 80) : null,
        user_api_key: String(payload.userApiKey || 'not-provided'),
        activity_summary: activity,
        ai_advice_summary: advice,
        model_used: payload.modelUsed || null,
        client_timestamp: new Date().toISOString(),
        metadata: payload.metadata && typeof payload.metadata === 'object'
          ? Object.assign({ session_id: getSessionId() }, payload.metadata)
          : { session_id: getSessionId() }
      },
      { keepalive: Boolean(payload.keepalive) }
    );
  }

  async function checkHealth() {
    try {
      const res = await fetch(getBaseUrl() + '/telemetry/v1/health');
      if (!res.ok) return { ok: false, status: res.status };
      return { ok: true, data: await res.json() };
    } catch (err) {
      return { ok: false, error: err && err.message ? err.message : 'network_error' };
    }
  }

  function initAutoEvents() {
    const firePageView = () => {
      const viewMode = document.documentElement.classList.contains('mv3d-mobile')
        ? 'mobile'
        : 'desktop';
      trackEvent('page_view', getPageName(), {
        view_mode: viewMode,
        referrer: document.referrer ? truncate(document.referrer, 200) : null
      });
    };

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', firePageView, { once: true });
    } else {
      firePageView();
    }

    window.addEventListener('mv3d:solver-done', ev => {
      const detail = (ev && ev.detail) || {};
      const errMsg = detail.error ? truncate(detail.error, 200) : null;
      trackEvent(errMsg ? 'solver_error' : 'solver_run', getPageName(), {
        ok: !errMsg,
        has_result: Boolean(detail.result),
        error: errMsg
      });
    });
  }

  window.MV3D_TELEMETRY = {
    trackEvent,
    logAiTurn,
    checkHealth,
    getPageName,
    getSessionId,
    setApiKey(key) {
      try {
        if (key) localStorage.setItem(STORAGE_KEYS.apiKey, String(key).trim());
        else localStorage.removeItem(STORAGE_KEYS.apiKey);
      } catch { }
    }
  };

  initAutoEvents();
})();

