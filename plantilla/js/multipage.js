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
  const themeUrl = new URL("css/app-theme.css", window.location.href).href;
  let active = "";

  function closeMenu() {
    sidebar.classList.remove("open");
    backdrop.classList.remove("show");
    document.getElementById("menuToggle").setAttribute("aria-expanded", "false");
  }
  function openApp(key, updateHash = true) {
    const app = apps[key];
    if (!app) return;
    active = key;
    document.querySelectorAll(".nav-link").forEach(button => button.classList.toggle("active", button.dataset.app === key));
    title.textContent = app.title;
    closeMenu();
    if (app.home) {
      frame.removeAttribute("src");
      stage.hidden = true;
      welcome.hidden = false;
    } else {
      welcome.hidden = true;
      stage.hidden = false;
      loading.classList.remove("done");
      const target = new URL(app.url, window.location.href).href;
      if (frame.src !== target) frame.src = target;
      else loading.classList.add("done");
    }
    if (updateHash) history.replaceState(null, "", "#" + key);
  }
  frame.addEventListener("load", () => {
    try {
      const doc = frame.contentDocument;
      if (doc && !doc.getElementById("madre-shared-theme")) {
        const link = doc.createElement("link");
        link.id = "madre-shared-theme";
        link.rel = "stylesheet";
        link.href = themeUrl;
        doc.head.appendChild(link);
      }
    } catch (error) {
      console.warn("No se pudo aplicar el tema compartido:", error);
    }
    loading.classList.add("done");
  });
  nav.addEventListener("click", event => {
    const button = event.target.closest("[data-app]");
    if (button) openApp(button.dataset.app);
  });
  document.querySelectorAll("[data-open]").forEach(button => button.addEventListener("click", () => openApp(button.dataset.open)));
  document.getElementById("menuToggle").addEventListener("click", () => {
    const isOpen = sidebar.classList.toggle("open");
    backdrop.classList.toggle("show", isOpen);
    document.getElementById("menuToggle").setAttribute("aria-expanded", String(isOpen));
  });
  backdrop.addEventListener("click", closeMenu);
  window.addEventListener("hashchange", () => {
    const key = location.hash.slice(1);
    if (apps[key] && key !== active) openApp(key, false);
  });
  const initial = location.hash.slice(1);
  openApp(apps[initial] ? initial : "inicio", false);
})();