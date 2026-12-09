// clases.js — Diseño de Clase (cursos, asignaturas y clases diseñadas).
// Datos: usuarios/{uid}/datos/materias, .../actividades y .../clases_cursos
//   materias:      { id, nombre, curso, color }
//   actividades:   { id, materiaId, fecha, titulo, objetivo, keywords, momentos[],
//                    descripcion(html), contenido(html), recordar, archivos, estado }
//   clases_cursos: { nombre, color, notas }   (opciones de cada curso)
import { html, Component, createRef } from "../lib.js";
import { watch, saveList } from "../data.js";
import { uid, todayLocal, enFondo, css, ModuleHeader, Cargando, BotonDividir, ajustarMenu } from "../ui.js";
import { PanelCtx } from "../panel.js";
import { RC_PIE_ALTO } from "../rescogitans/pie.js";
import { escapar, parsearIA, promptIA, promptSemanaIA, parsearSemanaIA, fechaConDia, DIAS_SEMANA } from "./clases-ia.js";
import { confirmar, avisar, pedirTexto, notificar, lugar, copiarConAviso } from "../dialogo.js";
import { enviarA, formulario } from "../enlaces-ui.js";
import { Medio, VisorImagen, partirMedios, htmlMedio, esURL } from "./medios.js";
import {
  parseKeywords, parseEnlaces, nombreEnlace, hrefSeguro, fechaLarga, mezcla, tintaSobre,
  textoPlano, partirEnumeracion, bloquesContenido, qrDataURL
} from "./clases-comun.js";
import {
  crearProyeccion, escucharProyeccion, actualizarProyeccion, terminarProyeccion, limpiarProyeccionesViejas,
  datosParaProyectar, diaposVisibles, indiceActual, claveVecina, enlaceAlumnos, enlaceMando, CONFIRMAR_TERMINAR
} from "./proyeccion-comun.js";

const TEMA = {
  header: "oklch(24% 0.025 50)", acento: "oklch(40% 0.08 35)",
  volver: "oklch(85% 0.02 65)", volverHover: "oklch(96% 0.01 70)",
  titulo: "oklch(97% 0.01 70)", sub: "oklch(65% 0.015 60)",
  tabActivo: "oklch(40% 0.08 35)", tabActivoBg: "oklch(96% 0.012 75)", tabInactivo: "oklch(65% 0.015 60)"
};

const COLORES = [
  "oklch(78% 0.27 145)", "oklch(75% 0.29 320)", "oklch(82% 0.19 200)", "oklch(80% 0.22 95)", "oklch(74% 0.26 30)", "oklch(72% 0.29 285)",
  "oklch(55% 0.11 48)", "oklch(55% 0.12 160)", "oklch(52% 0.14 250)", "oklch(55% 0.17 15)", "oklch(45% 0.03 60)"
];
const RESALTADOS = ["oklch(88% 0.19 100)", "oklch(80% 0.15 40)", "oklch(85% 0.13 145)", "oklch(82% 0.1 240)", "oklch(82% 0.15 350)"];
const SIN_CURSO = "__sin_curso__";
const COLOR_CURSO = "oklch(55% 0.11 48)";
const K_CURSOS = "clases_cursos";
const MOMENTOS_BASE = ["Proyección", "Construcción", "Recuerdo (materialización)"];

const TINTA = "oklch(28% 0.03 50)", TINTA2 = "oklch(45% 0.02 55)", TINTA3 = "oklch(60% 0.015 60)";
const BORDE = "oklch(88% 0.014 60)", PAPEL = "oklch(99% 0.005 75)", FONDO = "oklch(96% 0.012 75)";
const ACENTO = "oklch(40% 0.08 35)", VERDE = "oklch(45% 0.08 145)", AMBAR = "oklch(50% 0.1 70)";
const DORADO = "oklch(72% 0.14 82)"; // clases destacadas

const LABEL = "display:block;font-size:11px;font-weight:700;margin-bottom:5px;color:" + ACENTO + ";text-transform:uppercase;letter-spacing:0.07em;";
const INPUT = "width:100%;padding:10px 12px;border:1.5px solid " + BORDE + ";border-radius:6px;font-size:14px;box-sizing:border-box;background:" + PAPEL + ";color:" + TINTA + ";font-family:inherit;";
const NOTA = "color:" + TINTA3 + ";font-weight:400;text-transform:none;";
const BTN_CANCELAR = "padding:12px 18px;background:transparent;color:" + TINTA2 + ";border:1.5px solid " + BORDE + ";border-radius:6px;font-size:14px;cursor:pointer;font-family:inherit;";
const BTN_OK = "flex:1;padding:12px;background:" + ACENTO + ";color:oklch(97% 0.01 70);border:none;border-radius:6px;font-size:14.5px;font-weight:700;font-family:'Fraunces',serif;cursor:pointer;";
const SECCION = "font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:" + ACENTO + ";";
const TARJETA = "background:" + PAPEL + ";border:1px solid " + BORDE + ";border-radius:14px;box-shadow:0 1px 3px oklch(20% 0.02 50 / 0.06);";
const BTN_HERR = "min-width:30px;height:30px;padding:0 8px;border-radius:5px;border:1px solid " + BORDE + ";background:" + PAPEL + ";color:" + TINTA + ";font-size:13px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:5px;font-family:inherit;";

css("v-clases", `
  .dc-raiz{container-type:inline-size;}
  .dc-cuerpo{display:flex;flex:1;position:relative;min-height:0;}
  .dc-barra{position:absolute;z-index:60;top:0;left:0;bottom:0;width:min(290px,86%);background:oklch(97.5% 0.01 72);border-right:1px solid ${BORDE};
    box-shadow:8px 0 30px oklch(20% 0.02 50 / 0.18);overflow-y:auto;box-sizing:border-box;padding:16px 12px 30px;}
  .dc-velo{position:absolute;inset:0;z-index:55;background:oklch(20% 0.02 50 / 0.3);}
  .dc-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:22px;align-items:start;}
  @container (min-width:820px){
    .dc-barra{position:sticky;top:0;height:var(--alto-vista,100vh);box-shadow:none;width:270px;flex:none;}
    .dc-velo{display:none;}
  }
  @container (min-width:1060px){ .dc-grid{grid-template-columns:minmax(0,1fr) 310px;} }
  .dc-item{display:flex;align-items:center;gap:9px;padding:8px 9px;border-radius:9px;cursor:pointer;color:${TINTA};}
  .dc-item:hover{background:oklch(93% 0.015 65);}
  .dc-item.on{background:oklch(91% 0.03 60);}
  .dc-puntos{width:28px;height:28px;border-radius:7px;border:none;background:transparent;color:${TINTA3};cursor:pointer;display:flex;align-items:center;justify-content:center;flex:none;padding:0;}
  .dc-puntos:hover{background:oklch(88% 0.02 60);color:${TINTA};}
  .dc-menu{position:absolute;right:4px;top:calc(100% + 2px);z-index:95;min-width:200px;background:${PAPEL};border:1px solid oklch(86% 0.02 60);border-radius:11px;padding:5px;box-shadow:0 14px 36px oklch(25% 0.03 50 / 0.24);}
  .dc-menu button{width:100%;display:flex;align-items:center;gap:9px;padding:9px 10px;border:none;background:transparent;border-radius:7px;font-family:inherit;font-size:13.5px;font-weight:600;color:${TINTA};cursor:pointer;text-align:left;}
  .dc-menu button:hover{background:oklch(94% 0.02 65);}
  .dc-menu button.peligro{color:oklch(50% 0.17 25);}
  .dc-tarjeta{transition:transform .15s, box-shadow .15s;}
  .dc-tarjeta:hover{transform:translateY(-1px);box-shadow:0 6px 18px oklch(30% 0.05 50 / 0.12);}
  .dc-rico img, .dc-pres-cont img{max-width:100%;height:auto;border-radius:10px;display:block;margin:10px 0;}
  .dc-rico ul, .dc-pres-cont ul{margin:6px 0;padding-left:22px;}
  .dc-barra-sem{transition:opacity .12s;}
  .dc-pres-raiz{container-type:inline-size;}
  /* Con la clase abierta, lo de atrás no se desplaza: una sola barra (la de la clase). */
  html:has(.dc-pres-raiz), .panel-dentro:has(.dc-pres-raiz){overflow:hidden!important;}
  .dc-pres{display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr) auto;height:100%;overflow-y:auto;}
  .dc-pres-lado{border-bottom:1px solid ${BORDE};}
  .dc-pres-pie{grid-column:1;}
  .dc-pres-bloques{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:14px;}
  .dc-pres-enum{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,200px),1fr));gap:10px;margin-top:12px;list-style:none;padding:0;}
  .dc-pres-cont p{margin:0 0 .6em;}
  .dc-mo{width:100%;text-align:left;border:1px solid transparent;background:transparent;font-family:inherit;cursor:pointer;display:flex;align-items:center;gap:11px;padding:9px 10px;border-radius:11px;color:${TINTA};}
  .dc-mo:hover{background:oklch(94% 0.012 65);}
  .dc-mo-seg{cursor:pointer;border:none;padding:0;height:9px;border-radius:4px;min-width:6px;transition:background .15s;}
  .dc-mo-nav{border:1px solid ${BORDE};background:${PAPEL};color:${TINTA2};border-radius:8px;padding:6px 11px;font-size:12.5px;font-weight:700;cursor:pointer;font-family:inherit;}
  .dc-mo-nav:hover:not(:disabled){border-color:${ACENTO};color:${ACENTO};}
  .dc-mo-nav:disabled{opacity:.4;cursor:default;}
  @container (min-width:760px){
    .dc-pres{grid-template-columns:minmax(290px,33%) minmax(0,1fr);grid-template-rows:minmax(0,1fr) auto;overflow:hidden;}
    .dc-pres-lado{border-bottom:none;border-right:1px solid ${BORDE};}
    .dc-pres-pie{grid-column:1 / -1;}
  }
  .dc-pres-btn{width:40px;height:40px;border-radius:10px;border:1px solid ${BORDE};background:${PAPEL};color:${TINTA2};cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0;flex:none;}
  .dc-pres-btn:hover{border-color:${ACENTO};color:${ACENTO};}
  .dc-ed{field-sizing:content;}
  /* Recursos externos en la presentación: llaman la atención hasta que se usan. */
  @keyframes dc-entra{from{opacity:0;transform:translateY(10px) scale(.92)}to{opacity:1;transform:none}}
  @keyframes dc-latido{0%,100%{box-shadow:0 0 0 0 color-mix(in oklab, ${ACENTO} 55%, transparent)}60%{box-shadow:0 0 0 12px color-mix(in oklab, ${ACENTO} 0%, transparent)}}
  @keyframes dc-brillo{0%,45%{transform:translateX(-130%)}100%{transform:translateX(230%)}}
  @keyframes dc-flecha{0%,55%,100%{transform:none}65%{transform:translate(4px,-4px) scale(1.25)}75%{transform:translate(-1px,1px)}85%{transform:translate(2px,-2px)}}
  /* Saltito con un leve balanceo cada ~2,8 s. */
  @keyframes dc-salto{0%,58%,100%{transform:none}64%{transform:translateY(-6px) rotate(-2deg)}70%{transform:translateY(0) rotate(1.5deg)}76%{transform:translateY(-3px) rotate(-1deg)}82%{transform:none}}
  @keyframes dc-fondo{0%,100%{background-color:${PAPEL}}50%{background-color:color-mix(in oklab, ${ACENTO} 9%, ${PAPEL})}}
  .dc-recurso{position:relative;border-color:color-mix(in oklab, ${ACENTO} 55%, ${BORDE})!important;
    animation:dc-entra .55s cubic-bezier(.2,.9,.3,1.25) both, dc-latido 1.8s ease-in-out .7s infinite, dc-salto 2.8s ease-in-out 1.2s infinite, dc-fondo 1.8s ease-in-out .7s infinite;}
  .dc-recurso::after{content:"";position:absolute;inset:0;background:linear-gradient(105deg,transparent 30%,oklch(100% 0 0 / .7) 50%,transparent 70%);transform:translateX(-130%);animation:dc-brillo 2.4s ease-in-out 1s infinite;pointer-events:none;}
  .dc-recurso .dc-flecha{display:inline-block;animation:dc-flecha 1.8s ease-in-out infinite;}
  .dc-recursos-etq{animation:dc-etq 1.8s ease-in-out infinite;}
  @keyframes dc-etq{0%,100%{opacity:1}50%{opacity:.55}}
  .dc-recurso:hover,.dc-recurso.visto{animation:none;}
  .dc-recurso:hover::after,.dc-recurso.visto::after,.dc-recurso:hover .dc-flecha,.dc-recurso.visto .dc-flecha{animation:none;opacity:0;}
  .dc-recurso.visto .dc-flecha{opacity:1;}
  .dc-recursos-etq{display:flex;align-items:center;gap:6px;font-size:10.5px;font-weight:800;letter-spacing:.09em;text-transform:uppercase;color:${ACENTO};}
  .dc-recursos-etq i{width:8px;height:8px;border-radius:50%;background:${ACENTO};animation:dc-punto 1s ease-in-out infinite;}
  @keyframes dc-punto{0%,100%{transform:scale(1);box-shadow:0 0 0 0 color-mix(in oklab, ${ACENTO} 50%, transparent)}50%{transform:scale(1.35);box-shadow:0 0 0 5px color-mix(in oklab, ${ACENTO} 0%, transparent)}}
  @media (prefers-reduced-motion:reduce){.dc-recurso,.dc-recurso::after,.dc-recurso .dc-flecha,.dc-recursos-etq,.dc-recursos-etq i{animation:none!important;}}
  .dc-rico a.dc-media{display:flex;align-items:center;gap:8px;margin:8px 0;padding:12px 14px;border:1.5px solid ${BORDE};border-left:4px solid ${ACENTO};border-radius:10px;background:oklch(97% 0.012 70);color:${TINTA};font-size:14px;font-weight:700;text-decoration:none;cursor:pointer;user-select:none;white-space:normal;}
  .dc-rico a.dc-media::after{content:"Toca para mover · se ve en la presentación";margin-left:auto;font-size:11px;font-weight:600;color:${TINTA3};}
  .dc-rico img{cursor:pointer;}
  .dc-pres-cont img{cursor:zoom-in;}
  .dc-selbtn:hover{background:oklch(38% 0.03 50)!important;}
  .dc-ojo{display:inline-flex;align-items:center;gap:5px;height:26px;padding:0 9px;border-radius:999px;border:1px solid ${BORDE};background:${PAPEL};color:${TINTA2};font-size:11px;font-weight:700;cursor:pointer;font-family:inherit;text-transform:none;letter-spacing:0;vertical-align:middle;}
  .dc-ojo:hover{border-color:${ACENTO};color:${ACENTO};}
  .dc-sec-ojo{display:flex;align-items:center;justify-content:space-between;gap:8px;}
  .dc-proy-panel{position:absolute;top:66px;right:clamp(12px,2.5vw,32px);z-index:6;width:min(380px,calc(100% - 24px));max-height:calc(100% - 80px);overflow-y:auto;background:${PAPEL};border:1px solid ${BORDE};border-radius:16px;box-shadow:0 18px 44px oklch(25% 0.03 50 / 0.25);padding:16px;box-sizing:border-box;}
  .dc-proy-link{display:flex;gap:6px;align-items:center;margin-top:8px;}
  .dc-proy-link button,.dc-proy-link a{padding:7px 10px;border-radius:8px;border:1px solid ${BORDE};background:${PAPEL};color:${TINTA};font-size:12.5px;font-weight:700;cursor:pointer;font-family:inherit;white-space:nowrap;}
  .dc-proy-link button:hover,.dc-proy-link a:hover{border-color:${ACENTO};color:${ACENTO};}
  @keyframes dc-pulso{0%,100%{opacity:1}50%{opacity:.35}}
  .dc-edit{width:100%;box-sizing:border-box;border:1.5px dashed oklch(72% 0.07 35);border-radius:9px;background:oklch(99.5% 0.006 75);padding:8px 11px;color:inherit;font:inherit;outline:none;resize:vertical;}
  .dc-edit:focus{border-style:solid;border-color:${ACENTO};box-shadow:0 0 0 3px oklch(40% 0.08 35 / 0.12);}
`);

/* ---------- utilidades ---------- */

const cursoDe = (m) => (m.curso && m.curso.trim()) ? m.curso.trim() : SIN_CURSO;
const nombreCurso = (c) => c === SIN_CURSO ? "Sin curso" : c;
const nombreMateria = (m) => m.curso ? m.nombre + " · " + m.curso : m.nombre;

function blankForm() {
  return { materiaId: "", fecha: todayLocal(), titulo: "", objetivo: "", keywords: "", momentos: [], descripcion: "", contenido: "", recordar: "", archivos: "", estado: "Planeada" };
}
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
function partesFecha(f) {
  const p = (f || "").split("-");
  if (p.length !== 3) return { dia: "", mes: "", anio: "" };
  return { dia: String(parseInt(p[2], 10)), mes: MESES[parseInt(p[1], 10) - 1] || p[1], anio: p[0] };
}
function fechaCorta(f) { const p = partesFecha(f); return p.dia ? p.dia + " " + p.mes + " " + p.anio : (f || ""); }
/* ---------- periodos académicos (bimestres) ---------- */
// usuarios/{uid}/datos/clases_periodos: [{ id, nombre, inicio, fin, color, notas }]
// Valen para todos los cursos. Cada clase pertenece al periodo de su fecha.
// El estado sale solo de las fechas: nada se abre ni se cierra a mano, y un
// periodo terminado queda guardado con sus clases para consultarlo.
const K_PERIODOS = "clases_periodos";
const COLORES_PERIODO = ["oklch(58% 0.13 250)", "oklch(58% 0.14 150)", "oklch(62% 0.15 60)", "oklch(56% 0.17 15)", "oklch(55% 0.15 300)", "oklch(60% 0.12 200)"];
function estadoPeriodo(p, hoy) { return hoy < p.inicio ? "proximo" : hoy > p.fin ? "terminado" : "actual"; }
const enPeriodo = (a, p) => !!a.fecha && a.fecha >= p.inicio && a.fecha <= p.fin;
function sumarDias(f, n) {
  const d = new Date(f + "T12:00:00");
  d.setDate(d.getDate() + n);
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
const diasEntre = (a, b) => Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 86400000);
/** "3 feb – 4 abr 2026" */
function rangoCorto(p) {
  const a = partesFecha(p.inicio), b = partesFecha(p.fin);
  return a.dia + " " + a.mes + (a.anio !== b.anio ? " " + a.anio : "") + " – " + b.dia + " " + b.mes + " " + b.anio;
}
/** Texto de avance: "Semana 3 de 9 · faltan 40 días". */
function avancePeriodo(p, hoy) {
  const est = estadoPeriodo(p, hoy);
  if (est === "proximo") { const d = diasEntre(hoy, p.inicio); return "Empieza en " + d + " día" + (d !== 1 ? "s" : ""); }
  if (est === "terminado") return "Terminó el " + fechaCorta(p.fin) + " · guardado";
  const total = diasEntre(p.inicio, p.fin) + 1, pasados = diasEntre(p.inicio, hoy) + 1, faltan = total - pasados;
  return "Semana " + Math.ceil(pasados / 7) + " de " + Math.ceil(total / 7) + " · " + (faltan ? "faltan " + faltan + " día" + (faltan !== 1 ? "s" : "") : "último día");
}
const ESTADO_P = { actual: "En curso", proximo: "Próximo", terminado: "Terminado" };

const minutosTotales = (ms) => (ms || []).reduce((s, m) => s + (parseInt(m.minutos, 10) || 0), 0);
/**
 * "Actividad a realizar" de una clase, para enviarla a la Planilla: el momento
 * de materialización (Recuerdo, taller, producto, evaluación…) si lo hay; si no,
 * el último momento con detalle; si no, la descripción o el objetivo.
 */
const MOMENTO_ACTIVIDAD = /recuerdo|materializ|activid|taller|producto|evalua|tarea|entrega/i;
function actividadDeClase(a) {
  const ms = (a.momentos || []).filter(m => (m.detalle || "").trim());
  const m = ms.find(x => MOMENTO_ACTIVIDAD.test(x.nombre || "")) || ms[ms.length - 1];
  const t = m ? m.detalle : textoPlano(a.descripcion) || a.objetivo || "";
  return String(t).trim().slice(0, 1500);
}
function sello(hecha) {
  return {
    texto: hecha ? "✓ realizada" : "planeada",
    border: hecha ? "2px solid " + VERDE : "1.5px dashed oklch(60% 0.13 78)",
    color: hecha ? "oklch(28% 0.06 145)" : "oklch(45% 0.1 70)",
    bg: hecha ? "oklch(93% 0.03 145)" : "transparent"
  };
}

/* ---------- lectura cómoda en la presentación ---------- */

/** Separa el detalle de un momento por quién actúa (docente / estudiantes). */
function rolDe(frase) {
  if (/^(?:el|la)\s+(?:docente|profesora?|maestr[oa])\b/i.test(frase)) return "Docente";
  if (/^(?:los|las)\s+(?:estudiantes|alumn[oa]s|niñ[oa]s|grupos|equipos)\b/i.test(frase)) return "Estudiantes";
  return null;
}
function partirPorRol(texto) {
  const frases = String(texto || "").replace(/\s+/g, " ").trim().split(/(?<=[.!?])\s+(?=[¿¡"“A-ZÁÉÍÓÚÑ])/);
  const grupos = [];
  for (const f of frases) {
    const r = rolDe(f);
    if (r || !grupos.length) grupos.push({ rol: r, texto: f });
    else grupos[grupos.length - 1].texto += " " + f;
  }
  return grupos.some(g => g.rol) ? grupos : null;
}

/** Lunes (YYYY-MM-DD) de la semana de una fecha. */
function lunesDe(f) {
  const d = new Date(f + "T12:00:00");
  if (isNaN(d)) return null;
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
/**
 * Clases por semana. Sin bimestre: las últimas `n` semanas hasta hoy.
 * Con bimestre: sus propias semanas, de su inicio a su cierre.
 */
function porSemana(acts, n, periodo) {
  let hasta = lunesDe(todayLocal());
  if (periodo) {
    hasta = lunesDe(periodo.fin);
    n = Math.min(26, Math.round(diasEntre(lunesDe(periodo.inicio), hasta) / 7) + 1);
  }
  const fin = new Date(hasta + "T12:00:00");
  const semanas = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(fin); d.setDate(d.getDate() - i * 7);
    const clave = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    semanas.push({ clave, etiqueta: d.getDate() + " " + MESES[d.getMonth()], realizadas: 0, planeadas: 0 });
  }
  const idx = new Map(semanas.map((s, i) => [s.clave, i]));
  acts.forEach(a => {
    const i = idx.get(lunesDe(a.fecha));
    if (i === undefined) return;
    if (a.estado === "Realizada") semanas[i].realizadas++; else semanas[i].planeadas++;
  });
  return semanas;
}

/* ---------- iconos ---------- */
const I = {
  puntos: html`<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>`,
  menu: html`<svg width="17" height="17" viewBox="0 0 24 24" fill="none"><path d="M4 6h16M4 12h16M4 18h10" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  lapiz: html`<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M4 20h4L19 9l-4-4L4 16v4z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>`,
  color: html`<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M12 3a9 9 0 100 18c1.2 0 2-.8 2-1.8 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-1 .8-1.8 1.8-1.8H17a4 4 0 004-4c0-4.4-4-8-9-8z" stroke="currentColor" stroke-width="2"/><circle cx="7.5" cy="11" r="1.3" fill="currentColor"/><circle cx="10.5" cy="7" r="1.3" fill="currentColor"/><circle cx="15" cy="7.5" r="1.3" fill="currentColor"/></svg>`,
  nota: html`<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M5 3h10l4 4v14H5V3z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M9 11h6M9 15h4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  basura: html`<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M3 6h18M8 6V4a1 1 0 011-1h6a1 1 0 011 1v2m2 0v14a1 1 0 01-1 1H6a1 1 0 01-1-1V6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  chincheta: html`<svg width="17" height="17" viewBox="0 0 24 24" fill="none"><path d="M9 3h6l-1 6 4 4H6l4-4-1-6zM12 13v8" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>`,
  completa: html`<svg width="17" height="17" viewBox="0 0 24 24" fill="none"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  check: html`<svg width="17" height="17" viewBox="0 0 24 24" fill="none"><path d="M5 12l5 5L20 7" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  cerrar: html`<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`,
  qr: html`<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><rect x="3" y="3" width="7" height="7" rx="1" stroke="currentColor" stroke-width="2"/><rect x="14" y="3" width="7" height="7" rx="1" stroke="currentColor" stroke-width="2"/><rect x="3" y="14" width="7" height="7" rx="1" stroke="currentColor" stroke-width="2"/><path d="M14 14h3v3h-3zM18 18h3v3h-3z" fill="currentColor"/></svg>`,
  imagen: html`<svg width="15" height="15" viewBox="0 0 24 24" fill="none"><rect x="3" y="4" width="18" height="16" rx="2" stroke="currentColor" stroke-width="2"/><circle cx="9" cy="10" r="2" fill="currentColor"/><path d="M21 16l-5-5-9 9" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>`,
  calendario: html`<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><rect x="3" y="5" width="18" height="16" rx="2.5" stroke="currentColor" stroke-width="2"/><path d="M3 10h18M8 3v4M16 3v4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  estrella: html`<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9L12 3.5z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>`,
  estrellaLlena: html`<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9L12 3.5z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>`,
  video: html`<svg width="15" height="15" viewBox="0 0 24 24" fill="none"><rect x="3" y="5" width="18" height="14" rx="3" stroke="currentColor" stroke-width="2"/><path d="M10 9v6l5-3-5-3z" fill="currentColor"/></svg>`,
  audio: html`<svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M4 14v-2a8 8 0 0116 0v2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><rect x="3" y="14" width="5" height="7" rx="2" stroke="currentColor" stroke-width="2"/><rect x="16" y="14" width="5" height="7" rx="2" stroke="currentColor" stroke-width="2"/></svg>`,
  web: html`<svg width="15" height="15" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="2"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z" stroke="currentColor" stroke-width="2"/></svg>`,
  proyector: html`<svg width="18" height="18" viewBox="0 0 24 24" fill="none"><rect x="3" y="4" width="18" height="12" rx="2" stroke="currentColor" stroke-width="2"/><path d="M12 16v4M8 20h8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M10 8.5v4l3.5-2-3.5-2z" fill="currentColor"/></svg>`,
  ojo: html`<svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3" stroke="currentColor" stroke-width="2"/></svg>`,
  ojoNo: html`<svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M3 3l18 18M10.6 5.1A10 10 0 0112 5c6.4 0 10 7 10 7a17 17 0 01-3 3.9M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7a9.6 9.6 0 004.4-1.1" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  chispa: html`<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16z" fill="currentColor"/></svg>`
};

/* ---------- selector de color (paleta + color libre) ---------- */
function SelectorColor({ valor, onCambio, colores }) {
  const esLibre = valor && valor.charAt(0) === "#";
  const lista = colores ? colores.concat(COLORES.filter(c => colores.indexOf(c) === -1)) : COLORES;
  return html`
    <div style="display:flex;gap:9px;flex-wrap:wrap;align-items:center;">
      ${lista.map(c => {
        const on = c === valor;
        return html`<button type="button" key=${c} onClick=${() => onCambio(c)} aria-label="Elegir color" style="width:30px;height:30px;border-radius:50%;background:${c};cursor:pointer;padding:0;box-shadow:${on ? "0 0 0 3px " + PAPEL + ", 0 0 0 5px " + c : "none"};border:${on ? "2px solid " + TINTA : "2px solid transparent"};"></button>`;
      })}
      <label title="Color personalizado" style="position:relative;width:30px;height:30px;border-radius:50%;cursor:pointer;background:${esLibre ? valor : "conic-gradient(red,yellow,lime,cyan,blue,magenta,red)"};box-shadow:${esLibre ? "0 0 0 3px " + PAPEL + ", 0 0 0 5px " + valor : "none"};">
        <input type="color" value=${esLibre ? valor : "#c0703a"} onInput=${(e) => onCambio(e.target.value)} style="position:absolute;inset:0;opacity:0;cursor:pointer;width:100%;height:100%;"/>
      </label>
    </div>`;
}

export default class Clases extends Component {
  static contextType = PanelCtx;

  state = {
    loaded: false,
    materias: [], actividades: [], cursosCfg: [],
    view: "hoy",            // "hoy" o el nombre del curso
    materiaFiltro: null,    // id de asignatura dentro del curso
    barraAbierta: true,
    showRealizadas: false,
    menu: null,             // "c:<curso>" | "m:<id>"
    actModalOpen: false, editingId: null, form: blankForm(),
    iaAbierto: false, iaTexto: "", iaAviso: "",
    iaModo: "clase", iaSemana: "", iaDias: [], iaTema: "", iaSemanaTexto: "", iaSemanaRes: null,
    materiaModal: null,     // { editId, nombre, curso, color }
    cursoModal: null,       // { original, nombre, color, notas, foco }
    viewingId: null, verRecordar: false, momento: 0,
    editando: false,        // edición directa sobre la clase abierta
    proy: null,             // proyección para estudiantes: { codigo, p, panel, qrA, qrM, creando }
    selEd: null,            // posición de la imagen/recurso seleccionado en el editor
    periodos: [],           // bimestres
    periodoSel: null,       // null = el bimestre en curso (automático) · "todas" · id de un bimestre
    periodoModal: null,     // { editId, nombre, inicio, fin, color, notas }
    verTerminados: false,   // lista de bimestres terminados desplegada en la barra
    visor: null,            // imagen ampliada en la presentación: { src, alt }
    qr: null,               // { url, nombre, img, error }
    hoverSemana: -1
  };

  descRef = createRef();
  contRef = createRef();
  envRef = createRef();   // envoltorio del editor de contenido (para ubicar la barra de la imagen)
  elSel = null;           // imagen o recurso seleccionado en el editor
  presRef = createRef();

  componentDidMount() {
    this.dejar = watch(["materias", "actividades", K_CURSOS, K_PERIODOS], d =>
      this.setState({ loaded: true, materias: d.materias, actividades: d.actividades, cursosCfg: d[K_CURSOS], periodos: d[K_PERIODOS] }));
    limpiarProyeccionesViejas();
    // Si se cierra la pestaña sin terminar, se intenta borrar el enlace.
    this.alSalir = () => { const pr = this.state.proy; if (pr && pr.codigo) terminarProyeccion(pr.codigo); };
    window.addEventListener("pagehide", this.alSalir);
    this.teclas = (e) => {
      const pr = this.state.proy;
      if (pr && pr.p && this.state.viewingId && !this.state.qr && !this.state.actModalOpen && !this.state.editando
          && ["ArrowRight", "ArrowLeft", "PageDown", "PageUp"].includes(e.key)) {
        const t = e.target;
        if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
        e.preventDefault();
        this.irDiapo(e.key === "ArrowRight" || e.key === "PageDown" ? 1 : -1);
        return;
      }
      if ((e.key === "ArrowRight" || e.key === "ArrowLeft") && this.state.viewingId && !this.state.qr && !this.state.actModalOpen && !this.state.editando) {
        const t = e.target;
        if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
        this.irMomento(e.key === "ArrowRight" ? 1 : -1);
        return;
      }
      if (e.key !== "Escape") return;
      if (this.state.actModalOpen || this.state.editando) return; // no cerrar la clase mientras se edita
      if (this.state.qr) this.setState({ qr: null });
      else if (this.state.proy && this.state.proy.panel) this.setState(s => ({ proy: { ...s.proy, panel: false } }));
      else if (this.state.proy) return; // proyectando: cerrar solo con el botón, para no borrar el enlace sin querer
      else if (this.state.viewingId) this.cerrarPresentacion();
      else if (this.state.menu) this.setState({ menu: null });
    };
    document.addEventListener("keydown", this.teclas);
  }
  componentWillUnmount() {
    this.dejar && this.dejar();
    document.removeEventListener("keydown", this.teclas);
    window.removeEventListener("pagehide", this.alSalir);
    // Al salir del módulo, la proyección termina y el enlace se borra.
    this.alSalir();
    this.dejarProy && this.dejarProy();
  }

  componentDidUpdate(prevProps, prevState) {
    if ((this.state.actModalOpen && !prevState.actModalOpen) || (this.state.editando && !prevState.editando)) this.cargarEditores();
    // Mientras se proyecta, lo guardado en la clase y el momento abierto llegan a los estudiantes.
    const pr = this.state.proy;
    if (pr && pr.codigo) {
      const a = this.state.actividades.find(x => x.id === this.state.viewingId);
      if (a && a !== this.publicada) {
        this.publicada = a;
        actualizarProyeccion(pr.codigo, { datos: datosParaProyectar(a, this.state.materias.find(m => m.id === a.materiaId)) });
      }
      if (this.state.momento !== prevState.momento) actualizarProyeccion(pr.codigo, { momento: this.state.momento || 0 });
    }
  }

  /* ----- proyección para estudiantes ----- */
  proyectar(a, ancla) {
    const pr = this.state.proy;
    if (pr) { this.setState({ proy: { ...pr, panel: !pr.panel } }); return; }
    this.setState({ proy: { creando: true, panel: true } });
    crearProyeccion(a, this.state.materias.find(m => m.id === a.materiaId)).then(codigo => {
      if (!this.state.proy || this.state.viewingId !== a.id) { terminarProyeccion(codigo); return; } // se cerró mientras tanto
      notificar("Proyección iniciada: enlace y QR listos", ancla);
      this.publicada = a;
      this.dejarProy = escucharProyeccion(codigo, p => {
        if (!p) { this.soltarProy(); return; } // se terminó desde el mando o venció
        this.setState(s => s.proy && s.proy.codigo === codigo ? { proy: { ...s.proy, p } } : null);
      });
      this.setState(s => ({ proy: { ...s.proy, codigo, creando: false } }));
      qrDataURL(enlaceAlumnos(codigo), 6).then(qrA => this.setState(s => s.proy && s.proy.codigo === codigo ? { proy: { ...s.proy, qrA } } : null)).catch(() => {});
      qrDataURL(enlaceMando(codigo), 4).then(qrM => this.setState(s => s.proy && s.proy.codigo === codigo ? { proy: { ...s.proy, qrM } } : null)).catch(() => {});
    }).catch(err => {
      console.error(err);
      this.setState({ proy: null });
      avisar("Revisa tu conexión a internet (y que las reglas de Firestore estén actualizadas).", "No se pudo crear el enlace de proyección");
    });
  }
  soltarProy() {
    this.dejarProy && this.dejarProy();
    this.dejarProy = null;
    this.publicada = null;
    if (this.state.proy) this.setState({ proy: null });
  }
  /** Borra el enlace: los estudiantes dejan de ver la clase y no queda nada guardado. */
  terminarProy = (ancla) => {
    const pr = this.state.proy;
    if (pr && pr.codigo) {
      terminarProyeccion(pr.codigo);
      notificar("Proyección terminada · el enlace se borró", ancla && ancla.top !== undefined ? ancla : null);
    }
    this.soltarProy();
  };
  irDiapo(delta) {
    const pr = this.state.proy;
    if (pr && pr.p) actualizarProyeccion(pr.codigo, { diapo: claveVecina(pr.p, delta), tablero: false });
  }
  alternarOculta(clave, ancla) {
    const pr = this.state.proy;
    if (!pr || !pr.p) return;
    const ocultar = !(pr.p.ocultas || {})[clave];
    actualizarProyeccion(pr.codigo, { ["ocultas." + clave]: ocultar });
    notificar(ocultar ? "Oculto para los estudiantes" : "Visible para los estudiantes", ancla, ocultar ? "info" : "ok");
  }
  alternarTablero(ancla) {
    const pr = this.state.proy;
    if (!pr || !pr.p) return;
    actualizarProyeccion(pr.codigo, { tablero: !pr.p.tablero });
    notificar(pr.p.tablero ? "Tablero cerrado: vuelve la diapositiva" : "Tablero en blanco en pantalla", ancla);
  }
  /** Ojo junto a cada sección: decide si los estudiantes la ven. */
  ojo(clave) {
    const pr = this.state.proy;
    if (!pr || !pr.p || this.state.editando) return null;
    const visible = !(pr.p.ocultas || {})[clave];
    return html`<button type="button" onClick=${(e) => { e.stopPropagation(); this.alternarOculta(clave, lugar(e)); }} class="dc-ojo" aria-pressed=${visible}
      title=${visible ? "Los estudiantes lo ven · clic para ocultar" : "Oculto para los estudiantes · clic para mostrar"} aria-label=${visible ? "Ocultar a los estudiantes" : "Mostrar a los estudiantes"}
      style="${visible ? "" : "background:oklch(95% 0.03 25);color:oklch(50% 0.15 25);border-color:oklch(82% 0.06 25);"}">${visible ? I.ojo : I.ojoNo}<span>${visible ? "Visible" : "Oculto"}</span></button>`;
  }
  cargarEditores() {
    if (this.descRef.current) this.descRef.current.innerHTML = this.state.form.descripcion || "";
    if (this.contRef.current) this.contRef.current.innerHTML = this.state.form.contenido || "";
  }

  /* ----- cursos (opciones guardadas por nombre) ----- */
  cfgCurso(c) { return this.state.cursosCfg.find(x => x.nombre === c) || null; }
  colorCurso(c) {
    const cfg = this.cfgCurso(c);
    if (cfg && cfg.color) return cfg.color;
    const m = this.state.materias.find(mm => cursoDe(mm) === c);
    return m ? m.color : COLOR_CURSO;
  }
  guardarCfgCurso(nombre, cambios, renombrarDe) {
    const base = renombrarDe || nombre;
    const previo = this.state.cursosCfg.find(x => x.nombre === base) || { nombre: base, color: "", notas: "" };
    const cursosCfg = this.state.cursosCfg.filter(x => x.nombre !== base && x.nombre !== nombre).concat([{ ...previo, ...cambios, nombre }]);
    this.setState({ cursosCfg });
    saveList(K_CURSOS, cursosCfg);
  }

  abrirCursoModal(curso, foco) {
    const cfg = this.cfgCurso(curso) || {};
    this.setState({ menu: null, cursoModal: { original: curso, nombre: curso === SIN_CURSO ? "" : curso, color: this.colorCurso(curso), notas: cfg.notas || "", foco } });
  }
  setCursoModal(campo, valor) { this.setState(s => ({ cursoModal: { ...s.cursoModal, [campo]: valor } })); }

  guardarCursoModal = (e) => {
    const ancla = lugar(e);
    const cm = this.state.cursoModal;
    const nuevo = cm.nombre.trim() || SIN_CURSO;
    const viejo = cm.original;
    if (nuevo !== viejo && this.state.materias.some(m => cursoDe(m) === nuevo)) {
      avisar("Elige otro nombre para este curso.", "Ya existe un curso llamado \"" + nombreCurso(nuevo) + "\"");
      return;
    }
    let materias = this.state.materias;
    if (nuevo !== viejo) {
      materias = materias.map(m => cursoDe(m) === viejo ? { ...m, curso: nuevo === SIN_CURSO ? "" : nuevo } : m);
      saveList("materias", materias);
    }
    const view = this.state.view === viejo ? nuevo : this.state.view;
    this.setState({ materias, view, cursoModal: null });
    this.guardarCfgCurso(nuevo, { color: cm.color, notas: cm.notas }, viejo);
    notificar(cm.foco === "notas" ? "Notas del curso guardadas" : "Curso \"" + nombreCurso(nuevo) + "\" guardado", ancla);
  };

  async eliminarCurso(curso, ancla) {
    this.setState({ menu: null });
    const ids = new Set(this.state.materias.filter(m => cursoDe(m) === curso).map(m => m.id));
    const nActs = this.state.actividades.filter(a => ids.has(a.materiaId)).length;
    const detalle = "Se borrarán sus " + ids.size + " asignatura" + (ids.size !== 1 ? "s" : "") +
      (nActs ? " y " + nActs + " clase" + (nActs !== 1 ? "s" : "") : "") + ". Esta acción no se puede deshacer.";
    if (!(await confirmar({ titulo: "¿Eliminar el curso \"" + nombreCurso(curso) + "\"?", mensaje: detalle, aceptar: "Eliminar curso", peligro: true }))) return;
    const materias = this.state.materias.filter(m => !ids.has(m.id));
    const actividades = this.state.actividades.filter(a => !ids.has(a.materiaId));
    const cursosCfg = this.state.cursosCfg.filter(x => x.nombre !== curso);
    const view = this.state.view === curso ? "hoy" : this.state.view;
    this.setState({ materias, actividades, cursosCfg, view, materiaFiltro: view === "hoy" ? null : this.state.materiaFiltro });
    saveList("materias", materias);
    saveList("actividades", actividades);
    saveList(K_CURSOS, cursosCfg);
    notificar("Curso \"" + nombreCurso(curso) + "\" eliminado", ancla);
  }

  /* ----- bimestres (periodos académicos) ----- */
  periodosOrden() { return this.state.periodos.slice().sort((a, b) => (a.inicio || "").localeCompare(b.inicio || "")); }
  /** Periodo que se está viendo: el elegido, o el que está en curso hoy (null = todas las fechas). */
  periodoVista(hoy) {
    const sel = this.state.periodoSel;
    if (sel === "todas") return null;
    if (sel) { const p = this.state.periodos.find(x => x.id === sel); if (p) return p; }
    return this.state.periodos.find(p => estadoPeriodo(p, hoy) === "actual") || null;
  }
  periodoDeFecha(f) { return f ? this.state.periodos.find(p => f >= p.inicio && f <= p.fin) || null : null; }
  elegirPeriodo(sel, ancla) {
    this.setState({ periodoSel: sel, menu: null });
    const p = sel && sel !== "todas" ? this.state.periodos.find(x => x.id === sel) : null;
    notificar(sel === "todas" ? "Mostrando clases de todas las fechas" : p ? "Mostrando «" + p.nombre + "»" : "Mostrando el bimestre en curso", ancla, "info");
  }
  abrirPeriodoModal(p) {
    if (p) { this.setState({ menu: null, periodoModal: { editId: p.id, nombre: p.nombre, inicio: p.inicio, fin: p.fin, color: p.color, notas: p.notas || "" } }); return; }
    // Propuesta: empieza el día después del último bimestre (o hoy) y dura 9 semanas.
    const orden = this.periodosOrden();
    const ult = orden[orden.length - 1];
    const inicio = ult ? sumarDias(ult.fin, 1) : todayLocal();
    this.setState({ menu: null, periodoModal: {
      editId: null, nombre: "Bimestre " + (orden.length + 1), inicio, fin: sumarDias(inicio, 62),
      color: COLORES_PERIODO[orden.length % COLORES_PERIODO.length], notas: ""
    } });
  }
  setPeriodo(campo, valor) { this.setState(s => ({ periodoModal: { ...s.periodoModal, [campo]: valor } })); }
  guardarPeriodo = (e) => {
    const ancla = lugar(e);
    const pm = this.state.periodoModal;
    const nombre = pm.nombre.trim();
    if (!nombre) { notificar("Escribe el nombre del bimestre", ancla, "error"); return; }
    if (!pm.inicio || !pm.fin) { notificar("Elige la fecha de inicio y la de cierre", ancla, "error"); return; }
    if (pm.fin < pm.inicio) { notificar("El cierre debe ser después del inicio", ancla, "error"); return; }
    const cruce = this.state.periodos.find(p => p.id !== pm.editId && pm.inicio <= p.fin && pm.fin >= p.inicio);
    if (cruce) { notificar("Las fechas se cruzan con «" + cruce.nombre + "» (" + rangoCorto(cruce) + ")", ancla, "error"); return; }
    const datos = { nombre, inicio: pm.inicio, fin: pm.fin, color: pm.color || COLORES_PERIODO[0], notas: pm.notas.trim() };
    const nuevoId = pm.editId || uid();
    const periodos = pm.editId
      ? this.state.periodos.map(p => p.id === pm.editId ? { ...p, ...datos } : p)
      : [...this.state.periodos, { id: nuevoId, ...datos }];
    const hoy = todayLocal();
    // Si se crea el bimestre en curso, se ve automáticamente; si no, se muestra el recién creado.
    const periodoSel = pm.editId ? this.state.periodoSel : estadoPeriodo(datos, hoy) === "actual" ? null : nuevoId;
    this.setState({ periodos, periodoModal: null, periodoSel });
    saveList(K_PERIODOS, periodos);
    const n = this.state.actividades.filter(a => enPeriodo(a, datos)).length;
    notificar((pm.editId ? "Bimestre «" + nombre + "» guardado" : "Bimestre «" + nombre + "» creado") + (n ? " · " + n + " clase" + (n !== 1 ? "s" : "") + " en sus fechas" : ""), ancla);
  };
  async eliminarPeriodo(id, ancla) {
    this.setState({ menu: null });
    const p = this.state.periodos.find(x => x.id === id);
    if (!p) return;
    const n = this.state.actividades.filter(a => enPeriodo(a, p)).length;
    const ok = await confirmar({
      titulo: "¿Eliminar «" + p.nombre + "»?",
      mensaje: "Solo se borra el bimestre (" + rangoCorto(p) + ")." + (n ? " Sus " + n + " clase" + (n !== 1 ? "s" : "") + " no se borran: seguirán en «Todas las fechas»." : ""),
      aceptar: "Eliminar bimestre", peligro: true
    });
    if (!ok) return;
    const periodos = this.state.periodos.filter(x => x.id !== id);
    this.setState({ periodos, periodoSel: this.state.periodoSel === id ? null : this.state.periodoSel });
    saveList(K_PERIODOS, periodos);
    notificar("Bimestre «" + p.nombre + "» eliminado; sus clases se conservan", ancla);
  }

  /* ----- asignaturas ----- */
  abrirMateriaModal = (m) => {
    const cursoActual = this.state.view !== "hoy" && this.state.view !== SIN_CURSO ? this.state.view : "";
    this.setState({
      menu: null,
      materiaModal: m && m.id
        ? { editId: m.id, nombre: m.nombre, curso: m.curso || "", color: m.color }
        : { editId: null, nombre: "", curso: cursoActual, color: COLORES[this.state.materias.length % 6] }
    });
  };
  setMateria(campo, valor) { this.setState(s => ({ materiaModal: { ...s.materiaModal, [campo]: valor } })); }

  guardarMateria = (e) => {
    const ancla = lugar(e);
    const mm = this.state.materiaModal;
    if (!mm.nombre.trim()) { notificar("Escribe el nombre de la asignatura", ancla, "error"); return; }
    const datos = { nombre: mm.nombre.trim(), curso: mm.curso.trim(), color: mm.color || COLORES[0] };
    let materias, nueva;
    if (mm.editId) {
      materias = this.state.materias.map(m => m.id === mm.editId ? { ...m, ...datos } : m);
      nueva = materias.find(m => m.id === mm.editId);
    } else {
      nueva = { id: uid(), ...datos };
      materias = [...this.state.materias, nueva];
    }
    this.setState({ materias, materiaModal: null, view: cursoDe(nueva), materiaFiltro: mm.editId ? this.state.materiaFiltro : null });
    saveList("materias", materias);
    notificar(mm.editId ? "Asignatura \"" + datos.nombre + "\" guardada" : "Asignatura \"" + datos.nombre + "\" creada", ancla);
  };

  async eliminarMateria(id, ancla) {
    this.setState({ menu: null });
    const m = this.state.materias.find(x => x.id === id);
    if (!m) return;
    const nActs = this.state.actividades.filter(a => a.materiaId === id).length;
    const ok = await confirmar({
      titulo: "¿Eliminar la asignatura \"" + nombreMateria(m) + "\"?",
      mensaje: nActs > 0 ? "Se borrarán también sus " + nActs + " clase" + (nActs !== 1 ? "s" : "") + ". Esta acción no se puede deshacer." : "",
      aceptar: "Eliminar asignatura", peligro: true
    });
    if (!ok) return;
    const materias = this.state.materias.filter(x => x.id !== id);
    const actividades = this.state.actividades.filter(a => a.materiaId !== id);
    const quedanEnCurso = materias.some(mm => cursoDe(mm) === cursoDe(m));
    const view = (this.state.view === cursoDe(m) && !quedanEnCurso) ? "hoy" : this.state.view;
    this.setState({ materias, actividades, view, materiaFiltro: this.state.materiaFiltro === id ? null : this.state.materiaFiltro });
    saveList("materias", materias);
    saveList("actividades", actividades);
    notificar("Asignatura \"" + m.nombre + "\" eliminada", ancla);
  }

  /* ----- navegación ----- */
  elegir(view, materiaFiltro = null) {
    // Al elegir, la barra lateral se esconde para dar espacio a la clase.
    this.setState({ view, materiaFiltro, barraAbierta: false, menu: null });
  }

  /* ----- clases (actividades) ----- */
  openActividadModal = () => {
    const { materias, view, materiaFiltro } = this.state;
    if (materias.length === 0) { this.abrirMateriaModal(); return; }
    // Si se está viendo un bimestre que no es el de hoy, la clase nueva se propone en él.
    const hoy = todayLocal(), per = this.periodoVista(hoy);
    const fecha = per && estadoPeriodo(per, hoy) === "proximo" ? per.inicio : per && estadoPeriodo(per, hoy) === "terminado" ? per.fin : hoy;
    let defaultMateria = materias[0].id;
    if (materiaFiltro) defaultMateria = materiaFiltro;
    else if (view !== "hoy") {
      const enCurso = materias.find(m => cursoDe(m) === view);
      if (enCurso) defaultMateria = enCurso.id;
    }
    this.setState({ actModalOpen: true, editingId: null, iaAbierto: false, iaTexto: "", iaAviso: "", form: { ...blankForm(), materiaId: defaultMateria, fecha } });
  };
  openEditar(id) {
    const a = this.state.actividades.find(x => x.id === id);
    if (a) this.setState({ actModalOpen: true, editingId: id, iaAbierto: false, iaTexto: "", iaAviso: "", form: { ...blankForm(), ...a, momentos: (a.momentos || []).map(m => ({ ...m })) } });
  }
  closeActividadModal = () => this.setState({ actModalOpen: false });

  /** Edición directa: la clase abierta se vuelve editable en su sitio. */
  editarAqui(id) {
    const a = this.state.actividades.find(x => x.id === id);
    if (a) this.setState({ editando: true, verRecordar: false, editingId: id, form: { ...blankForm(), ...a, momentos: (a.momentos || []).map(m => ({ ...m })) } });
  }
  cancelarEdicion = (e) => {
    this.setState({ editando: false });
    notificar("Edición cancelada: no se guardaron cambios", lugar(e), "info");
  };
  /** Pasa el borrador al formulario completo (asignatura, importar con IA…). */
  formularioCompleto = () => this.setState({ editando: false, actModalOpen: true, iaAbierto: false, iaTexto: "", iaAviso: "" });
  setField(campo, valor) { this.setState(s => ({ form: { ...s.form, [campo]: valor } })); }
  campo = (k) => (e) => this.setField(k, e.target.value);

  guardarActividad = (e) => {
    const ancla = lugar(e);
    const f = { ...this.state.form, descripcion: this.descRef.current ? this.descRef.current.innerHTML : this.state.form.descripcion, contenido: this.contRef.current ? this.contRef.current.innerHTML : this.state.form.contenido };
    if (!f.titulo.trim() || !f.materiaId) { avisar("Escribe un título y elige la asignatura antes de guardar.", "Falta información"); return; }
    f.momentos = (f.momentos || []).filter(m => (m.nombre || "").trim() || (m.detalle || "").trim());
    const editando = !!this.state.editingId;
    const actividades = editando
      ? this.state.actividades.map(a => a.id === this.state.editingId ? { ...f, id: a.id } : a)
      : [...this.state.actividades, { ...f, id: uid() }];
    this.setState({ actividades, actModalOpen: false, editando: false });
    saveList("actividades", actividades);
    const per = this.periodoDeFecha(f.fecha), visto = this.periodoVista(todayLocal());
    const dondeQueda = per ? (visto && visto.id !== per.id ? " · quedó en «" + per.nombre + "», no en el que estás viendo" : " · " + per.nombre)
      : visto ? " · su fecha está fuera de «" + visto.nombre + "» (búscala en Todas las fechas)" : "";
    notificar((editando ? "Cambios guardados en «" + f.titulo.trim() + "»" : "Clase «" + f.titulo.trim() + "» guardada") + dondeQueda, ancla, per && visto && visto.id !== per.id || (!per && visto) ? "info" : "ok");
  };

  toggleEstado(id, ancla) {
    const a = this.state.actividades.find(x => x.id === id);
    const nuevo = a && a.estado === "Planeada" ? "Realizada" : "Planeada";
    const actividades = this.state.actividades.map(x => x.id === id ? { ...x, estado: nuevo } : x);
    this.setState({ actividades });
    saveList("actividades", actividades);
    notificar(nuevo === "Realizada" ? "Clase marcada como realizada" : "Clase marcada como planeada", ancla);
  }
  async eliminarActividad(id, ancla) {
    const a = this.state.actividades.find(x => x.id === id);
    if (!(await confirmar({ titulo: "¿Eliminar esta clase?", mensaje: a && a.titulo ? "«" + a.titulo + "» se borrará. Esta acción no se puede deshacer." : "", aceptar: "Eliminar", peligro: true }))) return;
    const actividades = this.state.actividades.filter(a => a.id !== id);
    if (this.state.viewingId === id) this.cerrarPresentacion();
    this.setState({ actividades });
    saveList("actividades", actividades);
    notificar("Clase eliminada", ancla);
  }

  /* ----- momentos ----- */
  setMomento(i, campo, valor) {
    this.setState(s => {
      const momentos = s.form.momentos.slice();
      momentos[i] = { ...momentos[i], [campo]: valor };
      return { form: { ...s.form, momentos } };
    });
  }
  agregarMomento = (e) => {
    this.setState(s => ({ form: { ...s.form, momentos: [...(s.form.momentos || []), { id: uid(), nombre: "", minutos: "", detalle: "" }] } }));
    notificar("Momento " + ((this.state.form.momentos || []).length + 1) + " agregado al final", lugar(e));
  };
  quitarMomento(i, ancla) {
    const mo = (this.state.form.momentos || [])[i];
    this.setState(s => ({ form: { ...s.form, momentos: s.form.momentos.filter((_, j) => j !== i) } }));
    notificar("Momento " + (mo && mo.nombre ? "«" + mo.nombre + "»" : i + 1) + " quitado", ancla);
  }
  moverMomento(i, d, ancla) {
    const n = (this.state.form.momentos || []).length, j = i + d;
    if (j < 0 || j >= n) { notificar(d < 0 ? "Ya es el primer momento" : "Ya es el último momento", ancla, "info"); return; }
    this.setState(s => {
      const ms = s.form.momentos.slice();
      [ms[i], ms[j]] = [ms[j], ms[i]];
      return { form: { ...s.form, momentos: ms } };
    });
    notificar("Momento movido a la posición " + (j + 1), ancla);
  }
  plantillaMomentos = (e) => {
    this.setState(s => ({ form: { ...s.form, momentos: MOMENTOS_BASE.map(n => ({ id: uid(), nombre: n, minutos: "", detalle: "" })) } }));
    notificar("Se agregaron Proyección, Construcción y Recuerdo", lugar(e));
  };

  /* ----- importar con IA ----- */
  copiarPrompt = (e) => {
    const ancla = lugar(e);
    const f = this.state.form;
    const m = this.state.materias.find(x => x.id === f.materiaId);
    const texto = promptIA(m ? m.nombre : "", m ? nombreCurso(cursoDe(m)) : "", f.titulo);
    const listo = () => { notificar("Instrucción copiada", ancla); this.setState({ iaAviso: "Instrucción copiada. Pégala en tu IA, cambia el tema y trae aquí la respuesta." }); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(texto).then(listo, () => { notificar("No se pudo copiar: cópiala desde el cuadro", ancla, "error"); this.setState({ iaTexto: texto, iaAviso: "No se pudo copiar automáticamente: copia la instrucción desde el cuadro." }); });
    else this.setState({ iaTexto: texto, iaAviso: "Copia la instrucción desde el cuadro." });
  };
  importarIA = (e) => {
    const ancla = lugar(e);
    const r = parsearIA(this.state.iaTexto);
    if (!r.encontrados.length) { notificar("No se reconoció el formato de la respuesta", ancla, "error"); this.setState({ iaAviso: "No se reconoció el formato. Asegúrate de pegar la respuesta completa de la IA (con TÍTULO, OBJETIVO, MOMENTO…)." }); return; }
    notificar("Importado a la clase: " + r.encontrados.length + " partes", ancla);
    // Lo que la IA trajo reemplaza esos campos; lo demás se conserva.
    this.setState(s => {
      const f = { ...s.form };
      if (r.titulo) f.titulo = r.titulo;
      if (r.objetivo) f.objetivo = r.objetivo;
      if (r.keywords) f.keywords = r.keywords;
      if (r.momentos.length) f.momentos = r.momentos.map(m => ({ id: uid(), ...m }));
      if (r.descripcion) f.descripcion = escapar(r.descripcion);
      if (r.contenido) f.contenido = escapar(r.contenido);
      if (r.recordar) f.recordar = r.recordar;
      if (r.recursos) f.archivos = [f.archivos, r.recursos].filter(Boolean).join("\n");
      return { form: f, iaAbierto: false, iaTexto: "", iaAviso: "Importado: " + r.encontrados.join(", ") + ". Revisa y ajusta antes de guardar." };
    }, () => this.cargarEditores());
  };

  /* ----- importar con IA: planeación semanal ----- */
  abrirIA = () => {
    if (this.state.iaAbierto) { this.setState({ iaAbierto: false }); return; }
    const lunes = lunesDe(this.state.form.fecha || todayLocal()) || lunesDe(todayLocal());
    this.setState(st => ({
      iaAbierto: true, iaModo: st.iaModo || "clase", iaSemana: lunes,
      iaDias: [0, 1, 2, 3, 4].map(i => sumarDias(lunes, i)), iaSemanaTexto: "", iaSemanaRes: null
    }));
  };
  moverSemana(d) {
    this.setState(st => ({
      iaSemana: sumarDias(st.iaSemana, 7 * d),
      iaDias: st.iaDias.map(f => sumarDias(f, 7 * d)),  // conserva los mismos días de la semana
      iaSemanaRes: null
    }));
  }
  toggleDiaIA(f) {
    this.setState(st => ({ iaDias: st.iaDias.includes(f) ? st.iaDias.filter(x => x !== f) : [...st.iaDias, f].sort(), iaSemanaRes: null }));
  }
  textoPromptSemana() {
    const f = this.state.form;
    const m = this.state.materias.find(x => x.id === f.materiaId);
    return promptSemanaIA(m ? m.nombre : "", m ? nombreCurso(cursoDe(m)) : "", this.state.iaTema, this.state.iaDias.slice().sort());
  }
  copiarPromptSemana = (e) => {
    const ancla = lugar(e);
    if (!this.state.iaDias.length) { notificar("Elige al menos un día de la semana", ancla, "error"); return; }
    copiarConAviso(this.textoPromptSemana(), ancla, "Instrucción de la semana");
  };
  leerSemanaIA = (e) => {
    const ancla = lugar(e);
    const res = parsearSemanaIA(this.state.iaSemanaTexto, this.state.iaDias.slice().sort());
    if (!res.length) {
      notificar("No se reconoció ninguna clase en la respuesta", ancla, "error");
      this.setState({ iaSemanaRes: null });
      return;
    }
    this.setState({ iaSemanaRes: res });
    notificar(res.length + " clase" + (res.length !== 1 ? "s" : "") + " reconocida" + (res.length !== 1 ? "s" : "") + ": revisa y guarda", ancla);
  };
  guardarSemanaIA = (e) => {
    const ancla = lugar(e);
    const { form, iaSemanaRes } = this.state;
    if (!form.materiaId) { notificar("Elige la asignatura antes de guardar", ancla, "error"); return; }
    const validas = (iaSemanaRes || []).filter(c => c.fecha);
    if (!validas.length) { notificar("Ninguna clase tiene fecha asignada", ancla, "error"); return; }
    const nuevas = validas.map(r => ({
      ...blankForm(), id: uid(), materiaId: form.materiaId, fecha: r.fecha, estado: "Planeada",
      titulo: r.titulo || "Clase del " + fechaCorta(r.fecha),
      objetivo: r.objetivo, keywords: r.keywords,
      momentos: r.momentos.map(m => ({ id: uid(), ...m })),
      descripcion: r.descripcion ? escapar(r.descripcion) : "",
      contenido: r.contenido ? escapar(r.contenido) : "",
      recordar: r.recordar, archivos: r.recursos
    }));
    const actividades = [...this.state.actividades, ...nuevas];
    this.setState({ actividades, actModalOpen: false, iaAbierto: false, iaSemanaTexto: "", iaSemanaRes: null });
    saveList("actividades", actividades);
    const sinFecha = (iaSemanaRes || []).length - validas.length;
    notificar(nuevas.length + " clase" + (nuevas.length !== 1 ? "s" : "") + " de la semana guardada" + (nuevas.length !== 1 ? "s" : "") + (sinFecha ? " · " + sinFecha + " sin fecha no se guardó" : ""), ancla, sinFecha ? "info" : "ok");
  };

  /* ----- editores de texto (descripción y contenido) ----- */
  onEditor(campo, ref) { if (ref.current) this.setField(campo, ref.current.innerHTML); }
  formato(e, ref, campo, comando, valor) {
    e.preventDefault();
    if (ref.current) ref.current.focus();
    try { document.execCommand(comando, false, valor); }
    catch (err) { if (comando === "hiliteColor") document.execCommand("backColor", false, valor); }
    this.onEditor(campo, ref);
  }
  /* ----- recursos por enlace en el contenido (imagen, video, audio, página web) ----- */
  // Nada se sube: solo se aceptan enlaces (URL).
  async insertarRecurso(e, tipo) {
    e.preventDefault();
    const sel = window.getSelection();
    const rango = sel && sel.rangeCount && this.contRef.current && this.contRef.current.contains(sel.anchorNode) ? sel.getRangeAt(0).cloneRange() : null;
    const ancla = lugar(e);
    const textos = {
      imagen: ["Insertar imagen", "Pega el enlace de la imagen (termina en .jpg, .png, .gif… o es un enlace directo a la imagen)."],
      video: ["Insertar video", "YouTube, Vimeo, Google Drive o un archivo .mp4 en internet."],
      audio: ["Insertar audio o podcast", "Spotify, SoundCloud, Apple Podcasts, Google Drive o un archivo .mp3 en internet."],
      web: ["Incrustar página web", "Cualquier página, Google Docs, Presentaciones, Formularios… Algunas páginas no permiten mostrarse dentro de otra; en ese caso se abre con ↗."]
    }[tipo];
    const url = await pedirTexto({
      titulo: textos[0], mensaje: textos[1], placeholder: "https://…", aceptar: "Insertar",
      validar: (v) => v && !esURL(v) ? "Pega un enlace completo que empiece por https://" : ""
    });
    if (!url) return;
    const ed = this.contRef.current;
    if (!ed) return;
    ed.focus();
    if (rango) { sel.removeAllRanges(); sel.addRange(rango); }
    else { const r = document.createRange(); r.selectNodeContents(ed); r.collapse(false); sel.removeAllRanges(); sel.addRange(r); }
    const pieza = tipo === "imagen"
      ? '<img src="' + url.replace(/"/g, "&quot;") + '" alt="" style="display:block;width:100%;height:auto;margin:10px auto;">'
      : htmlMedio(url, tipo);
    // Cada recurso en su propia línea (así queda como su propia diapositiva).
    document.execCommand("insertHTML", false, "<div>" + pieza + "</div><div><br></div>");
    this.onEditor("contenido", this.contRef);
    notificar({ imagen: "Imagen insertada", video: "Video insertado", audio: "Audio insertado", web: "Página web insertada" }[tipo] + " en el contenido", ancla);
  }
  /** Bloquea subir archivos: pegar o arrastrar imágenes desde el computador. */
  alPegar = (e) => {
    const dt = e.clipboardData;
    if (dt && Array.from(dt.items || []).some(it => it.kind === "file")) {
      e.preventDefault();
      avisar("Solo se pueden agregar imágenes y recursos por enlace (URL). Usa los botones Imagen, Video, Audio o Web.", "No se suben archivos");
    }
  };
  alSoltar = (e) => {
    const dt = e.dataTransfer;
    if (!this.arrastreInterno && dt && dt.files && dt.files.length) {
      e.preventDefault();
      avisar("Solo se pueden agregar imágenes y recursos por enlace (URL). Usa los botones Imagen, Video, Audio o Web.", "No se suben archivos");
    }
    this.arrastreInterno = false;
    setTimeout(() => { this.limpiarIncrustados(); this.posSel(); }, 0);
  };
  /** Quita imágenes pegadas como archivo (data:/blob:) que se cuelen al pegar HTML. */
  limpiarIncrustados() {
    const ed = this.contRef.current;
    if (!ed) return;
    const malas = ed.querySelectorAll('img[src^="data:"], img[src^="blob:"]');
    if (!malas.length) return;
    malas.forEach(n => n.remove());
    this.onEditor("contenido", this.contRef);
    avisar("Las imágenes copiadas como archivo no se guardan. Copia el enlace de la imagen y usa el botón Imagen.", "Solo por enlace");
  }

  /* ----- mover y ajustar imágenes o recursos dentro del editor ----- */
  alClicEditor = (e) => {
    const el = e.target.closest && e.target.closest("img, a.dc-media");
    if (el && this.contRef.current && this.contRef.current.contains(el)) { e.preventDefault(); this.elSel = el; this.posSel(); }
    else if (this.elSel) { this.elSel = null; this.setState({ selEd: null }); }
  };
  alTeclaEditor = (e) => {
    if (!this.elSel) return;
    if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); this.accionSel("quitar"); }
    else if (e.key === "Escape") { e.stopPropagation(); this.elSel = null; this.setState({ selEd: null }); }
    else { this.elSel = null; this.setState({ selEd: null }); }
  };
  posSel = () => {
    const el = this.elSel, env = this.envRef.current;
    if (!el || !env || !el.isConnected) { if (this.state.selEd) this.setState({ selEd: null }); this.elSel = null; return; }
    const r = el.getBoundingClientRect(), b = env.getBoundingClientRect();
    this.setState({ selEd: { top: r.top - b.top, left: r.left - b.left, ancho: r.width, alto: r.height, img: el.tagName === "IMG" } });
  };
  accionSel(accion, valor, ancla) {
    const ed = this.contRef.current, el = this.elSel;
    if (!ed || !el || !ed.contains(el)) return;
    const fem = el.tagName === "IMG";
    const que = fem ? "Imagen" : "Recurso";
    const donde = ancla || lugar(el);
    let msg = "";
    if (accion === "alinear") {
      msg = que + (valor === "izq" ? " alineada a la izquierda" : valor === "der" ? " alineada a la derecha" : " centrada");
      el.style.display = "block";
      el.style.float = "";
      el.style.margin = valor === "izq" ? "10px auto 10px 0" : valor === "der" ? "10px 0 10px auto" : "10px auto";
    } else if (accion === "flotar") {
      // Texto alrededor: la imagen se pega a un lado y el texto la rodea.
      el.style.display = "";
      el.style.float = valor;
      el.style.margin = valor === "left" ? "4px 16px 10px 0" : "4px 0 10px 16px";
      if (!el.style.width || el.style.width === "100%") el.style.width = "40%";
      msg = "Texto alrededor: imagen a la " + (valor === "left" ? "izquierda" : "derecha");
    } else if (accion === "tam") {
      el.style.width = valor + "%";
      el.style.height = "auto";
      msg = "Imagen al " + valor + " % del ancho";
    } else if (accion === "mover") {
      msg = que + (valor < 0 ? (fem ? " subida" : " subido") : (fem ? " bajada" : " bajado")) + " una línea";
      // Línea (hijo directo del editor) que contiene el elemento.
      let linea = el;
      while (linea.parentNode && linea.parentNode !== ed) linea = linea.parentNode;
      const sola = linea !== el && textoPlano(linea.innerHTML.replace(/<a\b[\s\S]*?<\/a>/gi, "").replace(/<img[^>]*>/gi, "")) === "" && linea.querySelectorAll("img, a.dc-media").length === 1;
      const vecina = (n, d) => { let x = d < 0 ? n.previousSibling : n.nextSibling; while (x && x.nodeType === 3 && !x.textContent.trim()) x = d < 0 ? x.previousSibling : x.nextSibling; return x; };
      if (sola) {
        const v = vecina(linea, valor);
        if (!v) { notificar(valor < 0 ? "Ya está al inicio del contenido" : "Ya está al final del contenido", donde, "info"); return; }
        ed.insertBefore(linea, valor < 0 ? v : v.nextSibling);
      } else {
        // Está junto a texto: se saca a su propia línea, encima o debajo.
        const caja = document.createElement("div");
        caja.appendChild(el);
        if (linea === el) {
          const v = vecina(caja, valor);
          ed.insertBefore(caja, v ? (valor < 0 ? v : v.nextSibling) : null);
        } else ed.insertBefore(caja, valor < 0 ? linea : linea.nextSibling);
      }
      el.scrollIntoView({ block: "nearest" });
    } else if (accion === "quitar") {
      const padre = el.parentNode;
      el.remove();
      if (padre && padre !== ed && !textoPlano(padre.innerHTML) && !padre.querySelector("img, a.dc-media")) padre.remove();
      this.elSel = null;
      this.setState({ selEd: null });
      msg = que + (fem ? " quitada" : " quitado") + " del contenido";
    }
    this.onEditor("contenido", this.contRef);
    if (this.elSel) requestAnimationFrame(this.posSel);
    if (msg) notificar(msg, donde);
  }
  renderBarraSel() {
    const s = this.state.selEd;
    if (!s || !this.elSel || !this.elSel.isConnected || !this.contRef.current || !this.contRef.current.contains(this.elSel)) return null;
    const B = "height:30px;min-width:30px;padding:0 8px;border:none;background:transparent;color:oklch(95% 0.01 70);font-size:12.5px;font-weight:700;cursor:pointer;border-radius:6px;font-family:inherit;display:inline-flex;align-items:center;gap:4px;";
    const sep = html`<span style="width:1px;height:18px;background:oklch(45% 0.02 55);margin:0 2px;"></span>`;
    const b = (t, acc, val, titulo) => html`<button type="button" style=${B} class="dc-selbtn" title=${titulo || t} onMouseDown=${(e) => { e.preventDefault(); this.accionSel(acc, val, lugar(e)); }}>${t}</button>`;
    const arriba = Math.max(0, s.top - 44);
    return html`
      <div aria-hidden="true" style="position:absolute;top:${s.top - 3}px;left:${s.left - 3}px;width:${s.ancho + 6}px;height:${s.alto + 6}px;border:2.5px solid ${ACENTO};border-radius:10px;pointer-events:none;z-index:4;box-sizing:border-box;"></div>
      <div role="toolbar" aria-label=${s.img ? "Ajustar imagen" : "Mover recurso"} style="position:absolute;top:${arriba}px;left:${Math.max(0, s.left)}px;z-index:5;display:flex;align-items:center;flex-wrap:wrap;gap:1px;padding:4px;background:oklch(26% 0.025 50);border-radius:9px;box-shadow:0 8px 22px oklch(20% 0.02 50 / 0.3);max-width:calc(100% - 8px);">
        ${s.img && html`
          ${b("⇤", "alinear", "izq", "Alinear a la izquierda")}${b("↔", "alinear", "centro", "Centrar")}${b("⇥", "alinear", "der", "Alinear a la derecha")}
          ${b("◧ Texto", "flotar", "left", "Texto alrededor (imagen a la izquierda)")}${b("Texto ◨", "flotar", "right", "Texto alrededor (imagen a la derecha)")}
          ${sep}${b("25%", "tam", 25)}${b("50%", "tam", 50)}${b("75%", "tam", 75)}${b("100%", "tam", 100)}${sep}`}
        ${b("↑ Subir", "mover", -1, "Subir una línea")}${b("↓ Bajar", "mover", 1, "Bajar una línea")}${sep}
        ${b("Quitar", "quitar", null, "Quitar del contenido")}
      </div>`;
  }

  /** Editor del contenido (formulario y edición en la clase). */
  editorContenido(clase, estilo, vacio) {
    const sepa = html`<span style="width:1px;height:20px;background:${BORDE};"></span>`;
    const btn = (tipo, icono, texto, titulo) => html`<button type="button" onMouseDown=${(e) => this.insertarRecurso(e, tipo)} title=${titulo} style=${BTN_HERR}>${icono} ${texto}</button>`;
    return html`
      ${this.barraFormato(this.contRef, "contenido", html`
        ${sepa}
        ${btn("imagen", I.imagen, "Imagen", "Insertar imagen desde un enlace")}
        ${btn("video", I.video, "Video", "Insertar video (YouTube, Vimeo, Drive, .mp4)")}
        ${btn("audio", I.audio, "Audio", "Insertar audio o podcast (Spotify, SoundCloud, Apple Podcasts, .mp3)")}
        ${btn("web", I.web, "Web", "Incrustar una página web")}`)}
      <div ref=${this.envRef} style="position:relative;">
        <div ref=${this.contRef} class=${clase} contenteditable="true" style=${estilo}
          onInput=${() => { this.onEditor("contenido", this.contRef); this.limpiarIncrustados(); if (this.elSel) this.posSel(); }}
          onClick=${this.alClicEditor} onKeyDown=${this.alTeclaEditor} onScroll=${this.posSel}
          onPaste=${this.alPegar} onDrop=${this.alSoltar}
          onDragStart=${() => { this.arrastreInterno = true; }} onDragEnd=${() => { this.arrastreInterno = false; setTimeout(this.posSel, 0); }}></div>
        ${vacio && html`<span style="position:absolute;top:10px;left:12px;color:${TINTA3};font-size:14px;pointer-events:none;">Conceptos, citas, ejemplos, imágenes, videos que proyectarás…</span>`}
        ${this.renderBarraSel()}
      </div>
      <div style="font-size:11.5px;color:${TINTA3};margin-top:5px;">Toca una imagen o recurso para moverlo, alinearlo o cambiar su tamaño. También puedes arrastrar las imágenes.</div>`;
  }

  /** Clic en una imagen de la presentación: se abre ampliada. */
  clicImagen = (e) => {
    const img = e.target && e.target.tagName === "IMG" && !e.target.closest(".md-caja") ? e.target : null;
    if (img) this.setState({ visor: { src: img.getAttribute("src"), alt: img.getAttribute("alt") || "" } });
  };

  /* ----- presentación ----- */
  abrirPresentacion(id) { this.setState({ viewingId: id, verRecordar: false, qr: null, momento: 0, vistos: {} }); }
  /** Un recurso ya abierto deja de "latir". */
  marcarVisto(url) { this.setState(s => s.vistos && s.vistos[url] ? null : { vistos: { ...(s.vistos || {}), [url]: true } }); }
  /** Desde el listado: abre la clase directamente en modo edición. */
  editarDesdeLista(id) {
    this.setState({ menu: null });
    this.abrirPresentacion(id);
    this.editarAqui(id);
  }
  /** Destacar: la clase sube al inicio de su asignatura y se marca con una estrella. */
  destacar(id, ancla) {
    const a = this.state.actividades.find(x => x.id === id);
    const actividades = this.state.actividades.map(x => x.id === id ? { ...x, destacada: !x.destacada } : x);
    this.setState({ actividades, menu: null });
    saveList("actividades", actividades);
    notificar(a && a.destacada ? "Se quitó el destacado" : "Clase destacada: ahora va primero", ancla);
  }
  /** Interconexión: la clase va a la Planilla de Notas como actividad por calificar (título + actividad a realizar). */
  async enviarActividad(a, ancla) {
    this.setState({ menu: null });
    const m = this.state.materias.find(x => x.id === a.materiaId);
    const v = await formulario({
      titulo: "Enviar a Planilla como actividad", icono: "📘",
      mensaje: "Llega a la bandeja de la Planilla de Notas. Allí eliges en qué planilla y rejilla queda la columna.",
      campos: [
        { id: "titulo", label: "Título de la actividad", valor: a.titulo || "" },
        { id: "actividad", label: "Actividad a realizar", tipo: "area", valor: actividadDeClase(a), placeholder: "Qué deben entregar o hacer los estudiantes",
          ayuda: "En la planilla queda como descripción de la columna (sale en el reporte a padres)." }
      ],
      validar: (x) => x.titulo.trim() ? "" : "Escribe el título de la actividad.",
      aceptar: "Enviar"
    });
    if (!v) return;
    enviarA({
      de: "clases", para: "notas", tipo: "actividad", ancla,
      datos: { titulo: v.titulo.trim(), actividad: v.actividad.trim(), fecha: a.fecha || "", materia: m ? m.nombre : "", curso: m && cursoDe(m) !== SIN_CURSO ? cursoDe(m) : "" }
    });
  }
  irMomento(delta) {
    const a = this.state.actividades.find(x => x.id === this.state.viewingId);
    const n = a && a.momentos ? a.momentos.length : 0;
    if (!n) return;
    this.setState(st => ({ momento: Math.max(0, Math.min(n - 1, (st.momento || 0) + delta)) }));
  }
  cerrarPresentacion = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    this.terminarProy(); // cerrar la clase = terminar la proyección (se borra el enlace)
    this.setState({ viewingId: null, qr: null, editando: false });
  };
  pantallaCompleta = () => {
    const el = this.presRef.current;
    if (!el) return;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
  };
  mostrarQR(url) {
    const href = hrefSeguro(url);
    this.setState({ qr: { url: href, nombre: nombreEnlace(url), img: null, error: false } });
    qrDataURL(href).then(img => {
      this.setState(s => s.qr && s.qr.url === href ? { qr: { ...s.qr, img } } : null);
    }).catch(() => this.setState(s => s.qr ? { qr: { ...s.qr, error: true } } : null));
  }
  copiar(texto, ancla) { copiarConAviso(texto, ancla); }

  /* ----- render ----- */
  render(_, s) {
    const hoy = todayLocal();
    const v = (el) => this.context.ver("clases", el);

    const cursosOrden = [];
    s.materias.forEach(m => { const c = cursoDe(m); if (cursosOrden.indexOf(c) === -1) cursosOrden.push(c); });

    const materiasDeVista = s.view === "hoy" ? s.materias
      : s.materias.filter(m => cursoDe(m) === s.view && (!s.materiaFiltro || m.id === s.materiaFiltro));
    const idsVista = new Set(materiasDeVista.map(m => m.id));
    // Bimestre que se ve (en curso por defecto); "Hoy" siempre muestra las de hoy.
    const periodo = this.periodoVista(hoy);
    const delPeriodo = (a) => !periodo || enPeriodo(a, periodo);
    const baseActs = s.view === "hoy"
      ? s.actividades.filter(a => a.fecha === hoy)
      : s.actividades.filter(a => idsVista.has(a.materiaId) && delPeriodo(a));
    // Para el panel derecho: todo el curso (o todo el bimestre, si es "Hoy").
    const actsContexto = s.view === "hoy" ? s.actividades.filter(delPeriodo) : baseActs;

    const planeadas = baseActs.filter(a => a.estado === "Planeada").length;
    const realizadas = baseActs.filter(a => a.estado === "Realizada").length;
    const materiasEnVista = s.view === "hoy" ? s.materias.filter(m => baseActs.some(a => a.materiaId === m.id)) : materiasDeVista;

    const grupos = materiasEnVista.map(m => {
      const todas = baseActs.filter(a => a.materiaId === m.id).sort((a, b) => {
        if (!!a.destacada !== !!b.destacada) return a.destacada ? -1 : 1;
        if (a.estado !== b.estado) return a.estado === "Planeada" ? -1 : 1;
        return a.estado === "Planeada" ? (a.fecha || "").localeCompare(b.fecha || "") : (b.fecha || "").localeCompare(a.fecha || "");
      });
      const visibles = s.showRealizadas ? todas : todas.filter(a => a.estado !== "Realizada");
      return { m, visibles, total: todas.length, pendientes: todas.filter(a => a.estado === "Planeada").length };
    });

    const materiaSel = s.materiaFiltro ? s.materias.find(m => m.id === s.materiaFiltro) : null;
    const tituloVista = s.view === "hoy" ? "Clases de hoy" : nombreCurso(s.view);
    const colorVista = s.view === "hoy" ? ACENTO : this.colorCurso(s.view);
    const verBarra = v("barra");
    const viendo = s.viewingId ? s.actividades.find(a => a.id === s.viewingId) : null;

    return html`
<div class="dc-raiz" style="min-height:var(--alto-vista,100vh);background:${FONDO};display:flex;flex-direction:column;">

  ${v("encabezado") && html`
  <${ModuleHeader} tema=${TEMA} titulo="Diseño de Clase" compacto>
    <button onClick=${() => this.setState(st => ({ showRealizadas: !st.showRealizadas }))} style="align-self:flex-end;margin-bottom:-14px;display:flex;align-items:center;padding:4px 9px;border-radius:7px 7px 0 0;border:1px dashed ${s.showRealizadas ? "oklch(55% 0.08 145)" : "oklch(50% 0.02 60 / 0.4)"};border-bottom:none;background:${s.showRealizadas ? "oklch(35% 0.06 145 / 0.35)" : "transparent"};color:${s.showRealizadas ? "oklch(85% 0.05 145)" : "oklch(75% 0.015 60)"};font-size:11px;font-weight:600;white-space:nowrap;cursor:pointer;flex-shrink:0;font-family:inherit;">${s.showRealizadas ? "Ocultar realizadas" : "Ver realizadas"}</button>
  <//>`}

  <div class="dc-cuerpo">
    ${verBarra && s.barraAbierta && html`
      <div class="dc-velo" onClick=${() => this.setState({ barraAbierta: false })}></div>
      ${this.renderBarra(cursosOrden, hoy)}`}

    <main style="flex:1;min-width:0;padding:20px clamp(16px,3.5vw,36px) 110px;box-sizing:border-box;">
      <div style="max-width:1180px;margin:0 auto;">
      ${!s.loaded ? html`<${Cargando} color="oklch(55% 0.02 55)"/>`
      : s.materias.length === 0 ? html`
        <div style="text-align:center;padding:60px 20px;">
          <div style="display:inline-block;font-family:'Fraunces',serif;font-style:italic;font-size:15px;color:oklch(55% 0.02 55);border:1.5px dashed ${BORDE};border-radius:10px;padding:18px 26px;">Crea tu primera asignatura para comenzar a diseñar clases.</div>
          <div style="margin-top:16px;">
            <button onClick=${() => this.abrirMateriaModal()} style="padding:11px 22px;border-radius:8px;border:none;background:${ACENTO};color:oklch(97% 0.01 70);font-size:14px;font-weight:700;cursor:pointer;">+ Crear asignatura</button>
          </div>
        </div>`
      : html`
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:18px;flex-wrap:wrap;">
          ${verBarra ? html`
            <button onClick=${() => this.setState(st => ({ barraAbierta: !st.barraAbierta }))} aria-label="Mostrar cursos" title="Cursos y asignaturas" style="display:flex;align-items:center;gap:7px;padding:8px 12px;border-radius:9px;border:1.5px solid ${BORDE};background:${PAPEL};color:${TINTA};font-size:13px;font-weight:700;cursor:pointer;font-family:inherit;">${I.menu}<span>Cursos</span></button>`
          : html`
            <select value=${s.view} onChange=${(e) => this.elegir(e.target.value)} style="${INPUT}width:auto;padding:8px 10px;">
              <option value="hoy">Hoy</option>
              ${cursosOrden.map(c => html`<option key=${c} value=${c}>${nombreCurso(c)}</option>`)}
            </select>`}
          <div style="flex:1;min-width:180px;display:flex;align-items:center;gap:10px;">
            <span style="width:12px;height:30px;border-radius:4px;background:${colorVista};flex:none;"></span>
            <div style="min-width:0;">
              <div style="font-family:'Fraunces',serif;font-size:clamp(20px,3vw,25px);font-weight:600;color:${TINTA};line-height:1.15;">${tituloVista}</div>
              <div style="font-size:12.5px;color:${TINTA2};margin-top:2px;">
                ${materiaSel ? html`Asignatura: <b>${materiaSel.nombre}</b> · <a onClick=${() => this.setState({ materiaFiltro: null })} style="color:${ACENTO};font-weight:700;cursor:pointer;" class="h-u">ver todo el curso</a>`
                : s.view === "hoy" ? fechaLarga(hoy) : materiasDeVista.length + " asignatura" + (materiasDeVista.length !== 1 ? "s" : "")}
              </div>
            </div>
          </div>
          ${(s.periodos.length > 0 || !verBarra) && this.renderSelectorPeriodo(periodo, hoy)}
        </div>
        ${periodo && estadoPeriodo(periodo, hoy) !== "actual" && s.view !== "hoy" && html`
          <div role="status" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:-6px 0 16px;padding:10px 14px;border-radius:11px;background:color-mix(in oklab, ${periodo.color} 12%, ${PAPEL});border:1px solid color-mix(in oklab, ${periodo.color} 35%, ${BORDE});font-size:13px;color:${TINTA};">
            <span style="width:10px;height:10px;border-radius:50%;background:${periodo.color};flex:none;"></span>
            <span style="flex:1;min-width:200px;">${estadoPeriodo(periodo, hoy) === "terminado"
              ? html`<b>${periodo.nombre}</b> terminó el ${fechaCorta(periodo.fin)} y quedó guardado. Aquí están sus clases para consultar.`
              : html`<b>${periodo.nombre}</b> aún no empieza (${fechaCorta(periodo.inicio)}). Puedes ir diseñando sus clases.`}</span>
            <button onClick=${(e) => this.elegirPeriodo(null, lugar(e))} style="padding:6px 11px;border-radius:8px;border:1px solid ${BORDE};background:${PAPEL};color:${ACENTO};font-size:12.5px;font-weight:700;cursor:pointer;font-family:inherit;">Ir al bimestre en curso</button>
          </div>`}

        <div class="dc-grid">
          <div style="min-width:0;">
            ${v("resumen") && html`
            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:18px;">
              ${[[planeadas, "planeadas", AMBAR], [realizadas, "realizadas", VERDE], [baseActs.length, "total", TINTA]].map(([n, l, c]) => html`
                <div style="background:oklch(92% 0.014 65);border-radius:10px;padding:12px 14px;">
                  <div style="font-family:'IBM Plex Mono',monospace;font-size:22px;font-weight:500;color:${c};line-height:1;">${n}</div>
                  <div style="font-size:11px;color:${TINTA2};margin-top:5px;font-weight:600;">${l}</div>
                </div>`)}
            </div>`}

            ${baseActs.length === 0 && html`
              <div style="text-align:center;padding:52px 20px;">
                <span style="display:inline-block;font-family:'Fraunces',serif;font-style:italic;font-size:14px;color:oklch(55% 0.02 55);border:1.5px dashed ${BORDE};border-radius:8px;padding:12px 22px;">${s.view === "hoy" ? "No hay clases para hoy" : "Aún no hay clases diseñadas aquí"}</span>
                <div style="margin-top:14px;"><button onClick=${this.openActividadModal} style="padding:10px 18px;border-radius:8px;border:1.5px solid ${ACENTO};background:transparent;color:${ACENTO};font-size:13.5px;font-weight:700;cursor:pointer;">+ Diseñar una clase</button></div>
              </div>`}

            ${grupos.filter(g => g.total > 0 || s.view !== "hoy").map(g => this.renderGrupo(g))}
          </div>

          ${v("panel") && this.renderPanel(actsContexto, hoy)}
        </div>
      `}
      </div>
    </main>
  </div>

  ${v("boton") && html`<button onClick=${this.openActividadModal} title="Nueva clase" aria-label="Nueva clase" class="h-bg" style="position:fixed;bottom:calc(22px + ${RC_PIE_ALTO});right:22px;width:56px;height:56px;border-radius:50%;background:${ACENTO};--hbg:oklch(33% 0.08 35);color:oklch(97% 0.01 70);font-size:28px;border:none;cursor:pointer;box-shadow:0 6px 18px oklch(30% 0.1 35 / 0.4);display:flex;align-items:center;justify-content:center;font-family:'Fraunces',serif;z-index:50;">+</button>`}

  ${s.actModalOpen && !viendo && this.renderActividadModal()}
  ${s.materiaModal && this.renderMateriaModal()}
  ${s.cursoModal && this.renderCursoModal()}
  ${s.periodoModal && this.renderPeriodoModal()}
  ${viendo && this.renderPresentacion(viendo)}
</div>`;
  }

  /* ----- selector de bimestre (junto al título del listado) ----- */
  renderSelectorPeriodo(periodo, hoy) {
    const s = this.state;
    if (!s.periodos.length) return html`
      <button onClick=${() => this.abrirPeriodoModal()} title="Crea tus periodos académicos con fecha de inicio y cierre"
        style="display:flex;align-items:center;gap:7px;padding:9px 14px;border-radius:10px;border:1.5px dashed oklch(78% 0.03 60);background:transparent;color:${ACENTO};font-size:13px;font-weight:700;cursor:pointer;font-family:inherit;">${I.calendario} + Crear bimestre</button>`;
    const abierto = s.menu === "per";
    const est = periodo ? estadoPeriodo(periodo, hoy) : null;
    const orden = this.periodosOrden();
    const grupos = [["actual", "En curso"], ["proximo", "Próximos"], ["terminado", "Terminados · guardados"]]
      .map(([e, t]) => [t, orden.filter(p => estadoPeriodo(p, hoy) === e)]).filter(g => g[1].length);
    const item = (p) => {
      const on = periodo && periodo.id === p.id;
      return html`<button key=${p.id} role="menuitemradio" aria-checked=${!!on} onClick=${(e) => this.elegirPeriodo(estadoPeriodo(p, hoy) === "actual" ? null : p.id, lugar(e))}>
        <span style="width:10px;height:10px;border-radius:50%;background:${p.color};flex:none;"></span>
        <span style="flex:1;min-width:0;"><span style="display:block;">${p.nombre}</span><span style="display:block;font-size:11.5px;font-weight:500;color:${TINTA3};">${rangoCorto(p)}</span></span>
        ${on && I.check}
      </button>`;
    };
    return html`
      <div style="position:relative;flex:none;">
        <button onClick=${() => this.setState(st => ({ menu: st.menu === "per" ? null : "per" }))} aria-haspopup="menu" aria-expanded=${abierto} title="Cambiar de bimestre"
          style="display:flex;align-items:center;gap:10px;padding:7px 12px 7px 10px;border-radius:11px;border:1.5px solid ${periodo ? "color-mix(in oklab, " + periodo.color + " 45%, " + BORDE + ")" : BORDE};background:${periodo ? "color-mix(in oklab, " + periodo.color + " 9%, " + PAPEL + ")" : PAPEL};cursor:pointer;font-family:inherit;text-align:left;max-width:300px;">
          <span style="width:12px;height:12px;border-radius:50%;flex:none;background:${periodo ? periodo.color : "conic-gradient(" + orden.map(p => p.color).join(",") + ")"};${est === "actual" ? "box-shadow:0 0 0 3px color-mix(in oklab, " + periodo.color + " 25%, transparent);" : ""}"></span>
          <span style="min-width:0;">
            <span style="display:flex;align-items:center;gap:6px;font-size:13.5px;font-weight:800;color:${TINTA};white-space:nowrap;">
              ${periodo ? periodo.nombre : "Todas las fechas"}
              ${est && html`<span style="font-size:10px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;padding:2px 6px;border-radius:5px;background:${est === "actual" ? "oklch(93% 0.05 145)" : est === "terminado" ? "oklch(93% 0.01 65)" : "oklch(94% 0.05 80)"};color:${est === "actual" ? VERDE : est === "terminado" ? TINTA2 : AMBAR};">${ESTADO_P[est]}</span>`}
            </span>
            <span style="display:block;font-size:11.5px;color:${TINTA2};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${periodo ? avancePeriodo(periodo, hoy) : "Sin filtrar por bimestre"}</span>
          </span>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" style="flex:none;color:${TINTA3};"><path d="M6 9l6 6 6-6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>
        ${abierto && html`
          <div style="position:fixed;inset:0;z-index:90;" onClick=${() => this.setState({ menu: null })}></div>
          <div class="dc-menu" role="menu" style="min-width:260px;max-height:70vh;overflow-y:auto;" ref=${ajustarMenu}>
            ${grupos.map(([t, ps]) => html`
              <div style="font-size:10.5px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:${TINTA3};padding:8px 10px 3px;">${t}</div>
              ${ps.map(item)}`)}
            <div style="height:1px;background:${BORDE};margin:5px 4px;"></div>
            <button role="menuitemradio" aria-checked=${!periodo} onClick=${(e) => this.elegirPeriodo("todas", lugar(e))}>${I.calendario} <span style="flex:1;">Todas las fechas</span>${!periodo && I.check}</button>
            ${periodo && html`<button onClick=${() => this.abrirPeriodoModal(periodo)}>${I.lapiz} Editar «${periodo.nombre}»</button>`}
            <button onClick=${() => this.abrirPeriodoModal()} style="color:${ACENTO};">+ Nuevo bimestre</button>
          </div>`}
      </div>`;
  }

  /* ----- modal de bimestre ----- */
  renderPeriodoModal() {
    const pm = this.state.periodoModal;
    const cerrar = () => this.setState({ periodoModal: null });
    const valido = pm.inicio && pm.fin && pm.fin >= pm.inicio;
    const dias = valido ? diasEntre(pm.inicio, pm.fin) + 1 : 0;
    const n = valido ? this.state.actividades.filter(a => enPeriodo(a, pm)).length : 0;
    const FECHA = INPUT + "font-family:'IBM Plex Mono',monospace;font-size:13px;";
    return html`
    <div onClick=${enFondo(cerrar)} style="position:fixed;inset:0;background:oklch(20% 0.02 50 / 0.5);z-index:300;display:flex;align-items:center;justify-content:center;padding:18px;">
      <div role="dialog" aria-label=${pm.editId ? "Editar bimestre" : "Nuevo bimestre"} style="background:${PAPEL};width:100%;max-width:460px;max-height:92vh;overflow-y:auto;border-radius:14px;padding:24px;box-sizing:border-box;border-top:4px solid ${pm.color};">
        <div style="font-family:'Fraunces',serif;font-size:17px;font-weight:600;margin-bottom:4px;color:${TINTA};">${pm.editId ? "Editar bimestre" : "Nuevo bimestre"}</div>
        <div style="font-size:12.5px;color:${TINTA2};margin-bottom:16px;line-height:1.45;">Vale para todos tus cursos. Cada clase queda en el bimestre de su fecha y, cuando llega el cierre, queda guardado solo.</div>
        <div style="margin-bottom:12px;">
          <label style=${LABEL}>Nombre</label>
          <input type="text" value=${pm.nombre} onInput=${(e) => this.setPeriodo("nombre", e.target.value)} placeholder="Bimestre 1" style=${INPUT}/>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:6px;">
          <div><label style=${LABEL}>Inicio</label><input type="date" value=${pm.inicio} onInput=${(e) => this.setPeriodo("inicio", e.target.value)} style=${FECHA}/></div>
          <div><label style=${LABEL}>Cierre</label><input type="date" value=${pm.fin} min=${pm.inicio} onInput=${(e) => this.setPeriodo("fin", e.target.value)} style=${FECHA}/></div>
        </div>
        <div style="font-size:12px;color:${valido ? TINTA3 : "oklch(50% 0.17 25)"};margin-bottom:16px;">
          ${valido ? dias + " días · unas " + Math.ceil(dias / 7) + " semanas" + (n ? " · " + n + " clase" + (n !== 1 ? "s" : "") + " ya diseñada" + (n !== 1 ? "s" : "") + " en esas fechas" : "") : "El cierre debe ser después del inicio."}
        </div>
        <div style="margin-bottom:16px;">
          <label style="${LABEL}margin-bottom:8px;">Color del bimestre</label>
          <${SelectorColor} valor=${pm.color} onCambio=${(c) => this.setPeriodo("color", c)} colores=${COLORES_PERIODO}/>
        </div>
        <div style="margin-bottom:18px;">
          <label style=${LABEL}>Notas <span style=${NOTA}>· opcional</span></label>
          <textarea value=${pm.notas} onInput=${(e) => this.setPeriodo("notas", e.target.value)} placeholder="Semana de evaluaciones, entrega de notas, eventos…" style="${INPUT}min-height:64px;resize:vertical;"></textarea>
        </div>
        <div style="display:flex;gap:10px;">
          <button onClick=${cerrar} style=${BTN_CANCELAR}>Cancelar</button>
          <button onClick=${this.guardarPeriodo} style=${BTN_OK}>${pm.editId ? "Guardar cambios" : "Crear bimestre"}</button>
        </div>
      </div>
    </div>`;
  }

  /* ----- bimestres en la barra lateral ----- */
  renderBarraPeriodos(hoy, menuDe, puntos) {
    const s = this.state;
    const actual = this.periodoVista(hoy);
    const orden = this.periodosOrden();
    const vigentes = orden.filter(p => estadoPeriodo(p, hoy) !== "terminado");
    const terminados = orden.filter(p => estadoPeriodo(p, hoy) === "terminado").reverse();
    const fila = (p) => {
      const est = estadoPeriodo(p, hoy);
      const clave = "b:" + p.id;
      const n = s.actividades.filter(a => enPeriodo(a, p)).length;
      const sel = actual && actual.id === p.id;   // solo el que se está viendo queda marcado
      return html`
        <div key=${p.id} class=${"dc-item" + (sel ? " on" : "")} aria-current=${sel ? "true" : null}
          style="position:relative;padding:6px 6px 6px 9px;${sel ? "box-shadow:inset 3px 0 0 " + p.color + ";background:color-mix(in oklab, " + p.color + " 13%, " + PAPEL + ");" : ""}"
          onClick=${(e) => this.elegirPeriodo(est === "actual" ? null : p.id, lugar(e))}>
          <span style="width:10px;height:10px;border-radius:50%;background:${p.color};flex:none;${sel ? "box-shadow:0 0 0 3px color-mix(in oklab, " + p.color + " 28%, transparent);" : "opacity:.75;"}"></span>
          <span style="flex:1;min-width:0;">
            <span style="display:block;font-size:13.5px;font-weight:${sel ? 800 : 600};color:${sel ? TINTA : TINTA2};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${p.nombre}${sel ? html` <span style="font-size:10px;font-weight:800;color:${ACENTO};letter-spacing:.05em;">· VIENDO</span>` : ""}</span>
            <span style="display:block;font-size:11px;color:${TINTA3};white-space:nowrap;">${est === "actual" ? "En curso · " : est === "proximo" ? "Próximo · " : ""}${rangoCorto(p)}${n ? " · " + n : ""}</span>
          </span>
          ${puntos(clave)}
          ${menuDe(clave, html`
            <button onClick=${() => this.abrirPeriodoModal(p)}>${I.lapiz} Editar fechas, nombre y color</button>
            <button class="peligro" onClick=${(e) => this.eliminarPeriodo(p.id, lugar(e))}>${I.basura} Eliminar bimestre</button>`)}
        </div>`;
    };
    return html`
      <div style="height:1px;background:${BORDE};margin:10px 4px;"></div>
      <div style="display:flex;align-items:center;justify-content:space-between;margin:0 4px 6px;">
        <div style="${SECCION}display:flex;align-items:center;gap:6px;">${I.calendario} Bimestres</div>
        <button onClick=${() => this.abrirPeriodoModal()} title="Nuevo bimestre" style="border:none;background:transparent;color:${ACENTO};font-size:12.5px;font-weight:800;cursor:pointer;font-family:inherit;padding:4px 6px;border-radius:6px;">+ Bimestre</button>
      </div>
      ${!orden.length && html`
        <button onClick=${() => this.abrirPeriodoModal()} title="Crea tus periodos académicos con fecha de inicio y cierre"
          style="width:100%;display:flex;align-items:center;justify-content:center;gap:7px;margin:2px 0 6px;padding:9px 12px;border-radius:9px;border:1.5px dashed oklch(78% 0.03 60);background:transparent;color:${ACENTO};font-size:13px;font-weight:700;cursor:pointer;font-family:inherit;">${I.calendario} + Crear bimestre</button>
        <div style="font-size:12px;color:${TINTA3};line-height:1.45;margin:0 6px 4px;">Crea tus periodos con inicio y cierre. Las clases se ordenan solas por fecha y al terminar quedan guardadas.</div>`}
      ${vigentes.map(fila)}
      ${terminados.length > 0 && html`
        <button onClick=${() => this.setState(st => ({ verTerminados: !st.verTerminados }))} aria-expanded=${s.verTerminados}
          style="width:100%;display:flex;align-items:center;gap:6px;padding:6px 9px;border:none;background:transparent;color:${TINTA2};font-size:12px;font-weight:700;cursor:pointer;font-family:inherit;border-radius:8px;">
          <span style="display:inline-block;transition:transform .15s;transform:rotate(${s.verTerminados ? 90 : 0}deg);">▸</span> Terminados · guardados (${terminados.length})
        </button>
        ${s.verTerminados && terminados.map(fila)}`}
      ${orden.length > 0 && html`
        <div class=${"dc-item" + (s.periodoSel === "todas" ? " on" : "")} onClick=${(e) => this.elegirPeriodo("todas", lugar(e))} style="padding:6px 9px;">
          <span style="color:${TINTA3};display:flex;">${I.calendario}</span>
          <span style="flex:1;font-size:13px;font-weight:600;color:${TINTA2};">Todas las fechas</span>
        </div>`}`;
  }

  /* ----- barra lateral ----- */
  renderBarra(cursosOrden, hoy) {
    const s = this.state;
    const nHoy = s.actividades.filter(a => a.fecha === hoy && a.estado === "Planeada").length;
    const periodoB = this.periodoVista(hoy);
    const menuDe = (clave, items) => s.menu === clave && html`
      <div style="position:fixed;inset:0;z-index:90;" onClick=${(e) => { e.stopPropagation(); this.setState({ menu: null }); }}></div>
      <div class="dc-menu" onClick=${(e) => e.stopPropagation()} ref=${ajustarMenu}>${items}</div>`;
    const puntos = (clave) => html`
      <button class="dc-puntos" aria-label="Opciones" title="Opciones" onClick=${(e) => { e.stopPropagation(); this.setState(st => ({ menu: st.menu === clave ? null : clave })); }}>${I.puntos}</button>`;

    return html`
    <aside class="dc-barra" aria-label="Cursos y asignaturas">
      <div style="display:flex;align-items:center;justify-content:space-between;margin:0 4px 10px;">
        <div style="${SECCION}">Tus cursos</div>
        <button onClick=${() => this.setState({ barraAbierta: false })} class="dc-puntos" aria-label="Esconder barra" title="Esconder">${I.cerrar}</button>
      </div>

      <div class=${"dc-item" + (s.view === "hoy" ? " on" : "")} onClick=${() => this.elegir("hoy")}>
        <span style="width:22px;height:22px;border-radius:6px;background:${ACENTO};color:oklch(97% 0.01 70);font-size:11px;font-weight:800;display:flex;align-items:center;justify-content:center;flex:none;">${new Date().getDate()}</span>
        <span style="flex:1;font-weight:700;font-size:14px;">Hoy</span>
        ${nHoy > 0 && html`<span style="font-family:'IBM Plex Mono',monospace;font-size:11px;color:${AMBAR};">${nHoy}</span>`}
      </div>

      ${this.renderBarraPeriodos(hoy, menuDe, puntos)}

      <div style="height:1px;background:${BORDE};margin:10px 4px;"></div>
      ${periodoB && html`<div style="font-size:11px;color:${TINTA3};margin:0 6px 6px;display:flex;align-items:center;gap:5px;"><span style="width:7px;height:7px;border-radius:50%;background:${periodoB.color};"></span>Pendientes de ${periodoB.nombre}</div>`}

      ${cursosOrden.map(c => {
        const color = this.colorCurso(c);
        const mats = s.materias.filter(m => cursoDe(m) === c);
        const ids = new Set(mats.map(m => m.id));
        // Cuenta solo las clases del bimestre que se está viendo.
        const pend = s.actividades.filter(a => ids.has(a.materiaId) && a.estado === "Planeada" && (!periodoB || enPeriodo(a, periodoB))).length;
        const cfg = this.cfgCurso(c);
        const claveC = "c:" + c;
        return html`
        <div key=${c} style="margin-bottom:8px;">
          <div class=${"dc-item" + (s.view === c && !s.materiaFiltro ? " on" : "")} onClick=${() => this.elegir(c)} style="position:relative;">
            <span style="width:14px;height:14px;border-radius:4px;background:${color};flex:none;"></span>
            <span style="flex:1;min-width:0;font-weight:700;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${nombreCurso(c)}</span>
            ${cfg && cfg.notas && html`<span title="Tiene notas" style="color:${TINTA3};display:flex;">${I.nota}</span>`}
            ${pend > 0 && html`<span style="font-family:'IBM Plex Mono',monospace;font-size:11px;color:${AMBAR};">${pend}</span>`}
            ${puntos(claveC)}
            ${menuDe(claveC, html`
              <button onClick=${() => this.abrirCursoModal(c, "nombre")}>${I.lapiz} Cambiar nombre</button>
              <button onClick=${() => this.abrirCursoModal(c, "color")}>${I.color} Cambiar color</button>
              <button onClick=${() => this.abrirCursoModal(c, "notas")}>${I.nota} Notas del curso</button>
              <button class="peligro" onClick=${(e) => this.eliminarCurso(c, lugar(e))}>${I.basura} Eliminar curso</button>`)}
          </div>
          ${mats.map(m => {
            const claveM = "m:" + m.id;
            return html`
            <div key=${m.id} class=${"dc-item" + (s.materiaFiltro === m.id ? " on" : "")} onClick=${() => this.elegir(c, m.id)} style="position:relative;padding:6px 9px 6px 30px;">
              <span style="width:9px;height:9px;border-radius:50%;background:${m.color};flex:none;"></span>
              <span style="flex:1;min-width:0;font-size:13.5px;color:${TINTA2};font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${m.nombre}</span>
              ${puntos(claveM)}
              ${menuDe(claveM, html`
                <button onClick=${() => this.abrirMateriaModal(m)}>${I.lapiz} Editar asignatura</button>
                <button onClick=${() => this.abrirMateriaModal(m)}>${I.color} Cambiar color</button>
                <button class="peligro" onClick=${(e) => this.eliminarMateria(m.id, lugar(e))}>${I.basura} Eliminar asignatura</button>`)}
            </div>`;
          })}
        </div>`;
      })}

      <button onClick=${() => this.abrirMateriaModal()} style="width:100%;margin-top:8px;padding:10px;border-radius:9px;border:1.5px dashed oklch(80% 0.02 60);background:transparent;color:${ACENTO};font-size:13.5px;font-weight:700;cursor:pointer;font-family:inherit;">+ Asignatura</button>
    </aside>`;
  }

  /* ----- lista de clases ----- */
  renderGrupo({ m, visibles, total, pendientes }) {
    const s = this.state;
    return html`
    <section key=${m.id} style="margin-bottom:22px;">
      <div style="display:flex;align-items:center;gap:10px;margin:0 2px 10px;">
        <span style="width:10px;height:10px;border-radius:50%;background:${m.color};flex:none;"></span>
        <div style="flex:1;min-width:0;font-size:12.5px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:${TINTA2};">${s.view === "hoy" ? nombreMateria(m) : m.nombre}</div>
        <span style="font-family:'IBM Plex Mono',monospace;font-size:11px;padding:2px 9px;border-radius:4px;color:${pendientes === 0 ? VERDE : "oklch(45% 0.1 70)"};border:1px ${pendientes === 0 ? "solid" : "dashed"} ${pendientes === 0 ? VERDE : "oklch(45% 0.1 70)"};background:${pendientes === 0 ? "oklch(94% 0.03 145)" : "transparent"};white-space:nowrap;">${total === 0 ? "sin clases" : pendientes === 0 ? "✓ al día" : pendientes + " pendiente" + (pendientes !== 1 ? "s" : "")}</span>
      </div>
      ${visibles.length === 0 && total > 0 && html`<div style="padding:10px 4px 4px;font-size:13px;color:${VERDE};font-style:italic;font-family:'Fraunces',serif;">Todo realizado</div>`}
      <div style="display:flex;flex-direction:column;gap:10px;">
        ${visibles.map(a => this.renderTarjeta(a, m))}
      </div>
    </section>`;
  }

  renderTarjeta(a, m) {
    const hecha = a.estado === "Realizada";
    const se = sello(hecha);
    const p = partesFecha(a.fecha);
    const kws = parseKeywords(a.keywords);
    const nMom = (a.momentos || []).length;
    const mins = minutosTotales(a.momentos);
    const clave = "a:" + a.id;
    const abierto = this.state.menu === clave;
    const per = this.periodoDeFecha(a.fecha);
    const dest = !!a.destacada;
    // El menú va fuera de la tarjeta: la tarjeta recorta su contenido y se mueve al pasar el mouse.
    return html`
    <div key=${a.id} style="position:relative;z-index:${abierto ? 20 : "auto"};">
    <div class="dc-tarjeta" onClick=${() => this.abrirPresentacion(a.id)} style="${TARJETA}display:flex;overflow:hidden;cursor:pointer;opacity:${hecha ? 0.72 : 1};${dest ? "border-color:" + DORADO + ";box-shadow:0 0 0 1.5px " + DORADO + ", 0 4px 14px oklch(70% 0.12 85 / 0.22);" : ""}">
      <div style="width:64px;flex:none;background:${m.color};display:flex;flex-direction:column;align-items:center;justify-content:center;padding:10px 0;color:oklch(20% 0.02 50);">
        <div style="font-family:'Fraunces',serif;font-size:24px;font-weight:700;line-height:1;">${p.dia}</div>
        <div style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.08em;margin-top:3px;">${p.mes}</div>
      </div>
      <div style="flex:1;min-width:0;padding:13px 15px;">
        <div style="display:flex;align-items:flex-start;gap:10px;">
          <div style="flex:1;min-width:0;font-family:'Fraunces',serif;font-size:16.5px;font-weight:600;line-height:1.3;color:${hecha ? TINTA3 : TINTA};text-decoration:${hecha ? "line-through" : "none"};">
            ${dest && html`<span title="Clase destacada" style="color:${DORADO};margin-right:5px;vertical-align:-2px;display:inline-flex;">${I.estrellaLlena}</span>`}${a.titulo}
          </div>
          <span onClick=${(e) => { e.stopPropagation(); this.toggleEstado(a.id, lugar(e)); }} title="Cambiar estado" style="font-size:11px;font-weight:700;padding:4px 10px;border-radius:4px;white-space:nowrap;cursor:pointer;border:${se.border};color:${se.color};background:${se.bg};transform:${hecha ? "rotate(-2deg)" : "rotate(2deg)"};flex:none;">${se.texto}</span>
          <button class="dc-puntos" aria-label="Opciones de la clase" aria-haspopup="menu" aria-expanded=${abierto} title="Opciones" style="margin:-4px -6px 0 0;"
            onClick=${(e) => { e.stopPropagation(); this.setState(st => ({ menu: st.menu === clave ? null : clave })); }}>${I.puntos}</button>
        </div>
        ${a.objetivo && html`<div style="font-size:13.5px;color:${TINTA2};line-height:1.45;margin-top:5px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;">${a.objetivo}</div>`}
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:9px;">
          ${per && html`<span title=${per.nombre + " · " + rangoCorto(per)} style="display:inline-flex;align-items:center;gap:5px;font-size:11px;font-weight:700;padding:3px 8px;border-radius:5px;color:${TINTA2};background:color-mix(in oklab, ${per.color} 12%, ${PAPEL});border:1px solid color-mix(in oklab, ${per.color} 35%, transparent);"><span style="width:7px;height:7px;border-radius:50%;background:${per.color};"></span>${per.nombre}</span>`}
          ${kws.slice(0, 4).map(k => html`<span style="font-family:'IBM Plex Mono',monospace;font-size:11px;padding:3px 8px;background:oklch(93% 0.014 65);color:oklch(35% 0.02 55);border-radius:5px;">${k}</span>`)}
          ${nMom > 0 && html`<span style="font-size:11.5px;color:${TINTA3};font-weight:600;">· ${nMom} momento${nMom !== 1 ? "s" : ""}${mins ? " · " + mins + " min" : ""}</span>`}
          ${a.recordar && html`<span title=${a.recordar} style="display:inline-flex;align-items:center;gap:4px;font-size:11.5px;font-weight:700;color:oklch(45% 0.11 80);background:oklch(94% 0.08 95);padding:3px 8px;border-radius:5px;">${I.chincheta} Recordar</span>`}
        </div>
      </div>
    </div>
    ${abierto && html`
      <div style="position:fixed;inset:0;z-index:90;" onClick=${() => this.setState({ menu: null })}></div>
      <div class="dc-menu" role="menu" style="top:44px;right:8px;" ref=${ajustarMenu}>
        <button role="menuitem" onClick=${() => this.editarDesdeLista(a.id)}>${I.lapiz} Editar</button>
        <button role="menuitem" onClick=${(e) => this.destacar(a.id, lugar(e))} style="${dest ? "" : "color:oklch(45% 0.1 75);"}">${dest ? I.estrella : I.estrellaLlena} ${dest ? "Quitar destacado" : "Destacar"}</button>
        <button role="menuitem" onClick=${(e) => this.enviarActividad(a, lugar(e))}><span aria-hidden="true" style="width:16px;text-align:center;">📒</span> Enviar a Planilla como actividad</button>
        <button role="menuitem" class="peligro" onClick=${(e) => { const l = lugar(e); this.setState({ menu: null }); this.eliminarActividad(a.id, l); }}>${I.basura} Eliminar</button>
      </div>`}
    </div>`;
  }

  /* ----- calendario de clases planificadas (panel derecho) -----
   * En un curso muestra todas sus clases, de todas sus asignaturas, aunque se
   * esté filtrando una; en "Hoy", las de todos los cursos. Cada clase lleva el
   * color de su asignatura. Al tocar un día, se agranda y debajo salen sus clases. */
  renderCalendario(hoy) {
    const s = this.state;
    const modo = s.calModo || "semana";
    const ref = s.calRef || hoy;
    const ids = s.view === "hoy" ? null : new Set(s.materias.filter(m => cursoDe(m) === s.view).map(m => m.id));
    const porDia = {};
    s.actividades.forEach(a => {
      if (!a.fecha || (ids && !ids.has(a.materiaId))) return;
      (porDia[a.fecha] = porDia[a.fecha] || []).push(a);
    });
    const materia = (id) => s.materias.find(m => m.id === id);
    const colorDe = (a) => (materia(a.materiaId) || {}).color || TINTA3;

    // Días a mostrar
    let dias, titulo;
    const MESES_L = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
    if (modo === "mes") {
      const [y, m] = ref.split("-").map(Number);
      const primero = y + "-" + String(m).padStart(2, "0") + "-01";
      const inicio = lunesDe(primero);
      const ultimo = sumarDias(m === 12 ? (y + 1) + "-01-01" : y + "-" + String(m + 1).padStart(2, "0") + "-01", -1);
      const semanas = Math.ceil((diasEntre(inicio, ultimo) + 1) / 7);
      dias = Array.from({ length: semanas * 7 }, (_, i) => sumarDias(inicio, i));
      titulo = MESES_L[m - 1].charAt(0).toUpperCase() + MESES_L[m - 1].slice(1) + " " + y;
    } else {
      const lunes = lunesDe(ref);
      dias = Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i));
      const a = partesFecha(dias[0]), b = partesFecha(dias[6]);
      titulo = a.dia + (a.mes !== b.mes ? " " + a.mes : "") + " – " + b.dia + " " + b.mes;
    }
    const mesRef = ref.slice(0, 7);
    const mover = (d) => {
      let nueva;
      if (modo === "mes") {
        const [y, m] = ref.split("-").map(Number);
        const t = new Date(y, m - 1 + d, 1);
        nueva = t.getFullYear() + "-" + String(t.getMonth() + 1).padStart(2, "0") + "-01";
      } else nueva = sumarDias(ref, 7 * d);
      this.setState({ calRef: nueva, calDia: null });
    };
    const enHoy = modo === "mes" ? mesRef === hoy.slice(0, 7) : lunesDe(ref) === lunesDe(hoy);
    const sel = s.calDia;
    const delDia = sel ? (porDia[sel] || []).slice().sort((x, y) => (nombreMateria(materia(x.materiaId) || {}) || "").localeCompare(nombreMateria(materia(y.materiaId) || {}) || "")) : [];
    const totalVisible = dias.reduce((n, d) => n + (modo === "mes" && d.slice(0, 7) !== mesRef ? 0 : (porDia[d] || []).length), 0);
    const BTN_NAV = "width:28px;height:28px;border-radius:7px;border:1px solid " + BORDE + ";background:" + PAPEL + ";color:" + TINTA2 + ";cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0;flex:none;";
    const flecha = (d) => html`<button type="button" onClick=${() => mover(d)} aria-label=${(d < 0 ? "Anterior " : "Siguiente ") + (modo === "mes" ? "mes" : "semana")} style=${BTN_NAV}>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d=${d < 0 ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"} stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`;

    const celda = (d, i) => {
      const lista = porDia[d] || [];
      const fuera = modo === "mes" && d.slice(0, 7) !== mesRef;
      const on = sel === d, esHoy = d === hoy, finde = i % 7 >= 5;
      const p = partesFecha(d);
      const pendientes = lista.filter(a => a.estado === "Planeada").length;
      const etiqueta = fechaConDia(d) + (lista.length ? " · " + lista.length + " clase" + (lista.length !== 1 ? "s" : "") : " · sin clases");
      return html`<button key=${d} type="button" onClick=${() => this.setState({ calDia: on ? null : d })} aria-pressed=${on} aria-label=${etiqueta} title=${etiqueta}
        style="position:relative;z-index:${on ? 2 : 1};min-width:0;display:flex;flex-direction:column;align-items:center;gap:3px;padding:${modo === "mes" ? "5px 1px 6px" : "7px 2px 8px"};min-height:${modo === "mes" ? 40 : 74}px;border-radius:9px;cursor:pointer;font-family:inherit;
          border:1.5px solid ${on ? ACENTO : esHoy ? "oklch(70% 0.08 45)" : "transparent"};
          background:${on ? PAPEL : lista.length ? "oklch(95% 0.02 65)" : "transparent"};
          opacity:${fuera ? 0.38 : 1};transform:${on ? "scale(1.14)" : "none"};box-shadow:${on ? "0 6px 16px oklch(30% 0.05 45 / 0.22)" : "none"};transition:transform .15s ease, box-shadow .15s ease;">
        ${modo === "semana" && html`<span style="font-size:9.5px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:${finde ? TINTA3 : TINTA2};">${DIAS_SEMANA[i % 7].slice(0, 2)}</span>`}
        <span style="font-family:'IBM Plex Mono',monospace;font-size:${modo === "mes" ? 12.5 : 15}px;font-weight:${esHoy || lista.length ? 700 : 500};line-height:1;color:${esHoy ? ACENTO : finde ? TINTA3 : TINTA};">${p.dia}</span>
        ${lista.length > 0 && (modo === "semana"
          ? html`<span style="display:flex;flex-direction:column;gap:2px;width:100%;padding:0 3px;box-sizing:border-box;">
              ${lista.slice(0, 3).map(a => html`<span key=${a.id} style="height:5px;border-radius:3px;background:${colorDe(a)};opacity:${a.estado === "Realizada" ? 0.45 : 1};"></span>`)}
              ${lista.length > 3 && html`<span style="font-size:9px;color:${TINTA3};line-height:1;">+${lista.length - 3}</span>`}
            </span>`
          : html`<span style="display:flex;gap:2px;justify-content:center;flex-wrap:wrap;max-width:100%;">
              ${lista.slice(0, 3).map(a => html`<span key=${a.id} style="width:5px;height:5px;border-radius:50%;background:${colorDe(a)};opacity:${a.estado === "Realizada" ? 0.45 : 1};"></span>`)}
            </span>`)}
        ${pendientes > 0 && d < hoy && html`<span title="Pendientes sin marcar" style="position:absolute;top:3px;right:4px;width:5px;height:5px;border-radius:50%;background:oklch(58% 0.17 35);"></span>`}
      </button>`;
    };

    return html`
      <div style="${TARJETA}padding:14px 14px 12px;">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:10px;">
          <div style="${SECCION}flex:1;">Calendario</div>
          <div role="tablist" aria-label="Vista del calendario" style="display:flex;gap:2px;padding:2px;border-radius:8px;background:oklch(93% 0.014 65);">
            ${[["semana", "Semana"], ["mes", "Mes"]].map(([k, t]) => html`
              <button key=${k} type="button" role="tab" aria-selected=${modo === k} onClick=${() => this.setState({ calModo: k, calDia: null })}
                style="padding:4px 9px;border-radius:6px;border:none;background:${modo === k ? PAPEL : "transparent"};color:${modo === k ? TINTA : TINTA3};font-size:11.5px;font-weight:700;cursor:pointer;font-family:inherit;box-shadow:${modo === k ? "0 1px 2px oklch(20% 0.02 50 / 0.12)" : "none"};">${t}</button>`)}
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:6px;margin-bottom:8px;">
          ${flecha(-1)}
          <div style="flex:1;text-align:center;min-width:0;">
            <div style="font-family:'Fraunces',serif;font-size:14.5px;font-weight:600;color:${TINTA};">${titulo}</div>
            <div style="font-size:10.5px;color:${TINTA3};">${totalVisible} clase${totalVisible !== 1 ? "s" : ""}${!enHoy ? html` · <a onClick=${() => this.setState({ calRef: hoy, calDia: null })} class="h-u" style="color:${ACENTO};font-weight:700;cursor:pointer;">ir a hoy</a>` : ""}</div>
          </div>
          ${flecha(1)}
        </div>
        ${modo === "mes" && html`
          <div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:2px;margin-bottom:2px;">
            ${DIAS_SEMANA.map((n, i) => html`<div key=${n} style="text-align:center;font-size:9.5px;font-weight:700;text-transform:uppercase;color:${i >= 5 ? TINTA3 : TINTA2};">${n.charAt(0)}</div>`)}
          </div>`}
        <div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:${modo === "mes" ? 2 : 3}px;">
          ${dias.map(celda)}
        </div>

        ${sel && html`
          <div style="margin-top:12px;padding-top:10px;border-top:1px solid ${BORDE};">
            <div style="font-size:12px;font-weight:700;color:${TINTA2};margin-bottom:7px;">${sel === hoy ? "Hoy · " : ""}${(f => f.charAt(0).toUpperCase() + f.slice(1))(fechaConDia(sel).replace(/ de \d{4}$/, ""))}</div>
            ${delDia.length ? delDia.map(a => {
              const m = materia(a.materiaId), hecha = a.estado === "Realizada";
              return html`<div key=${a.id} onClick=${() => this.abrirPresentacion(a.id)} role="button" tabindex="0" onKeyDown=${(e) => { if (e.key === "Enter") this.abrirPresentacion(a.id); }}
                class="h-bg" style="--hbg:oklch(95% 0.02 65);display:flex;gap:9px;align-items:flex-start;padding:7px 8px;border-radius:8px;cursor:pointer;">
                <span style="width:4px;align-self:stretch;border-radius:2px;background:${m ? m.color : TINTA3};flex:none;"></span>
                <span style="flex:1;min-width:0;">
                  <span style="display:block;font-family:'Fraunces',serif;font-size:14px;font-weight:600;color:${TINTA};line-height:1.25;${hecha ? "text-decoration:line-through;text-decoration-color:" + TINTA3 + ";" : ""}">${a.titulo || "(sin título)"}</span>
                  <span style="display:block;font-size:11.5px;color:${TINTA3};margin-top:2px;">${m ? (s.view === "hoy" ? nombreMateria(m) : m.nombre) : ""} · ${hecha ? "✓ realizada" : "planeada"}</span>
                </span>
              </div>`;
            }) : html`<div style="font-size:12.5px;color:${TINTA3};font-style:italic;font-family:'Fraunces',serif;padding:2px 2px 4px;">Sin clases este día.</div>`}
            <button type="button" onClick=${() => { this.openActividadModal(); this.setState(st => ({ form: { ...st.form, fecha: sel } })); }}
              style="margin-top:6px;width:100%;padding:7px;border-radius:8px;border:1.5px dashed ${BORDE};background:transparent;color:${ACENTO};font-size:12.5px;font-weight:700;cursor:pointer;font-family:inherit;">+ Diseñar clase para este día</button>
          </div>`}
      </div>`;
  }

  /* ----- panel derecho: avance, gráfico, próxima clase, recordatorios ----- */
  renderPanel(acts, hoy) {
    const s = this.state;
    const total = acts.length;
    const hechas = acts.filter(a => a.estado === "Realizada").length;
    const pct = total ? Math.round(hechas * 100 / total) : 0;
    const periodo = this.periodoVista(hoy);
    const semanas = porSemana(acts, 8, periodo);
    const maxSem = Math.max(1, ...semanas.map(x => x.realizadas));
    const proximas = acts.filter(a => a.estado === "Planeada" && (a.fecha || "") >= hoy).sort((a, b) => (a.fecha || "").localeCompare(b.fecha || ""));
    const proxima = proximas[0];
    const atrasadas = acts.filter(a => a.estado === "Planeada" && a.fecha && a.fecha < hoy).length;
    const recordatorios = acts.filter(a => a.estado === "Planeada" && a.recordar).sort((a, b) => (a.fecha || "").localeCompare(b.fecha || "")).slice(0, 4);
    const cfg = s.view !== "hoy" ? this.cfgCurso(s.view) : null;
    const materia = (id) => s.materias.find(m => m.id === id);
    const hs = s.hoverSemana;

    return html`
    <aside style="display:flex;flex-direction:column;gap:14px;min-width:0;">
      ${s.view !== "hoy" && html`
        <div style="background:oklch(95% 0.07 95);border:1px solid oklch(87% 0.08 92);border-radius:14px;padding:14px 16px;box-shadow:0 2px 6px oklch(60% 0.08 90 / 0.15);">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
            <div style="${SECCION}color:oklch(42% 0.09 75);">Notas del curso</div>
            <button onClick=${() => this.abrirCursoModal(s.view, "notas")} style="border:none;background:transparent;color:oklch(42% 0.09 75);font-size:12.5px;font-weight:700;cursor:pointer;font-family:inherit;">${cfg && cfg.notas ? "Editar" : "+ Agregar"}</button>
          </div>
          <div style="font-size:13.5px;color:oklch(32% 0.04 70);line-height:1.5;white-space:pre-wrap;">${cfg && cfg.notas ? cfg.notas : html`<i style="color:oklch(52% 0.05 75);">Sin notas. Úsalas para acuerdos, horario o lo que debes tener en cuenta con este grupo.</i>`}</div>
        </div>`}

      ${this.renderCalendario(hoy)}

      <div style="${TARJETA}padding:16px 18px;">
        <div style="${SECCION}margin-bottom:10px;">Avance ${s.view === "hoy" ? "general" : "del curso"}${periodo ? html` <span style="text-transform:none;letter-spacing:0;font-weight:700;color:${TINTA2};">· ${periodo.nombre}</span>` : ""}</div>
        <div style="display:flex;align-items:baseline;gap:8px;">
          <div style="font-family:'IBM Plex Mono',monospace;font-size:34px;font-weight:600;color:${TINTA};line-height:1;">${pct}%</div>
          <div style="font-size:12.5px;color:${TINTA2};">${hechas} de ${total} clases realizadas</div>
        </div>
        <div role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow=${pct} aria-label="Clases realizadas" style="height:8px;border-radius:4px;background:oklch(92% 0.014 65);margin-top:12px;overflow:hidden;">
          <div style="height:100%;width:${pct}%;background:${VERDE};border-radius:4px;"></div>
        </div>
        ${atrasadas > 0 && html`<div style="font-size:12px;color:oklch(48% 0.14 40);margin-top:9px;font-weight:600;">⚠ ${atrasadas} clase${atrasadas !== 1 ? "s" : ""} con fecha pasada sin marcar como realizada${atrasadas !== 1 ? "s" : ""}</div>`}
      </div>

      <div style="${TARJETA}padding:16px 18px;">
        <div style="${SECCION}margin-bottom:2px;">Clases realizadas por semana</div>
        <div style="font-size:12px;color:${TINTA3};margin-bottom:12px;">${periodo ? html`<span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:${periodo.color};margin-right:5px;"></span>${periodo.nombre} · ${semanas.length} semanas (${rangoCorto(periodo)})` : "Últimas 8 semanas"}</div>
        <div style="position:relative;">
          <div style="display:flex;align-items:flex-end;gap:2px;height:96px;border-bottom:1px solid ${BORDE};" onMouseLeave=${() => this.setState({ hoverSemana: -1 })}>
            ${semanas.map((w, i) => html`
              <div key=${w.clave} onMouseEnter=${() => this.setState({ hoverSemana: i })} onClick=${() => this.setState({ hoverSemana: i })} style="flex:1;height:100%;display:flex;align-items:flex-end;justify-content:center;cursor:default;">
                <div class="dc-barra-sem" style="width:min(70%,22px);height:${w.realizadas ? Math.max(4, w.realizadas / maxSem * 88) : 2}px;background:${w.realizadas ? VERDE : BORDE};border-radius:4px 4px 0 0;opacity:${hs === -1 || hs === i ? 1 : 0.45};"></div>
              </div>`)}
          </div>
          ${hs >= 0 && html`
            <div style="position:absolute;bottom:calc(100% - 8px);left:${(hs + 0.5) / semanas.length * 100}%;transform:translateX(-50%);background:${TINTA};color:oklch(97% 0.01 70);font-size:11.5px;padding:6px 9px;border-radius:7px;white-space:nowrap;pointer-events:none;box-shadow:0 4px 12px oklch(20% 0.02 50 / 0.25);">
              Semana del ${semanas[hs].etiqueta}<br/><b>${semanas[hs].realizadas}</b> realizada${semanas[hs].realizadas !== 1 ? "s" : ""} · ${semanas[hs].planeadas} pendiente${semanas[hs].planeadas !== 1 ? "s" : ""}
            </div>`}
          <div style="display:flex;gap:2px;margin-top:5px;">
            ${semanas.map((w, i) => html`<div key=${w.clave} style="flex:1;text-align:center;font-family:'IBM Plex Mono',monospace;font-size:9.5px;color:${TINTA3};white-space:nowrap;">${i % 3 === 1 || i === semanas.length - 1 ? w.etiqueta : ""}</div>`)}
          </div>
        </div>
      </div>

      <div style="${TARJETA}padding:16px 18px;">
        <div style="${SECCION}margin-bottom:10px;">Próxima clase</div>
        ${proxima ? html`
          <div onClick=${() => this.abrirPresentacion(proxima.id)} style="cursor:pointer;">
            <div style="font-family:'Fraunces',serif;font-size:16px;font-weight:600;color:${TINTA};line-height:1.3;">${proxima.titulo}</div>
            <div style="font-size:12.5px;color:${TINTA2};margin-top:4px;">${proxima.fecha === hoy ? "Hoy" : fechaCorta(proxima.fecha)} · ${materia(proxima.materiaId) ? nombreMateria(materia(proxima.materiaId)) : ""}</div>
          </div>
          ${proximas.length > 1 && html`<div style="font-size:12px;color:${TINTA3};margin-top:8px;">y ${proximas.length - 1} más planeada${proximas.length - 1 !== 1 ? "s" : ""}</div>`}`
        : html`<div style="font-size:13px;color:${TINTA3};font-style:italic;font-family:'Fraunces',serif;">No hay clases próximas planeadas.</div>`}
      </div>

      ${recordatorios.length > 0 && html`
        <div style="${TARJETA}padding:16px 18px;">
          <div style="${SECCION}margin-bottom:10px;display:flex;align-items:center;gap:6px;">${I.chincheta} Para recordar</div>
          ${recordatorios.map(a => html`
            <div key=${a.id} onClick=${() => this.abrirPresentacion(a.id)} style="cursor:pointer;padding:8px 10px;border-radius:8px;background:oklch(96% 0.04 95);margin-bottom:6px;">
              <div style="font-size:11.5px;font-weight:700;color:oklch(45% 0.09 75);">${fechaCorta(a.fecha)} · ${a.titulo}</div>
              <div style="font-size:13px;color:oklch(32% 0.04 70);margin-top:2px;white-space:pre-wrap;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;">${a.recordar}</div>
            </div>`)}
        </div>`}
    </aside>`;
  }

  /* ----- piezas compartidas por el formulario y la edición en la clase ----- */
  barraFormato(ref, campo, extra) {
    return html`
      <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:6px;">
        <button type="button" onMouseDown=${(e) => this.formato(e, ref, campo, "bold")} title="Negrita" style=${BTN_HERR}><b>B</b></button>
        <button type="button" onMouseDown=${(e) => this.formato(e, ref, campo, "underline")} title="Subrayar" style="${BTN_HERR}text-decoration:underline;">U</button>
        <button type="button" onMouseDown=${(e) => this.formato(e, ref, campo, "insertUnorderedList")} title="Lista" style=${BTN_HERR}>• Lista</button>
        <span style="width:1px;height:20px;background:${BORDE};"></span>
        ${RESALTADOS.map(c => html`<div onMouseDown=${(e) => this.formato(e, ref, campo, "hiliteColor", c)} title="Resaltar" style="width:20px;height:20px;border-radius:50%;background:${c};cursor:pointer;border:1px solid oklch(80% 0.01 60);"></div>`)}
        <div onMouseDown=${(e) => this.formato(e, ref, campo, "hiliteColor", "transparent")} title="Quitar resaltado" style="font-size:11px;color:${TINTA2};cursor:pointer;padding:4px 8px;border:1px dashed ${BORDE};border-radius:5px;">Quitar</div>
        ${extra}
      </div>`;
  }

  renderMomentosForm() {
    const f = this.state.form;
    const mins = minutosTotales(f.momentos);
    return html`
      <div style="border:1px solid ${BORDE};border-radius:12px;padding:12px 14px;background:oklch(98% 0.008 72);">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;flex-wrap:wrap;">
          <label style="${LABEL}margin:0;flex:1;">Momentos de la clase ${mins > 0 && html`<span style=${NOTA}>· ${mins} min en total</span>`}</label>
          ${(!f.momentos || f.momentos.length === 0) && html`<button type="button" onClick=${this.plantillaMomentos} style="padding:6px 11px;border-radius:7px;border:1px dashed ${BORDE};background:transparent;color:${TINTA2};font-size:12.5px;font-weight:600;cursor:pointer;font-family:inherit;">Usar 1) Proyección · 2) Construcción · 3) Recuerdo (materialización)</button>`}
        </div>
        ${(f.momentos || []).map((mo, i) => html`
          <div key=${mo.id || i} style="background:${PAPEL};border:1px solid ${BORDE};border-radius:9px;padding:9px 10px;margin-bottom:8px;">
            <div style="display:flex;gap:6px;align-items:center;margin-bottom:6px;flex-wrap:wrap;">
              <span style="font-family:'IBM Plex Mono',monospace;font-size:12px;font-weight:700;color:${ACENTO};width:18px;">${i + 1}</span>
              <input type="text" value=${mo.nombre} onInput=${(e) => this.setMomento(i, "nombre", e.target.value)} placeholder="Nombre del momento" style="${INPUT}padding:7px 10px;flex:1;width:auto;min-width:120px;font-weight:700;"/>
              <input type="number" min="0" value=${mo.minutos} onInput=${(e) => this.setMomento(i, "minutos", e.target.value)} placeholder="min" title="Minutos" style="${INPUT}padding:7px 8px;width:64px;font-family:'IBM Plex Mono',monospace;"/>
              <button type="button" onClick=${(e) => this.moverMomento(i, -1, lugar(e))} title="Subir" aria-label="Subir" style="${BTN_HERR}min-width:28px;height:28px;">↑</button>
              <button type="button" onClick=${(e) => this.moverMomento(i, 1, lugar(e))} title="Bajar" aria-label="Bajar" style="${BTN_HERR}min-width:28px;height:28px;">↓</button>
              <button type="button" onClick=${(e) => this.quitarMomento(i, lugar(e))} title="Quitar" aria-label="Quitar momento" style="${BTN_HERR}min-width:28px;height:28px;color:oklch(50% 0.17 25);">×</button>
            </div>
            <textarea class="dc-ed" value=${mo.detalle} onInput=${(e) => this.setMomento(i, "detalle", e.target.value)} placeholder="¿Qué pasa en este momento?" style="${INPUT}min-height:48px;resize:vertical;font-size:13.5px;"></textarea>
          </div>`)}
        <button type="button" onClick=${this.agregarMomento} style="padding:7px 12px;border-radius:7px;border:1.5px dashed oklch(80% 0.02 60);background:transparent;color:${ACENTO};font-size:13px;font-weight:700;cursor:pointer;font-family:inherit;">+ Agregar momento</button>
      </div>`;
  }

  /* ----- importar con IA: panel de planeación semanal ----- */
  renderSemanaIA(materiasParaSelect) {
    const s = this.state, f = s.form, hoy = todayLocal();
    const MORADO = "oklch(55% 0.15 290)", MORADO_T = "oklch(32% 0.05 290)", MORADO_B = "oklch(85% 0.06 290)";
    const dias = [0, 1, 2, 3, 4, 5, 6].map(i => sumarDias(s.iaSemana, i));
    const fin = dias[6];
    const a = partesFecha(s.iaSemana), b = partesFecha(fin);
    const rango = a.dia + (a.mes !== b.mes ? " " + a.mes : "") + (a.anio !== b.anio ? " " + a.anio : "") + " – " + b.dia + " " + b.mes + " " + b.anio;
    const yaHay = (fecha) => s.actividades.filter(x => x.materiaId === f.materiaId && x.fecha === fecha).length;
    const elegidas = s.iaDias.slice().sort();
    const paso = (n, t) => html`<div style="display:flex;align-items:center;gap:8px;font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:.06em;color:${MORADO_T};margin:14px 0 8px;"><span style="width:20px;height:20px;border-radius:50%;background:${MORADO};color:oklch(98% 0.01 290);display:inline-flex;align-items:center;justify-content:center;font-size:11px;">${n}</span>${t}</div>`;
    const flecha = (d, etq, path) => html`<button type="button" onClick=${() => this.moverSemana(d)} aria-label=${etq} title=${etq}
      style="width:34px;height:34px;border-radius:8px;border:1px solid ${MORADO_B};background:${PAPEL};color:${MORADO_T};cursor:pointer;display:flex;align-items:center;justify-content:center;flex:none;">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d=${path} stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`;
    const res = s.iaSemanaRes;

    return html`
    <div style="border:1.5px solid ${MORADO_B};background:oklch(97% 0.015 290);border-radius:12px;padding:6px 16px 16px;margin-bottom:16px;">
      ${paso(1, "Semana y días a planear")}
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;margin-bottom:10px;">
        <select value=${f.materiaId} onChange=${(e) => this.setState({ form: { ...f, materiaId: e.target.value }, iaSemanaRes: null })} aria-label="Asignatura" style="${INPUT}padding:8px 10px;">
          ${materiasParaSelect.map(m => html`<option key=${m.id} value=${m.id}>${nombreMateria(m)}</option>`)}
        </select>
        <input value=${s.iaTema} onInput=${(e) => this.setState({ iaTema: e.target.value })} placeholder="Tema o unidad de la semana" aria-label="Tema de la semana" style="${INPUT}padding:8px 10px;"/>
      </div>
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;">
        ${flecha(-1, "Semana anterior", "M15 6l-6 6 6 6")}
        <div style="flex:1;text-align:center;">
          <div style="font-family:'Fraunces',serif;font-size:15.5px;font-weight:600;color:${TINTA};">${rango}</div>
          ${lunesDe(hoy) === s.iaSemana
            ? html`<div style="font-size:11px;color:${MORADO};font-weight:700;">Esta semana</div>`
            : html`<button type="button" onClick=${() => this.moverSemana(Math.round(diasEntre(s.iaSemana, lunesDe(hoy)) / 7))} style="border:none;background:none;padding:0;font-size:11px;color:${MORADO};font-weight:700;cursor:pointer;font-family:inherit;text-decoration:underline;">Ir a esta semana</button>`}
        </div>
        ${flecha(1, "Semana siguiente", "M9 6l6 6-6 6")}
      </div>
      <div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px;">
        ${dias.map((d, i) => {
          const on = s.iaDias.includes(d), p = partesFecha(d), n = yaHay(d), esHoy = d === hoy;
          return html`<button key=${d} type="button" onClick=${() => this.toggleDiaIA(d)} aria-pressed=${on} title=${fechaConDia(d) + (n ? " · ya tiene " + n + " clase" + (n !== 1 ? "s" : "") : "")}
            style="position:relative;padding:7px 2px 8px;border-radius:9px;border:1.5px solid ${on ? MORADO : esHoy ? MORADO_B : BORDE};background:${on ? MORADO : PAPEL};color:${on ? "oklch(98% 0.01 290)" : i > 4 ? TINTA3 : TINTA};cursor:pointer;font-family:inherit;display:flex;flex-direction:column;align-items:center;gap:1px;min-width:0;">
            <span style="font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;">${DIAS_SEMANA[i].slice(0, 3)}</span>
            <span style="font-family:'IBM Plex Mono',monospace;font-size:17px;font-weight:600;line-height:1.1;">${p.dia}</span>
            <span style="font-size:10px;opacity:.8;">${p.mes}</span>
            ${n > 0 && html`<span style="position:absolute;top:3px;right:4px;width:7px;height:7px;border-radius:50%;background:${on ? "oklch(98% 0.01 290)" : AMBAR};"></span>`}
          </button>`;
        })}
      </div>
      <div style="font-size:12px;color:${MORADO_T};margin-top:7px;line-height:1.45;">
        ${elegidas.length ? html`<b>${elegidas.length} clase${elegidas.length !== 1 ? "s" : ""}:</b> ${elegidas.map(x => fechaConDia(x).replace(/ de \d{4}$/, "")).join(" · ")}` : "Toca los días en que tienes clase."}
        ${elegidas.some(x => yaHay(x)) && html`<br/><span style="color:${AMBAR};">● Esos días ya tienen clases de esta asignatura; las nuevas se agregan aparte.</span>`}
      </div>

      ${paso(2, "Copia la instrucción y pégala en tu IA")}
      <textarea readOnly value=${elegidas.length ? this.textoPromptSemana() : ""} placeholder="Elige al menos un día para ver la instrucción." onFocus=${(e) => e.target.select()} aria-label="Instrucción para la IA"
        style="${INPUT}min-height:110px;max-height:180px;resize:vertical;font-family:'IBM Plex Mono',monospace;font-size:11.5px;color:${TINTA2};background:oklch(99% 0.006 290);"></textarea>
      <button type="button" onClick=${this.copiarPromptSemana} disabled=${!elegidas.length}
        style="margin-top:8px;padding:8px 14px;border-radius:8px;border:none;background:${elegidas.length ? MORADO : BORDE};color:oklch(98% 0.01 290);font-size:13px;font-weight:700;cursor:${elegidas.length ? "pointer" : "default"};font-family:inherit;">Copiar instrucción de la semana</button>

      ${paso(3, "Pega aquí la semana planeada")}
      <textarea value=${s.iaSemanaTexto} onInput=${(e) => this.setState({ iaSemanaTexto: e.target.value, iaSemanaRes: null })} placeholder="Pega aquí la respuesta completa de la IA…" aria-label="Respuesta de la IA"
        style="${INPUT}min-height:130px;resize:vertical;font-family:'IBM Plex Mono',monospace;font-size:12.5px;"></textarea>
      ${!res && html`
        <button type="button" onClick=${this.leerSemanaIA} disabled=${!s.iaSemanaTexto.trim()}
          style="margin-top:8px;padding:9px 16px;border-radius:8px;border:none;background:${s.iaSemanaTexto.trim() ? ACENTO : BORDE};color:oklch(97% 0.01 70);font-size:13.5px;font-weight:700;cursor:${s.iaSemanaTexto.trim() ? "pointer" : "default"};font-family:inherit;">Leer la semana</button>`}

      ${res && html`
        <div style="margin-top:12px;display:flex;flex-direction:column;gap:6px;">
          ${res.map((c, i) => html`
            <div key=${i} style="display:flex;gap:10px;align-items:flex-start;padding:9px 11px;border-radius:9px;background:${PAPEL};border:1px solid ${c.fecha ? BORDE : "oklch(75% 0.12 25)"};">
              <div style="flex:none;width:48px;text-align:center;">
                ${c.fecha ? html`
                  <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:${MORADO};">${fechaConDia(c.fecha).slice(0, 3)}</div>
                  <div style="font-family:'IBM Plex Mono',monospace;font-size:16px;font-weight:600;color:${TINTA};line-height:1.1;">${partesFecha(c.fecha).dia}</div>
                  <div style="font-size:10px;color:${TINTA3};">${partesFecha(c.fecha).mes}</div>`
                : html`<div style="font-size:11px;font-weight:700;color:oklch(50% 0.15 25);">Sin fecha</div>`}
              </div>
              <div style="flex:1;min-width:0;">
                <div style="font-weight:700;font-size:14px;color:${TINTA};">${c.titulo || "(sin título)"}</div>
                <div style="font-size:11.5px;color:${TINTA3};margin-top:2px;">${c.encontrados.join(" · ")}</div>
              </div>
            </div>`)}
          ${res.length !== elegidas.length && html`<div style="font-size:12px;color:${AMBAR};">Elegiste ${elegidas.length} día${elegidas.length !== 1 ? "s" : ""} y se reconocieron ${res.length} clase${res.length !== 1 ? "s" : ""}. Revisa que hayas pegado la respuesta completa.</div>`}
          <div style="display:flex;gap:8px;margin-top:6px;flex-wrap:wrap;">
            <button type="button" onClick=${this.guardarSemanaIA} style="${BTN_OK}flex:none;padding:10px 18px;">Guardar ${res.filter(c => c.fecha).length} clase${res.filter(c => c.fecha).length !== 1 ? "s" : ""} en el calendario</button>
            <button type="button" onClick=${(e) => { this.setState({ iaSemanaRes: null }); notificar("Puedes corregir el texto y volver a leerlo", lugar(e), "info"); }} style=${BTN_CANCELAR}>Corregir texto</button>
          </div>
        </div>`}
    </div>`;
  }

  /* ----- modal de clase ----- */
  renderActividadModal() {
    const s = this.state, f = s.form;
    const modoSemana = s.iaAbierto && s.iaModo === "semana" && !s.editingId;
    let materiasParaSelect = s.materias;
    if (s.view !== "hoy" && !s.editingId) {
      const soloDelCurso = s.materias.filter(m => cursoDe(m) === s.view);
      if (soloDelCurso.length > 0) materiasParaSelect = soloDelCurso;
    }
    const estadoBtn = (valor) => {
      const on = f.estado === valor;
      const realizada = valor === "Realizada";
      const border = on ? (realizada ? "2px solid " + VERDE : "1.5px dashed oklch(60% 0.13 78)") : "1.5px dashed " + BORDE;
      const color = on ? (realizada ? "oklch(28% 0.06 145)" : "oklch(45% 0.1 70)") : TINTA3;
      const bg = on && realizada ? "oklch(93% 0.03 145)" : "transparent";
      return html`<div onClick=${() => this.setField("estado", valor)} style="flex:1;text-align:center;padding:9px 6px;font-size:13px;font-weight:700;cursor:pointer;border-radius:5px;border:${border};color:${color};background:${bg};">${valor}</div>`;
    };
    const barraFormato = (ref, campo, extra) => this.barraFormato(ref, campo, extra);
    const EDITOR ="width:100%;min-height:80px;max-height:260px;overflow-y:auto;padding:10px 12px;border:1.5px solid " + BORDE + ";border-radius:6px;font-size:14px;box-sizing:border-box;white-space:pre-wrap;background:" + PAPEL + ";color:" + TINTA + ";outline:none;line-height:1.5;";

    return html`
    <div onClick=${enFondo(this.closeActividadModal)} style="position:fixed;inset:0;background:oklch(20% 0.02 50 / 0.5);z-index:300;display:flex;align-items:flex-end;justify-content:center;">
      <div style="background:${PAPEL};width:100%;max-width:720px;border-radius:18px 18px 0 0;padding:8px 22px 30px;max-height:94vh;overflow-y:auto;box-shadow:0 -8px 40px oklch(20% 0.02 50 / 0.25);border-top:4px solid ${ACENTO};box-sizing:border-box;">
        <div style="width:36px;height:4px;background:${BORDE};border-radius:2px;margin:8px auto 16px;"></div>
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:14px;flex-wrap:wrap;">
          <div style="flex:1;font-family:'Fraunces',serif;font-size:19px;font-weight:600;color:${TINTA};">${s.editingId ? "Editar clase" : "Diseñar clase"}</div>
          <button type="button" onClick=${this.abrirIA} aria-expanded=${!!s.iaAbierto} style="display:flex;align-items:center;gap:7px;padding:8px 14px;border-radius:999px;border:1.5px solid oklch(55% 0.15 290);background:${s.iaAbierto ? "oklch(55% 0.15 290)" : "transparent"};color:${s.iaAbierto ? "oklch(98% 0.01 290)" : "oklch(45% 0.15 290)"};font-size:13px;font-weight:700;cursor:pointer;font-family:inherit;">${I.chispa} Importar desde IA</button>
        </div>

        ${s.iaAbierto && !s.editingId && html`
          <div role="tablist" aria-label="Tipo de importación" style="display:flex;gap:4px;padding:4px;border-radius:11px;background:oklch(94% 0.025 290);margin-bottom:10px;">
            ${[["clase", "Clase individual"], ["semana", "Planeación semanal"]].map(([k, t]) => {
              const on = s.iaModo === k;
              return html`<button key=${k} type="button" role="tab" aria-selected=${on} onClick=${() => this.setState({ iaModo: k })}
                style="flex:1;padding:9px 10px;border-radius:8px;border:none;background:${on ? "oklch(55% 0.15 290)" : "transparent"};color:${on ? "oklch(98% 0.01 290)" : "oklch(40% 0.1 290)"};font-size:13px;font-weight:700;cursor:pointer;font-family:inherit;">${t}</button>`;
            })}
          </div>`}
        ${s.iaAbierto && s.iaModo === "semana" && !s.editingId && this.renderSemanaIA(materiasParaSelect)}
        ${s.iaAbierto && (s.iaModo !== "semana" || s.editingId) && html`
          <div style="border:1.5px solid oklch(85% 0.06 290);background:oklch(97% 0.015 290);border-radius:12px;padding:14px 16px;margin-bottom:16px;">
            <div style="font-size:13.5px;color:oklch(32% 0.05 290);line-height:1.55;margin-bottom:10px;">
              <b>1.</b> Copia la instrucción y pégala en tu IA (ChatGPT, Gemini, Claude…). Cambia el tema por el de tu clase.<br/>
              <b>2.</b> Copia la respuesta completa y pégala abajo. Se llenan solos el título, objetivo, palabras clave, <b>momentos de la clase</b>, descripción, contenido y recursos.
            </div>
            <button type="button" onClick=${this.copiarPrompt} style="padding:8px 14px;border-radius:8px;border:none;background:oklch(55% 0.15 290);color:oklch(98% 0.01 290);font-size:13px;font-weight:700;cursor:pointer;font-family:inherit;margin-bottom:10px;">Copiar instrucción para la IA</button>
            <textarea value=${s.iaTexto} onInput=${(e) => this.setState({ iaTexto: e.target.value })} placeholder="Pega aquí la respuesta de la IA…" style="${INPUT}min-height:130px;resize:vertical;font-family:'IBM Plex Mono',monospace;font-size:12.5px;"></textarea>
            <div style="display:flex;gap:8px;margin-top:10px;align-items:center;flex-wrap:wrap;">
              <button type="button" onClick=${this.importarIA} disabled=${!s.iaTexto.trim()} style="padding:9px 16px;border-radius:8px;border:none;background:${s.iaTexto.trim() ? ACENTO : BORDE};color:oklch(97% 0.01 70);font-size:13.5px;font-weight:700;cursor:${s.iaTexto.trim() ? "pointer" : "default"};font-family:inherit;">Importar a la clase</button>
            </div>
          </div>`}
        ${s.iaAviso && !modoSemana && html`<div role="status" style="font-size:13px;color:oklch(35% 0.08 290);background:oklch(95% 0.03 290);border-radius:8px;padding:9px 12px;margin-bottom:14px;">${s.iaAviso}</div>`}
        ${modoSemana && html`
          <div style="display:flex;gap:10px;">
            <button onClick=${this.closeActividadModal} style=${BTN_CANCELAR}>Cancelar</button>
            <button type="button" onClick=${() => this.setState({ iaModo: "clase" })} style="${BTN_CANCELAR}flex:1;">Diseñar una sola clase a mano</button>
          </div>`}

        <div style=${modoSemana ? "display:none;" : ""}>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px;margin-bottom:12px;">
          <div>
            <label style=${LABEL}>Asignatura</label>
            <select value=${f.materiaId} onChange=${this.campo("materiaId")} style=${INPUT}>
              ${materiasParaSelect.map(m => html`<option key=${m.id} value=${m.id}>${nombreMateria(m)}</option>`)}
            </select>
          </div>
          <div>
            <label style=${LABEL}>Fecha</label>
            <input type="date" value=${f.fecha} onInput=${this.campo("fecha")} style="${INPUT}font-size:13px;font-family:'IBM Plex Mono',monospace;"/>
          </div>
          <div>
            <label style=${LABEL}>Estado</label>
            <div style="display:flex;gap:6px;">${estadoBtn("Planeada")}${estadoBtn("Realizada")}</div>
          </div>
        </div>

        <div style="margin-bottom:12px;">
          <label style=${LABEL}>Título</label>
          <input type="text" value=${f.titulo} onInput=${this.campo("titulo")} placeholder="Taller sobre la genealogía de la verdad" style=${INPUT}/>
        </div>

        <div style="margin-bottom:12px;">
          <label style=${LABEL}>Objetivo de aprendizaje</label>
          <textarea value=${f.objetivo} onInput=${this.campo("objetivo")} placeholder="El estudiante comprende la crítica nietzscheana al concepto de verdad y la contrasta con la postura kantiana." style="${INPUT}min-height:60px;resize:vertical;"></textarea>
        </div>

        <div style="margin-bottom:16px;">
          <label style=${LABEL}>Palabras clave <span style=${NOTA}>· separadas por comas</span></label>
          <input type="text" value=${f.keywords} onInput=${this.campo("keywords")} placeholder="Ej: perspectivismo, genealogía, apolíneo, dionisíaco" style=${INPUT}/>
        </div>

        <div style="margin-bottom:16px;">${this.renderMomentosForm()}</div>

        <div style="margin-bottom:14px;">
          <label style=${LABEL}>Descripción <span style=${NOTA}>· respeta espacios y saltos de línea</span></label>
          ${barraFormato(this.descRef, "descripcion")}
          <div style="position:relative;">
            <div ref=${this.descRef} class="dc-rico" contenteditable="true" onInput=${() => this.onEditor("descripcion", this.descRef)} style=${EDITOR}></div>
            ${!f.descripcion && html`<span style="position:absolute;top:10px;left:12px;color:${TINTA3};font-size:14px;pointer-events:none;">De qué trata la clase y cómo la vas a conducir.</span>`}
          </div>
        </div>

        <div style="margin-bottom:14px;">
          <label style=${LABEL}>Contenido <span style=${NOTA}>· texto, imágenes, videos, audios y páginas web por enlace</span></label>
          ${this.editorContenido("dc-rico", EDITOR + "min-height:110px;max-height:340px;", !f.contenido)}
        </div>

        <div style="margin-bottom:14px;">
          <label style="${LABEL}display:flex;align-items:center;gap:6px;color:oklch(45% 0.1 75);">${I.chincheta} Recordar <span style=${NOTA}>· notas solo para ti (no se proyectan a menos que las abras)</span></label>
          <textarea value=${f.recordar} onInput=${this.campo("recordar")} placeholder="Ej: llevar marcadores, devolver talleres, preguntar a Laura por la tarea." style="${INPUT}min-height:56px;resize:vertical;background:oklch(97% 0.04 95);border-color:oklch(88% 0.07 92);"></textarea>
        </div>

        <div style="margin-bottom:6px;">
          <label style=${LABEL}>Enlaces y recursos <span style=${NOTA}>· uno por línea; en la presentación se muestran como código QR</span></label>
          <textarea value=${f.archivos} onInput=${this.campo("archivos")} placeholder=${"https://drive.google.com/…\nhttps://docs.google.com/document/…"} style="${INPUT}min-height:56px;resize:vertical;"></textarea>
        </div>

        <div style="display:flex;gap:10px;margin-top:18px;">
          <button onClick=${this.closeActividadModal} style=${BTN_CANCELAR}>Cancelar</button>
          <button onClick=${this.guardarActividad} style=${BTN_OK}>${s.editingId ? "Actualizar" : "Guardar"}</button>
        </div>
        </div>
      </div>
    </div>`;
  }

  /* ----- modal de asignatura ----- */
  renderMateriaModal() {
    const mm = this.state.materiaModal;
    return html`
    <div onClick=${enFondo(() => this.setState({ materiaModal: null }))} style="position:fixed;inset:0;background:oklch(20% 0.02 50 / 0.5);z-index:300;display:flex;align-items:center;justify-content:center;padding:18px;">
      <div style="background:${PAPEL};width:100%;max-width:440px;border-radius:14px;padding:24px;box-sizing:border-box;border-top:4px solid ${mm.color || ACENTO};">
        <div style="font-family:'Fraunces',serif;font-size:17px;font-weight:600;margin-bottom:16px;color:${TINTA};">${mm.editId ? "Editar asignatura" : "Nueva asignatura"}</div>
        <div style="margin-bottom:12px;">
          <label style=${LABEL}>Nombre</label>
          <input type="text" value=${mm.nombre} onInput=${(e) => this.setMateria("nombre", e.target.value)} placeholder="Filosofía" style=${INPUT}/>
        </div>
        <div style="margin-bottom:16px;">
          <label style=${LABEL}>Curso <span style=${NOTA}>· agrupa las asignaturas de un mismo curso</span></label>
          <input type="text" list="dc-cursos" value=${mm.curso} onInput=${(e) => this.setMateria("curso", e.target.value)} placeholder="Décimo A" style=${INPUT}/>
          <datalist id="dc-cursos">${[...new Set(this.state.materias.map(m => m.curso).filter(Boolean))].map(c => html`<option key=${c} value=${c}/>`)}</datalist>
        </div>
        <div style="margin-bottom:18px;">
          <label style="${LABEL}margin-bottom:8px;">Color de la asignatura</label>
          <${SelectorColor} valor=${mm.color} onCambio=${(c) => this.setMateria("color", c)}/>
        </div>
        <div style="display:flex;gap:10px;">
          <button onClick=${() => this.setState({ materiaModal: null })} style=${BTN_CANCELAR}>Cancelar</button>
          <button onClick=${this.guardarMateria} style=${BTN_OK}>${mm.editId ? "Guardar cambios" : "Crear asignatura"}</button>
        </div>
      </div>
    </div>`;
  }

  /* ----- modal de curso (nombre, color, notas) ----- */
  renderCursoModal() {
    const cm = this.state.cursoModal;
    const cerrar = () => this.setState({ cursoModal: null });
    return html`
    <div onClick=${enFondo(cerrar)} style="position:fixed;inset:0;background:oklch(20% 0.02 50 / 0.5);z-index:300;display:flex;align-items:center;justify-content:center;padding:18px;">
      <div style="background:${PAPEL};width:100%;max-width:460px;max-height:92vh;overflow-y:auto;border-radius:14px;padding:24px;box-sizing:border-box;border-top:4px solid ${cm.color};">
        <div style="font-family:'Fraunces',serif;font-size:17px;font-weight:600;margin-bottom:16px;color:${TINTA};">Curso: ${nombreCurso(cm.original)}</div>
        <div style="margin-bottom:14px;">
          <label style=${LABEL}>Nombre del curso</label>
          <input type="text" value=${cm.nombre} autofocus=${cm.foco === "nombre"} onInput=${(e) => this.setCursoModal("nombre", e.target.value)} placeholder="Décimo A" style=${INPUT}/>
          <div style="font-size:11.5px;color:${TINTA3};margin-top:4px;">Se cambia en todas sus asignaturas.</div>
        </div>
        <div style="margin-bottom:16px;">
          <label style="${LABEL}margin-bottom:8px;">Color del curso</label>
          <${SelectorColor} valor=${cm.color} onCambio=${(c) => this.setCursoModal("color", c)}/>
        </div>
        <div style="margin-bottom:18px;">
          <label style=${LABEL}>Notas sobre el curso</label>
          <textarea value=${cm.notas} autofocus=${cm.foco === "notas"} onInput=${(e) => this.setCursoModal("notas", e.target.value)} placeholder="Horario, acuerdos del grupo, estudiantes a tener en cuenta…" style="${INPUT}min-height:110px;resize:vertical;background:oklch(97% 0.04 95);border-color:oklch(88% 0.07 92);"></textarea>
        </div>
        <div style="display:flex;gap:10px;">
          <button onClick=${cerrar} style=${BTN_CANCELAR}>Cancelar</button>
          <button onClick=${this.guardarCursoModal} style=${BTN_OK}>Guardar</button>
        </div>
      </div>
    </div>`;
  }

  /* ----- momentos: barra de tiempo + lista; se despliega el momento activo ----- */
  renderMomentos(momentos, mins, color) {
    const act = Math.min(this.state.momento || 0, momentos.length - 1);
    const sobre = tintaSobre(color);
    const elegir = (i) => this.setState({ momento: i });
    let acumulado = 0;
    return html`
      <div style="display:flex;align-items:baseline;justify-content:space-between;gap:8px;margin:26px 0 10px;">
        <div style="${SECCION}display:flex;align-items:center;gap:8px;">Momentos ${this.ojo("momentos")}</div>
        ${mins > 0 && html`<div style="font-size:12.5px;font-weight:700;color:${TINTA2};">${mins} min en total</div>`}
      </div>
      <div style="display:flex;gap:3px;margin-bottom:12px;" role="tablist" aria-label="Momentos de la clase">
        ${momentos.map((mo, i) => html`
          <button class="dc-mo-seg" role="tab" aria-selected=${i === act} onClick=${() => elegir(i)} title=${(mo.nombre || "Momento " + (i + 1)) + (mo.minutos ? " · " + mo.minutos + " min" : "")}
            style="flex:${parseInt(mo.minutos, 10) || 1} 1 0;background:${i === act ? color : i < act ? mezcla(color, 55) : mezcla(color, 25)};"></button>`)}
      </div>
      <ol style="list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:4px;">
        ${momentos.map((mo, i) => {
          const on = i === act;
          const desde = acumulado;
          acumulado += parseInt(mo.minutos, 10) || 0;
          const roles = on && mo.detalle ? partirPorRol(mo.detalle) : null;
          return html`
          <li key=${mo.id || i} style="border-radius:12px;${on ? "background:" + PAPEL + ";border:1px solid " + BORDE + ";box-shadow:0 2px 10px oklch(25% 0.03 50 / 0.07);" : "border:1px solid transparent;"}">
            <button class="dc-mo" onClick=${() => elegir(i)} aria-expanded=${on} style="${on ? "background:transparent;" : ""}">
              <span style="width:28px;height:28px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:800;${on ? "background:" + color + ";color:" + sobre + ";" : "background:" + PAPEL + ";color:" + TINTA2 + ";border:1.5px solid " + mezcla(color, 60) + ";"}">${i + 1}</span>
              <span style="flex:1;min-width:0;">
                <span style="display:block;font-size:15px;font-weight:700;color:${on ? TINTA : TINTA2};">${mo.nombre || "Momento " + (i + 1)}</span>
                ${mins > 0 && mo.minutos && html`<span style="display:block;font-size:12px;color:${TINTA3};margin-top:1px;">min ${desde}–${acumulado}</span>`}
              </span>
              ${mo.minutos && html`<span style="flex:none;font-size:12.5px;font-weight:700;padding:3px 9px;border-radius:999px;background:${on ? mezcla(color, 25) : "oklch(93% 0.01 65)"};color:${TINTA};">${mo.minutos} min</span>`}
            </button>
            ${on && mo.detalle && html`
              <div style="padding:2px 14px 14px 49px;">
                ${roles ? roles.map(g => html`
                  <div style="margin-top:8px;">
                    ${g.rol && html`<div style="display:inline-block;font-size:10.5px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:${TINTA2};background:${g.rol === "Docente" ? "oklch(93% 0.02 60)" : mezcla(color, 22)};padding:2px 8px;border-radius:5px;margin-bottom:4px;">${g.rol}</div>`}
                    <div style="font-size:14.5px;color:oklch(32% 0.02 55);line-height:1.55;">${g.texto}</div>
                  </div>`)
                : html`<div style="font-size:14.5px;color:oklch(32% 0.02 55);line-height:1.55;white-space:pre-wrap;">${mo.detalle}</div>`}
              </div>`}
          </li>`;
        })}
      </ol>
      ${momentos.length > 1 && html`
        <div style="display:flex;align-items:center;gap:8px;margin-top:12px;">
          <button class="dc-mo-nav" disabled=${act === 0} onClick=${() => this.irMomento(-1)}>← Anterior</button>
          <button class="dc-mo-nav" disabled=${act === momentos.length - 1} onClick=${() => this.irMomento(1)}>Siguiente →</button>
          <span style="font-size:11.5px;color:${TINTA3};margin-left:auto;">También con ← →</span>
        </div>`}`;
  }

  /* ----- contenido en tarjetas: conceptos, listas numeradas, preguntas ----- */
  renderContenido(fuente, color) {
    const TXT = "font-size:clamp(16px,1.3vw,19px);line-height:1.6;color:oklch(30% 0.02 55);";
    const bloques = bloquesContenido(fuente);
    const medio = (m, k) => html`<div key=${k} style="max-width:960px;width:100%;"><${Medio} url=${m.url} tipo=${m.tipo}/></div>`;
    if (!bloques) return html`
      <div style="display:flex;flex-direction:column;gap:14px;" onClick=${this.clicImagen}>
        ${partirMedios(fuente).map((t, k) => t.medio ? medio(t.medio, k)
          : html`<div key=${k} class="dc-pres-cont" dangerouslySetInnerHTML=${{ __html: t.html }} style="${TXT}white-space:pre-wrap;max-width:75ch;"></div>`)}
      </div>`;

    const parte = (p, k) => {
      const enumr = !/</.test(p) ? partirEnumeracion(textoPlano(p)) : null;
      if (!enumr) return html`<div key=${k} class="dc-pres-cont" dangerouslySetInnerHTML=${{ __html: p }} style="${TXT}${k ? "margin-top:6px;" : ""}"></div>`;
      return html`
        <div key=${k}>
          ${enumr.intro && html`<div style=${TXT}>${enumr.intro}</div>`}
          <ol class="dc-pres-enum">
            ${enumr.items.map((it, i) => {
              const par = /^(.+?)\s*\(([^()]+)\)\.?$/.exec(it);
              return html`
              <li style="display:flex;gap:10px;align-items:flex-start;background:oklch(97.5% 0.008 72);border:1px solid ${BORDE};border-radius:12px;padding:12px 13px;">
                <span style="width:26px;height:26px;border-radius:50%;flex:none;background:${color};color:${tintaSobre(color)};font-size:13px;font-weight:800;display:flex;align-items:center;justify-content:center;">${i + 1}</span>
                <span style="min-width:0;">
                  <span style="display:block;font-size:clamp(15px,1.2vw,17.5px);font-weight:700;color:${TINTA};line-height:1.3;">${par ? par[1] : it}</span>
                  ${par && html`<span style="display:block;font-size:clamp(13.5px,1.05vw,15px);color:${TINTA2};margin-top:3px;line-height:1.35;">${par[2]}</span>`}
                </span>
              </li>`;
            })}
          </ol>
        </div>`;
    };
    const largo = (b) => b.tipo !== "tarjeta" || b.partes.some(p => !/</.test(p) && partirEnumeracion(textoPlano(p))) || b.partes.reduce((n, p) => n + textoPlano(p).length, 0) > 240;

    // Las tarjetas cortas seguidas comparten fila; el resto ocupa todo el ancho.
    const filas = [];
    bloques.forEach(b => {
      const ultima = filas[filas.length - 1];
      if (!largo(b) && ultima && ultima.corta) ultima.items.push(b);
      else filas.push({ corta: !largo(b), items: [b] });
    });
    const bloque = (b, i) => {
          if (b.tipo === "media") return medio(b.medio, i);
          if (b.tipo === "imagen") return html`<div key=${i} class="dc-pres-cont" dangerouslySetInnerHTML=${{ __html: b.partes[0] }} style=${TXT}></div>`;
          if (b.tipo === "parrafo") return html`<div key=${i}>${b.partes.map(parte)}</div>`;
          if (b.tipo === "pregunta") return html`
            <div key=${i} style="display:flex;gap:16px;align-items:center;background:${mezcla(color, 16)};border:1px solid ${mezcla(color, 40)};border-radius:16px;padding:clamp(16px,2vw,24px);">
              <span aria-hidden="true" style="width:46px;height:46px;border-radius:50%;flex:none;background:${color};color:${tintaSobre(color)};font-family:'Fraunces',serif;font-size:26px;font-weight:700;display:flex;align-items:center;justify-content:center;">?</span>
              <div style="min-width:0;">
                ${b.titulo && html`<div style="${SECCION}color:${TINTA2};margin-bottom:5px;">${b.titulo}</div>`}
                ${b.partes.map((p, k) => html`<div key=${k} class="dc-pres-cont" dangerouslySetInnerHTML=${{ __html: p }} style="font-family:'Fraunces',serif;font-size:clamp(19px,1.75vw,26px);font-weight:500;color:${TINTA};line-height:1.4;"></div>`)}
              </div>
            </div>`;
          return html`
            <article key=${i} style="background:${PAPEL};border:1px solid ${BORDE};border-top:4px solid ${color};border-radius:14px;padding:clamp(14px,1.6vw,20px) clamp(16px,1.8vw,22px);box-shadow:0 1px 3px oklch(20% 0.02 50 / 0.05);">
              <h3 style="margin:0 0 8px;font-family:'Fraunces',serif;font-size:clamp(18px,1.5vw,22px);font-weight:600;color:${TINTA};line-height:1.25;">${b.titulo}</h3>
              ${b.partes.map(parte)}
            </article>`;
    };
    return html`
      <div style="display:flex;flex-direction:column;gap:14px;" onClick=${this.clicImagen}>
        ${filas.map((f, i) => f.items.length > 1
          ? html`<div key=${i} class="dc-pres-bloques">${f.items.map(bloque)}</div>`
          : bloque(f.items[0], i))}
      </div>`;
  }

  /* ----- panel de la proyección para estudiantes ----- */
  renderPanelProy(pr, vis, i) {
    const cerrarPanel = () => this.setState(s => ({ proy: { ...s.proy, panel: false } }));
    if (!pr.codigo) return html`
      <div class="dc-proy-panel" role="dialog" aria-label="Proyección para estudiantes">
        <div style="font-family:'Fraunces',serif;font-style:italic;color:${TINTA3};text-align:center;padding:24px 0;">Creando el enlace…</div>
      </div>`;
    const alumnos = enlaceAlumnos(pr.codigo), mando = enlaceMando(pr.codigo);
    const p = pr.p;
    const dp = vis[i];
    const BTN_NAV = "flex:none;width:38px;height:38px;border-radius:9px;border:1px solid " + BORDE + ";background:" + PAPEL + ";color:" + TINTA + ";font-size:18px;font-weight:700;cursor:pointer;";
    return html`
      <div class="dc-proy-panel" role="dialog" aria-label="Proyección para estudiantes">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:12px;">
          <span style="width:9px;height:9px;border-radius:50%;background:oklch(60% 0.18 145);animation:dc-pulso 1.6s infinite;"></span>
          <div style="flex:1;font-family:'Fraunces',serif;font-size:17px;font-weight:600;color:${TINTA};">Proyección para estudiantes</div>
          <button onClick=${cerrarPanel} class="dc-puntos" aria-label="Ocultar panel" title="Ocultar panel (la proyección sigue)">${I.cerrar}</button>
        </div>

        ${p && html`
          <div style="display:flex;align-items:center;gap:8px;background:${FONDO};border-radius:11px;padding:8px;">
            <button onClick=${() => this.irDiapo(-1)} disabled=${p.tablero || i === 0} aria-label="Diapositiva anterior" style="${BTN_NAV}opacity:${p.tablero || i === 0 ? 0.4 : 1};">‹</button>
            <div style="flex:1;min-width:0;text-align:center;">
              <div style="font-family:'IBM Plex Mono',monospace;font-size:11.5px;color:${TINTA3};">${p.tablero ? "Tablero" : "Diapositiva " + (i + 1) + " de " + vis.length}</div>
              <div style="font-size:13.5px;font-weight:700;color:${TINTA};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${p.tablero ? "Tablero en blanco" : dp ? dp.nombre : ""}</div>
            </div>
            <button onClick=${() => this.irDiapo(1)} disabled=${p.tablero || i >= vis.length - 1} aria-label="Diapositiva siguiente" style="${BTN_NAV}opacity:${p.tablero || i >= vis.length - 1 ? 0.4 : 1};">›</button>
          </div>
          <div style="display:flex;gap:6px;margin-top:8px;">
            <button onClick=${(e) => this.alternarTablero(lugar(e))} style="flex:1;padding:8px;border-radius:9px;font-size:12.5px;font-weight:700;cursor:pointer;font-family:inherit;${p.tablero ? "background:" + ACENTO + ";color:oklch(97% 0.01 70);border:1px solid " + ACENTO + ";" : "background:" + PAPEL + ";color:" + TINTA + ";border:1px solid " + BORDE + ";"}">▭ ${p.tablero ? "Salir del tablero" : "Tablero en blanco"}</button>
          </div>
          <div style="font-size:11.5px;color:${TINTA3};margin-top:6px;line-height:1.4;">También con ← → o un presentador inalámbrico. Usa los ojos (${I.ojo}) junto a cada sección para mostrar u ocultar.</div>`}

        <div style="border-top:1px solid ${BORDE};margin:14px 0 12px;"></div>
        <div style="${SECCION}margin-bottom:8px;">Enlace para los estudiantes</div>
        <div style="display:flex;gap:12px;align-items:center;">
          <div style="width:118px;height:118px;flex:none;background:white;border-radius:10px;border:1px solid ${BORDE};display:flex;align-items:center;justify-content:center;">
            ${pr.qrA ? html`<img src=${pr.qrA} alt="Código QR del enlace para estudiantes" style="width:100%;height:100%;image-rendering:pixelated;"/>` : html`<span style="font-size:11px;color:${TINTA3};">QR…</span>`}
          </div>
          <div style="min-width:0;flex:1;">
            <div style="font-size:12px;color:${TINTA2};line-height:1.4;">Escanéenlo con el celular o ábranlo en el proyector. No necesitan cuenta.</div>
            <div class="dc-proy-link" style="flex-wrap:wrap;">
              <button onClick=${(e) => this.copiar(alumnos, lugar(e))}>Copiar enlace</button>
              <a href=${alumnos} target="_blank" rel="noopener">Abrir pantalla ↗</a>
              <button onClick=${() => this.mostrarQRGrande(alumnos)}>QR grande</button>
            </div>
          </div>
        </div>

        <div style="${SECCION}margin:16px 0 8px;">Mando externo (tu celular)</div>
        <div style="display:flex;gap:12px;align-items:center;">
          <div style="width:82px;height:82px;flex:none;background:white;border-radius:9px;border:1px solid ${BORDE};display:flex;align-items:center;justify-content:center;">
            ${pr.qrM ? html`<img src=${pr.qrM} alt="Código QR del mando" style="width:100%;height:100%;image-rendering:pixelated;"/>` : ""}
          </div>
          <div style="min-width:0;flex:1;">
            <div style="font-size:12px;color:${TINTA2};line-height:1.4;">Pasa diapositivas, subraya y usa el tablero desde tu celular. Se abre con tu cuenta; no lo compartas.</div>
            <div class="dc-proy-link"><button onClick=${(e) => this.copiar(mando, lugar(e))}>Copiar</button><a href=${mando} target="_blank" rel="noopener">Abrir ↗</a></div>
          </div>
        </div>

        <button onClick=${async (e) => { const l = lugar(e); if (await confirmar(CONFIRMAR_TERMINAR)) this.terminarProy(l); }}
          style="width:100%;margin-top:16px;padding:11px;border-radius:10px;border:1.5px solid oklch(60% 0.15 25);background:oklch(97% 0.015 25);color:oklch(45% 0.16 25);font-size:13.5px;font-weight:700;cursor:pointer;font-family:inherit;">Terminar proyección y borrar enlace</button>
        <div style="font-size:11px;color:${TINTA3};margin-top:6px;text-align:center;">Al cerrar la clase el enlace también se borra.</div>
      </div>`;
  }
  /** QR del enlace de estudiantes a pantalla completa (para que lo escaneen desde el proyector). */
  mostrarQRGrande(url) {
    this.setState({ qr: { url, nombre: "Entra a la clase", img: null, error: false } });
    qrDataURL(url).then(img => this.setState(s => s.qr && s.qr.url === url ? { qr: { ...s.qr, img } } : null))
      .catch(() => this.setState(s => s.qr ? { qr: { ...s.qr, error: true } } : null));
  }

  /* ----- presentación para el docente ----- */
  // Objetivo arriba a la izquierda, palabras clave debajo; descripción y
  // contenido ocupan la mayor parte; abajo la fecha (izquierda) y el título.
  renderPresentacion(a) {
    const s = this.state;
    const ed = s.editando && s.editingId === a.id;
    const d = ed ? s.form : a;               // en edición se muestra el borrador
    const materia = s.materias.find(m => m.id === d.materiaId);
    const hecha = a.estado === "Realizada";
    const kws = parseKeywords(d.keywords);
    const enlaces = parseEnlaces(d.archivos);
    const color = materia ? materia.color : "oklch(85% 0.02 65)";
    const momentos = d.momentos || [];
    const mins = minutosTotales(momentos);
    const vacio = !ed && !a.descripcion && !a.contenido;
    const pr = s.proy;
    const visProy = pr && pr.p ? diaposVisibles(pr.p) : [];
    const iProy = pr && pr.p ? indiceActual(pr.p, visProy) : 0;
    const ETQ_ED = "font-size:11px;font-weight:600;color:" + TINTA3 + ";margin-top:5px;";
    const EDITOR_PRES = "min-height:90px;white-space:pre-wrap;line-height:1.6;";

    return html`
    <div ref=${this.presRef} class="dc-pres-raiz" role="dialog" aria-label=${"Presentación: " + a.titulo} style="position:fixed;inset:0;z-index:400;background:${PAPEL};display:flex;flex-direction:column;">
      <div style="height:6px;background:${color};flex:none;"></div>
      <div style="display:flex;align-items:center;justify-content:flex-end;gap:8px;flex-wrap:wrap;padding:10px clamp(16px,2.5vw,32px);border-bottom:1px solid ${BORDE};background:${ed ? "oklch(96% 0.03 60)" : PAPEL};flex:none;">
        ${ed ? html`
          <div style="flex:1;min-width:180px;display:flex;align-items:center;gap:8px;font-size:13.5px;font-weight:700;color:${ACENTO};">${I.lapiz} Editando la clase <span style="font-weight:500;color:${TINTA2};">· escribe directamente en cada parte</span></div>
          <button onClick=${this.formularioCompleto} title="Asignatura, importar desde IA…" style="padding:9px 13px;border-radius:9px;border:1px solid ${BORDE};background:${PAPEL};color:${TINTA2};font-size:13px;font-weight:600;cursor:pointer;font-family:inherit;">Formulario completo</button>
          <button onClick=${this.cancelarEdicion} style="padding:9px 15px;border-radius:9px;border:1.5px solid ${BORDE};background:${PAPEL};color:${TINTA};font-size:13.5px;font-weight:700;cursor:pointer;font-family:inherit;">Cancelar</button>
          <button onClick=${this.guardarActividad} style="padding:9px 18px;border-radius:9px;border:none;background:${ACENTO};color:oklch(97% 0.01 70);font-size:13.5px;font-weight:700;cursor:pointer;font-family:inherit;display:flex;align-items:center;gap:6px;">${I.check} Guardar</button>`
        : html`
          <button onClick=${(e) => this.proyectar(a, lugar(e))} aria-expanded=${!!(pr && pr.panel)} title="Proyectar para los estudiantes (enlace y QR)"
            style="height:40px;padding:0 14px;border-radius:10px;font-size:13.5px;font-weight:700;cursor:pointer;font-family:inherit;display:flex;align-items:center;gap:7px;margin-right:auto;${pr ? "background:oklch(94% 0.05 145);color:oklch(35% 0.1 145);border:1.5px solid oklch(60% 0.12 145);" : "background:" + ACENTO + ";color:oklch(97% 0.01 70);border:1.5px solid " + ACENTO + ";"}">
            ${pr ? html`<span style="width:9px;height:9px;border-radius:50%;background:oklch(60% 0.18 145);animation:dc-pulso 1.6s infinite;"></span> En proyección${pr.p ? " · " + (iProy + 1) + "/" + visProy.length : "…"}` : html`${I.proyector} Proyectar`}
          </button>
          ${a.recordar && html`<button class="dc-pres-btn" onClick=${() => this.setState(st => ({ verRecordar: !st.verRecordar }))} title="Recordar (solo para ti)" aria-label="Recordar" style="color:oklch(45% 0.11 80);background:${s.verRecordar ? "oklch(93% 0.08 95)" : PAPEL};">${I.chincheta}</button>`}
          <button class="dc-pres-btn" onClick=${(e) => this.toggleEstado(a.id, lugar(e))} title=${hecha ? "Marcar como planeada" : "Marcar como realizada"} aria-label="Cambiar estado" style="${hecha ? "background:oklch(93% 0.03 145);color:" + VERDE + ";border-color:" + VERDE + ";" : ""}">${I.check}</button>
          <button class="dc-pres-btn" onClick=${() => this.editarAqui(a.id)} title="Editar aquí mismo" aria-label="Editar">${I.lapiz}</button>
          <button class="dc-pres-btn" onClick=${(e) => this.eliminarActividad(a.id, lugar(e))} title="Eliminar" aria-label="Eliminar">${I.basura}</button>`}
        ${!ed && !this.context.secundario && html`<${BotonDividir} boton=${"height:40px;padding:0 12px;border-radius:10px;border:1px solid " + BORDE + ";background:" + PAPEL + ";color:" + TINTA2 + ";display:flex;align-items:center;gap:6px;font-size:13px;font-weight:600;cursor:pointer;font-family:inherit;"}/>`}
        <button class="dc-pres-btn" onClick=${this.pantallaCompleta} title="Pantalla completa" aria-label="Pantalla completa">${I.completa}</button>
        ${!ed && html`<button class="dc-pres-btn" onClick=${this.cerrarPresentacion} title="Cerrar (Esc)" aria-label="Cerrar" style="background:${TINTA};color:${PAPEL};border-color:${TINTA};">${I.cerrar}</button>`}
      </div>
      <div class="dc-pres" style="flex:1;min-height:0;">

        <div class="dc-pres-lado" style="padding:clamp(20px,2.6vw,36px);overflow-y:auto;background:oklch(97.5% 0.008 72);">
          <div style="background:${PAPEL};border:1px solid ${BORDE};border-left:5px solid ${color};border-radius:14px;padding:16px 18px;box-shadow:0 1px 3px oklch(20% 0.02 50 / 0.05);">
            <div class="dc-sec-ojo" style="${SECCION}margin-bottom:7px;">Objetivo ${this.ojo("objetivo")}</div>
            ${ed ? html`<textarea class="dc-edit dc-ed" value=${d.objetivo} onInput=${this.campo("objetivo")} placeholder="Objetivo de aprendizaje" style="font-family:'Fraunces',serif;font-size:clamp(17px,1.45vw,21px);font-weight:500;color:${TINTA};line-height:1.45;min-height:90px;"></textarea>`
            : html`<div style="font-family:'Fraunces',serif;font-size:clamp(17px,1.45vw,21px);font-weight:500;color:${TINTA};line-height:1.45;">${a.objetivo || html`<i style="color:${TINTA3};">Sin objetivo</i>`}</div>`}
          </div>

          ${(ed || kws.length > 0) && html`
            <div style="${SECCION}margin:22px 0 9px;display:flex;align-items:center;gap:8px;">Palabras clave ${this.ojo("keywords")}</div>
            ${ed ? html`
              <input type="text" class="dc-edit" value=${d.keywords} onInput=${this.campo("keywords")} placeholder="perspectivismo, genealogía, apolíneo" style="font-size:15px;color:${TINTA};"/>
              <div style=${ETQ_ED}>Separadas por comas</div>` : ""}
            ${kws.length > 0 && html`
            <div style="display:flex;flex-wrap:wrap;gap:7px;${ed ? "margin-top:8px;" : ""}">
              ${kws.map(kw => html`<span style="font-size:clamp(13.5px,1.05vw,15px);font-weight:600;padding:6px 13px;background:${mezcla(color, 22)};border:1px solid ${mezcla(color, 45)};color:${TINTA};border-radius:999px;">${kw}</span>`)}
            </div>`}`}

          ${ed ? html`<div style="margin-top:22px;">${this.renderMomentosForm()}</div>`
          : momentos.length > 0 && this.renderMomentos(momentos, mins, color)}

          ${ed && html`
            <div style="${SECCION}margin:22px 0 8px;display:flex;align-items:center;gap:6px;color:oklch(45% 0.1 75);">${I.chincheta} Recordar <span style="${NOTA}font-size:11px;letter-spacing:0;">· solo para ti</span></div>
            <textarea class="dc-edit dc-ed" value=${d.recordar} onInput=${this.campo("recordar")} placeholder="Ej: llevar marcadores, devolver talleres…" style="min-height:60px;font-size:14px;color:oklch(30% 0.04 70);background:oklch(97% 0.04 95);"></textarea>`}
        </div>

        <div style="padding:clamp(22px,3.2vw,48px);overflow-y:auto;min-width:0;">
          <div style="max-width:1150px;">
          ${ed ? html`
            <section style="margin-bottom:clamp(22px,3vw,36px);">
              <div style="${SECCION}margin-bottom:10px;">De qué trata la clase</div>
              ${this.barraFormato(this.descRef, "descripcion")}
              <div ref=${this.descRef} class="dc-edit dc-rico" contenteditable="true" onInput=${() => this.onEditor("descripcion", this.descRef)} style="${EDITOR_PRES}font-size:clamp(16px,1.35vw,20px);color:oklch(28% 0.02 55);"></div>
            </section>
            <section>
              <div style="${SECCION}margin-bottom:10px;">Contenido</div>
              ${this.editorContenido("dc-edit dc-rico", EDITOR_PRES + "min-height:160px;font-size:clamp(15px,1.2vw,18px);color:oklch(30% 0.02 55);", false)}
              <div style=${ETQ_ED}>Escribe "Concepto: explicación" en una línea para que se muestre como tarjeta al guardar.</div>
            </section>`
          : html`
          ${a.descripcion && html`
            <section style="margin-bottom:clamp(22px,3vw,36px);">
              <div style="${SECCION}margin-bottom:10px;display:flex;align-items:center;gap:8px;">De qué trata la clase ${this.ojo("descripcion")}</div>
              <div class="dc-pres-cont" onClick=${this.clicImagen} dangerouslySetInnerHTML=${{ __html: a.descripcion }} style="font-size:clamp(17px,1.5vw,22px);color:oklch(28% 0.02 55);line-height:1.65;white-space:pre-wrap;max-width:72ch;"></div>
            </section>`}
          ${a.contenido && html`
            <section>
              <div style="${SECCION}margin-bottom:12px;display:flex;align-items:center;gap:8px;">Contenido ${this.ojo("contenido")}</div>
              ${this.renderContenido(a.contenido, color)}
            </section>`}`}
          </div>
          ${vacio && html`
            <div style="height:100%;display:flex;align-items:center;justify-content:center;text-align:center;">
              <div>
                <div style="font-family:'Fraunces',serif;font-style:italic;font-size:17px;color:${TINTA3};margin-bottom:12px;">Esta clase aún no tiene descripción ni contenido.</div>
                <button onClick=${() => this.editarAqui(a.id)} style="padding:10px 18px;border-radius:8px;border:1.5px solid ${ACENTO};background:transparent;color:${ACENTO};font-size:14px;font-weight:700;cursor:pointer;">Agregar contenido</button>
              </div>
            </div>`}
        </div>

        <div class="dc-pres-pie" style="border-top:1px solid ${BORDE};padding:14px clamp(16px,2.5vw,32px);display:flex;align-items:center;gap:clamp(12px,2vw,26px);flex-wrap:wrap;background:${PAPEL};">
          <div style="flex:none;">
            ${ed ? html`<input type="date" class="dc-edit" value=${d.fecha} onInput=${this.campo("fecha")} style="width:auto;padding:6px 9px;font-family:'IBM Plex Mono',monospace;font-size:13px;color:${TINTA2};"/>`
            : html`<div style="font-family:'IBM Plex Mono',monospace;font-size:13px;font-weight:600;color:${TINTA2};">${fechaLarga(a.fecha)}</div>`}
            <div style="display:flex;align-items:center;gap:6px;margin-top:4px;">
              <span style="width:9px;height:9px;border-radius:50%;background:${color};"></span>
              <span style="font-size:12px;font-weight:700;color:${TINTA3};text-transform:uppercase;letter-spacing:0.06em;">${materia ? nombreMateria(materia) : ""}</span>
            </div>
          </div>
          ${ed ? html`<input type="text" class="dc-edit" value=${d.titulo} onInput=${this.campo("titulo")} placeholder="Título de la clase" style="flex:1;min-width:200px;width:auto;font-family:'Fraunces',serif;font-size:clamp(20px,2.4vw,32px);font-weight:600;color:${TINTA};"/>`
          : html`<h2 style="flex:1;min-width:200px;font-family:'Fraunces',serif;font-size:clamp(22px,2.8vw,38px);font-weight:600;color:${TINTA};margin:0;line-height:1.15;">${a.titulo}</h2>`}

          ${ed ? html`
            <div style="flex:1;min-width:220px;max-width:420px;">
              <textarea class="dc-edit dc-ed" value=${d.archivos} onInput=${this.campo("archivos")} placeholder=${"Enlaces, uno por línea\nhttps://drive.google.com/…"} style="min-height:44px;font-size:13px;"></textarea>
            </div>`
          : html`
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            ${enlaces.length > 0 && this.ojo("enlaces")}
            ${enlaces.length > 0 && html`<span class="dc-recursos-etq" title="Recursos externos de la clase"><i></i>${enlaces.length === 1 ? "Recurso" : enlaces.length + " recursos"}</span>`}
            ${enlaces.map((l, k) => {
              // Cada recurso "late" hasta que se abre o se muestra su QR (con desfase para que no latan a la vez).
              const visto = s.vistos && s.vistos[l];
              return html`
              <div key=${l} class=${"dc-recurso" + (visto ? " visto" : "")} style="display:flex;border:1px solid ${BORDE};border-radius:10px;overflow:hidden;background:${PAPEL};animation-delay:${k * 0.12}s, ${0.7 + k * 0.3}s, ${1.2 + k * 0.5}s, ${0.7 + k * 0.3}s;">
                <a href=${hrefSeguro(l)} target="_blank" rel="noopener" class="h-u" onClick=${() => this.marcarVisto(l)} style="padding:9px 11px;font-size:13px;font-weight:700;color:${ACENTO};white-space:nowrap;max-width:180px;overflow:hidden;text-overflow:ellipsis;"><span class="dc-flecha">↗</span> ${nombreEnlace(l)}</a>
                <button onClick=${() => { this.marcarVisto(l); this.mostrarQR(l); }} title="Mostrar código QR para los estudiantes" aria-label="Código QR" style="border:none;border-left:1px solid ${BORDE};background:oklch(96% 0.012 70);color:${TINTA};padding:0 10px;cursor:pointer;display:flex;align-items:center;">${I.qr}</button>
              </div>`;
            })}
          </div>`}
        </div>
      </div>

      ${pr && pr.panel && !ed && this.renderPanelProy(pr, visProy, iProy)}
      ${s.visor && html`<${VisorImagen} src=${s.visor.src} alt=${s.visor.alt} onCerrar=${() => this.setState({ visor: null })}/>`}

      ${s.verRecordar && a.recordar && html`
        <div style="position:absolute;right:clamp(16px,2.5vw,32px);top:76px;z-index:4;width:min(320px,calc(100% - 32px));background:oklch(95% 0.08 95);border:1px solid oklch(85% 0.09 92);border-radius:12px;padding:14px 16px;box-shadow:0 14px 34px oklch(30% 0.05 80 / 0.25);transform:rotate(-1deg);">
          <div style="${SECCION}color:oklch(42% 0.09 75);margin-bottom:6px;display:flex;align-items:center;gap:6px;">${I.chincheta} Recordar</div>
          <div style="font-size:14.5px;color:oklch(30% 0.04 70);line-height:1.5;white-space:pre-wrap;">${a.recordar}</div>
        </div>`}

      ${s.qr && html`
        <div onClick=${enFondo(() => this.setState({ qr: null }))} style="position:absolute;inset:0;background:oklch(15% 0.01 50 / 0.75);display:flex;align-items:center;justify-content:center;padding:20px;z-index:5;">
          <div style="background:${PAPEL};border-radius:20px;padding:clamp(20px,3vw,34px);text-align:center;max-width:min(560px,100%);box-sizing:border-box;">
            <div style="font-family:'Fraunces',serif;font-size:clamp(20px,2.4vw,28px);font-weight:600;color:${TINTA};margin-bottom:4px;">${s.qr.nombre}</div>
            <div style="font-size:14px;color:${TINTA2};margin-bottom:16px;">Escanea con la cámara del celular</div>
            <div style="width:min(60vh,420px,80vw);aspect-ratio:1;margin:0 auto;display:flex;align-items:center;justify-content:center;background:white;border-radius:12px;">
              ${s.qr.img ? html`<img src=${s.qr.img} alt=${"Código QR de " + s.qr.nombre} style="width:100%;height:100%;image-rendering:pixelated;"/>`
              : s.qr.error ? html`<div style="font-size:14px;color:${TINTA2};padding:20px;">No se pudo generar el QR (¿sin conexión?). Usa "Copiar enlace".</div>`
              : html`<div style="font-family:'Fraunces',serif;font-style:italic;color:${TINTA3};">Generando…</div>`}
            </div>
            <div style="display:flex;gap:8px;justify-content:center;margin-top:16px;flex-wrap:wrap;">
              <button onClick=${(e) => this.copiar(s.qr.url, lugar(e))} style="padding:10px 16px;border-radius:8px;border:1.5px solid ${BORDE};background:transparent;color:${TINTA};font-size:14px;font-weight:700;cursor:pointer;">Copiar enlace</button>
              <button onClick=${() => this.setState({ qr: null })} style="padding:10px 16px;border-radius:8px;border:none;background:${ACENTO};color:oklch(97% 0.01 70);font-size:14px;font-weight:700;cursor:pointer;">Listo</button>
            </div>
          </div>
        </div>`}

      ${s.actModalOpen && this.renderActividadModal()}
    </div>`;
  }
}
