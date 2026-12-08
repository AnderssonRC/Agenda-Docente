// cursos-comun.js — piezas compartidas por Participación y Seguimiento:
// bimestres (los mismos de Diseño de Clase), iconos y selector de color.
import { html } from "../lib.js";
import { localDateStr } from "../ui.js";

/* ---------- bimestres ---------- */
// usuarios/{uid}/datos/clases_periodos: [{ id, nombre, inicio, fin, color, notas }]
export const K_PERIODOS = "clases_periodos";
export const COLORES_PERIODO = ["oklch(58% 0.13 250)", "oklch(58% 0.14 150)", "oklch(62% 0.15 60)", "oklch(56% 0.17 15)", "oklch(55% 0.15 300)", "oklch(60% 0.12 200)"];
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

function partesFecha(f) {
  const p = (f || "").split("-");
  if (p.length !== 3) return { dia: "", mes: "", anio: "" };
  return { dia: String(parseInt(p[2], 10)), mes: MESES[parseInt(p[1], 10) - 1] || p[1], anio: p[0] };
}
export function fechaCorta(f) { const p = partesFecha(f); return p.dia ? p.dia + " " + p.mes + " " + p.anio : (f || ""); }
export function estadoPeriodo(p, hoy) { return hoy < p.inicio ? "proximo" : hoy > p.fin ? "terminado" : "actual"; }
export function sumarDias(f, n) {
  const d = new Date(f + "T12:00:00");
  d.setDate(d.getDate() + n);
  return localDateStr(d.getTime());
}
export const diasEntre = (a, b) => Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 86400000);
/** "3 feb – 4 abr 2026" */
export function rangoCorto(p) {
  const a = partesFecha(p.inicio), b = partesFecha(p.fin);
  return a.dia + " " + a.mes + (a.anio !== b.anio ? " " + a.anio : "") + " – " + b.dia + " " + b.mes + " " + b.anio;
}
/** "Semana 3 de 9 · faltan 40 días" */
export function avancePeriodo(p, hoy) {
  const est = estadoPeriodo(p, hoy);
  if (est === "proximo") { const d = diasEntre(hoy, p.inicio); return "Empieza en " + d + " día" + (d !== 1 ? "s" : ""); }
  if (est === "terminado") return "Terminó el " + fechaCorta(p.fin) + " · guardado";
  const total = diasEntre(p.inicio, p.fin) + 1, pasados = diasEntre(p.inicio, hoy) + 1, faltan = total - pasados;
  return "Semana " + Math.ceil(pasados / 7) + " de " + Math.ceil(total / 7) + " · " + (faltan ? "faltan " + faltan + " día" + (faltan !== 1 ? "s" : "") : "último día");
}
export const ESTADO_P = { actual: "En curso", proximo: "Próximo", terminado: "Terminado" };
/** ¿El registro (con `fecha` en ms) cae en el bimestre? Sin bimestre = todas las fechas. */
export const regEnPeriodo = (r, p) => { if (!p) return true; const d = localDateStr(r.fecha); return d >= p.inicio && d <= p.fin; };

export const plural = (n, s, p) => n + " " + (n === 1 ? s : (p || s + "s"));

/* ---------- iconos ---------- */
export const I = {
  puntos: html`<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>`,
  menu: html`<svg width="17" height="17" viewBox="0 0 24 24" fill="none"><path d="M4 6h16M4 12h16M4 18h10" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  lapiz: html`<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M4 20h4L19 9l-4-4L4 16v4z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>`,
  basura: html`<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M3 6h18M8 6V4a1 1 0 011-1h6a1 1 0 011 1v2m2 0v14a1 1 0 01-1 1H6a1 1 0 01-1-1V6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  cerrar: html`<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`,
  calendario: html`<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><rect x="3" y="5" width="18" height="16" rx="2.5" stroke="currentColor" stroke-width="2"/><path d="M3 10h18M8 3v4M16 3v4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  check: html`<svg width="17" height="17" viewBox="0 0 24 24" fill="none"><path d="M5 12l5 5L20 7" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  curso: html`<svg width="17" height="17" viewBox="0 0 24 24" fill="none"><rect x="3" y="4" width="18" height="16" rx="2.5" stroke="currentColor" stroke-width="2"/><path d="M3 9h18" stroke="currentColor" stroke-width="2"/><path d="M12 12.5v5M9.5 15h5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  importar: html`<svg width="17" height="17" viewBox="0 0 24 24" fill="none"><path d="M12 3v12M7 10l5 5 5-5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  persona: html`<svg width="17" height="17" viewBox="0 0 24 24" fill="none"><circle cx="10" cy="8" r="4" stroke="currentColor" stroke-width="2"/><path d="M3 20c0-3.3 3.1-6 7-6s7 2.7 7 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M19 8v6M16 11h6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  flecha: html`<svg width="12" height="12" viewBox="0 0 24 24" fill="none"><path d="M6 9l6 6 6-6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`
};

/* ---------- selector de color (paleta + color libre) ---------- */
export function SelectorColor({ valor, onCambio, colores, papel = "oklch(99% 0.005 230)", tinta = "oklch(26% 0.03 240)" }) {
  const esLibre = valor && valor.charAt(0) === "#";
  return html`
    <div style="display:flex;gap:9px;flex-wrap:wrap;align-items:center;">
      ${colores.map(c => {
        const on = c === valor;
        return html`<button type="button" key=${c} onClick=${() => onCambio(c)} aria-label="Elegir color" style="width:30px;height:30px;border-radius:50%;background:${c};cursor:pointer;padding:0;box-shadow:${on ? "0 0 0 3px " + papel + ", 0 0 0 5px " + c : "none"};border:${on ? "2px solid " + tinta : "2px solid transparent"};"></button>`;
      })}
      <label title="Color personalizado" style="position:relative;width:30px;height:30px;border-radius:50%;cursor:pointer;background:${esLibre ? valor : "conic-gradient(red,yellow,lime,cyan,blue,magenta,red)"};box-shadow:${esLibre ? "0 0 0 3px " + papel + ", 0 0 0 5px " + valor : "none"};">
        <input type="color" value=${esLibre ? valor : "#3a7ac0"} onInput=${(e) => onCambio(e.target.value)} style="position:absolute;inset:0;opacity:0;cursor:pointer;width:100%;height:100%;"/>
      </label>
    </div>`;
}
