(() => {
  const cfg = window.MADRE_LAUNCHER_CONFIG || {};
  const apps = cfg.apps || [];
  const root = document.getElementById("folderLauncher");
  if (!root) return;
  const key = "madre:folder:last:" + (cfg.id || location.pathname);
  const title = document.getElementById("folderTitle");
  const frame = document.getElementById("folderFrame");
  const welcome = document.getElementById("folderWelcome");
  const stage = document.getElementById("folderStage");
  const nav = document.getElementById("folderNav");
  const grid = document.getElementById("folderGrid");
  const loading = document.getElementById("folderLoading");
  const back = document.getElementById("folderBack");
  const forward = document.getElementById("folderForward");
  const themeUrl = new URL("../plantilla/css/app-theme.css", location.href).href;
  const adaptersUrl = new URL("../plantilla/css/app-adapters.css", location.href).href;
  const runtimeUrl = new URL("../plantilla/js/shared-runtime.js", location.href).href;
  const apiBridgeUrl = new URL("../plantilla/js/api-bridge.js", location.href).href;
  const appById = Object.fromEntries(apps.map(app => [app.id, app]));
  let active = "";
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
  const renderButton = app => '<button class="fl-card" data-open="' + escapeHtml(app.id) + '"><span class="fl-icon">' + escapeHtml(app.icon || "✦") + '</span><small>' + escapeHtml(app.group || cfg.name || "APLICACIÓN") + '</small><strong>' + escapeHtml(app.title) + '</strong><p>' + escapeHtml(app.description || "Abrir aplicación dentro de este espacio de trabajo.") + '</p><b>Abrir aplicación ↗</b></button>';
  nav.innerHTML = '<button class="fl-nav" data-home><span>⌂</span>Inicio</button>' + apps.map(app => '<button class="fl-nav" data-app="' + escapeHtml(app.id) + '"><span>' + escapeHtml(app.icon || "✦") + '</span>' + escapeHtml(app.title) + '</button>').join("");
  grid.innerHTML = apps.map(renderButton).join("");
  function closeMenu() { root.classList.remove("fl-menu-open"); }
  function sync(id) {
    const app = appById[id];
    nav.querySelectorAll("[data-app]").forEach(el => el.classList.toggle("active", el.dataset.app === id));
    nav.querySelector("[data-home]")?.classList.remove("active");
    title.textContent = app ? app.title : "Inicio";
  }
  function showHome(mode = "push") {
    active = "";
    nav.querySelectorAll("[data-app]").forEach(el => el.classList.remove("active"));
    nav.querySelector("[data-home]")?.classList.add("active");
    title.textContent = "Inicio";
    frame.removeAttribute("src");
    stage.hidden = true;
    welcome.hidden = false;
    closeMenu();
    if (mode === "push" && location.hash !== "#inicio") history.pushState({ madreFolderHome: true }, "", "#inicio");
    if (mode === "init" && location.hash !== "#inicio") history.replaceState({ madreFolderHome: true }, "", "#inicio");
  }
  function openApp(id, mode = "push") {
    const app = appById[id];
    if (!app) return;
    active = id; sync(id); closeMenu();
    try { localStorage.setItem(key, id); } catch (_) {}
    welcome.hidden = true;
    stage.hidden = false;
    loading.classList.remove("done");
    const target = new URL(app.url, location.href).href;
    if (frame.dataset.appKey !== id || frame.src !== target) {
      frame.dataset.appKey = id;
      frame.src = target;
    } else loading.classList.add("done");
    if (mode === "push" && location.hash !== "#" + id) history.pushState({ madreFolderApp: id }, "", "#" + id);
    if (mode === "init") history.replaceState({ madreFolderApp: id }, "", "#" + id);
    if (window.MADRE) window.MADRE.emit("folder-app-change", { folder: cfg.id, app: id, title: app.title });
  }
  function installBridge(doc, id) {
    if (!doc || !doc.head || !doc.body) return;
    doc.body.dataset.madreApp = id;
    const addLink = (linkId, href) => {
      if (doc.getElementById(linkId)) return;
      const link = doc.createElement("link");
      link.id = linkId; link.rel = "stylesheet"; link.href = href;
      doc.head.appendChild(link);
    };
    addLink("madre-shared-theme", themeUrl);
    addLink("madre-app-adapters", adaptersUrl);
    if (!doc.getElementById("madre-shared-runtime")) {
      const script = doc.createElement("script");
      script.id = "madre-shared-runtime"; script.src = runtimeUrl;
      doc.head.appendChild(script);
    }
    if (!doc.getElementById("madre-api-bridge")) {
      const apiScript = doc.createElement("script");
      apiScript.id = "madre-api-bridge"; apiScript.src = apiBridgeUrl;
      doc.head.appendChild(apiScript);
    }
    try { doc.defaultView.MADRE_FOLDER = Object.freeze({ id: cfg.id, app: id, title: appById[id]?.title || "" }); } catch (_) {}
  }
  frame.addEventListener("load", () => {
    try { installBridge(frame.contentDocument, frame.dataset.appKey || active); }
    catch (error) { console.warn("MADRE: no se pudo adaptar la aplicación", error); }
    loading.classList.add("done");
  });
  nav.addEventListener("click", event => {
    if (event.target.closest("[data-home]")) { showHome(); return; }
    const button = event.target.closest("[data-app]");
    if (button) openApp(button.dataset.app);
  });
  grid.addEventListener("click", event => {
    const button = event.target.closest("[data-open]");
    if (button) openApp(button.dataset.open);
  });
  document.getElementById("folderMenu").addEventListener("click", () => root.classList.toggle("fl-menu-open"));
  document.getElementById("folderBackdrop").addEventListener("click", closeMenu);
  back.addEventListener("click", () => history.back());
  forward.addEventListener("click", () => history.forward());
  function restore() {
    const id = location.hash.slice(1);
    if (id === "inicio" || !id) showHome("none");
    else if (appById[id]) openApp(id, "none");
  }
  window.addEventListener("popstate", restore);
  window.addEventListener("hashchange", restore);
  window.addEventListener("message", event => {
    if (event.origin !== location.origin || event.data?.source !== "madre-app") return;
    if (event.data.type === "navigate" && appById[event.data.app]) openApp(event.data.app);
    if (event.data.type === "config-change") {
      window.dispatchEvent(new CustomEvent("madre:config-change", { detail: event.data.config }));
      if (window.MADRE) window.MADRE.emit("config-relayed", event.data.config);
    } else if (event.data.type !== "navigate") {
      window.dispatchEvent(new CustomEvent("madre:" + event.data.type, { detail: event.data.detail }));
    }
  });
  const requested = location.hash.slice(1);
  let remembered = "";
  try { remembered = localStorage.getItem(key) || ""; } catch (_) {}
  const initial = appById[requested] ? requested : (appById[remembered] ? remembered : "");
  if (requested === "inicio") showHome("none");
  else if (initial) openApp(initial, "init");
  else showHome("none");
})();