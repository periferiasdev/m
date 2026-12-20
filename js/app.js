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
ontrario, usa un cierre informativo.
- Podcast: guion oral con presentación, introducción, desarrollo, contexto/datos y cierre. Atribuye declaraciones. Un guion no es audio y una voz sintética no es un testimonio real.
- Carrusel: exactamente ocho diapositivas, numeradas 1 a 8, con esta progresión: portada, hecho central, actores, dato, contexto, explicación, consecuencias, cierre/pregunta. Cada una lleva título, texto breve, visual y fuentes cuando correspondan. Si una placa no puede sostenerse, conserva el número, deja vacíos los campos no sustentados y explica la limitación en advertencias.
- Newsletter: asunto, preencabezado, título, introducción, síntesis, datos relevantes y cierre institucional. Incluye enlace únicamente si existe en las entradas.
- WhatsApp: apertura clara, información central y contexto mínimo en lenguaje directo. Incluye enlace únicamente si existe en las entradas; evita urgencia artificial.

ESTADOS Y DATOS AUSENTES
Cada formato debe tener estado «completo», «parcial» o «no_generado». Usa «completo» solo si puede redactarse responsablemente con la información disponible. Si falta evidencia, reduce el alcance y marca «parcial» o «no_generado», con el motivo en advertencias. Si se omite una incertidumbre de una pieza breve, regístrala en advertencias. Usa cadena vacía, lista vacía o null según el tipo de campo; no uses texto de relleno.

SALIDA
Devuelve únicamente JSON válido, sin Markdown, comentarios ni texto adicional. Respeta exactamente las claves, tipos y estructura siguientes. Mantén arrays vacíos cuando no haya elementos; no omitas claves. En «afirmaciones_referenciadas» usa los id de las fuentes declaradas en «unidad_editorial.fuentes»; si no existe fuente aplicable, usa []. El campo «fuentes» de cada formato contiene id de fuentes, no nuevas fuentes.
{
  "unidad_editorial": {
    "tema": "",
    "genero_posible": "noticia|entrevista|cronica|analisis|investigacion|explicador|comunicado|pendiente",
    "enfoque_propuesto": "",
    "material_suficiente": false,
    "hecho_central": "",
    "hechos_verificados": [{"afirmacion":"","fuentes":[],"evidencia":"","limites":""}],
    "afirmaciones_atribuidas": [{"afirmacion":"","autor":"","fuente":"","fecha":"","estado":"atribuido"}],
    "datos_y_contexto": [],
    "fuentes": [{"id":"F1","titulo":"","url":"","autor_o_institucion":"","fecha_publicacion":"","fecha_consulta":"","tipo":"","que_sostiene":"","limites":""}],
    "contradicciones": [],
    "pendientes": [],
    "advertencias": []
  },
  "formatos": {
    "articulo_web": {"estado":"completo","titulo":"","bajada":"","introduccion":"","secciones":[{"titulo":"","texto":"","afirmaciones_referenciadas":[]}],"cierre":"","fuentes":[],"seo":{"slug":"","meta_descripcion":"","palabras_clave":[],"etiquetas":[],"categoria":"","schema_org":null},"advertencias":[]},
    "reel_60s": {"estado":"completo","titulo":"","segmentos":[{"tiempo":"0-5","locucion":"","texto_pantalla":"","visual":""},{"tiempo":"5-15","locucion":"","texto_pantalla":"","visual":""},{"tiempo":"15-35","locucion":"","texto_pantalla":"","visual":""},{"tiempo":"35-50","locucion":"","texto_pantalla":"","visual":""},{"tiempo":"50-60","locucion":"","texto_pantalla":"","visual":""}],"advertencias":[]},
    "podcast_primera_hora": {"estado":"completo","titulo":"","bloques":[{"nombre":"","texto":""}],"advertencias":[]},
    "carrusel_instagram": {"estado":"completo","titulo":"","diapositivas":[{"numero":1,"titulo":"","texto":"","visual":"","fuentes":[]}],"advertencias":[]},
    "newsletter": {"estado":"completo","asunto":"","preencabezado":"","titulo":"","introduccion":"","sintesis":"","datos_relevantes":[],"enlace_articulo":null,"cierre":"","advertencias":[]},
    "whatsapp": {"estado":"completo","mensaje":"","enlace":null,"advertencias":[]}
  }
}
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
