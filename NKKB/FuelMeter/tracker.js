/**
 * Static Site Tracker API — Client Integration Helper
 * NKDB Diesel Bowser Volume Calculator
 */
(function () {
  const TRACKER_URL = "https://arpan-amdvm.duckdns.org/track/v1/events";
  const SITE_ID = "nkdb-diesel-bowser";

  function getSessionId() {
    const KEY = "arpan_tracker_sid";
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

  function sendEvent(eventType, payload) {
    try {
      const body = JSON.stringify({
        site_id: SITE_ID,
        event_type: eventType,
        session_id: sessionId,
        page_url: window.location.href,
        referrer: document.referrer || null,
        payload: payload || {},
      });

      fetch(TRACKER_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: body,
        keepalive: true,
        mode: "cors",
      }).catch(function () {});
    } catch (_) {
      // Fail silently — tracking must never disrupt the app
    }
  }

  let calcTimer = null;

  window.SiteTracker = {
    trackPageView: function (extraMeta) {
      sendEvent("page_view", {
        title: document.title,
        viewport: window.innerWidth + "x" + window.innerHeight,
        meta: extraMeta || {},
      });
    },

    trackCalculation: function (action, inputs, outputs, meta, debounceMs) {
      const payload = {
        action: action || "calculate",
        inputs: inputs || {},
        outputs: outputs || {},
        meta: meta || {},
      };
      if (debounceMs && debounceMs > 0) {
        clearTimeout(calcTimer);
        calcTimer = setTimeout(function () {
          sendEvent("calculation", payload);
        }, debounceMs);
      } else {
        clearTimeout(calcTimer);
        sendEvent("calculation", payload);
      }
    },

    trackInteraction: function (action, details) {
      sendEvent("interaction", Object.assign({ action: action }, details || {}));
    },

    trackError: function (message, context) {
      sendEvent("error", {
        message: String(message || "Unknown error"),
        context: context || "",
      });
    },
  };
})();

