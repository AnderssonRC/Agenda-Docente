// proyeccion.js — vista para estudiantes o para el proyector (proyeccion.html#CODIGO).
// No pide cuenta: solo lee el documento temporal de la proyección. Sigue la
// diapositiva que elige el docente; quien la ve puede adelantarse o
// devolverse y luego volver a "seguir al docente".

import { html, render, useState, useEffect, useRef } from "./lib.js";
import { escucharProyeccion, diaposVisibles, indiceActual, diapoActual, trazosDe, Escenario } from "./vistas/proyeccion-comun.js";

const codigo = location.hash.replace(/^#\/?/, "").trim();

function Mensaje({ titulo, texto }) {
  return html`
    <div style="text-align:center;padding:24px;max-width:460px;">
      <div style="font-family:'Fraunces',serif;font-size:26px;font-weight:600;margin-bottom:10px;">${titulo}</div>
      <div style="font-size:15px;line-height:1.5;color:oklch(78% 0.01 70);">${texto}</div>
    </div>`;
}

function Vista() {
  const [p, setP] = useState(undefined);      // undefined = cargando, null = terminó
  const [error, setError] = useState(false);
  const [propia, setPropia] = useState(null); // clave elegida por quien mira (null = seguir al docente)
  const [controles, setControles] = useState(true);
  const timer = useRef(null);

  useEffect(() => {
    if (!codigo) { setP(null); return; }
    return escucharProyeccion(codigo, setP, () => setError(true));
  }, []);

  // Los controles se esconden solos para dejar la diapositiva limpia.
  const mostrarControles = () => {
    setControles(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setControles(false), 3000);
  };
  useEffect(() => { mostrarControles(); return () => clearTimeout(timer.current); }, []);

  const vis = diaposVisibles(p);
  const iDocente = p ? indiceActual(p, vis) : 0;
  let iPropia = propia ? vis.findIndex(d => d.clave === propia) : -1;
  const siguiendo = iPropia === -1 || (p && p.tablero);
  const dp = siguiendo ? diapoActual(p) : vis[iPropia];
  const iVer = siguiendo ? iDocente : iPropia;

  const ir = (delta) => {
    if (!vis.length) return;
    const i = Math.max(0, Math.min(vis.length - 1, iVer + delta));
    setPropia(i === iDocente ? null : vis[i].clave);
  };
  useEffect(() => {
    const f = (e) => {
      if (["ArrowRight", "PageDown", " "].includes(e.key)) { e.preventDefault(); ir(1); }
      else if (["ArrowLeft", "PageUp"].includes(e.key)) { e.preventDefault(); ir(-1); }
      else if (e.key === "f" || e.key === "F") pantalla();
    };
    document.addEventListener("keydown", f);
    return () => document.removeEventListener("keydown", f);
  });
  useEffect(() => { if (p && p.datos) document.title = p.datos.titulo + " · Clase en proyección"; }, [p && p.datos && p.datos.titulo]);

  const pantalla = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => {});
  };

  if (error) return html`<${Mensaje} titulo="No se pudo abrir la clase" texto="Revisa tu conexión a internet y vuelve a escanear el código."/>`;
  if (p === undefined) return html`<${Mensaje} titulo="Conectando…" texto="Un momento, estamos abriendo la clase."/>`;
  if (p === null) return html`<${Mensaje} titulo="La proyección terminó" texto="El docente cerró esta presentación. El enlace ya no está disponible."/>`;

  const BTN = "height:42px;min-width:42px;padding:0 14px;border-radius:21px;border:none;background:oklch(30% 0.01 60 / 0.85);color:oklch(96% 0.01 70);font-size:15px;font-weight:700;cursor:pointer;font-family:inherit;display:flex;align-items:center;justify-content:center;gap:6px;backdrop-filter:blur(6px);";
  return html`
    <div onPointerMove=${mostrarControles} onPointerDown=${mostrarControles} style="position:fixed;inset:0;">
      <${Escenario} dp=${dp} p=${p} trazos=${dp ? trazosDe(p, dp.clave) : []}/>
      <div style="position:fixed;left:50%;bottom:max(14px, env(safe-area-inset-bottom));transform:translateX(-50%);display:flex;gap:8px;align-items:center;transition:opacity .3s;opacity:${controles || !siguiendo ? 1 : 0};pointer-events:${controles || !siguiendo ? "auto" : "none"};">
        ${!(p && p.tablero) && html`
          <button onClick=${() => ir(-1)} disabled=${iVer === 0} aria-label="Anterior" style=${BTN}>‹</button>
          <span style="${BTN}cursor:default;font-family:'IBM Plex Mono',monospace;font-size:13px;">${iVer + 1} / ${vis.length}</span>
          <button onClick=${() => ir(1)} disabled=${iVer >= vis.length - 1} aria-label="Siguiente" style=${BTN}>›</button>`}
        ${!siguiendo && html`<button onClick=${() => setPropia(null)} style="${BTN}background:oklch(55% 0.11 48);">Seguir al docente</button>`}
        <button onClick=${pantalla} aria-label="Pantalla completa" title="Pantalla completa (F)" style=${BTN}>
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>
      </div>
    </div>`;
}

const raiz = document.getElementById("app");
raiz.textContent = "";
render(html`<${Vista}/>`, raiz);
