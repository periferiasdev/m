let state = {
            apiKey: localStorage.getItem('madre_api_key') || '',
            openAIKey: localStorage.getItem('madre_openai_api_key') || '',
            openAIModel: 'gpt-4.1-mini',
            activeTab: 'madre',
            currentContent: null,
            currentResearch: null,
            currentTone: 'periodistico',
            history: JSON.parse(localStorage.getItem('madre_history')) || []
        };

        const PROMPT_TEMPLATE = `
Eres un editor periodístico. Genera JSON válido con exactamente las siete claves indicadas.
Usa hechos del material de origen y, cuando exista, de la investigación web proporcionada. No inventes fuentes, citas ni estadísticas.
Si falta información, usa [Dato Pendiente]. Escribe en español.
Los textos pueden contener Markdown para negritas, listas y citas.
Devuelve objetos con esta estructura:
"madre": {"titulo":"","bajada":"","introduccion":"","secciones":[{"titulo":"","texto":""}],"fuentes":[],"datos_pendientes":[]}
"seo": {"titulo_seo":"","meta_descripcion":"","slug":"","palabras_clave":[],"articulo":{"titulo":"","bajada":"","introduccion":"","secciones":[{"titulo":"","texto":""}],"fuentes":[]}}
"video": {"titulo":"","segmentos":[{"tiempo":"","locucion":"","visual":"","texto_pantalla":""}]}
"podcast": {"titulo":"","bloques":[{"nombre":"","texto":""}]}
"social": {"titulo":"","diapositivas":[{"titulo":"","texto":"","visual":""}]}
"news": {"asunto":"","preencabezado":"","titulo":"","cuerpo":"","llamada_accion":""}
"wa": {"mensaje":""}
Video debe durar 60 segundos con segmentos de 0-5, 5-15, 15-35, 35-50 y 50-60.
Instagram debe tener exactamente 8 diapositivas. Podcast incluye apertura, introducción, desarrollo y cierre.
La newsletter y WhatsApp deben incluir llamadas a la acción solo cuando correspondan.
El material entre las marcas es la fuente editorial.
<material>
{{MATERIAL}}
</material>
`;

        // Initialize
        window.onload = () => {
            lucide.createIcons();
            document.getElementById('apiKeyInput').value = state.apiKey;
            document.getElementById('openAIKeyInput').value = state.openAIKey;
            updateModelInput();
            updateEditorToolbar();
            document.addEventListener('click', event => {
                const menu = document.getElementById('editorMenu');
                if (menu.open && !menu.contains(event.target)) menu.open = false;
            });
            document.addEventListener('keydown', event => {
                const menu = document.getElementById('editorMenu');
                if (event.key === 'Escape' && menu.open) {
                    menu.open = false;
                    menu.querySelector('summary').focus();
                }
            });
            updateApiUI();
            renderHistory();
        };

        // UI Helpers
        function toggleSidebar() {
            document.getElementById('sidebar').classList.toggle('-translate-x-full');
        }

        let generationActive = false;
        let generationPhase = 'writing';
        function newProject() {
            if (generationActive) return showToast('Espera a que termine la generación.', 'error');
            const source = document.getElementById('sourceText');
            if ((state.currentContent || source.value.trim() || hasEditorDrafts()) &&
                !window.confirm('¿Crear un proyecto nuevo? Guarda el actual en el historial si quieres conservarlo.')) return;
            state.currentContent = null;
            state.currentResearch = null;
            state.currentTone = 'periodistico';
            document.getElementById('toneSelect').value = 'periodistico';
            document.getElementById('researchEnabled').checked = false;
            renderResearchPanel();
            Object.keys(editorDrafts).forEach(key => delete editorDrafts[key]);
            source.value = '';
            navTo('workspace');
            setTab('madre');
            const placeholder = document.createElement('p');
            placeholder.className = 'text-slate-500 text-center py-20';
            placeholder.textContent = 'El contenido generado aparecerá aquí.';
            document.getElementById('outputContent').replaceChildren(placeholder);
            document.getElementById('wordCount').innerText = '0 palabras';
            document.getElementById('readingTime').innerText = '0 min lectura';
            showToast('Nuevo proyecto preparado');
        }

        function startGenerationProgress() {
            const status = document.getElementById('progressMsg');
            const messages = () => generationPhase === 'research'
                ? ['Investigando en la web…','Esperando fuentes de la búsqueda…','La investigación puede tardar unos momentos…']
                : ['Esperando respuesta del proveedor…','La IA está preparando la respuesta…','La generación puede tardar unos momentos…'];
            let index = 0;
            status.innerText = messages()[index];
            return setInterval(() => {
                index = (index + 1) % messages().length;
                status.innerText = messages()[index];
            }, 5000);
        }

        function navTo(view) {
            const views = ['workspaceView', 'historyView', 'faqView'];
            views.forEach(v => document.getElementById(v).classList.add('hidden'));
            document.getElementById(view + 'View').classList.remove('hidden');
            document.getElementById('viewTitle').innerText = ({ workspace: 'Workspace', history: 'Historial', faq: 'Ayuda' })[view];
            document.querySelectorAll('[data-view]').forEach(item => {
                const active = item.dataset.view === view;
                item.classList.toggle('text-rose-400', active);
                item.classList.toggle('bg-white/5', active);
                item.classList.toggle('text-slate-400', !active);
            });
            if (window.innerWidth < 1024 && !document.getElementById('sidebar').classList.contains('-translate-x-full')) toggleSidebar();
        }

        function openModal(id) { document.getElementById(id).classList.remove('hidden'); }
        function closeModal(id) { document.getElementById(id).classList.add('hidden'); }

        function showToast(msg, type = 'success') {
            const toast = document.createElement('div');
            toast.className = `glass px-6 py-4 rounded-2xl border-l-4 shadow-2xl flex items-center gap-3 animate-fade-in transition-all duration-300 ${type === 'success' ? 'border-rose-500' : 'border-amber-500'}`;
            toast.innerHTML = `<i data-lucide="${type === 'success' ? 'check' : 'alert-circle'}" class="w-4 h-4 text-rose-500"></i> <span class="text-sm font-medium">${msg}</span>`;
            document.getElementById('toastContainer').appendChild(toast);
            lucide.createIcons();
            setTimeout(() => { toast.style.opacity = '0'; setTimeout(() => toast.remove(), 300); }, 3000);
        }
