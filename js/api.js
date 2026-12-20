function saveApiKey() {
            const key = document.getElementById('apiKeyInput').value.trim();
            if (!key.startsWith('AQ')) return showToast('API Key no válida', 'error');
            state.apiKey = key;
            localStorage.setItem('madre_api_key', key);
            updateApiUI(true);
            closeModal('apiModal');
            showToast('API Key vinculada con éxito');
        }

        function updateApiUI(connected) {
            const status = document.getElementById('apiStatus');
            status.innerHTML = connected ? `<span class="w-2 h-2 rounded-full bg-green-500"></span> Conectado` : `<span class="w-2 h-2 rounded-full bg-red-400"></span> Desconectado`;
            status.className = connected ? 'flex items-center gap-1 text-green-500' : 'flex items-center gap-1 text-red-400';
            document.getElementById('usageBar').style.width = connected ? '100%' : '0%';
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

        async function researchMaterial(model, material) {
            const date = new Date().toISOString().slice(0,10);
            const question = 'Investiga con Google Search el siguiente tema para una redacción periodística. ' +
                'Fecha actual UTC: ' + date + '. Busca fuentes recientes y pertinentes, preferiblemente primarias. ' +
                'Resume hechos verificables, fechas, atribuciones y dudas. Distingue datos antiguos de novedades. ' +
                'No inventes información. Tema o material:\n' + material;
            const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent?key=' + state.apiKey, {
                method:'POST', headers:{'Content-Type':'application/json'},
                body:JSON.stringify({contents:[{parts:[{text:question}]}], tools:[{google_search:{}}]})
            });
            const data = await response.json();
            if (!response.ok || data.error) throw new Error(data.error?.message || 'Google Search respondió con error ' + response.status + '.');
            const candidate = data.candidates?.[0];
            const metadata = candidate?.groundingMetadata;
            const notes = (candidate?.content?.parts || []).filter(part => !part.thought).map(part => part.text || '').join('');
            const sources = (metadata?.groundingChunks || []).map(chunk => chunk.web)
                .filter(web => typeof web?.uri === 'string' && (web.uri.startsWith('https://') || web.uri.startsWith('http://')))
                .map(web => ({title:web.title || web.uri, url:web.uri}));
            if (!notes.trim() || !sources.length) throw new Error('Gemini no devolvió fuentes verificables de Google Search. Reintenta o desactiva la investigación.');
            return {notes, sources, queries:metadata.webSearchQueries || [], searchedAt:date,
                searchSuggestions:metadata.searchEntryPoint?.renderedContent || ''};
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
            document.getElementById('researchSummary').textContent = 'Fuentes de Google Search (' + research.sources.length + ')';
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
                    '\nFuentes:\n' + research.sources.map((s,i) => (i+1) + '. ' + s.title + ' — ' + s.url).join('\n');
            }
            return prompt;
        }

        async function processMaterial() {
            if (generationActive) return;
            if (!requireAppliedEdits()) return;
            const material = document.getElementById('sourceText').value.trim();
            const researchEnabled = document.getElementById('researchEnabled').checked;
            const tone = document.getElementById('toneSelect').value;
            if (material.length < (researchEnabled ? 5 : 50)) return showToast(
                researchEnabled ? 'Escribe un tema de al menos 5 caracteres.' : 'Escribe al menos 50 caracteres de material.', 'error');
            if (!state.apiKey) return openModal('apiModal');

            const loader = document.getElementById('loader');
            const progressMsg = document.getElementById('progressMsg');
            loader.classList.remove('hidden');
            document.getElementById('generateBtn').disabled = true;

            const model = selectedModel();
            if (!model) {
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
                const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${state.apiKey}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        contents: [{ parts: [{ text: prompt }] }],
                        generationConfig: { responseMimeType: "application/json" }
                    })
                });

                progressMsg.innerText = 'Procesando los formatos editoriales…';
                if (!response.ok) {
                    const detail = await response.json().catch(() => null);
                    throw new Error(detail?.error?.message || 'Gemini respondió con un error (' + response.status + ').');
                }
                const data = await response.json();
                if (data.error) throw new Error(data.error.message);

                const rawJson = data.candidates?.[0]?.content?.parts?.filter(part => !part.thought).map(part => part.text || '').join('');
                if (!rawJson) throw new Error('Gemini no devolvió contenido. Intenta generar de nuevo.');
                let parsed;
                try { parsed = JSON.parse(rawJson); }
                catch { throw new Error('La respuesta no tiene el formato esperado. Intenta generar de nuevo.'); }
                if (!parsed || typeof parsed !== 'object') throw new Error('La respuesta está incompleta.');
                const formats = ['madre','seo','video','podcast','social','news','wa'];
                if (!formats.every(key => parsed[key] != null && String(parsed[key]).trim())) {
                    throw new Error('Faltan formatos en la respuesta. Intenta generar de nuevo.');
                }
                state.currentContent = Object.fromEntries(formats.map(key => [key, parsed[key]]));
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
