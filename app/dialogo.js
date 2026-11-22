// dialogo.js — ventanas de confirmación, aviso y texto con la estética de la app.
// Reemplazan a confirm(), alert() y prompt() del navegador (NO usar esos).
//
//   if (!(await confirmar({ titulo: "¿Eliminar esta clase?", aceptar: "Eliminar", peligro: true }))) return;
//   await avisar("Escribe un título.");
//   const url = await pedirTexto({ titulo: "Imagen", placeholder: "https://…" });   // null si cancela
//
// Se dibujan en su propia capa; si hay algo en pantalla completa, aparecen dentro de ello.

import { html, render, useState, useEffect, useRef } from "./lib.js";

const TINTA = "oklch(28% 0.03 50)", TINTA2 = "oklch(45% 0.02 55)";
const BORDE = "oklch(88% 0.014 60)", PAPEL = "oklch(99% 0.005 75)";
const ACENTO = "oklch(40% 0.08 35)", PELIGRO = "oklch(50% 0.17 25)";

const ICONOS = {
  peligro: html`<svg width="22" height="22" viewBox="0 0 24 24" fill="none"><path d="M3 6h18M8 6V4a1 1 0 011-1h6a1 1 0 011 1v2m2 0v14a1 1 0 01-1 1H6a1 1 0 01-1-1V6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  pregunta: html`<svg width="22" height="22" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="2"/><path d="M9.5 9.5a2.5 2.5 0 114 2c-.9.6-1.5 1.1-1.5 2.2M12 17h.01" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  aviso: html`<svg width="22" height="22" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="2"/><path d="M12 7.5v6M12 16.5h.01" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  texto: html`<svg width="22" height="22" viewBox="0 0 24 24" fill="none"><path d="M4 20h4L19 9l-4-4L4 16v4z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>`
};

function Dialogo({ o, cerrar }) {
  const [valor, setValor] = useState(o.valor || "");
  const [error, setError] = useState("");
  const [visible, setVisible] = useState(false);
  const campo = useRef(null), boton = useRef(null);
  const peligro = !!o.peligro;
  const color = peligro ? PELIGRO : ACENTO;
  const icono = ICONOS[o.tipo === "texto" ? "texto" : o.tipo === "aviso" ? "aviso" : peligro ? "peligro" : "pregunta"];

  useEffect(() => {
    requestAnimationFrame(() => setVisible(true));
    (campo.current || boton.current)?.focus();
  }, []);

  const aceptar = () => {
    if (o.tipo === "texto") {
      const v = valor.trim();
      const err = o.validar ? o.validar(v) : "";
      if (err) { setError(err); return; }
      cerrar(v || null);
    } else cerrar(true);
  };
  const cancelar = () => cerrar(o.tipo === "texto" ? null : o.tipo === "aviso" ? true : false);
  const teclas = (e) => {
    e.stopPropagation(); // que Esc o Enter no lleguen a la vista de abajo
    if (e.key === "Escape") { e.preventDefault(); cancelar(); }
    else if (e.key === "Enter" && !e.shiftKey && e.target.tagName !== "BUTTON") { e.preventDefault(); aceptar(); }
  };

  return html`
    <div onKeyDown=${teclas} onClick=${(e) => { if (e.target === e.currentTarget) cancelar(); }} role="presentation"
      style="position:fixed;inset:0;z-index:2147483000;background:oklch(20% 0.02 50 / ${visible ? 0.5 : 0});display:flex;align-items:center;justify-content:center;padding:18px;transition:background .15s;font-family:'Manrope',sans-serif;">
      <div role=${o.tipo === "aviso" ? "alertdialog" : "dialog"} aria-modal="true" aria-labelledby="dlg-titulo"
        style="background:${PAPEL};width:100%;max-width:420px;border-radius:16px;border-top:4px solid ${color};box-shadow:0 24px 60px oklch(15% 0.03 50 / 0.35);padding:22px 22px 18px;box-sizing:border-box;transform:translateY(${visible ? 0 : 8}px) scale(${visible ? 1 : 0.98});opacity:${visible ? 1 : 0};transition:transform .15s, opacity .15s;">
        <div style="display:flex;gap:13px;align-items:flex-start;">
          <span style="width:42px;height:42px;border-radius:12px;flex:none;display:flex;align-items:center;justify-content:center;color:${color};background:color-mix(in oklab, ${color} 12%, ${PAPEL});">${icono}</span>
          <div style="flex:1;min-width:0;padding-top:2px;">
            <div id="dlg-titulo" style="font-family:'Fraunces',serif;font-size:18px;font-weight:600;color:${TINTA};line-height:1.3;">${o.titulo}</div>
            ${o.mensaje && html`<div style="font-size:14px;color:${TINTA2};line-height:1.5;margin-top:6px;white-space:pre-line;">${o.mensaje}</div>`}
          </div>
        </div>
        ${o.tipo === "texto" && html`
          <input ref=${campo} type="text" value=${valor} onInput=${(e) => { setValor(e.target.value); setError(""); }} placeholder=${o.placeholder || ""}
            style="width:100%;margin-top:16px;padding:10px 12px;border:1.5px solid ${error ? PELIGRO : BORDE};border-radius:8px;font-size:14px;box-sizing:border-box;background:${PAPEL};color:${TINTA};font-family:inherit;outline:none;"/>
          ${error && html`<div role="alert" style="font-size:12.5px;color:${PELIGRO};margin-top:6px;font-weight:600;">${error}</div>`}`}
        <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:20px;">
          ${o.tipo !== "aviso" && html`<button onClick=${cancelar} style="padding:10px 16px;background:transparent;color:${TINTA2};border:1.5px solid ${BORDE};border-radius:8px;font-size:14px;cursor:pointer;font-family:inherit;font-weight:600;">${o.cancelar || "Cancelar"}</button>`}
          <button ref=${boton} onClick=${aceptar} style="padding:10px 18px;background:${color};color:oklch(97% 0.01 70);border:none;border-radius:8px;font-size:14px;font-weight:700;cursor:pointer;font-family:inherit;min-width:96px;">${o.aceptar || (o.tipo === "aviso" ? "Entendido" : "Aceptar")}</button>
        </div>
      </div>
    </div>`;
}

function abrir(o) {
  return new Promise(resolver => {
    const host = document.createElement("div");
    (document.fullscreenElement || document.body).appendChild(host);
    const previo = document.activeElement;
    const cerrar = (r) => {
      render(null, host);
      host.remove();
      if (previo && previo.focus) previo.focus();
      resolver(r);
    };
    render(html`<${Dialogo} o=${o} cerrar=${cerrar}/>`, host);
  });
}

/** Pide confirmar una acción. Resuelve true / false. Opciones: titulo, mensaje, aceptar, cancelar, peligro. */
export const confirmar = (o) => abrir({ ...(typeof o === "string" ? { titulo: o } : o), tipo: "confirmar" });
/** Muestra un aviso con un solo botón. */
export const avisar = (mensaje, titulo) => abrir({ tipo: "aviso", titulo: titulo || mensaje, mensaje: titulo ? mensaje : "" });
/** Pide un texto. Resuelve el texto o null. Opciones: titulo, mensaje, placeholder, valor, validar(v) → "error" | "". */
export const pedirTexto = (o) => abrir({ ...o, tipo: "texto" });

/* ---------- aviso en el sitio de la acción ---------- */
// REGLA: toda acción (copiar, guardar, eliminar, destacar…) se confirma con
// un aviso breve junto al botón o la zona donde se hizo:
//   notificar("Enlace copiado", e.currentTarget);
// `ancla` puede ser un elemento o un rectángulo {top,left,width,height}.
// Si la acción espera algo (await confirmar…), toma e.currentTarget ANTES.

/** Foto de dónde está el botón de un evento (sirve aunque luego desaparezca). */
export function lugar(e) {
  const el = e && (e.currentTarget || e.target || e);
  try {
    const r = el.getBoundingClientRect();
    return { top: r.top, left: r.left, width: r.width, height: r.height };
  } catch { return null; }
}

let avisoActual = null;
export function notificar(texto, ancla, tipo = "ok") {
  if (avisoActual) { avisoActual.remove(); avisoActual = null; }
  let r = null;
  try { r = ancla && ancla.getBoundingClientRect ? ancla.getBoundingClientRect() : ancla && "top" in ancla ? ancla : null; } catch { r = null; }
  if (r && !r.width && !r.height) r = null; // el elemento ya no se ve

  const d = document.createElement("div");
  d.setAttribute("role", tipo === "error" ? "alert" : "status");
  d.setAttribute("aria-live", "polite");
  const color = tipo === "error" ? "oklch(72% 0.15 25)" : tipo === "info" ? "oklch(78% 0.08 70)" : "oklch(78% 0.15 145)";
  const icono = tipo === "error"
    ? '<path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>'
    : tipo === "info" ? '<circle cx="12" cy="12" r="8" stroke="currentColor" stroke-width="2.4"/><path d="M12 8v5M12 16h.01" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>'
    : '<path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>';
  d.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" style="flex:none;color:' + color + '">' + icono + "</svg><span></span>";
  d.lastChild.textContent = texto;
  d.style.cssText = "position:fixed;z-index:2147483100;display:flex;align-items:center;gap:7px;max-width:min(320px,calc(100vw - 24px));" +
    "padding:8px 13px;border-radius:10px;background:oklch(26% 0.025 50);color:oklch(96% 0.01 70);font-family:'Manrope',sans-serif;" +
    "font-size:13px;font-weight:700;line-height:1.3;box-shadow:0 10px 26px oklch(15% 0.03 50 / 0.3);pointer-events:none;" +
    "opacity:0;transform:translateY(4px);transition:opacity .15s, transform .15s;";
  (document.fullscreenElement || document.body).appendChild(d);

  // Encima del botón (o debajo si no cabe); sin ancla, abajo al centro.
  const w = d.offsetWidth, h = d.offsetHeight, vw = window.innerWidth, vh = window.innerHeight;
  if (r) {
    const top = r.top - h - 8 >= 8 ? r.top - h - 8 : Math.min(vh - h - 8, r.top + r.height + 8);
    d.style.top = top + "px";
    d.style.left = Math.max(8, Math.min(vw - w - 8, r.left + r.width / 2 - w / 2)) + "px";
  } else {
    d.style.bottom = "24px";
    d.style.left = Math.max(8, vw / 2 - w / 2) + "px";
  }
  requestAnimationFrame(() => { d.style.opacity = "1"; d.style.transform = "none"; });
  avisoActual = d;
  setTimeout(() => {
    d.style.opacity = "0";
    setTimeout(() => { d.remove(); if (avisoActual === d) avisoActual = null; }, 200);
  }, tipo === "error" ? 3800 : 2200);
}

/** Copia un texto al portapapeles y avisa en el sitio. */
export function copiarConAviso(texto, ancla, que = "Enlace") {
  const ok = () => notificar(que + " copiado", ancla);
  const mal = () => notificar("No se pudo copiar. Selecciónalo y cópialo a mano.", ancla, "error");
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(texto).then(ok, mal);
  else mal();
}
