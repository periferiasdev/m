(() => {
  const KEY = "madre:api-config:v1";
  const $ = id => document.getElementById(id);
  const rawRead = () => { try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (_) { return {}; } };
  const write = () => {
    const modelChoice = $("globalGeminiModel").value;
    const config = {
      geminiKey: $("globalGeminiKey").value.trim(),
      openAIKey: $("globalOpenAIKey").value.trim(),
      geminiModel: modelChoice,
      customGeminiModel: modelChoice === "custom" ? $("globalCustomGeminiModel").value.trim() : "",
      openAIModel: $("globalOpenAIModel").value
    };
    if (!config.geminiKey && !config.openAIKey) { alert("Añade al menos una clave de API."); return; }
    if (modelChoice === "custom" && !config.customGeminiModel) { alert("Escribe el ID del modelo Gemini personalizado."); return; }
    localStorage.setItem(KEY, JSON.stringify(config));
    localStorage.setItem("madre_api_key", config.geminiKey);
    localStorage.setItem("madre_openai_api_key", config.openAIKey);
    localStorage.setItem("nexus_gemini_key", config.geminiKey);
    // Alias de compatibilidad escritos exclusivamente desde esta configuración central.
    localStorage.setItem("gemini_api_key", config.geminiKey);
    localStorage.setItem("pro_studio_gemini_key", config.geminiKey);
    localStorage.setItem("gemini_tts_key", config.geminiKey);
    const chosenModel = config.geminiModel === "custom" ? config.customGeminiModel : config.geminiModel;
    if (chosenModel) localStorage.setItem("nexus_gemini_model", chosenModel);
    window.dispatchEvent(new CustomEvent("madre:api-config-change", {detail: config}));
    document.querySelectorAll("#appFrame,#folderFrame").forEach(frame => { try { frame.contentWindow.postMessage({source:"madre-portal",type:"api-config-change"}, location.origin); } catch (_) {} });
    close();
  };
  const open = () => {
    const c = rawRead();
    $("globalGeminiKey").value = c.geminiKey || localStorage.getItem("madre_api_key") || localStorage.getItem("nexus_gemini_key") || localStorage.getItem("gemini_api_key") || localStorage.getItem("pro_studio_gemini_key") || localStorage.getItem("gemini_tts_key") || "";
    $("globalOpenAIKey").value = c.openAIKey || localStorage.getItem("madre_openai_api_key") || "";
    $("globalGeminiModel").value = c.geminiModel || localStorage.getItem("nexus_gemini_model") || "gemini-3.8-flash";
    $("globalCustomGeminiModel").value = c.customGeminiModel || "";
    $("globalCustomGeminiModel").hidden = $("globalGeminiModel").value !== "custom";
    $("globalOpenAIModel").value = c.openAIModel || "gpt-4.1-mini";
    $("globalApiModal").hidden = false;
    $("globalGeminiKey").focus();
  };
  const close = () => { $("globalApiModal").hidden = true; };
  document.addEventListener("DOMContentLoaded", () => {
    $("openGlobalApi")?.addEventListener("click", open);
    $("cancelGlobalApi")?.addEventListener("click", close);
    $("saveGlobalApi")?.addEventListener("click", write);
    $("globalGeminiModel")?.addEventListener("change", () => { $("globalCustomGeminiModel").hidden = $("globalGeminiModel").value !== "custom"; });
    $("globalApiModal")?.addEventListener("click", e => { if (e.target === $("globalApiModal")) close(); });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && $("globalApiModal") && !$("globalApiModal").hidden) close(); });
  });
  window.MADRE_API_SETTINGS = Object.freeze({open, read: rawRead, key: KEY});
})();