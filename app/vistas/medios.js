// medios.js — videos, audios/podcasts y páginas web incrustadas por enlace (URL),
// y el visor de imágenes ampliadas. Nada se sube: todo se guarda como enlace.
//
// En el contenido de la clase un recurso se guarda como un enlace normal:
//   <a class="dc-media" data-tipo="video|audio|web" href="https://…">Video · youtube.com</a>
// Si algo no se puede incrustar, sigue siendo un enlace que se abre aparte.
// Lo usan el editor y la presentación (clases.js) y las diapositivas (proyeccion-comun.js).

import { html, useState, useEffect, useRef } from "../lib.js";

const TINTA = "oklch(28% 0.03 50)", TINTA2 = "oklch(45% 0.02 55)", TINTA3 = "oklch(60% 0.015 60)";
const BORDE = "oklch(88% 0.014 60)", PAPEL = "oklch(99% 0.005 75)";

export const TIPOS_MEDIO = {
  video: { nombre: "Video", emoji: "🎬" },
  audio: { nombre: "Audio", emoji: "🎧" },
  web: { nombre: "Página web", emoji: "🌐" }
};

const esc = (t) => String(t).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const desc = (t) => String(t || "").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const host = (url) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; } };
export const esURL = (v) => /^https:\/\/[^\s/]+\.[^\s]+$/i.test(v || "") || /^http:\/\/[^\s/]+\.[^\s]+$/i.test(v || "");

/** Qué es un enlace y cómo se incrusta. */
export function infoMedio(url, tipoPedido) {
  let u;
  try { u = new URL(url); } catch { return { tipo: tipoPedido || "web", modo: "enlace", url }; }
  const h = u.hostname.replace(/^www\.|^m\./, "");
  const p = u.pathname;
  const ext = (p.match(/\.([a-z0-9]{2,4})$/i) || [])[1];
  const r = (o) => ({ url, nombre: host(url), ...o });

  if (u.origin === location.origin) return r({ tipo: tipoPedido || "web", modo: "enlace" });

  // YouTube
  let yt = null;
  if (h === "youtu.be") yt = p.slice(1).split("/")[0];
  else if (/(^|\.)youtube(-nocookie)?\.com$/.test(h)) yt = u.searchParams.get("v") || (p.match(/^\/(?:embed|shorts|live|v)\/([\w-]{6,})/) || [])[1];
  if (yt) {
    const t = u.searchParams.get("t") || u.searchParams.get("start") || "";
    const seg = /^\d+$/.test(t) ? t : (() => { const m = /(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?/.exec(t); return m ? String((+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0)) : ""; })();
    return r({ tipo: "video", modo: "iframe", src: "https://www.youtube-nocookie.com/embed/" + yt + "?rel=0" + (+seg ? "&start=" + seg : ""), ratio: /^\/shorts\//.test(p) ? "9/16" : "16/9", nombre: "YouTube" });
  }
  // Vimeo
  const vm = h.endsWith("vimeo.com") && (p.match(/\/(\d{5,})/) || [])[1];
  if (vm) return r({ tipo: "video", modo: "iframe", src: "https://player.vimeo.com/video/" + vm, ratio: "16/9", nombre: "Vimeo" });
  // Google Drive (archivo: video, audio o PDF)
  const dr = h === "drive.google.com" && (p.match(/\/file\/d\/([\w-]+)/) || [])[1];
  if (dr) return r({ tipo: tipoPedido || "video", modo: "iframe", src: "https://drive.google.com/file/d/" + dr + "/preview", ratio: tipoPedido === "audio" ? null : "16/9", alto: tipoPedido === "audio" ? 120 : 0, nombre: "Google Drive" });
  // Google Docs / Presentaciones / Hojas / Formularios
  if (h === "docs.google.com") {
    const m = p.match(/^\/(document|presentation|spreadsheets|forms)\/d\/(e\/)?([\w-]+)/);
    if (m) {
      const base = "https://docs.google.com/" + m[1] + "/d/" + (m[2] || "") + m[3];
      const src = m[1] === "presentation" ? base + "/embed?start=false&loop=false" : m[1] === "forms" ? base + "/viewform?embedded=true" : base + (m[2] ? "/pubhtml?widget=true" : "/preview");
      const nombre = { document: "Documento de Google", presentation: "Presentación de Google", spreadsheets: "Hoja de cálculo", forms: "Formulario" }[m[1]];
      return r({ tipo: "web", modo: "iframe", src, ratio: m[1] === "presentation" ? "16/9" : "4/3", nombre });
    }
  }
  // Spotify (episodios y programas de podcast, canciones, listas)
  if (h === "open.spotify.com") {
    const m = p.match(/\/(episode|show|track|album|playlist)\/([\w]+)/);
    if (m) return r({ tipo: "audio", modo: "iframe", src: "https://open.spotify.com/embed/" + m[1] + "/" + m[2], alto: m[1] === "track" ? 152 : 232, nombre: "Spotify" });
  }
  // SoundCloud
  if (h === "soundcloud.com" || h === "on.soundcloud.com")
    return r({ tipo: "audio", modo: "iframe", src: "https://w.soundcloud.com/player/?url=" + encodeURIComponent(url) + "&visual=false&show_comments=false", alto: 166, nombre: "SoundCloud" });
  // Apple Podcasts
  if (h === "podcasts.apple.com")
    return r({ tipo: "audio", modo: "iframe", src: "https://embed.podcasts.apple.com" + p + u.search, alto: /[?&]i=/.test(u.search) ? 175 : 450, nombre: "Apple Podcasts" });
  // Archivos directos
  if (ext && /^(mp4|webm|ogv|mov|m4v)$/i.test(ext)) return r({ tipo: "video", modo: "video", src: url, ratio: "16/9" });
  if (ext && /^(mp3|wav|ogg|oga|m4a|aac|opus|flac)$/i.test(ext)) return r({ tipo: "audio", modo: "audio", src: url });
  // Cualquier otra página: se intenta incrustar (algunas no lo permiten).
  return r({ tipo: tipoPedido === "audio" || tipoPedido === "video" ? tipoPedido : "web", modo: "iframe", src: url, ratio: "16/10", web: true });
}

/** HTML que guarda el editor para un recurso. */
export function htmlMedio(url, tipoPedido) {
  const i = infoMedio(url, tipoPedido);
  const t = TIPOS_MEDIO[i.tipo] || TIPOS_MEDIO.web;
  return '<a class="dc-media" data-tipo="' + i.tipo + '" href="' + esc(url) + '" contenteditable="false">' +
    t.emoji + " " + t.nombre + " · " + esc(i.nombre || host(url)) + "</a>";
}

const RE_MEDIO = /<a\b[^>]*class="dc-media"[^>]*>[\s\S]*?<\/a>/gi;
/** Lee un <a class="dc-media"> → { url, tipo } o null. */
export function leerMedio(h) {
  const m = /<a\b([^>]*class="dc-media"[^>]*)>/i.exec(h || "");
  if (!m) return null;
  const href = /\bhref="([^"]*)"/i.exec(m[1]);
  const tipo = /\bdata-tipo="([^"]*)"/i.exec(m[1]);
  const url = href ? desc(href[1]) : "";
  return esURL(url) ? { url, tipo: tipo ? tipo[1] : "web" } : null;
}
/** Parte un HTML en trozos de texto y recursos: [{ html } | { medio }]. */
export function partirMedios(h) {
  const out = [];
  let ultimo = 0, m;
  RE_MEDIO.lastIndex = 0;
  while ((m = RE_MEDIO.exec(h || ""))) {
    if (m.index > ultimo) out.push({ html: h.slice(ultimo, m.index) });
    const medio = leerMedio(m[0]);
    out.push(medio ? { medio } : { html: m[0] });
    ultimo = m.index + m[0].length;
  }
  if (ultimo < (h || "").length) out.push({ html: h.slice(ultimo) });
  return out;
}
export const tieneMedios = (h) => /class="dc-media"/i.test(h || "");

/* ---------------- pantalla completa (con respaldo para iPhone) ---------------- */

function entrarPantallaCompleta(el, respaldo) {
  if (el && el.requestFullscreen) return el.requestFullscreen().catch(() => respaldo(true));
  if (el && el.webkitRequestFullscreen) { el.webkitRequestFullscreen(); return Promise.resolve(); }
  respaldo(true);
  return Promise.resolve();
}
function salirPantallaCompleta() {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  else if (document.webkitFullscreenElement && document.webkitExitFullscreen) document.webkitExitFullscreen();
}
const enPantalla = (el) => !!el && (document.fullscreenElement === el || document.webkitFullscreenElement === el);

const ICONO_AMPLIAR = html`<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const ICONO_REDUCIR = html`<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const ICONO_CERRAR = html`<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`;

let estilosListos = false;
function estilos() {
  if (estilosListos) return;
  estilosListos = true;
  const s = document.createElement("style");
  s.textContent = `
  .md-caja{background:${PAPEL};border:1px solid ${BORDE};border-radius:14px;overflow:hidden;display:flex;flex-direction:column;}
  .md-caja.md-grande,.md-caja:fullscreen{position:fixed;inset:0;z-index:2147482000;border-radius:0;border:none;background:oklch(14% 0.01 60);}
  .md-caja:-webkit-full-screen{position:fixed;inset:0;border-radius:0;border:none;background:oklch(14% 0.01 60);}
  .md-barra{display:flex;align-items:center;gap:8px;padding:8px 10px 8px 14px;font-size:13px;font-weight:700;color:${TINTA2};}
  .md-grande .md-barra,.md-caja:fullscreen .md-barra{color:oklch(88% 0.01 70);}
  .md-cuerpo{position:relative;flex:1;min-height:0;display:flex;align-items:center;justify-content:center;background:oklch(16% 0.01 60);}
  .md-grande .md-cuerpo,.md-caja:fullscreen .md-cuerpo{padding:0 1.5vw 1.5vw;}
  .md-cuerpo iframe,.md-cuerpo video{border:0;display:block;width:100%;height:100%;background:black;}
  .md-cuerpo audio{width:min(100%,640px);margin:18px;}
  /* Llamado de atención hasta que alguien lo usa (recuerda que hay un recurso). */
  @keyframes md-entra{from{opacity:0;transform:translateY(14px) scale(.97)}to{opacity:1;transform:none}}
  @keyframes md-latido{0%,100%{box-shadow:0 0 0 0 oklch(55% 0.13 45 / .42)}55%{box-shadow:0 0 0 10px oklch(55% 0.13 45 / 0)}}
  @keyframes md-brillo{0%,60%{transform:translateX(-130%)}100%{transform:translateX(230%)}}
  @keyframes md-punto{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(1.6);opacity:.45}}
  .md-caja.md-atento{animation:md-entra .6s cubic-bezier(.2,.9,.3,1.2) both, md-latido 2.8s ease-in-out .8s infinite;border-color:oklch(75% 0.08 45);}
  .md-atento .md-barra{position:relative;overflow:hidden;}
  .md-atento .md-barra::after{content:"";position:absolute;inset:0;background:linear-gradient(105deg,transparent 30%,oklch(100% 0 0 / .65) 50%,transparent 70%);transform:translateX(-130%);animation:md-brillo 3.8s ease-in-out 1.2s infinite;pointer-events:none;}
  .md-punto{width:8px;height:8px;border-radius:50%;background:oklch(55% 0.16 40);flex:none;}
  .md-atento .md-punto{animation:md-punto 1.5s ease-in-out infinite;}
  .md-etq{font-size:10px;font-weight:800;letter-spacing:.09em;text-transform:uppercase;color:oklch(48% 0.13 40);background:oklch(95% 0.035 55);padding:3px 7px;border-radius:5px;flex:none;}
  @media (prefers-reduced-motion:reduce){.md-caja.md-atento,.md-atento .md-barra::after,.md-atento .md-punto{animation:none!important;}}
  .md-btn{width:34px;height:34px;border-radius:9px;border:1px solid ${BORDE};background:${PAPEL};color:${TINTA};cursor:pointer;display:inline-flex;align-items:center;justify-content:center;padding:0;flex:none;text-decoration:none;font-size:15px;}
  .md-btn:hover{filter:brightness(0.96);}
  .md-visor{position:fixed;inset:0;z-index:2147482500;background:oklch(12% 0.01 60 / 0.96);display:flex;flex-direction:column;touch-action:none;}
  .md-visor img{max-width:none;max-height:none;margin:0;border-radius:0;user-select:none;-webkit-user-drag:none;}
  `;
  document.head.appendChild(s);
}

/**
 * Un video, audio o página incrustada, con botón para agrandar (pantalla
 * completa sin reiniciar la reproducción) y para abrir en otra pestaña.
 * `relleno` = ocupa todo el alto disponible (diapositivas).
 */
export function Medio({ url, tipo, relleno, compacto }) {
  estilos();
  const caja = useRef(null);
  const [grande, setGrande] = useState(false);      // respaldo sin Fullscreen API
  const [enFS, setEnFS] = useState(false);
  const [tocado, setTocado] = useState(false);       // al usarlo deja de llamar la atención
  // Si el cursor entra en el reproductor (iframe), también cuenta como usado.
  useEffect(() => {
    if (tocado) return;
    const f = () => { if (caja.current && document.activeElement && caja.current.contains(document.activeElement)) setTocado(true); };
    window.addEventListener("blur", f);
    return () => window.removeEventListener("blur", f);
  }, [tocado]);
  useEffect(() => {
    const f = () => setEnFS(enPantalla(caja.current));
    document.addEventListener("fullscreenchange", f);
    document.addEventListener("webkitfullscreenchange", f);
    return () => { document.removeEventListener("fullscreenchange", f); document.removeEventListener("webkitfullscreenchange", f); };
  }, []);
  useEffect(() => {
    if (!grande) return;
    const f = (e) => { if (e.key === "Escape") { e.stopPropagation(); setGrande(false); } };
    document.addEventListener("keydown", f, true);
    return () => document.removeEventListener("keydown", f, true);
  }, [grande]);

  const i = infoMedio(url, tipo);
  const t = TIPOS_MEDIO[i.tipo] || TIPOS_MEDIO.web;
  const ampliado = grande || enFS;
  const alternar = (e) => {
    e.stopPropagation();
    if (ampliado) { if (enFS) salirPantallaCompleta(); setGrande(false); }
    else entrarPantallaCompleta(caja.current, setGrande);
  };

  // Alto del cuerpo: proporción (video/página), alto fijo (reproductores de audio) o todo el espacio.
  const altoCuerpo = ampliado || relleno ? "" : i.alto ? "height:" + i.alto + "px;" : i.ratio ? "aspect-ratio:" + i.ratio + ";" : i.modo === "audio" ? "" : "aspect-ratio:16/10;";
  const cuerpo = i.modo === "video" ? html`<video src=${i.src} controls preload="metadata" playsinline></video>`
    : i.modo === "audio" ? html`<audio src=${i.src} controls preload="metadata"></audio>`
    : i.modo === "iframe" ? html`<iframe src=${i.src} title=${t.nombre + ": " + (i.nombre || "")} loading="lazy" referrerpolicy="strict-origin-when-cross-origin"
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen; clipboard-write" allowfullscreen
        sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms allow-presentation"></iframe>`
    : html`<a href=${url} target="_blank" rel="noopener" style="color:oklch(90% 0.01 70);font-weight:700;padding:30px;">Abrir ${t.nombre.toLowerCase()} ↗</a>`;

  return html`
    <div ref=${caja} class=${"md-caja" + (grande ? " md-grande" : "") + (!tocado && !ampliado ? " md-atento" : "")} style=${relleno && !ampliado ? "height:100%;" : ""}
      onClick=${(e) => e.stopPropagation()} onPointerDown=${() => setTocado(true)}>
      <div class="md-barra" style=${compacto && !ampliado ? "padding:6px 8px 6px 12px;font-size:12px;" : ""}>
        ${!ampliado && html`<span class="md-punto" aria-hidden="true"></span>`}
        <span aria-hidden="true">${t.emoji}</span>
        <span style="flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${t.nombre} · <span style="font-weight:600;color:${ampliado ? "oklch(70% 0.01 70)" : TINTA3};">${i.nombre}</span></span>
        ${!tocado && !ampliado && !compacto && html`<span class="md-etq">${i.tipo === "video" ? "▶ Para ver" : i.tipo === "audio" ? "♪ Para escuchar" : "Para explorar"}</span>`}
        <a class="md-btn" href=${url} target="_blank" rel="noopener" title="Abrir en otra pestaña" aria-label="Abrir en otra pestaña" onClick=${(e) => e.stopPropagation()}>↗</a>
        <button class="md-btn" onClick=${alternar} title=${ampliado ? "Reducir (Esc)" : "Agrandar"} aria-label=${ampliado ? "Reducir" : "Agrandar"}>${ampliado ? ICONO_REDUCIR : ICONO_AMPLIAR}</button>
      </div>
      <div class="md-cuerpo" style=${altoCuerpo}>${cuerpo}</div>
      ${i.web && !ampliado && html`<div style="font-size:11.5px;color:${TINTA3};padding:6px 12px;">Si la página no aparece, es porque no permite mostrarse dentro de otra: ábrela con ↗.</div>`}
    </div>`;
}

/**
 * Visor de una imagen ampliada: zoom con la rueda, los botones o pellizcando,
 * y se mueve arrastrándola a cualquier lado.
 */
export function VisorImagen({ src, alt, onCerrar }) {
  estilos();
  const raiz = useRef(null);
  const [v, setV] = useState({ z: 1, x: 0, y: 0 });
  const arr = useRef(null), dedos = useRef(new Map()), pellizco = useRef(null);

  useEffect(() => {
    const el = raiz.current;
    if (el && el.requestFullscreen && !document.fullscreenElement) el.requestFullscreen().catch(() => {});
    const f = (e) => {
      if (e.key === "Escape") { e.stopPropagation(); cerrar(); }
      else if (e.key === "+" || e.key === "=") zoom(1.25);
      else if (e.key === "-") zoom(0.8);
      else if (e.key === "0") setV({ z: 1, x: 0, y: 0 });
    };
    document.addEventListener("keydown", f, true);
    // Si el navegador sale de pantalla completa (Esc del sistema), el visor se cierra.
    const fs = () => {
      const el = raiz.current;
      if (!el) return;
      if (document.fullscreenElement === el) el.dataset.fs = "1";
      else if (el.dataset.fs === "1") onCerrar();
    };
    document.addEventListener("fullscreenchange", fs);
    return () => { document.removeEventListener("keydown", f, true); document.removeEventListener("fullscreenchange", fs); };
  }, []);

  const cerrar = () => { if (document.fullscreenElement === raiz.current) document.exitFullscreen().catch(() => {}); onCerrar(); };
  const zoom = (k) => setV(s => ({ ...s, z: Math.min(8, Math.max(0.3, s.z * k)) }));
  const rueda = (e) => { e.preventDefault(); zoom(e.deltaY < 0 ? 1.12 : 0.89); };
  const bajar = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dedos.current.set(e.pointerId, [e.clientX, e.clientY]);
    if (dedos.current.size === 2) {
      const [a, b] = [...dedos.current.values()];
      pellizco.current = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: v.z };
      arr.current = null;
    } else arr.current = { x: e.clientX - v.x, y: e.clientY - v.y };
  };
  const mover = (e) => {
    if (!dedos.current.has(e.pointerId)) return;
    dedos.current.set(e.pointerId, [e.clientX, e.clientY]);
    if (pellizco.current && dedos.current.size === 2) {
      const [a, b] = [...dedos.current.values()];
      const z = Math.min(8, Math.max(0.3, pellizco.current.z * Math.hypot(a[0] - b[0], a[1] - b[1]) / pellizco.current.d));
      setV(s => ({ ...s, z }));
    } else if (arr.current) setV(s => ({ ...s, x: e.clientX - arr.current.x, y: e.clientY - arr.current.y }));
  };
  const soltar = (e) => { dedos.current.delete(e.pointerId); if (dedos.current.size < 2) pellizco.current = null; arr.current = null; };

  const B = "width:42px;height:42px;border-radius:50%;border:none;background:oklch(30% 0.01 60 / 0.9);color:oklch(96% 0.01 70);font-size:20px;font-weight:700;cursor:pointer;display:flex;align-items:center;justify-content:center;font-family:inherit;";
  return html`
    <div ref=${raiz} class="md-visor" role="dialog" aria-label="Imagen ampliada" onClick=${(e) => e.stopPropagation()}>
      <div style="display:flex;gap:8px;justify-content:flex-end;align-items:center;padding:12px 14px;position:relative;z-index:2;">
        <span style="flex:1;font-size:12.5px;color:oklch(75% 0.01 70);">Arrastra para mover · rueda o pellizco para acercar</span>
        <button style=${B} onClick=${() => zoom(0.8)} aria-label="Alejar" title="Alejar (−)">−</button>
        <button style="${B}width:auto;padding:0 14px;border-radius:21px;font-size:13px;font-family:'IBM Plex Mono',monospace;" onClick=${() => setV({ z: 1, x: 0, y: 0 })} title="Restablecer (0)">${Math.round(v.z * 100)}%</button>
        <button style=${B} onClick=${() => zoom(1.25)} aria-label="Acercar" title="Acercar (+)">+</button>
        <button style="${B}background:oklch(96% 0.01 70);color:${TINTA};" onClick=${cerrar} aria-label="Cerrar" title="Cerrar (Esc)">${ICONO_CERRAR}</button>
      </div>
      <div onWheel=${rueda} onPointerDown=${bajar} onPointerMove=${mover} onPointerUp=${soltar} onPointerCancel=${soltar} onDblClick=${() => zoom(v.z > 1.5 ? 1 / v.z : 2)}
        style="flex:1;min-height:0;overflow:hidden;display:flex;align-items:center;justify-content:center;cursor:${arr.current ? "grabbing" : "grab"};">
        <img src=${src} alt=${alt || ""} draggable="false" style="max-width:92vw;max-height:84vh;transform:translate(${v.x}px, ${v.y}px) scale(${v.z});transform-origin:center;transition:${arr.current || pellizco.current ? "none" : "transform .12s"};"/>
      </div>
    </div>`;
}
