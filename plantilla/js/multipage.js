(() => {
  const apps = {
    inicio:{title:"Inicio",home:true,group:"Inicio"},
    studio:{title:"MADRE Studio",url:"../index.html",group:"MADRE · Editorial",icon:"✦",description:"Editor principal y entorno de producción editorial."},
    motor:{title:"Motor editorial",url:"../motor/index.html",group:"MADRE · Editorial",icon:"◈",description:"Transformación y generación de contenidos con IA."},
    studioV2:{title:"MADRE Studio V2",url:"../motor/index3-v4.html",group:"MADRE · Editorial",icon:"▤",description:"Entorno editorial avanzado con recursos propios."},
    version:{title:"MADRE V1",url:"../v1/index.html",group:"MADRE · Editorial",icon:"▣",description:"Versión alternativa del espacio de trabajo."},
    monitor:{title:"Monitor",url:"../monitor/index.html",group:"MADRE · Editorial",icon:"◉",description:"Monitor de noticias, fuentes y seguimiento."},
    escuchame:{title:"Escúchame",url:"../Escuchame/index.html",group:"MADRE · Editorial",icon:"◎",description:"Plataforma editorial Escúchame."},
    audio:{title:"Audio TTS",url:"../audioTTS/index.html",group:"Audio",icon:"♫",description:"Herramientas de texto a voz y producción sonora."},
    crearweb:{title:"Nexus Studio",url:"../Crear%20Web/index.html",group:"Crear Web",icon:"✧",description:"Hub creativo y workspace para crear aplicaciones web."},
    promptmaster:{title:"Prompt Master",url:"../Crear%20Web/PromptMaster.html",group:"Crear Web",icon:"⌘",description:"Diseño de prompts y generación de código con IA."},
    cursos:{title:"Cursos",url:"../Crear%20Web/cursos.html",group:"Crear Web",icon:"▥",description:"Programas de formación y recursos de aprendizaje."},
    microapps:{title:"AppStudio Nexus",url:"../Crear%20Web/microapps1.html",group:"Crear Web",icon:"▦",description:"Workspace unificado y estudio de microaplicaciones."},
    nexusServicios:{title:"Nexus Servicios",url:"../Crear%20Web/nexus.html",group:"Crear Web",icon:"◇",description:"Servicios digitales para jóvenes comerciantes."},
    nexus:{title:"Hub principal",url:"../spawebnexus/index.html",group:"Nexus AI · Suite",icon:"⌂",description:"Centro de operaciones de Nexus AI Studio."},
    hubDev:{title:"Nexus Hub · Desarrollo",url:"../hub/index.html",group:"Nexus AI · Suite",icon:"▣",description:"Suite unificada de desarrollo, producción, auditoría e inventario."},
    contenidoAI:{title:"Contenido AI",url:"../spawebnexus/02-contenido-ai/index.html",group:"Nexus AI · Suite",icon:"✎",description:"Creación y edición de contenidos con IA."},
    codigoPrompts:{title:"Código y prompts",url:"../spawebnexus/03-codigo-prompts/index.html",group:"Nexus AI · Suite",icon:"⌘",description:"Entorno de código y prompts profesionales."},
    kanban:{title:"Tareas Kanban",url:"../spawebnexus/04-tareas-kanban/index.html",group:"Nexus AI · Suite",icon:"▤",description:"Gestión de tareas y tableros Kanban."},
    microappsStudio:{title:"MicroApps Studio",url:"../spawebnexus/05-microapps-studio/index.html",group:"Nexus AI · Suite",icon:"▦",description:"Diseño y producción de microaplicaciones."},
    arteVisual:{title:"Arte visual AI",url:"../spawebnexus/06-arte-visual-ai/index.html",group:"Nexus AI · Suite",icon:"✺",description:"Creación visual asistida por inteligencia artificial."},
    chispa:{title:"Chispa Web Builder",url:"../spawebnexus/07-chispa-web-builder/index.html",group:"Nexus AI · Suite",icon:"⚡",description:"Constructor visual de sitios y aplicaciones web."}
  };
  const nav=document.getElementById("appNav"),frame=document.getElementById("appFrame");
  const stage=document.getElementById("appStage"),welcome=document.getElementById("welcomeView");
  const loading=document.getElementById("loadingState"),title=document.getElementById("pageTitle");
  const sidebar=document.getElementById("sidebar"),backdrop=document.getElementById("backdrop");
  const themeUrl=new URL("css/app-theme.css",location.href).href;
  const adaptersUrl=new URL("css/app-adapters.css",location.href).href;
  const runtimeUrl=new URL("js/shared-runtime.js",location.href).href;
  const configKey="madre:last-app";let active="";
  const grid=document.getElementById("appGrid");
  grid.innerHTML=Object.entries(apps).filter(([key,app])=>!app.home).map(([key,app],i)=>
    '<button class="app-card '+(i===0?'featured':'')+'" data-open="'+key+'"><span class="card-symbol">'+app.icon+'</span><span class="card-kicker">'+app.group.toUpperCase()+'</span><strong>'+app.title+'</strong><small>'+app.description+'</small><b>Abrir aplicación ↗</b></button>'
  ).join("");
  function closeMenu(){sidebar.classList.remove("open");backdrop.classList.remove("show");document.getElementById("menuToggle").setAttribute("aria-expanded","false");}
  function syncNav(key){document.querySelectorAll(".nav-link").forEach(button=>button.classList.toggle("active",button.dataset.app===key));title.textContent=apps[key].title;}
  function openApp(key,mode="push"){
    const app=apps[key];if(!app)return;active=key;syncNav(key);closeMenu();
    try{localStorage.setItem(configKey,key);}catch(_){}
    if(app.home){frame.removeAttribute("src");stage.hidden=true;welcome.hidden=false;}
    else{welcome.hidden=true;stage.hidden=false;loading.classList.remove("done");const target=new URL(app.url,location.href).href;
      if(frame.dataset.appKey!==key||frame.src!==target){frame.dataset.appKey=key;frame.src=target;}else loading.classList.add("done");}
    if(mode==="push"&&location.hash!=="#"+key)history.pushState({madreApp:key},"","#"+key);
    if(mode==="init")history.replaceState({madreApp:key},"","#"+key);
    if(window.MADRE)window.MADRE.emit("app-change",{app:key,title:app.title,url:app.url||null});
  }
  function installBridge(doc,key){
    if(!doc||!doc.body||!doc.head)return;
    doc.body.dataset.madreApp=key;
    const addLink=(id,href)=>{if(doc.getElementById(id))return;const link=doc.createElement("link");link.id=id;link.rel="stylesheet";link.href=href;doc.head.appendChild(link);};
    addLink("madre-shared-theme",themeUrl);addLink("madre-app-adapters",adaptersUrl);
    if(!doc.getElementById("madre-shared-runtime")){const script=doc.createElement("script");script.id="madre-shared-runtime";script.src=runtimeUrl;doc.head.appendChild(script);}
  }
  frame.addEventListener("load",()=>{try{installBridge(frame.contentDocument,frame.dataset.appKey||active);}catch(error){console.warn("No se pudo conectar el entorno MADRE:",error);}loading.classList.add("done");});
  nav.addEventListener("click",event=>{const button=event.target.closest("[data-app]");if(button)openApp(button.dataset.app);});
  grid.addEventListener("click",event=>{const button=event.target.closest("[data-open]");if(button)openApp(button.dataset.open);});
  document.getElementById("menuToggle").addEventListener("click",()=>{const isOpen=sidebar.classList.toggle("open");backdrop.classList.toggle("show",isOpen);document.getElementById("menuToggle").setAttribute("aria-expanded",String(isOpen));});
  backdrop.addEventListener("click",closeMenu);
  document.getElementById("historyBack").addEventListener("click",()=>history.back());
  document.getElementById("historyForward").addEventListener("click",()=>history.forward());
  function restoreFromHistory(){const key=location.hash.slice(1);if(apps[key])openApp(key,"none");}
  window.addEventListener("popstate",restoreFromHistory);window.addEventListener("hashchange",restoreFromHistory);
  window.addEventListener("message",event=>{
    if(event.origin!==location.origin||event.data?.source!=="madre-app")return;
    if(event.data.type==="navigate"&&apps[event.data.app])openApp(event.data.app);
    if(event.data.type==="config-change")window.dispatchEvent(new CustomEvent("madre:config-change",{detail:event.data.config}));
    else if(event.data.type!=="navigate")window.dispatchEvent(new CustomEvent("madre:"+event.data.type,{detail:event.data.detail}));
  });
  const requested=location.hash.slice(1);let remembered="";
  try{remembered=localStorage.getItem(configKey)||"";}catch(_){}
  openApp(apps[requested]?requested:(apps[remembered]?remembered:"inicio"),"init");
})();