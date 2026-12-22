/* MADRE shared runtime — same-origin applications */
(() => {
  if (window.MADRE) return;
  const KEY = "madre:shared-config:v1";
  const defaults = { theme: "dark", accent: "rose-violet", locale: "es-AR", audio: { lastTool: "tts_voice" } };
  const read = () => {
    try { return Object.assign({}, defaults, JSON.parse(localStorage.getItem(KEY) || "{}")); }
    catch (_) { return Object.assign({}, defaults); }
  };
  const write = value => {
    const next = Object.assign({}, read(), value || {});
    localStorage.setItem(KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent("madre:config-change", { detail: next }));
    if (window.parent !== window) window.parent.postMessage({ source: "madre-app", type: "config-change", config: next }, location.origin);
    return next;
  };
  window.MADRE = Object.freeze({
    version: "1.0.0",
    getConfig: read,
    setConfig: write,
    on(type, callback) {
      const handler = event => callback(event.detail);
      window.addEventListener("madre:" + type, handler);
      return () => window.removeEventListener("madre:" + type, handler);
    },
    emit(type, detail) {
      window.dispatchEvent(new CustomEvent("madre:" + type, { detail }));
      if (window.parent !== window) window.parent.postMessage({ source: "madre-app", type, detail }, location.origin);
    },
    navigate(app) {
      if (window.parent !== window) window.parent.postMessage({ source: "madre-app", type: "navigate", app }, location.origin);
      else window.location.hash = app;
    }
  });
  window.dispatchEvent(new CustomEvent("madre:ready", { detail: read() }));
})();