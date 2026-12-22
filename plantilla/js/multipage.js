(() => {
  const apps = {
    inicio: { title: "Inicio", home: true },
    studio: { title: "MADRE Studio", url: "../index.html" },
    motor: { title: "Motor editorial", url: "../motor.html" },
    studioV2: { title: "MADRE Studio V2", url: "../index3-v4.html" },
    audio: { title: "Audio TTS", url: "../audioTTS/index.html" },
    version: { title: "MADRE V1", url: "../v1/index.html" }
  };
  const nav = document.getElementById("appNav");
  const frame = document.getElementById("appFrame");
  const stage = document.getElementById("appStage");
  const welcome = document.getElementById("welcomeView");
  const loading = document.getElementById("loadingState");
  const title = document.getElementById("pageTitle");
  const sidebar = document.getElementById("sidebar");
  const backdrop = document.getElementById("backdrop");
  const themeUrl = new URL("css/app-theme.css", location.href).href;
  const adaptersUrl = new URL("css/app-adapters.css", location.href).href;
  const runtimeUrl = new URL("js/shared-runtime.js", location.href).href;
  let active = "";
  const configKey = "madre:last-app";
  function closeMenu() {
    sidebar.classList.remove("open"); backdrop.classList.remove("show");
    document.getElementById("menuToggle").setAttribute("aria-expanded", "false");
  }
  function syncNav(key) {
    document.querySelectorAll(".nav-link").forEach(button => button.classList.toggle("active", button.dataset.app === key));
    title.textContent = apps[key].title;
  }
  function openApp(key, mode = "push") {
    const app = apps[key]; if (!app) return;
    active = key; syncNav(key); closeMenu();
    try { localStorage.setItem(configKey, key); } catch (_) {}
    if (app.home) {
      frame.removeAttribute("src"); stage.hidden = true; welcome.hidden = false;
    } else {
      welcome.hidden = true; stage.hidden = false; loading.classList.remove("done");
      const target = new URL(app.url, location.href).href;
      if (frame.src !== target) frame.src = target;
      else loading.classList.add("done");
    }
    if (mode === "push" && location.hash !== "#" + key) history.pushState({ madreApp: key }, "", "#" + key);\n    if (mode === "init") history.replaceState({ madreApp: key }, "", "#" + key);
    if (window.MADRE) window.MADRE.emit("app-change", { app: key, title: app.title });
  }
  function installBridge(doc, key) {
    if (!doc || !doc.body || !doc.head) return;
    doc.body.dataset.madreApp = key;
    const addLink = (id, href) => {
      if (doc.getElementById(id)) return;
      const link = doc.createElement("link"); link.id = id; link.rel = "stylesheet"; link.href = href; doc.head.appendChild(link);
    };
    addLink("madre-shared-theme", themeUrl);
    addLink("madre-app-adapters", adaptersUrl);
    if (!doc.getElementById("madre-shared-runtime")) {
      const script = doc.createElement("script"); script.id = "madre-shared-runtime"; script.src = runtimeUrl;
      doc.head.appendChild(script);
    }
  }
  frame.addEventListener("load", () => {
    try { installBridge(frame.contentDocument, active); }
    catch (error) { console.warn("No se pudo conectar el entorno MADRE:", error); }
    loading.classList.add("done");
  });
  nav.addEventListener("click", event => {
    const button = event.target.closest("[data-app]"); if (button) openApp(button.dataset.app);
  });
  document.querySelectorAll("[data-open]").forEach(button => button.addEventListener("click", () => openApp(button.dataset.open)));
  document.getElementById("menuToggle").addEventListener("click", () => {
    const isOpen = sidebar.classList.toggle("open"); backdrop.classList.toggle("show", isOpen);
    document.getElementById("menuToggle").setAttribute("aria-expanded", String(isOpen));
  });
  backdrop.addEventListener("click", closeMenu);
  document.getElementById("historyBack").addEventListener("click", () => history.back());
  document.getElementById("historyForward").addEventListener("click", () => history.forward());
  function restoreFromHistory() {
    const key = location.hash.slice(1);
    if (apps[key]) openApp(key, "none");
  }
  window.addEventListener("popstate", restoreFromHistory);
  window.addEventListener("hashchange", restoreFromHistory);
  window.addEventListener("message", event => {
    if (event.origin !== location.origin || event.data?.source !== "madre-app") return;
    if (event.data.type === "navigate" && apps[event.data.app]) openApp(event.data.app);
    if (event.data.type === "config-change") window.dispatchEvent(new CustomEvent("madre:config-change", { detail: event.data.config }));\n    else if (event.data.type !== "navigate") window.dispatchEvent(new CustomEvent("madre:" + event.data.type, { detail: event.data.detail }));
  });
  const requested = location.hash.slice(1);
  let remembered = "";
  try { remembered = localStorage.getItem(configKey) || ""; } catch (_) {}
  openApp(apps[requested] ? requested : (apps[remembered] ? remembered : "inicio"), "init");
})();