import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  Wand2,
  LayoutGrid,
  FileText,
  Image as ImageIcon,
  Eye,
  Volume2,
  Play,
  Pause,
  Download,
  Copy,
  Plus,
  Trash2,
  CheckCircle2,
  Clock,
  ChevronRight,
  Search,
  RefreshCw,
  Sliders,
  Tag,
  VolumeX,
  Upload,
  Check,
  Zap,
  Bot
} from 'lucide-react';

// Configuración central MADRE: la app no mantiene claves ni modelos independientes.
const getApiKey = () => {
  try {
    if ((window as any).MADRE_API?.getGeminiKey) return (window as any).MADRE_API.getGeminiKey();
    return JSON.parse(localStorage.getItem('madre:api-config:v1') || '{}').geminiKey || '';
  } catch (_) { return ''; }
};
const getGeminiModel = () => {
  try {
    if ((window as any).MADRE_API?.getGeminiModel) return (window as any).MADRE_API.getGeminiModel();
    const config = JSON.parse(localStorage.getItem('madre:api-config:v1') || '{}');
    return config.geminiModel === 'custom' ? (config.customGeminiModel || 'gemini-3.8-flash') : (config.geminiModel || 'gemini-3.8-flash');
  } catch (_) { return 'gemini-3.8-flash'; }
};
const getGeminiUrl = (model) => `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${getApiKey()}`;

// Función con retroceso exponencial para llamadas a la API
async function fetchWithRetry(fetchFn, maxRetries = 5) {
  let delay = 1000;
  for (let i = 0; i < maxRetries; i++) {
    try {
      const response = await fetchFn();
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error?.message || `HTTP ${response.status}`);
      }
      return await response.json();
    } catch (err) {
      if (i === maxRetries - 1) throw err;
      await new Promise((res) => setTimeout(res, delay));
      delay *= 2;
    }
  }
}

// Convertidor de datos de audio PCM16 base64 a archivo WAV Blob
function pcmToWav(base64Pcm, sampleRate = 24000) {
  const binaryString = window.atob(base64Pcm);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }

  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
  const blockAlign = numChannels * (bitsPerSample / 8);
  const dataSize = bytes.length;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeString = (v, offset, str) => {
    for (let i = 0; i < str.length; i++) {
      v.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(view, 8, 'WAVE');
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeString(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  const pcmBytes = new Uint8Array(buffer, 44, dataSize);
  pcmBytes.set(bytes);

  return new Blob([buffer], { type: 'audio/wav' });
}

export default function App() {
  const [activeTab, setActiveTab] = useState('kanban');
  const [toastMessage, setToastMessage] = useState('');

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3500);
  };

  // ----------------------------------------------------
  // ESTADO 1: Tablero Kanban y Desglose Inteligente
  // ----------------------------------------------------
  const [tasks, setTasks] = useState([
    {
      id: '1',
      title: 'Lanzamiento de Campaña de Primavera',
      desc: 'Definir el concepto visual y la estrategia de contenidos para redes sociales.',
      status: 'in-progress',
      subtasks: ['Diseñar mockups iniciales', 'Escribir copys para Instagram'],
      tag: 'Marketing'
    },
    {
      id: '2',
      title: 'Rediseño de Landing Page',
      desc: 'Optimizar la conversión de usuarios y mejorar los tiempos de carga.',
      status: 'todo',
      subtasks: [],
      tag: 'Diseño Web'
    },
    {
      id: '3',
      title: 'Creación de Video Promocional',
      desc: 'Grabar y editar reel de 30 segundos sobre el nuevo producto.',
      status: 'done',
      subtasks: ['Escribir guion', 'Seleccionar música de fondo'],
      tag: 'Audiovisual'
    }
  ]);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDesc, setNewTaskDesc] = useState('');
  const [newTaskTag, setNewTaskTag] = useState('General');
  const [loadingBreakdownId, setLoadingBreakdownId] = useState(null);

  const addTask = () => {
    if (!newTaskTitle.trim()) return;
    const newTask = {
      id: Date.now().toString(),
      title: newTaskTitle,
      desc: newTaskDesc,
      status: 'todo',
      subtasks: [],
      tag: newTaskTag || 'General'
    };
    setTasks([...tasks, newTask]);
    setNewTaskTitle('');
    setNewTaskDesc('');
    showToast('Tarea agregada con éxito');
  };

  const deleteTask = (id) => {
    setTasks(tasks.filter((t) => t.id !== id));
  };

  const moveTaskStatus = (id, newStatus) => {
    setTasks(tasks.map((t) => (t.id === id ? { ...t, status: newStatus } : t)));
  };

  // Gemini Call: Desglosar tarea en subtareas
  const handleAiBreakdown = async (task) => {
    setLoadingBreakdownId(task.id);
    try {
      const prompt = `Analiza la siguiente tarea del proyecto y divídela en 3 a 5 subtareas concretas y accionables en español:
Título de la tarea: "${task.title}"
Descripción: "${task.desc}"`;

      const systemInstruction = `Eres un asistente experto en gestión de proyectos. Responde EXCLUSIVAMENTE en formato JSON con la estructura: {"subtasks": ["subtarea 1", "subtarea 2", "subtarea 3"]}`;

      const payload = {
        contents: [{ parts: [{ text: prompt }] }],
        systemInstruction: { parts: [{ text: systemInstruction }] },
        generationConfig: { responseMimeType: 'application/json' }
      };

      const data = await fetchWithRetry(() =>
        fetch(
          getGeminiUrl(getGeminiModel()),
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          }
        )
      );

      const jsonText = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (jsonText) {
        const parsed = JSON.parse(jsonText);
        if (parsed.subtasks && Array.isArray(parsed.subtasks)) {
          setTasks((prev) =>
            prev.map((t) =>
              t.id === task.id
                ? { ...t, subtasks: [...(t.subtasks || []), ...parsed.subtasks] }
                : t
            )
          );
          showToast('✨ Subtareas generadas con Inteligencia Artificial');
        }
      }
    } catch (err) {
      console.error(err);
      showToast('Error al desglosar tarea: ' + err.message);
    } finally {
      setLoadingBreakdownId(null);
    }
  };

  // ----------------------------------------------------
  // ESTADO 2: Creador de Contenido y Guiones
  // ----------------------------------------------------
  const [contentType, setContentType] = useState('blog');
  const [contentTopic, setContentTopic] = useState('');
  const [contentTone, setContentTone] = useState('Profesional');
  const [useSearchGrounding, setUseSearchGrounding] = useState(false);
  const [generatedText, setGeneratedText] = useState('');
  const [groundingSources, setGroundingSources] = useState([]);
  const [isGeneratingText, setIsGeneratingText] = useState(false);

  const handleGenerateContent = async () => {
    if (!contentTopic.trim()) {
      showToast('Ingresa un tema o descripción para generar contenido');
      return;
    }
    setIsGeneratingText(true);
    setGeneratedText('');
    setGroundingSources([]);

    try {
      const typeLabels = {
        blog: 'un artículo de blog estructurado con subtítulos y conclusión',
        social: '3 propuestas de publicaciones para redes sociales (Instagram/LinkedIn) con hashtags',
        script: 'un guion audiovisual detallado con indicaciones de escena y locución',
        newsletter: 'un correo electrónico persuasivo para boletín informativo'
      };

      const prompt = `Crea ${typeLabels[contentType] || 'un contenido creativo'} sobre el tema: "${contentTopic}".
Tono deseado: ${contentTone}.
Redacta el contenido completo en formato Markdown claro, atractivo y bien estructurado en español.`;

      const payload = {
        contents: [{ parts: [{ text: prompt }] }],
        systemInstruction: {
          parts: [
            {
              text: 'Eres un estratega de contenido senior y redactor creativo galardonado.'
            }
          ]
        }
      };

      if (useSearchGrounding) {
        payload.tools = [{ google_search: {} }];
      }

      const data = await fetchWithRetry(() =>
        fetch(
          getGeminiUrl(getGeminiModel()),
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          }
        )
      );

      const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
      setGeneratedText(text);

      // Extraer fuentes si se usó Google Search Grounding
      const sources =
        data.candidates?.[0]?.groundingMetadata?.groundingAttributions?.map((a) => ({
          uri: a.web?.uri,
          title: a.web?.title
        })) || [];
      setGroundingSources(sources.filter((s) => s.uri && s.title));

      showToast('✨ Contenido generado exitosamente');
    } catch (err) {
      console.error(err);
      showToast('Error al generar contenido: ' + err.message);
    } finally {
      setIsGeneratingText(false);
    }
  };

  // ----------------------------------------------------
  // ESTADO 3: Generador de Imágenes (Imagen 4)
  // ----------------------------------------------------
  const [imagePrompt, setImagePrompt] = useState('');
  const [imageStyle, setImageStyle] = useState('Fotorrealista');
  const [generatedImageUrl, setGeneratedImageUrl] = useState(null);
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);

  const handleGenerateImage = async () => {
    if (!imagePrompt.trim()) {
      showToast('Escribe una descripción para la imagen');
      return;
    }
    setIsGeneratingImage(true);
    setGeneratedImageUrl(null);

    try {
      const fullPrompt = `${imagePrompt}, estilo ${imageStyle}, alta resolución, gran detalle compositivo, render profesional`;

      const payload = {
        instances: [{ prompt: fullPrompt }],
        parameters: { sampleCount: 1 }
      };

      const data = await fetchWithRetry(() =>
        fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/imagen-4.0-generate-001:predict?key=${getApiKey()}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          }
        )
      );

      const base64Bytes = data.predictions?.[0]?.bytesBase64Encoded;
      if (base64Bytes) {
        setGeneratedImageUrl(`data:image/png;base64,${base64Bytes}`);
        showToast('✨ Imagen conceptual creada con éxito');
      } else {
        throw new Error('No se recibió la imagen procesada');
      }
    } catch (err) {
      console.error(err);
      showToast('Error al crear imagen: ' + err.message);
    } finally {
      setIsGeneratingImage(false);
    }
  };

  // ----------------------------------------------------
  // ESTADO 4: Inspección Multimodal de Imágenes
  // ----------------------------------------------------
  const [selectedImageBase64, setSelectedImageBase64] = useState(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState(null);
  const [imageAnalysis, setImageAnalysis] = useState('');
  const [isAnalyzingImage, setIsAnalyzingImage] = useState(false);

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (uploadEvent) => {
      const result = uploadEvent.target.result;
      setImagePreviewUrl(result);
      const base64Clean = result.split(',')[1];
      setSelectedImageBase64(base64Clean);
      setImageAnalysis('');
    };
    reader.readAsDataURL(file);
  };

  const handleAnalyzeVision = async () => {
    if (!selectedImageBase64) {
      showToast('Primero selecciona o sube una imagen');
      return;
    }
    setIsAnalyzingImage(true);
    setImageAnalysis('');

    try {
      const prompt = `Analiza detalladamente esta imagen para un proyecto creativo.
Proporciona:
1. Una descripción general del sujeto y la composición.
2. Paleta de colores dominante y atmósfera emocional.
3. Sugerencias de uso para campañas de marketing o diseño.
4. 5 etiquetas principales (hashtags) recomendadas.
Responde de forma estructurada en español.`;

      const payload = {
        contents: [
          {
            role: 'user',
            parts: [
              { text: prompt },
              { inlineData: { mimeType: 'image/png', data: selectedImageBase64 } }
            ]
          }
        ]
      };

      const data = await fetchWithRetry(() =>
        fetch(
          getGeminiUrl(getGeminiModel()),
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          }
        )
      );

      const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
      setImageAnalysis(text);
      showToast('✨ Análisis visual completado');
    } catch (err) {
      console.error(err);
      showToast('Error al analizar la imagen: ' + err.message);
    } finally {
      setIsAnalyzingImage(false);
    }
  };

  // ----------------------------------------------------
  // ESTADO 5: Narración de Voz (Gemini TTS)
  // ----------------------------------------------------
  const [ttsText, setTtsText] = useState('');
  const [ttsVoice, setTtsVoice] = useState('Aoede');
  const [ttsEmotion, setTtsEmotion] = useState('entusiasta');
  const [audioUrl, setAudioUrl] = useState(null);
  const [isGeneratingTts, setIsGeneratingTts] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const audioRef = useRef(null);
  const madreHydrated = useRef(false);
  useEffect(() => {
    let saved = null;
    try {
      saved = (window as any).MADRE_DATA?.get?.('suite-creativa', 'workspace', null)
        || JSON.parse(localStorage.getItem('madre:suite-creativa:v1') || 'null');
    } catch (_) {}
    if (saved?.version === 1) {
      if (Array.isArray(saved.tasks)) setTasks(saved.tasks);
      if (saved.activeTab) setActiveTab(saved.activeTab);
      if (saved.contentType) setContentType(saved.contentType);
      if (typeof saved.contentTopic === 'string') setContentTopic(saved.contentTopic);
      if (saved.contentTone) setContentTone(saved.contentTone);
      if (typeof saved.useSearchGrounding === 'boolean') setUseSearchGrounding(saved.useSearchGrounding);
      if (typeof saved.generatedText === 'string') setGeneratedText(saved.generatedText);
      if (typeof saved.imagePrompt === 'string') setImagePrompt(saved.imagePrompt);
      if (saved.imageStyle) setImageStyle(saved.imageStyle);
      if (typeof saved.imageAnalysis === 'string') setImageAnalysis(saved.imageAnalysis);
      if (typeof saved.ttsText === 'string') setTtsText(saved.ttsText);
      if (saved.ttsVoice) setTtsVoice(saved.ttsVoice);
      if (saved.ttsEmotion) setTtsEmotion(saved.ttsEmotion);
    }
    madreHydrated.current = true;
  }, []);
  useEffect(() => {
    if (!madreHydrated.current) return;
    const snapshot = {
      version: 1, activeTab, tasks, contentType, contentTopic, contentTone,
      useSearchGrounding, generatedText, imagePrompt, imageStyle, imageAnalysis,
      ttsText, ttsVoice, ttsEmotion, updatedAt: new Date().toISOString()
    };
    try {
      if ((window as any).MADRE_DATA?.set) (window as any).MADRE_DATA.set('suite-creativa', 'workspace', snapshot);
      else localStorage.setItem('madre:suite-creativa:v1', JSON.stringify(snapshot));
    } catch (error) { console.warn('MADRE: no se pudo guardar Suite Creativa', error); }
  }, [activeTab, tasks, contentType, contentTopic, contentTone, useSearchGrounding, generatedText, imagePrompt, imageStyle, imageAnalysis, ttsText, ttsVoice, ttsEmotion]);

  const handleGenerateTts = async () => {
    if (!ttsText.trim()) {
      showToast('Escribe o pega el texto a narrar');
      return;
    }
    setIsGeneratingTts(true);
    setAudioUrl(null);
    setIsPlayingAudio(false);

    try {
      const promptWithInstruction = `Di con tono ${ttsEmotion} en español: ${ttsText}`;

      const payload = {
        contents: [{ parts: [{ text: promptWithInstruction }] }],
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: ttsVoice }
            }
          }
        },
        model: 'gemini-2.5-flash-preview-tts'
      };

      const data = await fetchWithRetry(() =>
        fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${getApiKey()}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          }
        )
      );

      const audioPart = data.candidates?.[0]?.content?.parts?.find(
        (p) => p.inlineData
      );

      if (audioPart && audioPart.inlineData?.data) {
        const pcmBase64 = audioPart.inlineData.data;
        const mimeType = audioPart.inlineData.mimeType || '';
        
        let sampleRate = 24000;
        const rateMatch = mimeType.match(/rate=(\d+)/);
        if (rateMatch && rateMatch[1]) {
          sampleRate = parseInt(rateMatch[1], 10);
        }

        const wavBlob = pcmToWav(pcmBase64, sampleRate);
        const url = URL.createObjectURL(wavBlob);
        setAudioUrl(url);
        showToast('✨ Audio narrado generado con éxito');
      } else {
        throw new Error('No se obtuvieron datos de audio en la respuesta');
      }
    } catch (err) {
      console.error(err);
      showToast('Error al sintetizar voz: ' + err.message);
    } finally {
      setIsGeneratingTts(false);
    }
  };

  const togglePlayAudio = () => {
    if (!audioRef.current) return;
    if (isPlayingAudio) {
      audioRef.current.pause();
      setIsPlayingAudio(false);
    } else {
      audioRef.current.play();
      setIsPlayingAudio(true);
    }
  };

  const copyToClipboard = (text) => {
    if (!text) return;
    const textarea = document.createElement('textarea');
    textarea.value = text;
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    document.body.removeChild(textarea);
    showToast('Copiado al portapapeles');
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans flex flex-col antialiased">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 bg-indigo-600 text-white px-4 py-2.5 rounded-lg shadow-xl flex items-center space-x-2 animate-bounce border border-indigo-400">
          <Zap className="w-4 h-4 text-amber-300 fill-amber-300" />
          <span className="text-sm font-medium">{toastMessage}</span>
        </div>
      )}

      {/* Header Bar */}
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur sticky top-0 z-40 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center shadow-lg shadow-indigo-500/20">
            <Bot className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold bg-gradient-to-r from-white via-slate-200 to-indigo-300 bg-clip-text text-transparent">
              Studio AI
            </h1>
            <p className="text-xs text-slate-400">
              Centro Creativo Inteligente Impulsado por Gemini API
            </p>
          </div>
        </div>

        {/* Status Indicator */}
        <div className="hidden md:flex items-center space-x-2 text-xs bg-slate-800/80 px-3 py-1.5 rounded-full border border-slate-700 text-emerald-400">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
          <span>Gemini 2.5 & Imagen 4 Conectados</span>
        </div>
      </header>

      {/* Navigation Tabs */}
      <nav className="bg-slate-900 border-b border-slate-800 px-6 overflow-x-auto">
        <div className="flex space-x-2 min-w-max py-2">
          <button
            onClick={() => setActiveTab('kanban')}
            className={`flex items-center space-x-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${
              activeTab === 'kanban'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
          >
            <LayoutGrid className="w-4 h-4" />
            <span>Tablero de Proyectos</span>
          </button>

          <button
            onClick={() => setActiveTab('content')}
            className={`flex items-center space-x-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${
              activeTab === 'content'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Estudio de Contenido</span>
          </button>

          <button
            onClick={() => setActiveTab('imagen')}
            className={`flex items-center space-x-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${
              activeTab === 'imagen'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
          >
            <ImageIcon className="w-4 h-4" />
            <span>Generador de Imágenes</span>
          </button>

          <button
            onClick={() => setActiveTab('vision')}
            className={`flex items-center space-x-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${
              activeTab === 'vision'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Eye className="w-4 h-4" />
            <span>Análisis Visual</span>
          </button>

          <button
            onClick={() => setActiveTab('tts')}
            className={`flex items-center space-x-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${
              activeTab === 'tts'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Volume2 className="w-4 h-4" />
            <span>Estudio de Voz TTS</span>
          </button>
        </div>
      </nav>

      {/* Main Container */}
      <main className="flex-1 p-6 max-w-7xl w-full mx-auto">
        {/* ==================================================== */}
        {/* TAB 1: TABLERO KANBAN CON DESGLOSE DE IA */}
        {/* ==================================================== */}
        {activeTab === 'kanban' && (
          <div className="space-y-6">
            {/* Formulario para Crear Tarea */}
            <div className="bg-slate-900 border border-slate-800 p-5 rounded-xl shadow-lg">
              <h2 className="text-base font-semibold mb-3 text-slate-200 flex items-center space-x-2">
                <Plus className="w-5 h-5 text-indigo-400" />
                <span>Agregar Nueva Tarea al Proyecto</span>
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input
                  type="text"
                  placeholder="Título de la tarea..."
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  className="bg-slate-950 border border-slate-800 text-slate-100 rounded-lg px-3.5 py-2 text-sm focus:outline-none focus:border-indigo-500"
                />
                <input
                  type="text"
                  placeholder="Descripción breve..."
                  value={newTaskDesc}
                  onChange={(e) => setNewTaskDesc(e.target.value)}
                  className="bg-slate-950 border border-slate-800 text-slate-100 rounded-lg px-3.5 py-2 text-sm focus:outline-none focus:border-indigo-500"
                />
                <div className="flex space-x-2">
                  <input
                    type="text"
                    placeholder="Categoría / Etiqueta"
                    value={newTaskTag}
                    onChange={(e) => setNewTaskTag(e.target.value)}
                    className="flex-1 bg-slate-950 border border-slate-800 text-slate-100 rounded-lg px-3.5 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  />
                  <button
                    onClick={addTask}
                    className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center justify-center shrink-0"
                  >
                    Guardar
                  </button>
                </div>
              </div>
            </div>

            {/* Columnas Kanban */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Columna 1: Por Hacer */}
              <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 flex flex-col">
                <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-800">
                  <span className="font-semibold text-slate-300 flex items-center space-x-2">
                    <Clock className="w-4 h-4 text-amber-400" />
                    <span>Por Hacer</span>
                  </span>
                  <span className="bg-slate-800 text-slate-400 text-xs px-2.5 py-1 rounded-full font-bold">
                    {tasks.filter((t) => t.status === 'todo').length}
                  </span>
                </div>
                <div className="space-y-3 flex-1 overflow-y-auto">
                  {tasks
                    .filter((t) => t.status === 'todo')
                    .map((task) => (
                      <TaskCard
                        key={task.id}
                        task={task}
                        onBreakdown={handleAiBreakdown}
                        isLoadingBreakdown={loadingBreakdownId === task.id}
                        onMove={(status) => moveTaskStatus(task.id, status)}
                        onDelete={() => deleteTask(task.id)}
                      />
                    ))}
                </div>
              </div>

              {/* Columna 2: En Progreso */}
              <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 flex flex-col">
                <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-800">
                  <span className="font-semibold text-slate-300 flex items-center space-x-2">
                    <RefreshCw className="w-4 h-4 text-indigo-400 animate-spin" />
                    <span>En Progreso</span>
                  </span>
                  <span className="bg-slate-800 text-slate-400 text-xs px-2.5 py-1 rounded-full font-bold">
                    {tasks.filter((t) => t.status === 'in-progress').length}
                  </span>
                </div>
                <div className="space-y-3 flex-1 overflow-y-auto">
                  {tasks
                    .filter((t) => t.status === 'in-progress')
                    .map((task) => (
                      <TaskCard
                        key={task.id}
                        task={task}
                        onBreakdown={handleAiBreakdown}
                        isLoadingBreakdown={loadingBreakdownId === task.id}
                        onMove={(status) => moveTaskStatus(task.id, status)}
                        onDelete={() => deleteTask(task.id)}
                      />
                    ))}
                </div>
              </div>

              {/* Columna 3: Completado */}
              <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 flex flex-col">
                <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-800">
                  <span className="font-semibold text-slate-300 flex items-center space-x-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>Completado</span>
                  </span>
                  <span className="bg-slate-800 text-slate-400 text-xs px-2.5 py-1 rounded-full font-bold">
                    {tasks.filter((t) => t.status === 'done').length}
                  </span>
                </div>
                <div className="space-y-3 flex-1 overflow-y-auto">
                  {tasks
                    .filter((t) => t.status === 'done')
                    .map((task) => (
                      <TaskCard
                        key={task.id}
                        task={task}
                        onBreakdown={handleAiBreakdown}
                        isLoadingBreakdown={loadingBreakdownId === task.id}
                        onMove={(status) => moveTaskStatus(task.id, status)}
                        onDelete={() => deleteTask(task.id)}
                      />
                    ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ==================================================== */}
        {/* TAB 2: ESTUDIO DE CONTENIDO CON GEMINI 2.5 FLASH */}
        {/* ==================================================== */}
        {activeTab === 'content' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Panel de Configuración de Contenido */}
            <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-lg flex flex-col space-y-4">
              <h2 className="text-lg font-bold text-slate-100 flex items-center space-x-2">
                <Wand2 className="w-5 h-5 text-indigo-400" />
                <span>Generador Creativo</span>
              </h2>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">
                  Tipo de Contenido
                </label>
                <select
                  value={contentType}
                  onChange={(e) => setContentType(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
                >
                  <option value="blog">Artículo de Blog</option>
                  <option value="social">Publicaciones para Redes Sociales</option>
                  <option value="script">Guion de Video / Reel</option>
                  <option value="newsletter">Boletín por Email (Newsletter)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">
                  Tema o Brief del Proyecto
                </label>
                <textarea
                  rows={4}
                  placeholder="Ejemplo: Lanzamiento de una nueva app de meditación y mindfulness orientada a profesionales con alto estrés..."
                  value={contentTopic}
                  onChange={(e) => setContentTopic(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg p-3 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">
                  Tono de Comunicación
                </label>
                <select
                  value={contentTone}
                  onChange={(e) => setContentTone(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
                >
                  <option value="Profesional">Profesional e Informativo</option>
                  <option value="Creativo">Creativo y Enérgico</option>
                  <option value="Entusiasta">Entusiasta y Cercano</option>
                  <option value="Persuasivo">Persuasivo de Ventas</option>
                </select>
              </div>

              {/* Google Search Grounding Checkbox */}
              <div className="flex items-center space-x-3 bg-slate-950 p-3 rounded-lg border border-slate-800">
                <input
                  type="checkbox"
                  id="grounding"
                  checked={useSearchGrounding}
                  onChange={(e) => setUseSearchGrounding(e.target.checked)}
                  className="w-4 h-4 text-indigo-600 rounded bg-slate-900 border-slate-700 focus:ring-indigo-500"
                />
                <label htmlFor="grounding" className="text-xs text-slate-300 cursor-pointer">
                  Habilitar Búsqueda en Vivo en Google para datos y tendencias actualizadas
                </label>
              </div>

              <button
                onClick={handleGenerateContent}
                disabled={isGeneratingText}
                className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-medium py-3 rounded-lg text-sm shadow-md flex items-center justify-center space-x-2 transition-all disabled:opacity-50"
              >
                {isGeneratingText ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Redactando con Gemini...</span>
                  </>
                ) : (
                  <>
                    <span>✨ Generar Contenido</span>
                  </>
                )}
              </button>
            </div>

            {/* Panel de Visualización del Texto Generado */}
            <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-lg flex flex-col">
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-800">
                <h3 className="text-base font-semibold text-slate-200">
                  Resultado de Redacción
                </h3>
                {generatedText && (
                  <div className="flex space-x-2">
                    <button
                      onClick={() => copyToClipboard(generatedText)}
                      className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs flex items-center space-x-1"
                      title="Copiar texto"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copiar</span>
                    </button>
                    <button
                      onClick={() => {
                        setTtsText(generatedText);
                        setActiveTab('tts');
                      }}
                      className="p-2 rounded-lg bg-indigo-900/60 hover:bg-indigo-800 text-indigo-200 text-xs flex items-center space-x-1 border border-indigo-700/50"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Narrar con Voz AI</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="flex-1 bg-slate-950 border border-slate-800 rounded-lg p-4 overflow-y-auto min-h-[350px] text-slate-300 text-sm whitespace-pre-wrap leading-relaxed font-sans">
                {generatedText ? (
                  generatedText
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-slate-600 space-y-2 py-12">
                    <Sparkles className="w-8 h-8 opacity-40" />
                    <p className="text-xs">
                      El contenido generado por Inteligencia Artificial aparecerá aquí.
                    </p>
                  </div>
                )}
              </div>

              {/* Fuentes del Grounding */}
              {groundingSources.length > 0 && (
                <div className="mt-4 pt-3 border-t border-slate-800">
                  <p className="text-xs font-semibold text-slate-400 mb-2">
                    Fuentes de búsqueda obtenidas en vivo:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {groundingSources.map((source, idx) => (
                      <a
                        key={idx}
                        href={source.uri}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs bg-slate-800 text-indigo-400 hover:underline px-2.5 py-1 rounded border border-slate-700 truncate max-w-xs"
                      >
                        {source.title || source.uri}
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================================================== */}
        {/* TAB 3: GENERADOR DE IMÁGENES CON IMAGEN 4 */}
        {/* ==================================================== */}
        {activeTab === 'imagen' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-lg flex flex-col space-y-4">
              <h2 className="text-lg font-bold text-slate-100 flex items-center space-x-2">
                <ImageIcon className="w-5 h-5 text-indigo-400" />
                <span>Estudio de Arte Imagen 4</span>
              </h2>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">
                  Descripción Visual (Prompt)
                </label>
                <textarea
                  rows={4}
                  placeholder="Ejemplo: Un espacio de trabajo futurista con pantallas holográficas, plantas tropicales y luz suave matutina..."
                  value={imagePrompt}
                  onChange={(e) => setImagePrompt(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg p-3 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">
                  Estilo Artístico
                </label>
                <select
                  value={imageStyle}
                  onChange={(e) => setImageStyle(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
                >
                  <option value="Fotorrealista">Fotorrealista / Fotografía 8K</option>
                  <option value="Ilustración Digital">Ilustración Digital Vectorial</option>
                  <option value="Arte Conceptual 3D">Arte Conceptual Render 3D</option>
                  <option value="Minimalista">Diseño Gráfico Minimalista</option>
                  <option value="Cyberpunk">Estilo Cyberpunk Neón</option>
                  <option value="Pintura al Óleo">Pintura al Óleo Clásica</option>
                </select>
              </div>

              <button
                onClick={handleGenerateImage}
                disabled={isGeneratingImage}
                className="w-full bg-gradient-to-r from-indigo-600 to-pink-600 hover:from-indigo-500 hover:to-pink-500 text-white font-medium py-3 rounded-lg text-sm shadow-md flex items-center justify-center space-x-2 transition-all disabled:opacity-50"
              >
                {isGeneratingImage ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Sintetizando Imagen con Imagen 4...</span>
                  </>
                ) : (
                  <>
                    <span>✨ Generar Imagen con Imagen 4</span>
                  </>
                )}
              </button>
            </div>

            {/* Vista Previa de Imagen */}
            <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-lg flex flex-col items-center justify-center min-h-[400px]">
              {generatedImageUrl ? (
                <div className="w-full flex flex-col items-center space-y-4">
                  <div className="relative group max-h-[500px] overflow-hidden rounded-lg border border-slate-800 shadow-2xl">
                    <img
                      src={generatedImageUrl}
                      alt="Generada por Imagen 4"
                      className="max-h-[480px] object-contain rounded-lg"
                    />
                  </div>
                  <a
                    href={generatedImageUrl}
                    download="concepto-imagen4.png"
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs rounded-lg flex items-center space-x-2 border border-slate-700"
                  >
                    <Download className="w-4 h-4" />
                    <span>Descargar Imagen en HD</span>
                  </a>
                </div>
              ) : (
                <div className="text-center text-slate-600 space-y-3">
                  <ImageIcon className="w-12 h-12 mx-auto opacity-30" />
                  <p className="text-sm">
                    {isGeneratingImage
                      ? 'Generando tu concepto visual...'
                      : 'Escribe un prompt e inicia la generación de la imagen'}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================================================== */}
        {/* TAB 4: ANÁLISIS VISUAL DE IMÁGENES (VISION) */}
        {/* ==================================================== */}
        {activeTab === 'vision' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-lg flex flex-col space-y-4">
              <h2 className="text-lg font-bold text-slate-100 flex items-center space-x-2">
                <Eye className="w-5 h-5 text-indigo-400" />
                <span>Inspección de Imagen</span>
              </h2>

              <div className="border-2 border-dashed border-slate-800 hover:border-indigo-500/50 rounded-xl p-6 text-center transition-colors bg-slate-950">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="hidden"
                  id="imageUploadInput"
                />
                <label
                  htmlFor="imageUploadInput"
                  className="cursor-pointer flex flex-col items-center space-y-2"
                >
                  <Upload className="w-8 h-8 text-indigo-400" />
                  <span className="text-xs font-medium text-slate-300">
                    Cargar imagen para analizar
                  </span>
                  <span className="text-[10px] text-slate-500">
                    PNG, JPG o WEBP
                  </span>
                </label>
              </div>

              {imagePreviewUrl && (
                <div className="relative rounded-lg overflow-hidden border border-slate-800 max-h-48 flex justify-center bg-black/40">
                  <img
                    src={imagePreviewUrl}
                    alt="Vista previa"
                    className="max-h-48 object-contain"
                  />
                </div>
              )}

              <button
                onClick={handleAnalyzeVision}
                disabled={isAnalyzingImage || !selectedImageBase64}
                className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-medium py-3 rounded-lg text-sm shadow-md flex items-center justify-center space-x-2 transition-all disabled:opacity-50"
              >
                {isAnalyzingImage ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Analizando con Visión Gemini...</span>
                  </>
                ) : (
                  <>
                    <span>✨ Analizar Imagen con Gemini</span>
                  </>
                )}
              </button>
            </div>

            {/* Resultado del Análisis */}
            <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-lg flex flex-col">
              <h3 className="text-base font-semibold text-slate-200 mb-3 pb-2 border-b border-slate-800">
                Informe de Inspección Visual
              </h3>
              <div className="flex-1 bg-slate-950 border border-slate-800 rounded-lg p-4 overflow-y-auto min-h-[300px] text-slate-300 text-sm whitespace-pre-wrap leading-relaxed">
                {imageAnalysis ? (
                  imageAnalysis
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-slate-600 space-y-2 py-12">
                    <Eye className="w-8 h-8 opacity-30" />
                    <p className="text-xs">
                      Sube una imagen y presiona Analizar para ver la descripción y paleta.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ==================================================== */}
        {/* TAB 5: NARRACIÓN DE VOZ (GEMINI TTS) */}
        {/* ==================================================== */}
        {activeTab === 'tts' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-lg flex flex-col space-y-4">
              <h2 className="text-lg font-bold text-slate-100 flex items-center space-x-2">
                <Volume2 className="w-5 h-5 text-indigo-400" />
                <span>Estudio de Voz Inteligente (TTS)</span>
              </h2>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">
                  Texto para Locución / Narración
                </label>
                <textarea
                  rows={5}
                  placeholder="Escribe aquí el texto que deseas convertir a audio..."
                  value={ttsText}
                  onChange={(e) => setTtsText(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg p-3 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">
                    Voz Predeterminada
                  </label>
                  <select
                    value={ttsVoice}
                    onChange={(e) => setTtsVoice(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-sm text-slate-100 focus:outline-none"
                  >
                    <option value="Aoede">Aoede (Femenina Cálida)</option>
                    <option value="Kore">Kore (Femenina Clara)</option>
                    <option value="Zephyr">Zephyr (Masculina Suave)</option>
                    <option value="Puck">Puck (Masculina Dinámica)</option>
                    <option value="Fenrir">Fenrir (Masculina Profunda)</option>
                    <option value="Charon">Charon (Masculina Seria)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">
                    Intención / Emoción
                  </label>
                  <select
                    value={ttsEmotion}
                    onChange={(e) => setTtsEmotion(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-sm text-slate-100 focus:outline-none"
                  >
                    <option value="entusiasta y dinámico">Entusiasta</option>
                    <option value="profesional y calmado">Profesional</option>
                    <option value="susurrado y cálido">Susurrado</option>
                    <option value="alegre e inspirador">Alegre</option>
                  </select>
                </div>
              </div>

              <button
                onClick={handleGenerateTts}
                disabled={isGeneratingTts}
                className="w-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-medium py-3 rounded-lg text-sm shadow-md flex items-center justify-center space-x-2 transition-all disabled:opacity-50"
              >
                {isGeneratingTts ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Sintetizando Voz con Gemini TTS...</span>
                  </>
                ) : (
                  <>
                    <span>✨ Generar Voz TTS</span>
                  </>
                )}
              </button>
            </div>

            {/* Reproductor de Audio */}
            <div className="lg:col-span-6 bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-lg flex flex-col justify-center items-center text-center">
              {audioUrl ? (
                <div className="w-full max-w-md bg-slate-950 border border-slate-800 p-6 rounded-2xl flex flex-col items-center space-y-4">
                  <div className="w-16 h-16 rounded-full bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                    <Volume2 className="w-8 h-8" />
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-200 text-base">
                      Audio Narrado Listo
                    </h4>
                    <p className="text-xs text-slate-400 mt-1">
                      Voz: {ttsVoice} • Tono: {ttsEmotion}
                    </p>
                  </div>

                  <audio
                    ref={audioRef}
                    src={audioUrl}
                    onEnded={() => setIsPlayingAudio(false)}
                    className="hidden"
                  />

                  <div className="flex items-center space-x-3 w-full">
                    <button
                      onClick={togglePlayAudio}
                      className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white py-2.5 rounded-lg text-sm font-semibold flex items-center justify-center space-x-2 transition-colors"
                    >
                      {isPlayingAudio ? (
                        <>
                          <Pause className="w-4 h-4 fill-white" />
                          <span>Pausar</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-4 h-4 fill-white" />
                          <span>Reproducir Audio</span>
                        </>
                      )}
                    </button>
                    <a
                      href={audioUrl}
                      download="narracion-gemini.wav"
                      className="p-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg"
                      title="Descargar WAV"
                    >
                      <Download className="w-4 h-4" />
                    </a>
                  </div>
                </div>
              ) : (
                <div className="text-slate-600 space-y-2">
                  <VolumeX className="w-12 h-12 mx-auto opacity-30" />
                  <p className="text-sm">
                    {isGeneratingTts
                      ? 'Procesando síntesis de voz PCM16...'
                      : 'Genera una locución de voz para escuchar el resultado'}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

// Componente para tarjetas de tareas en el Kanban
function TaskCard({
  task,
  onBreakdown,
  isLoadingBreakdown,
  onMove,
  onDelete
}) {
  return (
    <div className="bg-slate-950 border border-slate-800 hover:border-slate-700 p-4 rounded-xl shadow-md transition-all space-y-3">
      <div className="flex items-start justify-between">
        <span className="text-xs font-semibold px-2 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-800/50">
          {task.tag}
        </span>
        <button
          onClick={onDelete}
          className="text-slate-600 hover:text-rose-400 text-xs p-1"
          title="Eliminar tarea"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      <div>
        <h4 className="font-semibold text-slate-200 text-sm">{task.title}</h4>
        {task.desc && (
          <p className="text-xs text-slate-400 mt-1 line-clamp-2">{task.desc}</p>
        )}
      </div>

      {/* Lista de Subtareas */}
      {task.subtasks && task.subtasks.length > 0 && (
        <div className="bg-slate-900/80 p-2.5 rounded-lg border border-slate-800/60 space-y-1.5">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
            Subtareas sugeridas:
          </p>
          <ul className="space-y-1">
            {task.subtasks.map((st, i) => (
              <li
                key={i}
                className="text-xs text-slate-300 flex items-start space-x-1.5"
              >
                <Check className="w-3 h-3 text-emerald-400 shrink-0 mt-0.5" />
                <span>{st}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex items-center justify-between pt-2 border-t border-slate-900">
        <button
          onClick={() => onBreakdown(task)}
          disabled={isLoadingBreakdown}
          className="text-xs text-indigo-400 hover:text-indigo-300 font-medium flex items-center space-x-1 disabled:opacity-50"
        >
          {isLoadingBreakdown ? (
            <RefreshCw className="w-3 h-3 animate-spin" />
          ) : (
            <Zap className="w-3 h-3 text-amber-300 fill-amber-300" />
          )}
          <span>✨ Desglosar con IA</span>
        </button>

        {/* Acciones de cambio de estado */}
        <div className="flex space-x-1">
          {task.status !== 'todo' && (
            <button
              onClick={() => onMove('todo')}
              className="text-[10px] bg-slate-800 hover:bg-slate-700 text-slate-300 px-2 py-1 rounded"
              title="Mover a Por Hacer"
            >
              ← Todo
            </button>
          )}
          {task.status !== 'in-progress' && (
            <button
              onClick={() => onMove('in-progress')}
              className="text-[10px] bg-slate-800 hover:bg-slate-700 text-slate-300 px-2 py-1 rounded"
              title="Mover a En Progreso"
            >
              Progreso
            </button>
          )}
          {task.status !== 'done' && (
            <button
              onClick={() => onMove('done')}
              className="text-[10px] bg-emerald-950 hover:bg-emerald-900 text-emerald-300 px-2 py-1 rounded border border-emerald-800/40"
              title="Mover a Completado"
            >
              ✓
            </button>
          )}
        </div>
      </div>
    </div>
  );
}