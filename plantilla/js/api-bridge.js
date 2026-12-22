(() => {
  if (window.__MADRE_API_BRIDGE__) return;
  window.__MADRE_API_BRIDGE__ = true;

  const CONFIG_KEY = "madre:api-config:v1";
  const rawGet = Storage.prototype.getItem;
  const rawSet = Storage.prototype.setItem;
  const rawRemove = Storage.prototype.removeItem;
  const isLocal = store => store === window.localStorage;
  const readConfig = () => {
    try {
      const saved = JSON.parse(rawGet.call(localStorage, CONFIG_KEY) || "{}");
      if (saved.geminiKey || saved.openAIKey || saved.geminiModel || saved.openAIModel) return saved;
    } catch (_) {}
    // Importa una sola vez la configuración antigua para no perder claves ya guardadas.
    const legacyKey = rawGet.call(localStorage, "madre_api_key") ||
      rawGet.call(localStorage, "nexus_gemini_key") ||
      rawGet.call(localStorage, "gemini_api_key") ||
      rawGet.call(localStorage, "pro_studio_gemini_key") ||
      rawGet.call(localStorage, "gemini_tts_key") || "";
    const legacyModel = rawGet.call(localStorage, "nexus_gemini_model") || "gemini-3.8-flash";
    const migrated = {
      geminiKey: legacyKey,
      openAIKey: rawGet.call(localStorage, "madre_openai_api_key") || "",
      geminiModel: legacyModel,
      customGeminiModel: "",
      openAIModel: "gpt-4.1-mini"
    };
    if (legacyKey) {
      try { rawSet.call(localStorage, CONFIG_KEY, JSON.stringify(migrated)); } catch (_) {}
    }
    return migrated;
  };
  const selectedModel = config => config.geminiModel === "custom"
    ? (config.customGeminiModel || "gemini-3.8-flash")
    : (config.geminiModel || "gemini-3.8-flash");
  const keyAliases = new Set([
    "madre_api_key", "nexus_gemini_key", "gemini_api_key",
    "pro_studio_gemini_key", "gemini_tts_key", "apiKey", "api_key"
  ]);
  const modelAliases = new Set(["nexus_gemini_model", "gemini_model", "selectedGeminiModel"]);

  // Las apps antiguas reciben la clave general al leer sus nombres de almacenamiento históricos.
  Storage.prototype.getItem = function(key) {
    if (isLocal(this)) {
      const config = readConfig();
      if (keyAliases.has(String(key))) return config.geminiKey || null;
      if (key === "madre_openai_api_key") return config.openAIKey || null;
      if (modelAliases.has(String(key))) return selectedModel(config);
    }
    return rawGet.call(this, key);
  };
  // Bloquea la creación de nuevas claves/modelos locales independientes.
  Storage.prototype.setItem = function(key, value) {
    if (isLocal(this) && (keyAliases.has(String(key)) || key === "madre_openai_api_key" || modelAliases.has(String(key))) ) return;
    return rawSet.call(this, key, value);
  };
  Storage.prototype.removeItem = function(key) {
    if (isLocal(this) && (keyAliases.has(String(key)) || key === "madre_openai_api_key" || modelAliases.has(String(key)))) return;
    return rawRemove.call(this, key);
  };

  // Toda petición Gemini utiliza la clave y el modelo definidos en Configurar API.
  const nativeFetch = window.fetch.bind(window);
  window.fetch = function(input, init = {}) {
    const config = readConfig();
    const requestInput = input;
    const isRequest = typeof Request !== "undefined" && input instanceof Request;
    let rawUrl = typeof input === "string" ? input : (input && input.url) || String(input);
    let url;
    try { url = new URL(rawUrl, location.href); } catch (_) { return nativeFetch(input, init); }
    const options = {...init};
    if (/generativelanguage\.googleapis\.com$/i.test(url.hostname) && url.pathname.includes("/models/") && url.pathname.includes(":generateContent") && !/tts/i.test(url.pathname)) {
      const model = selectedModel(config);
      url.pathname = url.pathname.replace(/\/models\/[^/]+(?=:)/, "/models/" + encodeURIComponent(model));
      if (config.geminiKey) url.searchParams.set("key", config.geminiKey);
      input = url.href;
    } else if (url.hostname === "api.openai.com" && /\/(responses|chat\/completions)$/.test(url.pathname)) {
      if (config.openAIKey) {
        const headers = new Headers(options.headers || (input instanceof Request ? input.headers : undefined));
        headers.set("Authorization", "Bearer " + config.openAIKey);
        options.headers = headers;
      }
      if (typeof options.body === "string") {
        try {
          const body = JSON.parse(options.body);
          body.model = config.openAIModel || "gpt-4.1-mini";
          options.body = JSON.stringify(body);
        } catch (_) {}
      }
      input = url.href;
    }
    if (isRequest) return nativeFetch(new Request(url.href, requestInput), options);
    return nativeFetch(input, options);
  };

  const openGlobalSettings = () => {
    try { window.top.postMessage({source:"madre-app", type:"open-global-api"}, location.origin); } catch (_) {}
  };
  ["openApiKeyModal", "openApiModal", "openSettings", "showApiModal", "configureApi"].forEach(name => {
    try { if (typeof window[name] === "function") window[name] = openGlobalSettings; } catch (_) {}
  });
  if (typeof window.openModal === "function") { const originalOpenModal = window.openModal; window.openModal = id => /api|key/i.test(String(id)) ? openGlobalSettings() : originalOpenModal(id); }
  ["checkApiKey", "checkApiKeyStatus"].forEach(name => { try { if (typeof window[name] === "function") window[name](); } catch (_) {} });
  window.addEventListener("message", event => {
    if (event.origin !== location.origin || event.data?.source !== "madre-portal") return;
    if (event.data.type === "api-config-change") {
      window.dispatchEvent(new CustomEvent("madre:api-config-change", {detail: readConfig()}));
    }
  });

  const style = document.createElement("style");
  style.id = "madre-global-api-lock";
  style.textContent = [
    "#modalApiKey,#apiKeyModal,#apiModal,[id*='modalApiKey'],[id*='ApiKeyModal'],#api-key-modal,#modal-api-key,#api-config-modal,[id*=api][id*=modal]{display:none!important}",
    "input#apiKeyInput,input#inputApiKey,input#gemini-api-key,input#geminiApiKey,input#apiKey,input#api-key-input,input#customApiKeyInput,input[id*=apiKey i],input[id*=api-key i],input[id*=key i]{display:none!important}",
    "label[for='apiKeyInput'],label[for='inputApiKey'],label[for='gemini-api-key'],label[for='geminiApiKey'],label[for='apiKey'],label[for='api-key-input'],label[for='customApiKeyInput']{display:none!important}",
    "#modelSelect,#geminiModelSelect,#topbarModelSelect,#selectGeminiModel,#modalModelSelect,#modelSelector,#customModel,#inputCustomModel{display:none!important}"
  ].join("");
  (document.head || document.documentElement).appendChild(style);

  document.querySelectorAll("#settingsModal").forEach(modal => { if (modal.querySelector("input[id*=key i]")) modal.style.display = "none"; });
  document.querySelectorAll("input[id*=key i]").forEach(input => { const group = input.closest(".form-group,.p-5,.space-y-3"); if (group && /api|gemini|clave|key/i.test(group.textContent || "")) group.style.display = "none"; });
  document.addEventListener("click", event => {
    const target = event.target.closest("[onclick*='openApiKeyModal'],[onclick*='openApiModal'],[onclick*='openSettings'],[onclick*='saveApiKey'],[onclick*='saveGeminiKey'],[onclick*='testGeminiKey']");
    if (!target) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    openGlobalSettings();
  }, true);

  window.MADRE_API = Object.freeze({
    getConfig: readConfig,
    getGeminiKey: () => readConfig().geminiKey || "",
    getGeminiModel: () => selectedModel(readConfig()),
    getOpenAIKey: () => readConfig().openAIKey || "",
    getOpenAIModel: () => readConfig().openAIModel || "gpt-4.1-mini",
    openSettings: openGlobalSettings
  });
})();