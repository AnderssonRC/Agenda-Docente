// inicio.js — panel principal del docente (tablero).
//
// Computador: barra lateral oscura con la navegación + tablero a la derecha.
// Celular: barra superior con el menú del avatar.
// Tablero: saludo y reloj · 4 indicadores · los 4 módulos (cuadrícula pareja:
// 4, 2×2 o 1 columna, sin huecos) · clases por semana · próximas clases.
import { html, useState, useEffect } from "../lib.js";
import { watch } from "../data.js";
import { cerrarSesion } from "../session.js";
import { MODULOS } from "../rutas.js";
import { css, ICONO_DIVIDIR, todayLocal, localDateStr } from "../ui.js";
import ConfigPantalla from "./config-pantalla.js";
import { escucharBandeja, pendientesPara } from "../enlaces.js";
import { claveNombre } from "./selector-estudiante.js";
// Tarjetas «Para atender»: mismas reglas que cada módulo.
import { semaforo } from "./seguimiento.js";
import { notaFinal, colorDe, unDecimal, aprobarDe, fmtNum } from "./notas-calculo.js";
import { estadoPeriodo, regEnPeriodo, avancePeriodo, diasEntre } from "./cursos-comun.js";

/** Un curso tiene participación baja si menos de este porcentaje de sus estudiantes ha participado en el bimestre. */
const PARTICIPACION_BAJA = 0.6;

const FONDO = "oklch(96.6% 0.01 70)", PAPEL = "oklch(99.5% 0.004 75)", BORDE = "oklch(90.5% 0.012 65)";
const TINTA = "oklch(27% 0.03 48)", TINTA2 = "oklch(47% 0.02 55)", TINTA3 = "oklch(60% 0.015 60)";
const CAFE = "oklch(44% 0.075 45)", CAFE_OSC = "oklch(22% 0.03 45)";
const BARRA_GRAF = "oklch(72% 0.06 55)", BARRA_HOY = "oklch(48% 0.09 45)";
// Alertas: rojo = situación crítica o nota que no aprueba; ámbar = notas; azul = participación.
const ROJO = "oklch(50% 0.17 27)", ROJO_BG = "oklch(94.5% 0.03 27)";
const AMBAR = "oklch(52% 0.12 65)", AMBAR_BG = "oklch(95% 0.04 80)";
const AZUL = "oklch(47% 0.15 245)", AZUL_BG = "oklch(95% 0.03 240)";
const VERDE_MOD = "oklch(44% 0.11 160)", VERDE_MOD_BG = "oklch(95% 0.03 158)";

/* ---------- íconos de línea (en vez de emojis) ---------- */
const svg = (d, t = 22) => html`<svg width=${t} height=${t} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const ICONO_MODULO = {
  // Libro abierto con marcador: planear la clase.
  clases: (t) => svg(html`<path d="M12 6.6C9.6 5 6.6 4.6 3.5 5.2v13.3c3.1-.6 6.1-.2 8.5 1.4 2.4-1.6 5.4-2 8.5-1.4V5.2C17.4 4.6 14.4 5 12 6.6z"/><path d="M12 6.6v13.3"/><path d="M16 4.9v5l1.5-1 1.5 1V5"/>`, t),
  // Mano levantada: participar.
  participacion: (t) => svg(html`<path d="M8 12.5V6.8a1.5 1.5 0 013 0V11"/><path d="M11 10.5V4.8a1.5 1.5 0 013 0v5.7"/><path d="M14 10.5V6.3a1.5 1.5 0 013 0v7.2c0 4-2.6 6.8-6.3 6.8-2.4 0-4-1.1-5.3-3l-2.2-3.4a1.5 1.5 0 012.5-1.6L8 13.9"/>`, t),
  // Estudiante con línea de progreso: seguimiento.
  seguimiento: (t) => svg(html`<circle cx="8.5" cy="7.5" r="3.2"/><path d="M2.8 19.5c.6-3.3 2.9-5.3 5.7-5.3 1.3 0 2.4.4 3.3 1.1"/><path d="M14 18.5l2.6-2.8 2 1.8 3-3.6"/><path d="M19.6 13.9h2v2"/>`, t),
  // Libreta de calificaciones con cuadrícula.
  notas: (t) => svg(html`<rect x="4" y="3" width="16" height="18" rx="2.2"/><path d="M8.5 3v18"/><path d="M11.5 8h5.5M11.5 12h5.5M11.5 16h3"/><path d="M2.5 7h3M2.5 12h3M2.5 17h3"/>`, t)
};
const ICONO = {
  inicio: svg(html`<path d="M3.5 10.5L12 4l8.5 6.5"/><path d="M5.5 9v10.5h13V9"/><path d="M10 19.5v-5.5h4v5.5"/>`, 19),
  asignaturas: svg(html`<path d="M4 19.5V5a1.5 1.5 0 011.5-1.5h3A1.5 1.5 0 0110 5v14.5"/><path d="M10 19.5V7.5A1.5 1.5 0 0111.5 6h2A1.5 1.5 0 0115 7.5v12"/><path d="M15.6 7.9l2.8-.7a1.5 1.5 0 011.8 1.1l2.4 9.7"/><path d="M2.5 19.5h19"/>`),
  clasesKpi: svg(html`<rect x="3.5" y="4.5" width="17" height="16" rx="2.2"/><path d="M3.5 9.5h17M8 2.8v3.4M16 2.8v3.4"/><path d="M8 14l2.4 2.3L16 12.8"/>`),
  estudiantes: svg(html`<circle cx="9" cy="8" r="3.3"/><path d="M2.8 19.5c.7-3.4 3.2-5.4 6.2-5.4s5.5 2 6.2 5.4"/><path d="M15.5 4.9a3.2 3.2 0 010 6.2M17.8 14.4c1.9.8 3.1 2.6 3.5 5.1"/>`),
  planillas: svg(html`<rect x="3.5" y="4" width="17" height="16" rx="2.2"/><path d="M3.5 9h17M3.5 14h17M9.5 4v16M15 4v16"/>`),
  bandeja: svg(html`<path d="M3 13l2.5-8h13L21 13v6a1.5 1.5 0 01-1.5 1.5h-15A1.5 1.5 0 013 19v-6z"/><path d="M3 13h5l1.5 2.5h5L16 13h5"/>`, 15),
  admin: svg(html`<path d="M12 2.8l7 3.6v5.4c0 4.4-2.9 7.6-7 9.2-4.1-1.6-7-4.8-7-9.2V6.4l7-3.6z"/>`, 19),
  salir: svg(html`<path d="M9 20.5H5.5a1.5 1.5 0 01-1.5-1.5V5a1.5 1.5 0 011.5-1.5H9"/><path d="M15.5 16.5L20 12l-4.5-4.5M20 12H9"/>`, 19),
  flecha: svg(html`<path d="M5 12h14M13 6l6 6-6 6"/>`, 15)
};

css("v-inicio", `
  .in-raiz{min-height:var(--alto-vista,100vh);background:${FONDO};display:flex;}
  /* ----- barra lateral (computador) ----- */
  .in-lado{display:none;}
  @media (min-width:960px){
    .in-lado{display:flex;flex-direction:column;flex:none;width:248px;position:sticky;top:0;height:var(--alto-vista,100vh);box-sizing:border-box;
      background:linear-gradient(180deg, ${CAFE_OSC}, oklch(19% 0.025 42));color:oklch(86% 0.02 65);padding:20px 14px 16px;overflow-y:auto;}
    .in-top{display:none !important;}
  }
  .in-nav{display:flex;align-items:center;gap:11px;padding:10px 12px;border-radius:10px;color:oklch(82% 0.02 65);font-size:14px;font-weight:600;
    border:none;background:transparent;cursor:pointer;font-family:inherit;width:100%;text-align:left;box-sizing:border-box;transition:background .15s,color .15s;}
  .in-nav:hover{background:oklch(30% 0.035 45);color:oklch(97% 0.01 70);}
  .in-nav.on{background:oklch(97% 0.012 70);color:${TINTA};}
  .in-nav .in-badge{margin-left:auto;min-width:20px;height:20px;padding:0 6px;box-sizing:border-box;border-radius:10px;background:oklch(72% 0.13 65);color:oklch(20% 0.03 45);font-size:11px;font-weight:800;display:flex;align-items:center;justify-content:center;}
  .in-seccion{font-size:10.5px;font-weight:800;letter-spacing:.09em;text-transform:uppercase;color:oklch(62% 0.03 60);padding:18px 12px 7px;}
  /* ----- barra superior (celular) ----- */
  .in-top{display:flex;align-items:center;gap:14px;padding:12px clamp(16px,4vw,28px);background:${CAFE_OSC};position:sticky;top:0;z-index:40;}
  .avatarwrap{position:relative;}
  .avatarmenu{position:absolute;right:0;top:52px;min-width:220px;background:${PAPEL};border:1px solid oklch(86% 0.02 60);border-radius:14px;padding:7px;
    box-shadow:0 16px 40px oklch(30% 0.04 50 / 0.22);z-index:60;transition:opacity .15s, transform .15s, visibility .15s;}
  .avatarmenu a, .avatarmenu button{width:100%;display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:9px;
    font-size:14px;font-weight:600;color:oklch(35% 0.03 50);background:transparent;border:none;cursor:pointer;font-family:inherit;text-align:left;box-sizing:border-box;}
  .avatarmenu a:hover, .avatarmenu button:hover{background:oklch(94% 0.02 65);}
  .avatarmenu .sep{height:1px;background:oklch(90% 0.015 60);margin:5px 4px;}
  /* ----- tablero ----- */
  .in-main{flex:1;min-width:0;display:flex;flex-direction:column;}
  .in-cuerpo{width:100%;max-width:1240px;margin:0 auto;padding:clamp(18px,3vw,32px) clamp(16px,3vw,36px) 44px;box-sizing:border-box;container-type:inline-size;}
  /* ----- saludo (lo primero que se ve) ----- */
  .in-hero{position:relative;overflow:hidden;border-radius:24px;margin-bottom:20px;min-height:clamp(250px,30vw,300px);display:flex;align-items:center;
    background:linear-gradient(118deg, oklch(26% 0.045 40) 0%, oklch(37% 0.075 45) 45%, oklch(48% 0.095 55) 100%);
    box-shadow:0 18px 40px -18px oklch(25% 0.06 45 / 0.55);}
  .in-hero-fondo{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;}
  .in-hero-dentro{position:relative;width:100%;display:flex;align-items:center;justify-content:space-between;gap:22px 32px;flex-wrap:wrap;
    padding:clamp(24px,4.2vw,44px) clamp(22px,4.2vw,46px);box-sizing:border-box;}
  .in-hero-chip{display:inline-flex;align-items:center;gap:7px;padding:7px 13px;border-radius:999px;background:oklch(98% 0.01 70 / 0.12);
    border:1px solid oklch(98% 0.01 70 / 0.16);color:oklch(97% 0.01 70);font-size:12.5px;font-weight:700;max-width:100%;box-sizing:border-box;
    -webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);transition:background .15s;}
  a.in-hero-chip:hover{background:oklch(98% 0.01 70 / 0.22);}
  .in-hero-reloj{flex:none;min-width:min(100%,260px);padding:18px 22px;border-radius:18px;background:oklch(18% 0.03 40 / 0.28);
    border:1px solid oklch(98% 0.01 70 / 0.14);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);box-sizing:border-box;}
  .in-reloj{text-align:right;}
  .in-hora{font-size:clamp(32px,4.6vw,48px);}
  /* Celular / panel angosto: todo a lo ancho, reloj más compacto y símbolos más suaves. */
  @container (max-width:640px){
    .in-hero{min-height:0;border-radius:20px;}
    .in-hero-dentro{padding:22px 20px;gap:18px;}
    .in-hero-fondo{opacity:.5;}
    .in-hero-reloj{width:100%;min-width:0;padding:14px 16px;border-radius:14px;}
    .in-reloj{text-align:left;}
    .in-hora{font-size:clamp(26px,8.5vw,34px);}
    .in-hero-chip{font-size:12px;padding:6px 11px;}
  }
  .in-tarjeta{background:${PAPEL};border:1px solid ${BORDE};border-radius:16px;box-shadow:0 1px 2px oklch(25% 0.02 50 / 0.04);}
  .in-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;}
  .in-mods{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px;}
  .in-fila{display:grid;grid-template-columns:minmax(0,3fr) minmax(0,2fr);gap:16px;}
  .in-alertas{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;}
  @container (max-width:860px){ .in-alertas{grid-template-columns:minmax(0,1fr);} }
  @container (max-width:980px){ .in-kpis,.in-mods{grid-template-columns:repeat(2,minmax(0,1fr));} .in-fila{grid-template-columns:minmax(0,1fr);} }
  @container (max-width:520px){ .in-mods{grid-template-columns:minmax(0,1fr);} .in-kpis{gap:10px;} }
  .in-kpi{padding:16px 16px 15px;display:flex;flex-direction:column;gap:10px;}
  /* Tarjetas de módulo: cada una con su color (el mismo del módulo por dentro). */
  .in-mod{display:flex;flex-direction:column;color:inherit;overflow:hidden;position:relative;
    border-color:color-mix(in oklab, var(--mod) 22%, ${BORDE});transition:transform .18s, box-shadow .18s, border-color .18s;}
  .in-mod:hover{transform:translateY(-3px);border-color:var(--mod);box-shadow:0 16px 32px -10px color-mix(in oklab, var(--mod) 45%, transparent);}
  .in-mod:hover .in-ir{gap:10px;background:var(--mod) !important;color:oklch(98% 0.01 70) !important;}
  .in-mod-banda{position:relative;height:84px;display:flex;align-items:center;gap:12px;padding:0 18px;box-sizing:border-box;flex:none;}
  .in-mod-icono{position:relative;width:50px;height:50px;border-radius:14px;display:flex;align-items:center;justify-content:center;
    background:oklch(99% 0.005 75 / 0.2);border:1px solid oklch(99% 0.005 75 / 0.35);color:oklch(99% 0.005 75);box-shadow:0 6px 16px oklch(20% 0.03 40 / 0.18);}
  .in-ir{display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:800;transition:gap .18s, background .18s, color .18s;padding:7px 13px;border-radius:999px;}
  .in-icono{width:46px;height:46px;border-radius:13px;display:flex;align-items:center;justify-content:center;flex:none;}
  .in-titulo-sec{font-size:15.5px;font-weight:800;color:${TINTA};margin:0;}
  .in-prox{display:flex;align-items:center;gap:12px;padding:10px 6px;border-radius:10px;color:inherit;}
  .in-prox:hover{background:oklch(96% 0.012 70);}
  .in-prox + .in-prox{border-top:1px solid oklch(93.5% 0.01 65);}
`);

/* ---------- utilidades ---------- */
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const fecha = (s) => new Date(s + "T12:00:00");
/** Lunes de la semana de una fecha "YYYY-MM-DD". */
function lunes(s) { const d = fecha(s); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return localDateStr(d.getTime()); }
function sumarDias(s, n) { const d = fecha(s); d.setDate(d.getDate() + n); return localDateStr(d.getTime()); }
const diaMes = (s) => { const d = fecha(s); return d.getDate() + " " + MESES[d.getMonth()]; };
const plural = (n, s, p) => n + " " + (n === 1 ? s : (p || s + "s"));

function Reloj() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t); }, []);
  const hora = now.toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit", hour12: true });
  const seg = String(now.getSeconds()).padStart(2, "0");
  return html`
    <div class="in-reloj" aria-label=${"Hora " + hora}>
      <div class="in-hora" style="font-family:'IBM Plex Mono',monospace;font-weight:600;white-space:nowrap;color:oklch(98% 0.012 72);line-height:1;letter-spacing:-.01em;">
        ${hora}<span style="font-size:.45em;opacity:.65;margin-left:6px;vertical-align:.9em;">${seg}</span>
      </div>
      <div style="font-size:12.5px;font-weight:600;color:oklch(88% 0.03 68);margin-top:8px;text-transform:capitalize;">${now.toLocaleDateString("es-CO", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</div>
    </div>`;
}

/* ---------- saludo: símbolos docentes de fondo ---------- */
const sim = (d, t) => svg(d, t);
const SIMBOLO = {
  birrete: (t) => sim(html`<path d="M2 9l10-4.5L22 9l-10 4.5L2 9z"/><path d="M6 11v4.5c0 1.6 2.7 3 6 3s6-1.4 6-3V11"/><path d="M22 9v5"/>`, t),
  reloj: (t) => sim(html`<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>`, t),
  sol: (t) => sim(html`<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4"/>`, t),
  atardecer: (t) => sim(html`<path d="M7.5 16a4.5 4.5 0 019 0"/><path d="M12 5v3M4.2 9.2l1.6 1.6M18.2 10.8l1.6-1.6M2.5 16h2M19.5 16h2M3 19.5h18"/>`, t),
  luna: (t) => sim(html`<path d="M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z"/>`, t)
};
function iconoSaludo() {
  const h = new Date().getHours();
  return h < 12 ? SIMBOLO.sol(18) : h < 19 ? SIMBOLO.atardecer(18) : SIMBOLO.luna(18);
}
// Trazos en una cuadrícula de 24: birrete, libro, lápiz, manzana, bombilla, compás, tablero, lupa, estrella.
const TRAZOS = {
  birrete: "M2 9l10-4.5L22 9l-10 4.5L2 9z M6 11v4.5c0 1.6 2.7 3 6 3s6-1.4 6-3V11 M22 9v5",
  libro: "M12 6.6C9.6 5 6.6 4.6 3.5 5.2v13.3c3.1-.6 6.1-.2 8.5 1.4 2.4-1.6 5.4-2 8.5-1.4V5.2C17.4 4.6 14.4 5 12 6.6z M12 6.6v13.3",
  lapiz: "M4 20l1-4L16.5 4.5a2.1 2.1 0 013 3L8 19l-4 1z M14.5 6.5l3 3",
  manzana: "M12 7.5c-1.5-1.3-5.5-1.8-6.8 1.7-1.3 3.6 1 9.8 4 10.3 1.1.2 1.9-.5 2.8-.5s1.7.7 2.8.5c3-.5 5.3-6.7 4-10.3C17.5 5.7 13.5 6.2 12 7.5z M12 7.5c0-2 1-3.5 3-4",
  bombilla: "M9 18h6 M10 21h4 M12 3a6 6 0 00-3.6 10.8c.7.6 1.1 1.4 1.1 2.2h5c0-.8.4-1.6 1.1-2.2A6 6 0 0012 3z",
  compas: "M14 5a2 2 0 11-4 0 2 2 0 014 0z M10.9 6.8L5.5 20 M13.1 6.8L18.5 20 M8 14.5h8",
  tablero: "M3 4h18v12H3z M8 20l2-4 M16 20l-2-4 M7 8.5h6 M7 11.5h4",
  lupa: "M10.5 17a6.5 6.5 0 100-13 6.5 6.5 0 000 13z M15.5 15.5L21 21",
  estrella: "M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z"
};
// [trazo, x, y, tamaño, giro] en un lienzo de 1000 × 320 (más densos a la derecha, donde no hay texto).
const DECORADO = [
  ["birrete", 905, 22, 64, -12], ["libro", 760, 205, 58, 8], ["lapiz", 640, 30, 44, 18], ["manzana", 960, 220, 46, -8],
  ["bombilla", 560, 228, 40, -10], ["compas", 845, 128, 40, 12], ["tablero", 470, 26, 42, -6], ["lupa", 700, 120, 34, -14],
  ["estrella", 600, 150, 22, 0], ["estrella", 930, 150, 16, 20], ["estrella", 400, 250, 18, 10], ["libro", 330, 8, 34, -10],
  ["lapiz", 250, 262, 30, -30], ["manzana", 520, 118, 26, 14]
];
const TEXTOS = [["A+", 690, 270, 34, -8], ["π", 880, 300, 40, 0], ["∑", 405, 150, 34, 6], ["√x", 985, 95, 26, 10], ["abc", 300, 140, 22, -6]];
function FondoDocente() {
  return html`
    <svg class="in-hero-fondo" aria-hidden="true" viewBox="0 0 1000 320" preserveAspectRatio="xMaxYMid slice">
      <defs>
        <pattern id="in-puntos" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.3" fill="oklch(95% 0.03 70)"/></pattern>
        <radialGradient id="in-luz" cx="82%" cy="18%" r="60%"><stop offset="0" stop-color="oklch(80% 0.12 70)" stop-opacity=".45"/><stop offset="1" stop-color="oklch(80% 0.12 70)" stop-opacity="0"/></radialGradient>
      </defs>
      <rect width="1000" height="320" fill="url(#in-luz)"/>
      <circle cx="990" cy="10" r="150" fill="none" stroke="oklch(92% 0.06 75)" stroke-width="1.5" opacity=".14"/>
      <circle cx="990" cy="10" r="215" fill="none" stroke="oklch(92% 0.06 75)" stroke-width="1" opacity=".09"/>
      <rect x="380" width="620" height="320" fill="url(#in-puntos)" opacity=".1"/>
      <path d="M380 300 C480 270 540 210 640 222 S800 150 870 168 S960 120 1000 108" fill="none" stroke="oklch(92% 0.06 75)" stroke-width="2" opacity=".22" stroke-dasharray="2 7" stroke-linecap="round"/>
      <g fill="none" stroke="oklch(95% 0.04 72)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" opacity=".2">
        ${DECORADO.map(([k, x, y, t, g], i) => html`<g key=${"s" + i} transform=${"translate(" + x + " " + y + ") rotate(" + g + " " + t / 2 + " " + t / 2 + ") scale(" + t / 24 + ")"}><path d=${TRAZOS[k]} stroke-width=${(1.7 * 24 / t).toFixed(2)}/></g>`)}
      </g>
      <g fill="oklch(95% 0.04 72)" opacity=".2" font-family="Fraunces, Georgia, serif" font-style="italic" font-weight="600">
        ${TEXTOS.map(([t, x, y, s, g], i) => html`<text key=${"t" + i} x=${x} y=${y} font-size=${s} transform=${"rotate(" + g + " " + x + " " + y + ")"}>${t}</text>`)}
      </g>
    </svg>`;
}
/** Qué parte del bimestre ya pasó (0 a 1). */
const avanceBimestre = (p, hoy) => {
  const total = diasEntre(p.inicio, p.fin) + 1;
  return total > 0 ? Math.min(1, Math.max(0, (diasEntre(p.inicio, hoy) + 1) / total)) : 0;
};

/**
 * Tarjeta de «Para atender»: encabezado con ícono y cuántos casos hay, y hasta
 * 5 filas (nombre, detalle y un valor; opcionalmente una barra de porcentaje).
 */
function TarjetaAlerta({ titulo, icono, color, tinte, href, total, etiquetaTotal, cargando, vacio, items }) {
  return html`
    <div class="in-tarjeta" style="padding:18px;display:flex;flex-direction:column;">
      <div style="display:flex;align-items:center;gap:11px;margin-bottom:8px;">
        <span class="in-icono" style="width:38px;height:38px;border-radius:11px;background:${tinte};color:${color};">${icono}</span>
        <h3 class="in-titulo-sec" style="flex:1;min-width:0;">${titulo}</h3>
        ${!cargando && html`<span style="font-size:11.5px;font-weight:800;padding:4px 10px;border-radius:999px;white-space:nowrap;background:${total ? tinte : "oklch(95% 0.012 70)"};color:${total ? color : TINTA3};">${total}${etiquetaTotal ? " " + etiquetaTotal : ""}</span>`}
      </div>
      ${cargando ? html`<div style="font-size:13px;color:${TINTA3};padding:16px 4px;">Cargando…</div>`
      : items.length === 0 ? html`
        <div style="display:flex;align-items:center;gap:10px;padding:18px 6px;font-size:13.5px;color:${TINTA2};line-height:1.45;">
          <span style="width:26px;height:26px;border-radius:50%;background:oklch(94% 0.04 150);color:oklch(45% 0.11 150);display:flex;align-items:center;justify-content:center;flex:none;">${svg(html`<path d="M5 12.5l4.5 4.5L19 7.5"/>`, 15)}</span>
          ${vacio}
        </div>`
      : items.map(it => html`
        <a key=${it.clave} class="in-prox" href=${href}>
          <div style="min-width:0;flex:1;">
            <div style="display:flex;align-items:center;gap:7px;min-width:0;">
              ${it.punto && html`<span style="width:9px;height:9px;border-radius:3px;background:${it.punto};flex:none;"></span>`}
              <span style="font-size:14px;font-weight:700;color:${TINTA};overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${it.principal}</span>
            </div>
            ${it.secundario && html`<div style="font-size:12px;color:${TINTA3};margin-top:2px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${it.secundario}</div>`}
            ${it.barra != null && html`
              <div style="height:5px;border-radius:3px;background:oklch(92% 0.01 65);margin-top:7px;overflow:hidden;">
                <div style="height:100%;width:${Math.round(it.barra * 100)}%;border-radius:3px;background:${it.barraColor};"></div>
              </div>`}
          </div>
          <span style="flex:none;font-size:${it.mono ? "14px" : "12px"};font-weight:800;color:${it.valorColor};${it.mono ? "font-family:'IBM Plex Mono',monospace;" : ""}white-space:nowrap;">${it.valor}</span>
        </a>`)}
      ${!cargando && total > items.length && html`
        <a href=${href} style="margin-top:auto;padding-top:10px;font-size:12.5px;font-weight:800;color:${CAFE};display:inline-flex;align-items:center;gap:6px;">Ver los ${total} ${ICONO.flecha}</a>`}
    </div>`;
}

/** Barras: clases por semana (una sola serie, un solo color; la semana actual resaltada). */
function ClasesPorSemana({ semanas }) {
  const [sobre, setSobre] = useState(null);
  const max = Math.max(1, ...semanas.map(s => s.n));
  const total = semanas.reduce((a, s) => a + s.n, 0);
  const alto = 150;
  return html`
    <div class="in-tarjeta" style="padding:18px 18px 14px;">
      <div style="display:flex;align-items:baseline;justify-content:space-between;gap:10px;flex-wrap:wrap;">
        <h3 class="in-titulo-sec">Clases por semana</h3>
        <span style="font-size:12px;color:${TINTA3};font-weight:600;">${plural(total, "clase")} en ${semanas.length} semanas · por fecha de la clase</span>
      </div>
      <div role="img" aria-label=${"Clases por semana: " + semanas.map(s => "semana del " + diaMes(s.desde) + ", " + s.n).join("; ")}
        style="position:relative;display:grid;grid-template-columns:repeat(${semanas.length},minmax(0,1fr));gap:10px;align-items:end;height:${alto + 34}px;margin-top:14px;padding-top:6px;border-bottom:1px solid oklch(88% 0.012 65);">
        ${semanas.map((s, i) => {
          const h = s.n ? Math.max(6, Math.round(s.n / max * alto)) : 2;
          const on = sobre === i;
          return html`
            <div key=${s.desde} onMouseEnter=${() => setSobre(i)} onMouseLeave=${() => setSobre(null)} onFocus=${() => setSobre(i)} onBlur=${() => setSobre(null)} tabindex="0"
              aria-label=${"Semana del " + diaMes(s.desde) + ": " + plural(s.n, "clase")}
              style="position:relative;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;cursor:default;outline:none;">
              ${(s.actual || on) && s.n > 0 && html`<span style="font-family:'IBM Plex Mono',monospace;font-size:12px;font-weight:700;color:${TINTA};margin-bottom:4px;">${s.n}</span>`}
              <div style="width:min(100%,34px);height:${h}px;border-radius:4px 4px 0 0;background:${s.n ? (s.actual ? BARRA_HOY : BARRA_GRAF) : "oklch(90% 0.01 65)"};opacity:${sobre !== null && !on ? 0.55 : 1};transition:opacity .15s;"></div>
              ${on && html`
                <div role="tooltip" style="position:absolute;bottom:${h + (s.n > 0 ? 26 : 8)}px;${i < 2 ? "left:0;" : i > semanas.length - 3 ? "right:0;" : "left:50%;transform:translateX(-50%);"}white-space:nowrap;background:${CAFE_OSC};color:oklch(96% 0.01 70);font-size:12px;font-weight:700;padding:6px 10px;border-radius:8px;box-shadow:0 8px 20px oklch(20% 0.03 45 / 0.3);pointer-events:none;z-index:2;">
                  Semana del ${diaMes(s.desde)} · ${plural(s.n, "clase")}
                </div>`}
            </div>`;
        })}
      </div>
      <div style="display:grid;grid-template-columns:repeat(${semanas.length},minmax(0,1fr));gap:10px;margin-top:7px;">
        ${semanas.map(s => html`<span key=${s.desde} style="text-align:center;font-size:11px;font-weight:${s.actual ? 800 : 600};color:${s.actual ? TINTA : TINTA3};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${s.actual ? "Esta" : diaMes(s.desde)}</span>`)}
      </div>
    </div>`;
}

export default function Inicio({ sesion }) {
  const perfil = sesion.perfil || {};
  const userName = perfil.nombre || (sesion.user && sesion.user.email) || "Docente";
  const isAdmin = sesion.esAdmin;
  const [menu, setMenu] = useState(false);
  const [configDiv, setConfigDiv] = useState(false);
  const [d, setD] = useState(null);
  const [bandeja, setBandeja] = useState([]);

  useEffect(() => watch(["materias", "actividades", "participacion_cursos", "participacion_estudiantes", "participacion_registros",
    "seguimiento_cursos", "seguimiento_estudiantes", "seguimiento_situaciones", "seguimiento_problematicas", "notas_planillas", "clases_periodos"], setD), []);
  // Filas (notas) de cada planilla, para la tarjeta «Notas bajas».
  const idsPlanillas = d ? d.notas_planillas.map(p => p.id).join(",") : "";
  const [filas, setFilas] = useState({});
  useEffect(() => {
    if (!idsPlanillas) { setFilas({}); return; }
    return watch(idsPlanillas.split(",").map(id => "notas_filas_" + id), setFilas);
  }, [idsPlanillas]);
  // Envíos entre módulos que esperan en cada bandeja.
  useEffect(() => escucharBandeja(setBandeja), []);

  // Cerrar el menú del avatar (celular) al hacer clic fuera.
  useEffect(() => {
    if (!menu) return;
    const f = (e) => { const w = document.getElementById("avatarwrap"); if (w && !w.contains(e.target)) setMenu(false); };
    document.addEventListener("click", f);
    return () => document.removeEventListener("click", f);
  }, [menu]);

  /* ----- cifras ----- */
  const hoy = todayLocal();
  const esta = lunes(hoy);
  const listo = !!d;
  const materias = listo ? d.materias : [], acts = listo ? d.actividades : [];
  const cursos = new Set(materias.map(m => (m.curso || "").trim()).filter(Boolean));
  const realizadas = acts.filter(a => a.estado === "Realizada").length;
  const estaSemana = acts.filter(a => a.fecha && lunes(a.fecha) === esta).length;
  const nombres = new Set([...(listo ? d.participacion_estudiantes : []), ...(listo ? d.seguimiento_estudiantes : [])].map(e => claveNombre(e.nombre || "")).filter(Boolean));
  const abiertas = new Set((listo ? d.seguimiento_situaciones : []).filter(s => s.estado !== "Arreglado").map(s => s.estudianteId)).size;
  const planillas = listo ? d.notas_planillas : [];
  const enLinea = planillas.filter(p => p.publico).length;
  const v = (n) => listo ? String(n) : "–";

  const semanas = Array.from({ length: 8 }, (_, i) => {
    const desde = sumarDias(esta, (i - 6) * 7);   // 6 semanas atrás, la actual y la próxima
    return { desde, actual: desde === esta, n: acts.filter(a => a.fecha && lunes(a.fecha) === desde).length };
  });
  const materiaDe = new Map(materias.map(m => [m.id, m]));
  const proximas = acts.filter(a => a.fecha && a.fecha >= hoy && a.estado !== "Realizada")
    .sort((a, b) => a.fecha.localeCompare(b.fecha)).slice(0, 5);

  /* ----- Para atender (bimestre en curso; si no hay, todas las fechas) ----- */
  const periodo = listo ? (d.clases_periodos.find(p => estadoPeriodo(p, hoy) === "actual") || null) : null;
  const enPeriodo = periodo ? "en " + periodo.nombre : "en todas las fechas";
  // 1. Seguimiento en rojo (misma regla del semáforo del módulo).
  const sitsPor = new Map();
  (listo ? d.seguimiento_situaciones : []).forEach(s => {
    if (!regEnPeriodo(s, periodo)) return;
    if (!sitsPor.has(s.estudianteId)) sitsPor.set(s.estudianteId, []);
    sitsPor.get(s.estudianteId).push(s);
  });
  const cursoSeg = new Map((listo ? d.seguimiento_cursos : []).map(c => [c.id, c]));
  const probPor = new Map((listo ? d.seguimiento_problematicas : []).map(p => [p.id, p.nombre]));
  const masRepetida = (ss) => {
    const veces = new Map();
    ss.forEach(s => { const k = probPor.get(s.problematicaId) || "Otra situación"; veces.set(k, (veces.get(k) || 0) + 1); });
    return [...veces].sort((a, b) => b[1] - a[1]).map(x => x[0])[0] || "";
  };
  const enRojo = (listo ? d.seguimiento_estudiantes : [])
    .map(e => { const ss = sitsPor.get(e.id) || []; return { e, ss, noSol: ss.filter(s => s.estado === "No solucionado").length }; })
    .filter(x => semaforo(x.ss) === "rojo").sort((a, b) => b.noSol - a.noSol);
  // 2. Notas bajas: nota final por debajo de la nota para aprobar de su planilla.
  const notasListas = !idsPlanillas || Object.keys(filas).length > 0;
  const bajas = [];
  planillas.forEach(p => (filas["notas_filas_" + p.id] || []).forEach(f => {
    if (!f.nombre || !f.nombre.trim()) return;
    const n = notaFinal(p, f);
    if (n !== null && colorDe(p, n) === "rojo") bajas.push({ f, p, n: unDecimal(n) });
  }));
  bajas.sort((a, b) => a.n - b.n);
  // 3. Participación por curso: qué parte del curso ha participado en el bimestre.
  const diasPor = new Map();
  (listo ? d.participacion_registros : []).forEach(r => {
    if (r.puntos > 0 && regEnPeriodo(r, periodo)) diasPor.set(r.estudianteId, (diasPor.get(r.estudianteId) || 0) + 1);
  });
  const cursosPart = (listo ? d.participacion_cursos : []).map(c => {
    const es = d.participacion_estudiantes.filter(e => e.cursoId === c.id);
    const part = es.filter(e => diasPor.get(e.id) > 0).length;
    return { c, total: es.length, part, tasa: es.length ? part / es.length : 1 };
  }).filter(x => x.total > 0).sort((a, b) => a.tasa - b.tasa);
  const cursosBajos = cursosPart.filter(x => x.tasa < PARTICIPACION_BAJA).length;

  const kpis = [
    { icono: ICONO.asignaturas, valor: v(materias.length), label: "Asignaturas", sub: listo ? "en " + plural(cursos.size, "curso") : "", tinte: "oklch(93% 0.035 60)", color: "oklch(48% 0.09 55)" },
    { icono: ICONO.clasesKpi, valor: v(acts.length), label: "Clases diseñadas", sub: listo ? realizadas + " realizadas · " + estaSemana + " esta semana" : "", tinte: "oklch(93% 0.035 40)", color: "oklch(48% 0.11 35)" },
    { icono: ICONO.estudiantes, valor: v(nombres.size), label: "Estudiantes", sub: listo ? (abiertas ? plural(abiertas, "con situación abierta", "con situaciones abiertas") : "sin situaciones abiertas") : "", tinte: "oklch(93.5% 0.04 80)", color: "oklch(50% 0.1 75)" },
    { icono: ICONO.planillas, valor: v(planillas.length), label: "Planillas de notas", sub: listo ? (enLinea ? enLinea + " con notas en línea" : "ninguna en línea") : "", tinte: "oklch(93.5% 0.035 155)", color: "oklch(45% 0.09 160)" }
  ];
  const metaModulo = {
    clases: listo ? plural(acts.length, "clase") + " · " + estaSemana + " esta semana" : "",
    participacion: listo ? plural(d.participacion_estudiantes.length, "estudiante") : "",
    seguimiento: listo ? plural(d.seguimiento_estudiantes.length, "estudiante") + " · " + abiertas + " con situación abierta" : "",
    notas: listo ? plural(planillas.length, "planilla") : ""
  };
  const pendientes = (ruta) => pendientesPara(bandeja, ruta).length;
  const inicial = (userName.charAt(0) || "D").toUpperCase();
  const saludo = (() => { const h = new Date().getHours(); return h < 12 ? "Buenos días" : h < 19 ? "Buenas tardes" : "Buenas noches"; })();

  return html`
<div class="in-raiz">

  <aside class="in-lado" aria-label="Navegación">
    <div style="display:flex;align-items:center;gap:11px;padding:2px 8px 6px;">
      <img src="logo-192.png" alt="" style="width:40px;height:40px;border-radius:11px;object-fit:cover;flex:none;"/>
      <div style="line-height:1.1;min-width:0;">
        <div style="font-family:'Fraunces',serif;font-size:17px;font-weight:700;color:oklch(97% 0.01 70);">Agenda Docente</div>
        <div style="font-size:10.5px;font-weight:800;letter-spacing:.08em;color:oklch(76% 0.1 70);">RES COGITANS</div>
      </div>
    </div>
    <div class="in-seccion">General</div>
    <a class="in-nav on" href="#/" aria-current="page">${ICONO.inicio} Inicio</a>
    <div class="in-seccion">Módulos</div>
    ${MODULOS.map(m => html`
      <a key=${m.ruta} class="in-nav" href=${"#/" + m.ruta}>
        <span style="display:flex;width:28px;height:28px;border-radius:8px;align-items:center;justify-content:center;flex:none;background:${m.band};color:oklch(99% 0.005 75);">${ICONO_MODULO[m.ruta] ? ICONO_MODULO[m.ruta](16) : m.emoji}</span> <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${m.titulo}</span>
        ${pendientes(m.ruta) > 0 && html`<span class="in-badge" title=${pendientes(m.ruta) + " por recibir"}>${pendientes(m.ruta)}</span>`}
      </a>`)}
    <div class="in-seccion">Configuración</div>
    <button class="in-nav" onClick=${() => setConfigDiv(true)}><span style="display:flex;">${ICONO_DIVIDIR}</span> Pantalla dividida</button>
    ${isAdmin && html`<a class="in-nav" href="#/admin">${ICONO.admin} Administrar usuarios</a>`}
    <div style="flex:1;min-height:16px;"></div>
    <div style="display:flex;align-items:center;gap:10px;padding:12px 10px;border-radius:12px;background:oklch(27% 0.032 45);">
      <div style="width:36px;height:36px;border-radius:50%;background:linear-gradient(145deg, oklch(72% 0.12 72), oklch(58% 0.11 55));display:flex;align-items:center;justify-content:center;color:oklch(22% 0.04 50);font-weight:800;font-size:15px;flex:none;">${inicial}</div>
      <div style="min-width:0;flex:1;line-height:1.25;">
        <div style="font-size:13px;font-weight:700;color:oklch(96% 0.01 70);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${userName}</div>
        <div style="font-size:11.5px;color:oklch(70% 0.02 65);">${isAdmin ? "Administrador" : "Docente"}</div>
      </div>
      <button onClick=${cerrarSesion} title="Cerrar sesión" aria-label="Cerrar sesión" style="width:34px;height:34px;border-radius:9px;border:none;background:transparent;color:oklch(78% 0.05 40);cursor:pointer;display:flex;align-items:center;justify-content:center;flex:none;">${ICONO.salir}</button>
    </div>
  </aside>

  <div class="in-main">
    <header class="in-top">
      <img src="logo-192.png" alt="" style="width:36px;height:36px;border-radius:10px;object-fit:cover;flex:none;"/>
      <div style="line-height:1.05;min-width:0;flex:1;">
        <div style="font-family:'Fraunces',serif;font-size:16.5px;font-weight:700;color:oklch(97% 0.01 70);white-space:nowrap;">Agenda Docente</div>
        <div style="font-size:10.5px;font-weight:800;letter-spacing:.06em;color:oklch(78% 0.1 70);">RES COGITANS</div>
      </div>
      <div class="avatarwrap" id="avatarwrap">
        <div onClick=${() => setMenu(m => !m)} style="display:flex;align-items:center;gap:8px;cursor:pointer;user-select:none;">
          <div style="width:38px;height:38px;border-radius:50%;background:linear-gradient(145deg, oklch(70% 0.12 72), oklch(58% 0.11 55));display:flex;align-items:center;justify-content:center;color:oklch(22% 0.04 50);font-weight:800;font-size:15px;">${inicial}</div>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" style="color:oklch(80% 0.03 65);flex:none;transform:rotate(${menu ? 180 : 0}deg);transition:transform .15s;"><path d="M6 9l6 6 6-6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </div>
        <div class="avatarmenu" style="opacity:${menu ? 1 : 0};visibility:${menu ? "visible" : "hidden"};transform:translateY(${menu ? 0 : -6}px);">
          <div style="padding:9px 12px 6px;">
            <div style="font-size:14px;font-weight:700;color:${TINTA};">${userName}</div>
            <div style="font-size:12px;color:${TINTA3};margin-top:2px;">${isAdmin ? "Administrador" : "Docente"}</div>
          </div>
          <div class="sep"></div>
          ${isAdmin && html`<a href="#/admin"><span style="color:oklch(45% 0.15 285);display:flex;">${ICONO.admin}</span> Administrar usuarios</a><div class="sep"></div>`}
          <button onClick=${() => { setMenu(false); setConfigDiv(true); }}><span style="color:oklch(48% 0.09 50);display:flex;flex:none;">${ICONO_DIVIDIR}</span> Pantalla dividida</button>
          <div class="sep"></div>
          <button onClick=${cerrarSesion}><span style="color:oklch(50% 0.12 25);display:flex;">${ICONO.salir}</span> Cerrar sesión</button>
        </div>
      </div>
    </header>

    <main class="in-cuerpo">
      <section class="in-hero">
        <${FondoDocente}/>
        <div class="in-hero-dentro">
          <div style="min-width:min(100%,280px);flex:1;">
            <span class="in-hero-chip" style="background:oklch(98% 0.01 70 / 0.14);">${SIMBOLO.birrete(15)} Panel del docente</span>
            <div style="display:flex;align-items:center;gap:8px;margin-top:16px;font-size:14px;font-weight:700;color:oklch(87% 0.07 72);letter-spacing:.02em;">
              ${iconoSaludo()} ${saludo}
            </div>
            <h1 style="font-family:'Fraunces',serif;font-size:clamp(30px,5vw,48px);font-weight:600;color:oklch(98.5% 0.01 70);margin:4px 0 10px;line-height:1.05;letter-spacing:-.01em;">${userName}</h1>
            <p style="font-size:clamp(14px,1.6vw,16px);color:oklch(92% 0.02 65);margin:0;max-width:560px;line-height:1.55;">
              ${listo ? (estaSemana ? "Esta semana tienes " + plural(estaSemana, "clase") + " en tu agenda. ¡A enseñar con arte!" : "Planeación, participación, seguimiento y notas de tus estudiantes, en un solo lugar.") : "Preparando tu tablero…"}
            </p>
            ${listo && html`
              <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:18px;">
                <a class="in-hero-chip" href="#/clases">${ICONO_MODULO.clases(15)} ${plural(estaSemana, "clase")} esta semana</a>
                ${proximas[0] && html`<a class="in-hero-chip" href="#/clases" title=${proximas[0].titulo}>${SIMBOLO.reloj(15)} <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:230px;">Próxima: ${proximas[0].fecha === hoy ? "hoy" : diaMes(proximas[0].fecha)} · ${proximas[0].titulo}</span></a>`}
                ${bandeja.some(x => x.estado === "pendiente") && html`<span class="in-hero-chip" style="background:oklch(78% 0.13 70 / 0.3);">${ICONO.bandeja} ${plural(bandeja.filter(x => x.estado === "pendiente").length, "envío por recibir", "envíos por recibir")}</span>`}
              </div>`}
          </div>
          <div class="in-hero-reloj">
            <${Reloj}/>
            ${periodo && html`
              <div style="margin-top:14px;padding-top:12px;border-top:1px solid oklch(98% 0.01 70 / 0.18);">
                <div style="display:flex;justify-content:space-between;gap:10px;font-size:12px;font-weight:700;color:oklch(92% 0.03 70);">
                  <span style="display:inline-flex;align-items:center;gap:6px;"><span style="width:8px;height:8px;border-radius:50%;background:${periodo.color};"></span>${periodo.nombre}</span>
                  <span style="opacity:.85;">${avancePeriodo(periodo, hoy)}</span>
                </div>
                <div style="height:5px;border-radius:3px;background:oklch(98% 0.01 70 / 0.18);margin-top:8px;overflow:hidden;">
                  <div style="height:100%;width:${Math.round(avanceBimestre(periodo, hoy) * 100)}%;background:oklch(82% 0.12 72);border-radius:3px;"></div>
                </div>
              </div>`}
          </div>
        </div>
      </section>

      <div class="in-kpis" style="margin-bottom:22px;">
        ${kpis.map(k => html`
          <div key=${k.label} class="in-tarjeta in-kpi">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
              <span style="font-size:12.5px;font-weight:700;color:${TINTA2};">${k.label}</span>
              <span class="in-icono" style="width:38px;height:38px;border-radius:11px;background:${k.tinte};color:${k.color};">${k.icono}</span>
            </div>
            <div style="font-family:'IBM Plex Mono',monospace;font-size:clamp(26px,3vw,32px);font-weight:600;color:${TINTA};line-height:1;">${k.valor}</div>
            <div style="font-size:12px;color:${TINTA3};font-weight:600;min-height:15px;">${k.sub}</div>
          </div>`)}
      </div>

      <div style="display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin:0 0 12px;">
        <h2 class="in-titulo-sec" style="font-size:17px;">Tus módulos</h2>
        ${bandeja.some(x => x.estado === "pendiente") && html`<span style="display:inline-flex;align-items:center;gap:6px;font-size:12.5px;font-weight:700;color:${CAFE};">${ICONO.bandeja} ${plural(bandeja.filter(x => x.estado === "pendiente").length, "envío por recibir", "envíos por recibir")}</span>`}
      </div>
      <div class="in-mods" style="margin-bottom:22px;">
        ${MODULOS.map(m => {
          const n = pendientes(m.ruta);
          return html`
          <a key=${m.ruta} class="in-tarjeta in-mod" href=${"#/" + m.ruta}
            style="--mod:${m.tagColor};background:linear-gradient(180deg, color-mix(in oklab, ${m.tagColor} 6%, ${PAPEL}), ${PAPEL} 55%);">
            <div class="in-mod-banda" style="background:${m.band};">
              <svg aria-hidden="true" viewBox="0 0 200 90" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;">
                <circle cx="178" cy="12" r="46" fill="none" stroke="oklch(98% 0.01 70)" stroke-width="1.5" opacity=".22"/>
                <circle cx="178" cy="12" r="70" fill="none" stroke="oklch(98% 0.01 70)" stroke-width="1" opacity=".14"/>
              </svg>
              <span class="in-mod-icono">${ICONO_MODULO[m.ruta] ? ICONO_MODULO[m.ruta](26) : m.emoji}</span>
              <span style="position:relative;margin-left:auto;align-self:flex-start;font-size:10.5px;font-weight:800;letter-spacing:.09em;text-transform:uppercase;color:oklch(98% 0.01 70);opacity:.92;">${m.tag}</span>
            </div>
            <div style="padding:14px 18px 0;display:flex;flex-direction:column;gap:6px;flex:1;">
              <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;">
                <h3 style="font-size:16.5px;font-weight:800;color:${TINTA};margin:0;line-height:1.25;">${m.titulo}</h3>
                ${n > 0 && html`<span title=${n + " por recibir"} style="flex:none;display:inline-flex;align-items:center;gap:5px;font-size:11.5px;font-weight:800;padding:3px 8px;border-radius:999px;background:${m.tagColor};color:oklch(98% 0.01 70);">${ICONO.bandeja} ${n}</span>`}
              </div>
              <p style="font-size:13px;color:${TINTA2};margin:0;line-height:1.45;">${m.descripcion}</p>
              <div style="font-size:12px;color:${m.tagColor};font-weight:800;min-height:15px;margin-top:2px;">${metaModulo[m.ruta] || ""}</div>
            </div>
            <div style="padding:12px 18px 16px;">
              <span class="in-ir" style="background:color-mix(in oklab, ${m.tagColor} 12%, ${PAPEL});color:${m.tagColor};">Abrir ${ICONO.flecha}</span>
            </div>
          </a>`;
        })}
      </div>

      <div style="display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin:0 0 12px;">
        <h2 class="in-titulo-sec" style="font-size:17px;">Para atender</h2>
        <span style="font-size:12px;font-weight:600;color:${TINTA3};">${periodo ? "Bimestre en curso: " + periodo.nombre : "Sin bimestre en curso · todas las fechas"}</span>
      </div>
      <div class="in-alertas" style="margin-bottom:22px;">
        <${TarjetaAlerta} titulo="Seguimiento en rojo" icono=${ICONO_MODULO.seguimiento(20)} color=${ROJO} tinte=${ROJO_BG} href="#/seguimiento"
          total=${enRojo.length} cargando=${!listo}
          vacio=${"Ningún estudiante en rojo " + enPeriodo + "."}
          items=${enRojo.slice(0, 5).map(x => ({
            clave: x.e.id, principal: x.e.nombre,
            secundario: [cursoSeg.get(x.e.cursoId) && cursoSeg.get(x.e.cursoId).nombre, masRepetida(x.ss)].filter(Boolean).join(" · "),
            valor: x.noSol + " sin solucionar", valorColor: ROJO
          }))}/>
        <${TarjetaAlerta} titulo="Notas bajas" icono=${ICONO_MODULO.notas(20)} color=${VERDE_MOD} tinte=${VERDE_MOD_BG} href="#/notas"
          total=${bajas.length} cargando=${!listo || !notasListas}
          vacio=${planillas.length ? "Nadie tiene la nota final por debajo de la nota para aprobar." : "Aún no tienes planillas de notas."}
          items=${bajas.slice(0, 5).map(x => ({
            clave: x.p.id + x.f.id, principal: x.f.nombre.trim(),
            secundario: x.p.nombre + " · aprueba con " + fmtNum(aprobarDe(x.p)),
            valor: fmtNum(x.n.toFixed(1)), valorColor: ROJO, mono: true
          }))}/>
        <${TarjetaAlerta} titulo="Participación por curso" icono=${ICONO_MODULO.participacion(20)} color=${AZUL} tinte=${AZUL_BG} href="#/participacion"
          total=${cursosBajos} etiquetaTotal=${cursosBajos === 1 ? "curso bajo" : "cursos bajos"} cargando=${!listo}
          vacio="Aún no tienes cursos con estudiantes en Participación."
          items=${cursosPart.slice(0, 5).map(x => {
            const baja = x.tasa < PARTICIPACION_BAJA;
            return {
              clave: x.c.id, principal: x.c.nombre, punto: x.c.color,
              secundario: x.part + " de " + plural(x.total, "estudiante") + " han participado",
              valor: Math.round(x.tasa * 100) + " %", valorColor: baja ? ROJO : TINTA2, mono: true,
              barra: x.tasa, barraColor: baja ? ROJO : AZUL
            };
          })}/>
      </div>

      <div class="in-fila">
        <${ClasesPorSemana} semanas=${semanas}/>
        <div class="in-tarjeta" style="padding:18px;">
          <div style="display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin-bottom:8px;">
            <h3 class="in-titulo-sec">Próximas clases</h3>
            <a href="#/clases" style="font-size:12.5px;font-weight:800;color:${CAFE};">Ver todas</a>
          </div>
          ${!listo ? html`<div style="font-size:13px;color:${TINTA3};padding:16px 4px;">Cargando…</div>`
          : proximas.length === 0 ? html`
            <div style="text-align:center;padding:26px 10px;">
              <div style="font-family:'Fraunces',serif;font-style:italic;font-size:14.5px;color:${TINTA2};">No tienes clases planeadas por delante.</div>
              <a href="#/clases" style="display:inline-flex;align-items:center;gap:6px;margin-top:10px;font-size:13px;font-weight:800;color:${CAFE};">Diseñar una clase ${ICONO.flecha}</a>
            </div>`
          : proximas.map(a => {
            const m = materiaDe.get(a.materiaId);
            const f = fecha(a.fecha);
            const esHoy = a.fecha === hoy;
            return html`
              <a key=${a.id} class="in-prox" href="#/clases">
                <div style="width:46px;flex:none;text-align:center;border-radius:10px;padding:6px 0;background:${esHoy ? CAFE : "oklch(95% 0.015 68)"};color:${esHoy ? "oklch(97% 0.01 70)" : TINTA};">
                  <div style="font-family:'Fraunces',serif;font-size:18px;font-weight:700;line-height:1;">${f.getDate()}</div>
                  <div style="font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:.06em;margin-top:2px;">${esHoy ? "hoy" : MESES[f.getMonth()]}</div>
                </div>
                <div style="min-width:0;flex:1;">
                  <div style="font-size:14px;font-weight:700;color:${TINTA};overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${a.titulo || "Sin título"}</div>
                  <div style="display:flex;align-items:center;gap:6px;font-size:12px;color:${TINTA3};margin-top:2px;font-weight:600;min-width:0;">
                    ${m && html`<span style="width:8px;height:8px;border-radius:50%;background:${m.color};flex:none;"></span>`}
                    <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${m ? m.nombre + (m.curso ? " · " + m.curso : "") : "Sin asignatura"}</span>
                  </div>
                </div>
              </a>`;
          })}
        </div>
      </div>
    </main>
  </div>

  ${configDiv && html`<${ConfigPantalla} onCerrar=${() => setConfigDiv(false)}/>`}
</div>`;
}
