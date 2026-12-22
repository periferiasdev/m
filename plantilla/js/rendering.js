function setTab(tab) {
            state.activeTab = tab;
            editorMode = editorDrafts[tab] !== undefined ? 'edit' : 'preview';
            document.querySelectorAll('.tab-btn').forEach(btn => {
                btn.classList.remove('active-tab');
                btn.classList.add('text-slate-400');
            });
            document.getElementById('tab-' + tab).classList.add('active-tab');
            document.getElementById('tab-' + tab).classList.remove('text-slate-400');
            renderCurrentTab();
        }

const legacyFormatKeys = {articulo_web:'seo',reel_60s:'video',podcast_primera_hora:'podcast',carrusel_instagram:'social',newsletter:'news',whatsapp:'wa'};
function getFormatValue(tab) {
    if (state.currentContent?.formatos) return state.currentContent.formatos[tab];
    const legacyKey = legacyFormatKeys[tab];
    return state.currentContent?.[legacyKey] ?? (tab === 'articulo_web' ? state.currentContent?.madre : undefined);
}
function setFormatValue(tab, value) {
    if (state.currentContent?.formatos) state.currentContent.formatos[tab] = value;
    else state.currentContent[legacyFormatKeys[tab] || tab] = value;
}

        function formatContent(value) {
            if (typeof value === 'string') return value;
            if (Array.isArray(value)) return value.map(formatContent).join('\n\n');
            if (value && typeof value === 'object') {
                return Object.entries(value).map(([key, val]) => key + ': ' + formatContent(val)).join('\n');
            }
            return value == null ? '' : String(value);
        }

        async function copyCurrentTab() {
            if (!requireAppliedEdits()) return;
            if (!state.currentContent) return showToast('Primero genera contenido.', 'error');
            try {
                await navigator.clipboard.writeText(editorialMarkdown(state.activeTab,getFormatValue(state.activeTab)));
                showToast('Copiado al portapapeles');
            } catch {
                showToast('No se pudo copiar. Selecciona el texto y cópialo manualmente.', 'error');
            }
        }

        function saveToHistory() {
            if (!requireAppliedEdits()) return;
            if (!state.currentContent) return;
            const entry = {
                id: Date.now(),
                date: new Date().toLocaleString(),
                title: (getFormatValue('articulo_web')?.titulo || state.currentContent.unidad_editorial?.tema || formatContent(getFormatValue('articulo_web'))).substring(0, 60) + '...',
                data: state.currentContent,
                research: state.currentResearch,
                tone: state.currentTone
            };
            state.history.unshift(entry);
            localStorage.setItem('madre_history', JSON.stringify(state.history));
            renderHistory();
            showToast('Proyecto guardado en historial');
        }

        function renderHistory() {
            const grid = document.getElementById('historyGrid');
            const query = (document.getElementById('historySearch')?.value || '').trim().toLocaleLowerCase('es');
            const filteredHistory = state.history.filter(item =>
                [item.title, item.date, ...Object.values(item.data || {}).map(formatContent)]
                    .join(' ').toLocaleLowerCase('es').includes(query));
            if (filteredHistory.length === 0) {
                grid.innerHTML = `<div class="col-span-full py-20 text-center text-slate-600">${query ? "No hay proyectos que coincidan." : "No hay proyectos guardados."}</div>`;
                return;
            }

            grid.innerHTML = filteredHistory.map(item => `
                <div class="glass p-6 rounded-3xl group hover:border-rose-500/50 transition-all cursor-pointer" onclick="loadHistory(${item.id})">
                    <div class="flex justify-between items-start mb-4">
                        <span class="text-[10px] uppercase tracking-widest text-slate-500">${item.date}</span>
                        <button onclick="deleteHistory(event, ${item.id})" class="opacity-0 group-hover:opacity-100 p-1 text-slate-500 hover:text-red-400">
                            <i data-lucide="trash-2" class="w-4 h-4"></i>
                        </button>
                    </div>
                    <p class="text-sm font-medium leading-snug line-clamp-3 mb-4">${item.title}</p>
                    <div class="flex gap-1">
                        ${['M','S','V','P','I','N','W'].map(l => `<span class="w-5 h-5 rounded bg-white/5 flex items-center justify-center text-[8px] font-bold text-slate-500">${l}</span>`).join('')}
                    </div>
                </div>
            `).join('');
            lucide.createIcons();
        }

        function loadHistory(id) {
            if (generationActive) return showToast('Espera a que termine la generación.', 'error');
            if (!requireAppliedEdits()) return;
            const entry = state.history.find(h => h.id === id);
            if (!entry) return;
            state.currentContent = entry.data;
            state.currentResearch = entry.research || null;
            state.currentTone = toneInstructions[entry.tone] ? entry.tone : 'periodistico';
            document.getElementById('toneSelect').value = state.currentTone;
            document.getElementById('researchEnabled').checked = !!state.currentResearch;
            renderResearchPanel();
            navTo('workspace');
            renderCurrentTab();
            showToast('Proyecto cargado');
        }

        function deleteHistory(e, id) {
            e.stopPropagation();
            state.history = state.history.filter(h => h.id !== id);
            localStorage.setItem('madre_history', JSON.stringify(state.history));
            renderHistory();
        }

        function clearInput() {
            document.getElementById('sourceText').value = '';
        }

        function exportJSON() {
            if (!state.currentContent) return showToast('Primero genera contenido.', 'error');
            const blob = new Blob([JSON.stringify(state.currentContent, null, 2)], {type: 'application/json'});
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `madre_export_${Date.now()}.json`;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            showToast('Exportación preparada');
        }

    
        const exportLabels = { articulo_web: 'Artículo web / SEO', reel_60s: 'Reel 60s', podcast_primera_hora: 'Podcast Primera Hora', carrusel_instagram: 'Carrusel Instagram', newsletter: 'Newsletter', whatsapp: 'WhatsApp', unidad_editorial: 'Base editorial', research: 'Investigación y fuentes' };
        function exportValue(key) {
            if (key !== 'research') return key === 'unidad_editorial' ? state.currentContent.unidad_editorial : getFormatValue(key) ?? '';
            const r = state.currentResearch;
            return r ? {notes:r.notes, sources:r.sources, queries:r.queries, searchedAt:r.searchedAt} : '';
        }
        function exportMarkdown(key, value = exportValue(key)) {
            if (key !== 'research') return editorialMarkdown(key,value);
            return 'Consulta UTC · ' + value.searchedAt + '\n\n' + value.notes + '\n\n## Fuentes\n\n' +
                value.sources.map(s => '- [' + s.title + '](' + s.url + ')').join('\n');
        }
        function openExport() {
            if (!requireAppliedEdits()) return;
            if (!state.currentContent) return showToast('Primero genera o carga contenido.', 'error');
            const options = document.getElementById('exportOptions');
            options.replaceChildren();
            Object.entries(exportLabels).forEach(([key, label]) => {
                if (key === 'research' && !state.currentResearch) return;
                const row = document.createElement('label');
                const input = document.createElement('input');
                input.type = 'checkbox'; input.value = key; input.checked = true;
                row.append(input, document.createTextNode(label)); options.append(row);
            });
            document.getElementById('exportMessage').textContent = '';
            document.getElementById('exportDialog').showModal();
        }
        function serializeSelection(keys, format) {
            const entries = keys.map(key => [key, exportValue(key)]);
            if (format === 'json') return JSON.stringify(Object.fromEntries(entries), null, 2);
            const rendered = entries.map(([key, value]) => [key, exportMarkdown(key,value)]);
            return rendered.map(([key, content]) => (format === 'md' ? '## ' : '') + exportLabels[key] + '\n\n' + (format === 'txt' ? plainEditorial(content) : content)).join('\n\n---\n\n');
        }
        function downloadSelection() {
            const keys = [...document.querySelectorAll('#exportOptions input:checked')].map(input => input.value);
            if (!keys.length) {
                document.getElementById('exportMessage').textContent = 'Selecciona al menos un contenido.';
                return;
            }
            const format = document.getElementById('exportFormat').value;
            if (format === 'doc' || format === 'pdf') return exportDocument(keys, format);
            const mime = {json:'application/json', md:'text/markdown', txt:'text/plain'}[format];
            const blob = new Blob([serializeSelection(keys, format)], {type: mime + ';charset=utf-8'});
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url; link.download = 'madre_proyecto_' + Date.now() + '.' + format;
            link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
            document.getElementById('exportDialog').close();
            showToast('Exportación preparada');
        }
        function showInfo(kind) {
            document.getElementById('infoTitle').textContent = kind === 'privacy' ? 'Privacidad' : 'Términos';
            document.getElementById('infoText').textContent = 'El responsable de Madre Studio debe publicar aquí el documento oficial correspondiente.';
            document.getElementById('infoDialog').showModal();
        }

    
        // Formatos editoriales y vista de edición
        const editorDrafts = {};
        let editorMode = 'preview';
        function editorialMarkdown(key, value) {
            if (typeof value === 'string') return value;
            if (!value || typeof value !== 'object' || Array.isArray(value)) return formatContent(value);
            const text = v => formatContent(v);
            const lines = [];
            const add = v => { if (v != null && text(v).trim()) lines.push(text(v)); };
            const heading = (label, v) => { if (v != null && text(v).trim()) lines.push('## ' + label + '\n\n' + text(v)); };
            const list = v => Array.isArray(v) ? v.map(x => '- ' + text(x)).join('\n') : text(v);
            const article = v => {
                if (typeof v === 'string') { add(v); return; }
                if (!v || typeof v !== 'object') return;
                if (v.titulo) lines.push('# ' + text(v.titulo));
                add(v.bajada); add(v.introduccion);
                (Array.isArray(v.secciones) ? v.secciones : []).forEach(s => {
                    if (typeof s === 'string') add(s);
                    else { if (s.titulo) lines.push('## ' + text(s.titulo)); add(s.texto); }
                });
                if (v.fuentes?.length) heading('Fuentes', list(v.fuentes));
                if (v.datos_pendientes?.length) heading('Datos pendientes', list(v.datos_pendientes));
            };
            if (key === 'articulo_web' || key === 'madre') {
                if (value.articulo) {
                    article(value.articulo);
                    heading('Título SEO', value.titulo_seo); heading('Slug', value.slug); heading('Meta descripción', value.meta_descripcion);
                    if (value.palabras_clave?.length) heading('Palabras clave', list(value.palabras_clave));
                } else if (value.seo) {
                    article(value);
                    heading('Slug', value.seo.slug); heading('Meta descripción', value.seo.meta_descripcion);
                    if (value.seo.palabras_clave?.length) heading('Palabras clave', list(value.seo.palabras_clave));
                    if (value.seo.etiquetas?.length) heading('Etiquetas', list(value.seo.etiquetas));
                    heading('Categoría', value.seo.categoria);
                } else article(value);
            } else if (key === 'reel_60s' || key === 'video') {
                key = 'video';
                if (!Array.isArray(value.segmentos)) return formatContent(value);
                if (value.titulo) lines.push('# ' + text(value.titulo));
                const cell = v => text(v).replace(/\|/g,'\\|').replace(/\n/g,' ');
                lines.push('| Tiempo | Locución | Visual | Texto en pantalla |\n| --- | --- | --- | --- |\n' + value.segmentos.map(s => '| ' + ['tiempo','locucion','visual','texto_pantalla'].map(k=>cell(s[k] ?? '')).join(' | ') + ' |').join('\n'));
            } else if (key === 'podcast_primera_hora' || key === 'podcast') {
                key = 'podcast';
                if (value.titulo) lines.push('# ' + text(value.titulo));
                (value.bloques || []).forEach((s,i) => { lines.push('## ' + (s.nombre || 'Bloque ' + (i+1))); add(s.texto); });
            } else if (key === 'carrusel_instagram' || key === 'social') {
                key = 'social';
                if (value.titulo) lines.push('# ' + text(value.titulo));
                (value.diapositivas || []).forEach((s,i) => { lines.push('## ' + (s.numero || i+1) + '. ' + (s.titulo || 'Diapositiva')); add(s.texto); add(s.visual && 'Visual: ' + text(s.visual)); if (s.fuentes?.length) add('Fuentes: ' + list(s.fuentes)); });
            } else if (key === 'newsletter' || key === 'news') {
                key = 'news';
                heading('Asunto', value.asunto); heading('Preencabezado', value.preencabezado);
                if (value.titulo) lines.push('# ' + text(value.titulo));
                add(value.introduccion); add(value.sintesis || value.cuerpo); if (value.datos_relevantes?.length) heading('Datos relevantes', list(value.datos_relevantes));
                if (value.enlace_articulo) add(value.enlace_articulo); heading('Cierre', value.cierre || value.llamada_accion);
            } else if (key === 'whatsapp' || key === 'wa') { key = 'wa'; add(value.mensaje); add(value.enlace); }
            /* legacy field renderer retained below */
            else if (key === 'seo') {
                heading('Título SEO', value.titulo_seo);
                heading('Meta descripción', value.meta_descripcion);
                heading('Slug', value.slug);
                if (value.palabras_clave?.length) heading('Palabras clave', list(value.palabras_clave));
                article(value.articulo);
            } else if (key === 'video') {
                if (!Array.isArray(value.segmentos)) return formatContent(value);
                if (value.titulo) lines.push('# ' + text(value.titulo));
                const cell = v => text(v).replace(/\|/g,'\\|').replace(/\n/g,' ');
                lines.push('| Tiempo | Locución | Visual | Texto en pantalla |\n| --- | --- | --- | --- |\n' +
                    value.segmentos.map(s => '| ' + ['tiempo','locucion','visual','texto_pantalla'].map(k=>cell(s[k] ?? '')).join(' | ') + ' |').join('\n'));
            } else if (key === 'podcast') {
                if (!Array.isArray(value.bloques)) return formatContent(value);
                if (value.titulo) lines.push('# ' + text(value.titulo));
                (value.bloques || []).forEach((s,i) => {
                    lines.push('## ' + (s.nombre || 'Bloque ' + (i+1))); add(s.texto);
                });
            } else if (key === 'social') {
                if (!Array.isArray(value.diapositivas)) return formatContent(value);
                if (value.titulo) lines.push('# ' + text(value.titulo));
                (value.diapositivas || []).forEach((s,i) => {
                    lines.push('## ' + (i+1) + '. ' + (s.titulo || 'Diapositiva'));
                    add(s.texto); add(s.visual && 'Visual: ' + text(s.visual));
                });
            } else if (key === 'news') {
                heading('Asunto', value.asunto); heading('Preencabezado', value.preencabezado);
                if (value.titulo) lines.push('# ' + text(value.titulo));
                add(value.cuerpo); heading('Llamada a la acción', value.llamada_accion);
            } else if (key === 'wa') add(value.mensaje);
            return lines.length ? lines.join('\n\n') : formatContent(value);
        }
        function inlineMarkdown(parent, input) {
            const pattern = /(\*\*[^*\n]+\*\*|\*[^*\n]+\*|`[^`\n]+`|\[[^\]\n]+\]\(https?:\/\/[^\s)]+\)|\[Dato Pendiente\])/g;
            let last = 0;
            for (const match of input.matchAll(pattern)) {
                parent.append(document.createTextNode(input.slice(last, match.index)));
                const token = match[0];
                let node;
                if (token.startsWith('**')) { node = document.createElement('strong'); node.textContent = token.slice(2,-2); }
                else if (token.startsWith('*')) { node = document.createElement('em'); node.textContent = token.slice(1,-1); }
                else if (token.charCodeAt(0) === 96) { node = document.createElement('code'); node.textContent = token.slice(1,-1); }
                else if (token === '[Dato Pendiente]') { node = document.createElement('mark'); node.className = 'pending-data'; node.textContent = token; }
                else {
                    const m = token.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
                    node = document.createElement('a'); node.textContent = m[1]; node.href = m[2];
                }
                parent.append(node); last = match.index + token.length;
            }
            parent.append(document.createTextNode(input.slice(last)));
        }
        function markdownFragment(markdown) {
            const fragment = document.createDocumentFragment();
            const rows = String(markdown).replace(/\r\n/g,'\n').split('\n');
            const addText = (tag, value, parent = fragment) => {
                const el = document.createElement(tag); inlineMarkdown(el, value); parent.append(el); return el;
            };
            for (let i=0; i<rows.length;) {
                const line = rows[i].trim();
                if (!line) { i++; continue; }
                if (line.startsWith('~~~') || line.startsWith(String.fromCharCode(96).repeat(3))) {
                    const fence = line.slice(0,3), code = []; i++;
                    while (i<rows.length && !rows[i].trim().startsWith(fence)) code.push(rows[i++]);
                    i++; const pre = document.createElement('pre'); pre.textContent = code.join('\n'); fragment.append(pre); continue;
                }
                const h = line.match(/^(#{1,6})\s+(.+)$/);
                if (h) { addText('h' + h[1].length, h[2]); i++; continue; }
                if (/^(-{3,}|\*{3,})$/.test(line)) { fragment.append(document.createElement('hr')); i++; continue; }
                if (line.startsWith('> ')) { addText('blockquote', line.slice(2)); i++; continue; }
                if (i+1<rows.length && line.includes('|') && /^\s*\|?[\s:|-]+\|?\s*$/.test(rows[i+1]) && rows[i+1].includes('-')) {
                    const wrap = document.createElement('div'); wrap.className = 'editor-table-wrap';
                    const table = document.createElement('table'); wrap.append(table); fragment.append(wrap);
                    const cells = str => str.replace(/^\||\|$/g,'').split(/(?<!\\)\|/).map(x=>x.trim().replace(/\\\|/g,'|'));
                    const head = document.createElement('tr'); cells(line).forEach(c=>addText('th',c,head)); table.append(head); i+=2;
                    while (i<rows.length && rows[i].includes('|')) {
                        const tr = document.createElement('tr'); cells(rows[i++].trim()).forEach(c=>addText('td',c,tr)); table.append(tr);
                    }
                    continue;
                }
                const list = line.match(/^([-*+]|\d+\.)\s+(.+)$/);
                if (list) {
                    const ordered = /\d/.test(list[1]), el = document.createElement(ordered?'ol':'ul'); fragment.append(el);
                    while (i<rows.length) {
                        const m = rows[i].trim().match(/^([-*+]|\d+\.)\s+(.+)$/);
                        if (!m || /\d/.test(m[1]) !== ordered) break;
                        addText('li',m[2],el); i++;
                    }
                    continue;
                }
                addText('p',line); i++;
            }
            return fragment;
        }
        async function copyEditorBlock(markdown) {
            try { await navigator.clipboard.writeText(markdown); showToast('Bloque copiado'); }
            catch { showToast('No se pudo copiar el bloque.', 'error'); }
        }
        function blockCopy(markdown) {
            const b = document.createElement('button'); b.type = 'button'; b.className = 'block-copy';
            b.textContent = 'Copiar bloque'; b.onclick = () => copyEditorBlock(markdown); return b;
        }
        function renderEditorial(key, value, container) {
            const md = editorialMarkdown(key,value);
            if (value && typeof value === 'object') {
                const notices = [...(value.advertencias || [])];
                if (value.estado && value.estado !== 'completo') notices.unshift('Estado: ' + value.estado);
                if (notices.length) {
                    const notice = document.createElement('aside'); notice.className = 'editor-block';
                    const heading = document.createElement('strong'); heading.textContent = 'Revisión editorial'; notice.append(heading);
                    const list = document.createElement('ul'); notices.forEach(item => { const li = document.createElement('li'); li.textContent = typeof item === 'string' ? item : formatContent(item); list.append(li); });
                    notice.append(list); container.append(notice);
                }
            }
            if (key === 'articulo_web' && value && typeof value === 'object' && (value.seo || value.articulo)) {
                const meta = document.createElement('dl'); meta.className = 'editor-meta';
                const seo = value.seo || value;
                [['Título SEO',value.titulo_seo],['Slug',seo.slug],['Meta descripción',seo.meta_descripcion],
                    ['Palabras clave',seo.palabras_clave],['Etiquetas',seo.etiquetas],['Categoría',seo.categoria]].forEach(([label,text]) => {
                    if (!text?.length) return;
                    const item = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd');
                    dt.textContent = label; dd.textContent = Array.isArray(text) ? text.join(', ') : String(text);
                    item.append(dt,dd); meta.append(item);
                });
                container.append(meta);
                const article = document.createElement('section'); article.className = 'editor-block';
                const articleMd = editorialMarkdown('articulo_web',value);
                article.append(markdownFragment(articleMd),blockCopy(articleMd)); container.append(article); return;
            }
            if ((key === 'reel_60s' || key === 'video') && Array.isArray(value?.segmentos)) {
                const title = document.createElement('h1'); title.textContent = value.titulo || 'Script Video'; container.append(title);
                const wrap = document.createElement('div'); wrap.className = 'editor-table-wrap';
                const table = document.createElement('table'), header = document.createElement('tr');
                ['Tiempo','Locución','Visual','Texto en pantalla',''].forEach(label => {
                    const th = document.createElement('th'); th.textContent = label; header.append(th);
                });
                table.append(header);
                value.segmentos.forEach(s => {
                    const row = document.createElement('tr');
                    ['tiempo','locucion','visual','texto_pantalla'].forEach(k => {
                        const cell = document.createElement('td'); inlineMarkdown(cell,String(s[k] || '')); row.append(cell);
                    });
                    const action = document.createElement('td'); action.append(blockCopy(editorialMarkdown(key,{segmentos:[s]}))); row.append(action); table.append(row);
                });
                wrap.append(table); container.append(wrap); return;
            }
            if ((key === 'carrusel_instagram' || key === 'social') && Array.isArray(value?.diapositivas)) {
                const title = document.createElement('h1'); title.textContent = value.titulo || 'Instagram'; container.append(title);
                const cards = document.createElement('div'); cards.className = 'editor-cards';
                value.diapositivas.forEach((s,i) => {
                    const card = document.createElement('section'); card.className = 'editor-block';
                    const label = document.createElement('div'); label.className = 'editor-label'; label.textContent = 'Diapositiva ' + (i+1);
                    card.append(label,markdownFragment('### ' + (s.titulo || '') + '\n\n' + (s.texto || '') + '\n\nVisual: ' + (s.visual || '')));
                    card.append(blockCopy(editorialMarkdown(key,{diapositivas:[s]}))); cards.append(card);
                });
                container.append(cards); return;
            }
            const chunks = md.split(/\n(?=#{1,3} )/).filter(x=>x.trim());
            chunks.forEach(chunk => {
                const section = document.createElement('section'); section.className = 'editor-block';
                section.append(markdownFragment(chunk), blockCopy(chunk)); container.append(section);
            });
        }
        function hasEditorDrafts() { return Object.keys(editorDrafts).length > 0; }
        function requireAppliedEdits() {
            if (!hasEditorDrafts()) return true;
            showToast('Aplica o descarta los cambios pendientes antes de continuar.', 'error'); return false;
        }
        function setEditorMode(mode) {
            if (!state.currentContent) return false;
            if (editorDrafts[state.activeTab] !== undefined && mode !== 'edit') {
                showToast('Aplica o descarta la edición de esta pestaña.', 'error'); return false;
            }
            editorMode = mode; renderCurrentTab();
            return true;
        }
        function chooseEditorMode(mode) {
            if (setEditorMode(mode)) {
                const menu = document.getElementById('editorMenu');
                menu.open = false;
                if (mode === 'edit') document.getElementById('editorText')?.focus();
                else menu.querySelector('summary')?.focus();
            }
        }
        function updateEditorToolbar() {
            const toolbar = document.getElementById('editorToolbar');
            if (!toolbar) return;
            toolbar.querySelectorAll('[data-mode]').forEach(b => {
                b.disabled = !state.currentContent;
                b.setAttribute('aria-pressed',String(b.dataset.mode === editorMode));
            });
            toolbar.querySelectorAll('[data-edit-action]').forEach(b => b.hidden = editorMode !== 'edit');
        }
        function applyEditor() {
            const area = document.getElementById('editorText');
            if (!area || !area.value.trim()) return showToast('El contenido no puede quedar vacío.', 'error');
            setFormatValue(state.activeTab, area.value);
            delete editorDrafts[state.activeTab]; editorMode = 'preview'; renderCurrentTab(); showToast('Cambios aplicados');
        }
        function discardEditor() {
            delete editorDrafts[state.activeTab]; editorMode = 'preview'; renderCurrentTab();
        }
        function renderCurrentTab() {
            updateEditorToolbar();
            if (!state.currentContent) return;
            const value = getFormatValue(state.activeTab);
            const md = editorialMarkdown(state.activeTab,value);
            const container = document.getElementById('outputContent');
            container.replaceChildren();
            if (editorMode === 'edit') {
                const area = document.createElement('textarea');
                area.id = 'editorText'; area.className = 'editor-source';
                area.setAttribute('aria-label','Editar contenido en Markdown');
                area.value = editorDrafts[state.activeTab] ?? md;
                area.oninput = () => { editorDrafts[state.activeTab] = area.value; };
                container.append(area);
                const actions = document.createElement('div'); actions.className = 'editor-inline-actions';
                [['Aplicar',applyEditor],['Descartar',discardEditor]].forEach(([label,action]) => {
                    const button = document.createElement('button');
                    button.type = 'button'; button.className = 'block-copy'; button.textContent = label;
                    button.onclick = action; actions.append(button);
                });
                container.append(actions);
            } else if (editorMode === 'markdown') {
                const pre = document.createElement('pre'); pre.textContent = md; container.append(pre);
            } else renderEditorial(state.activeTab,value,container);
            const words = md.trim().split(/\s+/).filter(Boolean).length;
            document.getElementById('wordCount').innerText = words + ' palabras';
            document.getElementById('readingTime').innerText = Math.ceil(words/200) + ' min lectura';
        }
        function plainEditorial(markdown) {
            return markdown.replace(/\[([^\]]+)\]\(https?:\/\/[^)]+\)/g,'$1')
                .replace(/^#{1,6}\s+/gm,'').replace(/\*\*([^*]+)\*\*/g,'$1')
                .replace(/\*([^*]+)\*/g,'$1').replace(/\x60([^\x60]+)\x60/g,'$1');
        }
        function exportDocument(keys, format) {
            const makeContent = target => {
                keys.forEach(key => {
                    const heading = document.createElement('h1');
                    heading.textContent = exportLabels[key]; target.append(heading);
                    target.append(markdownFragment(exportMarkdown(key)));
                });
            };
            if (format === 'pdf') {
                document.getElementById('printOutput')?.remove();
                const printArea = document.createElement('div');
                printArea.id = 'printOutput'; printArea.className = 'editor-surface';
                makeContent(printArea); document.body.append(printArea);
                document.getElementById('exportDialog').close();
                window.addEventListener('afterprint', () => printArea.remove(), {once:true});
                window.print(); return;
            }
            const doc = document.implementation.createHTMLDocument('Madre Studio');
            const charset = doc.createElement('meta'); charset.setAttribute('charset','utf-8'); doc.head.prepend(charset);
            makeContent(doc.body);
            const blob = new Blob(['<!DOCTYPE html>' + doc.documentElement.outerHTML], {type:'application/msword;charset=utf-8'});
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a'); link.href = url;
            link.download = 'madre_proyecto_' + Date.now() + '.doc'; link.click();
            setTimeout(() => URL.revokeObjectURL(url),1000);
            document.getElementById('exportDialog').close(); showToast('Documento preparado');
        }

