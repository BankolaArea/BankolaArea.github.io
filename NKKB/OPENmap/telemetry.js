(function () {
  const TELEMETRY_URL = "https://arpan-amp.duckdns.org/telemetry/v1/events";
  const APP_NAME = "nkkb-openmap";
  const API_KEY = ""; // Leave empty when TELEMETRY_PUBLIC_INGEST=true on server

  function getSessionId() {
    const KEY = "nkkb_openmap_sid";
    try {
      let sid = localStorage.getItem(KEY);
      if (!sid) {
        sid =
          typeof crypto !== "undefined" && crypto.randomUUID
            ? crypto.randomUUID()
            : "sid-" + Math.random().toString(36).slice(2) + Date.now().toString(36);
        localStorage.setItem(KEY, sid);
      }
      return sid;
    } catch (_) {
      return "anon-" + Math.random().toString(36).slice(2);
    }
  }

  const sessionId = getSessionId();
  const debounceTimers = {};

  function getCurrentPage() {
    try {
      return window.location.pathname || "/";
    } catch (_) {
      return "/";
    }
  }

  function sendEvent(eventType, metadata) {
    try {
      const headers = { "Content-Type": "application/json" };
      if (API_KEY) {
        headers["X-API-Key"] = API_KEY;
      }

      const safeMeta = Object.assign(
        {
          session_id: sessionId,
          referrer: document.referrer || null,
        },
        metadata || {}
      );

      const body = JSON.stringify({
        app_name: APP_NAME,
        event_type: eventType,
        page: getCurrentPage(),
        metadata: safeMeta,
      });

      fetch(TELEMETRY_URL, {
        method: "POST",
        headers: headers,
        body: body,
        keepalive: true,
        mode: "cors",
      }).catch(function () {});
    } catch (_) {
      // Fail silently — telemetry must never disrupt the WebGIS app
    }
  }

  function scheduleEvent(eventType, metadata, debounceKey, debounceMs) {
    if (debounceMs && debounceMs > 0) {
      const key = debounceKey || eventType;
      clearTimeout(debounceTimers[key]);
      debounceTimers[key] = setTimeout(function () {
        sendEvent(eventType, metadata);
      }, debounceMs);
    } else {
      sendEvent(eventType, metadata);
    }
  }

  window.AppTelemetry = {
    trackPageView: function (extraMeta) {
      sendEvent(
        "page_view",
        Object.assign(
          {
            title: document.title,
            viewport: window.innerWidth + "x" + window.innerHeight,
          },
          extraMeta || {}
        )
      );
    },

    trackCalculation: function (action, details, debounceMs) {
      scheduleEvent(
        "calculation",
        Object.assign({ action: action || "calculate" }, details || {}),
        "calc:" + (action || "default"),
        debounceMs || 0
      );
    },

    trackInteraction: function (action, details, debounceMs) {
      scheduleEvent(
        "interaction",
        Object.assign({ action: action || "interact" }, details || {}),
        "interact:" + (action || "default"),
        debounceMs || 0
      );
    },

    trackError: function (context, message) {
      sendEvent("error", {
        context: String(context || "unknown"),
        message: String(message || "Unknown error").slice(0, 500),
      });
    },
  };
})();

