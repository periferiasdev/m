function syncGlobalApiConfig() {
    try {
        const shared = JSON.parse(localStorage.getItem('madre:api-config:v1') || '{}');
        state.apiKey = shared.geminiKey || localStorage.getItem('madre_api_key') || '';
        state.openAIKey = shared.openAIKey || localStorage.getItem('madre_openai_api_key') || '';
        state.openAIModel = shared.openAIModel || 'gpt-4.1-mini';
        if (shared.geminiModel) {
            const select = document.getElementById('modelSelect');
            if (select) select.value = shared.geminiModel;
            const custom = document.getElementById('customModel');
            if (custom) custom.value = shared.customGeminiModel || '';
        }
    } catch (_) {}
}

function saveApiSettings() {
    const geminiKey = document.getElementById('apiKeyInput').value.trim();
    const openAIKey = document.getElementById('openAIKeyInput').value.trim();
    if (!geminiKey && !openAIKey) return showToast('Añade al menos una clave de API.', 'error');
    const shared = {
        geminiKey, openAIKey,
        geminiModel: document.getElementById('modelSelect').value,
        customGeminiModel: document.getElementById('customModel').value.trim(),
        openAIModel: state.openAIModel || 'gpt-4.1-mini'
    };
    localStorage.setItem('madre:api-config:v1', JSON.stringify(shared));
    localStorage.setItem('madre_api_key', geminiKey);
    localStorage.setItem('madre_openai_api_key', openAIKey);
    localStorage.setItem('nexus_gemini_key', geminiKey);
    syncGlobalApiConfig();
    updateApiUI();
    closeModal('apiModal');
    showToast('Configuración general de API guardada.');
}

function updateApiUI() {
    const status = document.getElementById('apiStatus');
    const hasGemini = Boolean(state.apiKey);
    const hasOpenAI = Boolean(state.openAIKey);
    const configured = hasGemini || hasOpenAI;
    const label = hasGemini && hasOpenAI ? 'Gemini · respaldo OpenAI'
        : hasGemini ? 'Gemini conectado' : hasOpenAI ? 'OpenAI conectado' : 'Desconectado';
    status.innerHTML = `<span class="w-2 h-2 rounded-full ${configured ? 'bg-green-500' : 'bg-red-400'}"></span> ${label}`;
    status.className = configured ? 'flex items-center gap-1 text-green-500' : 'flex items-center gap-1 text-red-400';
    document.getElementById('usageBar').style.width = configured ? '100%' : '0%';
}

function updateModelInput() {
    const custom = document.getElementById('modelSelect').value === 'custom';
    document.getElementById('customModel').classList.toggle('hidden', !custom);
}

function selectedModel() {
    const selected = document.getElementById('modelSelect').value;
    return selected === 'custom' ? document.getElementById('customModel').value.trim() : selected;
}

const toneInstructions = {
    periodistico: 'Periodístico e informativo. Prioriza hechos, claridad y atribución.',
    analitico: 'Analítico y profundo. Explica contexto, causas, consecuencias e incertidumbres con evidencia.',
    cercano: 'Cercano y comunitario. Usa lenguaje accesible y destaca el impacto local sin inventar testimonios.',
    urgente: 'Urgente y de último momento. Abre con el hecho confirmado y distingue lo que aún se desconoce. No inventes urgencia ni fechas.'
};

function providerError(message, status, code) {
    const error = new Error(message);
    error.providerStatus = status || 0;
    error.providerCode = code || '';
    error.networkFailure = !status;
    return error;
}

function canFallbackFromGemini(error) {
    return Boolean(error?.networkFailure || error?.providerStatus === 408 || error?.providerStatus === 429 ||
        error?.providerStatus >= 500 || error?.providerCode === 'RESOURCE_EXHAUSTED');
}

async function geminiRequest(model, payload) {
    syncGlobalApiConfig();
    let response;
    try {
        response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent?key=' + encodeURIComponent(state.apiKey), {
            method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(payload)
        });
    } catch {
        throw providerError('No se pudo conectar con Gemini.', 0);
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.error) {
        throw providerError(data.error?.message || 'Gemini respondió con un error (' + response.status + ').', response.status, data.error?.status);
    }
    return data;
}

async function openAIRequest(input, options = {}) {
    syncGlobalApiConfig();
    let response;
    try {
        response = await fetch('https://api.openai.com/v1/responses', {
            method: 'POST',
            headers: {'Content-Type': 'application/json', 'Authorization': 'Bearer ' + state.openAIKey},
            body: JSON.stringify({
                model: state.openAIModel || 'gpt-4.1-mini',
                input,
                ...(options.webSearch ? {tools: [{type: 'web_search'}], tool_choice: 'auto'} : {}),
                ...(options.json ? {text: {format: {type: 'json_object'}}} : {})
            })
        });
    } catch {
        throw new Error('No se pudo conectar con OpenAI. Revisa tu conexión y la clave de respaldo.');
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.error) throw new Error(data.error?.message || 'OpenAI respondió con un error (' + response.status + ').');
    return data;
}

function openAIOutputText(data) {
    if (typeof data.output_text === 'string') return data.output_text;
    return (data.output || []).flatMap(item => item.content || [])
        .filter(item => item.type === 'output_text' || item.type === 'text')
        .map(item => item.text || '').join('\n');
}

async function researchMaterial(model, material) {
    const date = new Date().toISOString().slice(0, 10);
    const question = 'Investiga con búsqueda web el siguiente tema para una redacción periodística. Fecha actual UTC: ' + date +
        '. Busca fuentes recientes y pertinentes, preferiblemente primarias. Resume hechos verificables, fechas, atribuciones y dudas. Distingue datos antiguos de novedades. No inventes información. Tema o material:\n' + material;
    let notes, sources = [], queries = [], searchSuggestions = '';
    if (state.apiKey) {
        try {
            const data = await geminiRequest(model, {contents: [{parts: [{text: question}]}], tools: [{google_search: {}}]});
            const candidate = data.candidates?.[0], metadata = candidate?.groundingMetadata;
            notes = (candidate?.content?.parts || []).filter(part => !part.thought).map(part => part.text || '').join('');
            sources = (metadata?.groundingChunks || []).map(chunk => chunk.web)
                .filter(web => typeof web?.uri === 'string' && /^https?:\/\//.test(web.uri))
                .map(web => ({title: web.title || web.uri, url: web.uri}));
            queries = metadata?.webSearchQueries || [];
            searchSuggestions = metadata?.searchEntryPoint?.renderedContent || '';
        } catch (error) {
            if (!state.openAIKey || !canFallbackFromGemini(error)) throw error;
            generationPhase = 'research';
            document.getElementById('progressMsg').innerText = 'Gemini no está disponible; investigando con OpenAI…';
            const data = await openAIRequest(question + '\n\nDevuelve un resumen factual breve con enlaces a las fuentes consultadas.', {webSearch: true});
            notes = openAIOutputText(data);
            const annotations = (data.output || []).flatMap(item => item.content || []).flatMap(item => item.annotations || []);
            sources = annotations.filter(item => item.type === 'url_citation' && item.url)
                .map(item => ({title: item.title || item.url, url: item.url}));
            sources = [...new Map(sources.map(source => [source.url, source])).values()];
        }
    } else {
        const data = await openAIRequest(question + '\n\nDevuelve un resumen factual breve con enlaces a las fuentes consultadas.', {webSearch: true});
        notes = openAIOutputText(data);
        const annotations = (data.output || []).flatMap(item => item.content || []).flatMap(item => item.annotations || []);
        sources = annotations.filter(item => item.type === 'url_citation' && item.url)
            .map(item => ({title: item.title || item.url, url: item.url}));
        sources = [...new Map(sources.map(source => [source.url, source])).values()];
    }
    if (!notes?.trim() || !sources.length) throw new Error('El proveedor de búsqueda no devolvió un resumen con fuentes verificables. Reintenta o desactiva la investigación.');
    return {notes, sources, queries, searchedAt: date, searchSuggestions};
}

function renderResearchPanel() {
    const panel = document.getElementById('researchPanel');
    if (!panel) return;
    const research = state.currentResearch;
    panel.hidden = !research;
    const list = document.getElementById('researchSources');
    const frame = document.getElementById('searchSuggestions');
    list.replaceChildren();
    if (!research) { frame.removeAttribute('srcdoc'); frame.hidden = true; return; }
    document.getElementById('researchSummary').textContent = 'Fuentes de búsqueda (' + research.sources.length + ')';
    research.sources.forEach(source => {
        const row = document.createElement('li'), link = document.createElement('a');
        link.textContent = source.title; link.href = source.url; link.target = '_blank'; link.rel = 'noopener noreferrer';
        row.append(link); list.append(row);
    });
    document.getElementById('researchDate').textContent = 'Consulta UTC · ' + research.searchedAt;
    document.getElementById('researchNotes').textContent = research.notes;
    frame.hidden = !research.searchSuggestions;
    if (research.searchSuggestions) frame.srcdoc = research.searchSuggestions;
    else frame.removeAttribute('srcdoc');
}

function buildEditorialPrompt(material, tone, research) {
    let prompt = PROMPT_TEMPLATE.replace('{{MATERIAL}}', () => material);
    prompt = 'Tono solicitado: ' + toneInstructions[tone] + '\n' + prompt;
    if (research) {
        prompt += '\nInvestigación web realizada el ' + research.searchedAt + '. Usa estos datos como contexto adicional. ' +
            'Atribuye los hechos a las fuentes listadas y conserva sus enlaces en fuentes. ' +
            'No presentes inferencias como hechos confirmados.\nNotas:\n' + research.notes +
            '\nFuentes:\n' + research.sources.map((s, i) => (i + 1) + '. ' + s.title + ' — ' + s.url).join('\n');
    }
    return prompt;
}

async function generateContentWithGemini(model, prompt) {
    const data = await geminiRequest(model, {
        contents: [{parts: [{text: prompt}]}],
        generationConfig: {responseMimeType: 'application/json'}
    });
    const rawJson = data.candidates?.[0]?.content?.parts?.filter(part => !part.thought).map(part => part.text || '').join('');
    if (!rawJson) throw new Error('Gemini no devolvió contenido. Intenta generar de nuevo.');
    try { return JSON.parse(rawJson); }
    catch { throw new Error('La respuesta de Gemini no tiene el formato esperado.'); }
}

async function generateContentWithOpenAI(prompt) {
    const data = await openAIRequest(prompt + '\n\nDevuelve solo el objeto JSON solicitado con unidad_editorial y exactamente seis formatos.', {json: true});
    const rawJson = openAIOutputText(data);
    if (!rawJson) throw new Error('OpenAI no devolvió contenido. Intenta generar de nuevo.');
    try { return JSON.parse(rawJson); }
    catch { throw new Error('La respuesta de OpenAI no tiene el formato JSON esperado.'); }
}

async function processMaterial() {
    if (generationActive) return;
    if (!requireAppliedEdits()) return;
    const material = document.getElementById('sourceText').value.trim();
    const researchEnabled = document.getElementById('researchEnabled').checked;
    const tone = document.getElementById('toneSelect').value;
    if (material.length < (researchEnabled ? 5 : 50)) return showToast(
        researchEnabled ? 'Escribe un tema de al menos 5 caracteres.' : 'Escribe al menos 50 caracteres de material.', 'error');
    if (!state.apiKey && !state.openAIKey) return openModal('apiModal');

    const loader = document.getElementById('loader');
    const progressMsg = document.getElementById('progressMsg');
    loader.classList.remove('hidden');
    document.getElementById('generateBtn').disabled = true;
    const model = selectedModel();
    if (state.apiKey && !model) {
        loader.classList.add('hidden');
        document.getElementById('generateBtn').disabled = false;
        return showToast('Indica el modelo personalizado.', 'error');
    }
    generationActive = true;
    generationPhase = researchEnabled ? 'research' : 'writing';
    const progressTimer = startGenerationProgress();

    try {
        const research = researchEnabled ? await researchMaterial(model, material) : null;
        generationPhase = 'writing';
        progressMsg.innerText = 'Redactando los formatos editoriales…';
        const prompt = buildEditorialPrompt(material, toneInstructions[tone] ? tone : 'periodistico', research);
        let parsed;
        if (state.apiKey) {
            try { parsed = await generateContentWithGemini(model, prompt); }
            catch (error) {
                if (!state.openAIKey || !canFallbackFromGemini(error)) throw error;
                progressMsg.innerText = 'Gemini no está disponible; continuando con OpenAI…';
                parsed = await generateContentWithOpenAI(prompt);
            }
        } else {
            progressMsg.innerText = 'Generando con OpenAI…';
            parsed = await generateContentWithOpenAI(prompt);
        }
        progressMsg.innerText = 'Procesando los formatos editoriales…';
        if (!parsed || typeof parsed !== 'object') throw new Error('La respuesta está incompleta.');
        const formats = ['articulo_web', 'reel_60s', 'podcast_primera_hora', 'carrusel_instagram', 'newsletter', 'whatsapp'];
        if (!parsed.unidad_editorial || typeof parsed.unidad_editorial !== 'object' || !parsed.formatos ||
            !formats.every(key => parsed.formatos[key] && typeof parsed.formatos[key] === 'object')) {
            throw new Error('La respuesta debe incluir la base editorial y los seis formatos. Intenta generar de nuevo.');
        }
        if (!Array.isArray(parsed.formatos.carrusel_instagram.diapositivas) || parsed.formatos.carrusel_instagram.diapositivas.length !== 8) {
            throw new Error('El carrusel debe incluir exactamente ocho diapositivas. Intenta generar de nuevo.');
        }
        if (!Array.isArray(parsed.formatos.reel_60s.segmentos) || parsed.formatos.reel_60s.segmentos.length !== 5) {
            throw new Error('El Reel debe incluir sus cinco bloques temporales. Intenta generar de nuevo.');
        }
        state.currentContent = parsed;
        state.currentResearch = research;
        state.currentTone = toneInstructions[tone] ? tone : 'periodistico';
        renderResearchPanel();
        renderCurrentTab();
        showToast('Contenido atomizado correctamente');
    } catch (err) {
        console.error(err);
        showToast(err.message, 'error');
    } finally {
        clearInterval(progressTimer);
        generationActive = false;
        loader.classList.add('hidden');
        document.getElementById('generateBtn').disabled = false;
    }
}
