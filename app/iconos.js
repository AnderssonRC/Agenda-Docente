// iconos.js — íconos de línea propios de la app (en vez de emojis).
// Los usan el Inicio y la pantalla de ingreso. Tamaño en px; color = currentColor.
import { html } from "./lib.js";

export const svgLinea = (d, t = 22) => html`<svg width=${t} height=${t} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

export const ICONO_MODULO = {
  // Libro abierto con marcador: planear la clase.
  clases: (t) => svgLinea(html`<path d="M12 6.6C9.6 5 6.6 4.6 3.5 5.2v13.3c3.1-.6 6.1-.2 8.5 1.4 2.4-1.6 5.4-2 8.5-1.4V5.2C17.4 4.6 14.4 5 12 6.6z"/><path d="M12 6.6v13.3"/><path d="M16 4.9v5l1.5-1 1.5 1V5"/>`, t),
  // Mano levantada: participar.
  participacion: (t) => svgLinea(html`<path d="M8 12.5V6.8a1.5 1.5 0 013 0V11"/><path d="M11 10.5V4.8a1.5 1.5 0 013 0v5.7"/><path d="M14 10.5V6.3a1.5 1.5 0 013 0v7.2c0 4-2.6 6.8-6.3 6.8-2.4 0-4-1.1-5.3-3l-2.2-3.4a1.5 1.5 0 012.5-1.6L8 13.9"/>`, t),
  // Estudiante con línea de progreso: seguimiento.
  seguimiento: (t) => svgLinea(html`<circle cx="8.5" cy="7.5" r="3.2"/><path d="M2.8 19.5c.6-3.3 2.9-5.3 5.7-5.3 1.3 0 2.4.4 3.3 1.1"/><path d="M14 18.5l2.6-2.8 2 1.8 3-3.6"/><path d="M19.6 13.9h2v2"/>`, t),
  // Libreta de calificaciones con cuadrícula.
  notas: (t) => svgLinea(html`<rect x="4" y="3" width="16" height="18" rx="2.2"/><path d="M8.5 3v18"/><path d="M11.5 8h5.5M11.5 12h5.5M11.5 16h3"/><path d="M2.5 7h3M2.5 12h3M2.5 17h3"/>`, t)
};
