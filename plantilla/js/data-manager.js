/* MADRE Data Manager — versioned, namespaced local persistence.
 * Imports legacy app keys once and keeps them intact for rollback.
 */
(() => {
  if (window.MADRE_DATA) return;
  const PREFIX = "madre:data:v1:";
  const safeParse = (value, fallback) => {
    try { return value == null ? fallback : JSON.parse(value); } catch (_) { return fallback; }
  };
  const get = (namespace, key, fallback = null) => {
    try {
      const value = localStorage.getItem(PREFIX + encodeURIComponent(namespace) + ":" + encodeURIComponent(key));
      return safeParse(value, fallback);
    } catch (_) { return fallback; }
  };
  const set = (namespace, key, value) => {
    try {
      localStorage.setItem(PREFIX + encodeURIComponent(namespace) + ":" + encodeURIComponent(key), JSON.stringify(value));
      return true;
    } catch (error) {
      console.error("[MADRE_DATA] No se pudo guardar", error);
      return false;
    }
  };
  const migrate = (namespace, mapping) => {
    const report = { imported: [], skipped: [], errors: [] };
    Object.entries(mapping).forEach(([target, legacyKey]) => {
      const marker = PREFIX + "migration:" + encodeURIComponent(namespace) + ":" + encodeURIComponent(target);
      if (localStorage.getItem(marker) === "done") { report.skipped.push(target); return; }
      try {
        const legacy = localStorage.getItem(legacyKey);
        const existing = localStorage.getItem(PREFIX + encodeURIComponent(namespace) + ":" + encodeURIComponent(target));
        if (existing === null && legacy !== null) {
          const parsed = safeParse(legacy, legacy);
          localStorage.setItem(PREFIX + encodeURIComponent(namespace) + ":" + encodeURIComponent(target), JSON.stringify(parsed));
          report.imported.push(target);
        } else report.skipped.push(target);
        // Marker is written only after a successful read/import decision. Legacy data is never deleted.
        localStorage.setItem(marker, "done");
      } catch (error) { report.errors.push({ key: target, message: String(error) }); }
    });
    return report;
  };
  const remove = (namespace, key) => {
    try { localStorage.removeItem(PREFIX + encodeURIComponent(namespace) + ":" + encodeURIComponent(key)); return true; }
    catch (_) { return false; }
  };
  const exportNamespace = namespace => {
    const prefix = PREFIX + encodeURIComponent(namespace) + ":";
    const result = {};
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(prefix)) result[decodeURIComponent(key.slice(prefix.length))] = safeParse(localStorage.getItem(key), null);
    }
    return { schema: 1, namespace, exportedAt: new Date().toISOString(), data: result };
  };
  window.MADRE_DATA = Object.freeze({ version: 1, get, set, remove, migrate, exportNamespace });
})();