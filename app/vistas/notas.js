// notas.js — Planilla de Notas: hoja de cálculo pensada para docentes.
//
// REGLA FIJA: la Planilla de Notas es un documento importante, así que SIEMPRE
// debe poder imprimirse y exportarse a Excel. Los botones "Imprimir" y
// "Exportar a Excel" están siempre a la vista (no se ocultan en ningún modo),
// y Ctrl+P imprime la planilla limpia (no la pantalla de la app).
//
// Estructura fija: columna "#", columna "Nombre" (fija al desplazar) con el
// buscador de nombres debajo, las rejillas (grupos de columnas: Competencias,
// Desempeños…) y la columna "Nota final", fija a la derecha.
//
// Nota final: cada rejilla vale su porcentaje (y dentro de ella cada columna,
// si se le pone porcentaje; si no, todas valen igual). Se calcula con las notas
// que ya existen, así que va cambiando a medida que aparecen. Color:
//   rojo = menos de la nota para aprobar · amarillo = aprobado · verde = desde "nota alta".
//
// Guardado: las notas y filas se guardan juntas cada 3 minutos (no en cada
// celda). Se avisa en el indicador junto al título, que también tiene
// "Guardar ahora". Además se guarda al cambiar de planilla, salir del módulo
// o cerrar la pestaña.
//
// Al crear una planilla se configura una sola vez: cuántas rejillas, cómo se
// llaman (y cuántas columnas trae cada una) y el número aproximado de filas.
//
// Datos: usuarios/{uid}/datos/...
//   notas_planillas:  [{ id, nombre, creada, aprobar, alto,
//                        rejillas:[{ id, nombre, peso?, columnas:[{ id, nombre, peso? }] }] }]
//   notas_filas_<id>: [{ id, nombre, v: { <idColumna>: "4.5" }, acudiente?, telefono?, correo? }]   (una clave por planilla)
//   Cada columna (actividad) puede tener además: descripcion (solo sale en el reporte) y fecha (YYYY-MM-DD;
//   se pone sola el día que se califica la primera nota).
//
// Reporte a padres de familia (reporte-notas.js): PDF, WhatsApp o correo, con
// actividades no presentadas y por realizar. WhatsApp y correo se abren con el
// mensaje listo (el docente solo toca Enviar); en el celular el PDF se puede
// compartir directo a WhatsApp o al correo.
//
// Asistencia: pestaña «Notas | Asistencia» dentro de cada planilla (subplanilla).
// Varias planillas del mismo curso pueden compartir una sola asistencia. Datos y
// reglas en notas-asistencia.js; croquis del salón en notas-croquis.js; toma
// rápida (croquis, número o QR) en notas-toma.js; carnets QR en notas-carnets.js.
//   En la planilla: croquis?, asistencia? (grupo compartido), ultimoNum?
//   En cada fila: num (número fijo del estudiante; no cambia ni se reutiliza).
//   notas_asist_<grupo>: tomas de asistencia (se guardan con las notas, cada 3 minutos).
import { html, Component } from "../lib.js";
import { watch, saveList } from "../data.js";
import { uid, css, enFondo, nombresDeListado, conteoTexto, ModuleHeader, Cargando, todayLocal, ajustarMenu } from "../ui.js";
import { confirmar, pedirTexto, notificar, lugar, copiarConAviso } from "../dialogo.js";
import { descargarXlsx, letraColumna } from "../excel.js?v=20261208";
import {
  FALTAS_ALERTA, KA, grupoDe, estudiantes, asignarNumeros, faltasPorFila, enAlerta, contarFaltas, ordenTomas,
  etiquetaToma, renombrarEnTomas, mezclarTomas, hojaAsistencia, htmlAsistencia, VistaAsistencia, VentanaCompartir
} from "./notas-asistencia.js";
import { EditorCroquis, sinPuesto, htmlCroquis } from "./notas-croquis.js";
import { TomarAsistencia } from "./notas-toma.js";
import { descargarCarnets } from "./notas-carnets.js";
import { claveNombre, nombreCorto } from "./selector-estudiante.js";
import { MORADO } from "./notas-estilo.js";
import { plural, I, fechaCorta } from "./cursos-comun.js";
import { analizarEstudiante, crearReportePDF, mensajeReporte, sinNegrita, nombreReporte, esNP } from "./reporte-notas.js";
import {
  APROBAR, ALTO, sinTildes, numero, tienePeso, notaFinal, aprobarDe, altoDe, colorDe,
  redondear, unDecimal, fmt, fmtNum, leerNota, CODIGOS
} from "./notas-calculo.js";
import { publicarNotas, quitarPublicacion, codigoPublico, enlaceNotas, idEstudiante } from "./notas-publicas-datos.js";
import { qrDataURL, cargarQR } from "./clases-comun.js";
// Interconexión: recibe actividades (Diseño de Clase) y participación; envía bajo rendimiento a Seguimiento.
import { recibirEn, buscarEstudiante } from "../enlaces.js";
import { enviarA, formulario } from "../enlaces-ui.js";

const TEMA = {
  header: "oklch(28% 0.05 160)", acento: "oklch(58% 0.11 160)",
  volver: "oklch(85% 0.03 160)", volverHover: "oklch(96% 0.01 160)",
  titulo: "oklch(97% 0.01 160)", sub: "oklch(72% 0.03 160)",
  tabActivo: "oklch(38% 0.1 160)", tabActivoBg: "oklch(96% 0.02 160)", tabInactivo: "oklch(72% 0.02 160)"
};
const K_INDICE = "notas_planillas";
const KF = (id) => "notas_filas_" + id;
const ULTIMA = "pn-ultima";
const CADA = 3 * 60 * 1000;            // guardado automático cada 3 minutos

const TINTA = "oklch(26% 0.03 160)", TINTA2 = "oklch(45% 0.02 160)", TINTA3 = "oklch(60% 0.02 160)";
const BORDE = "oklch(88% 0.02 160)", LINEA = "oklch(92% 0.012 160)", PAPEL = "oklch(99.3% 0.004 160)", FONDO = "oklch(96.5% 0.012 160)";
const ACENTO = "oklch(42% 0.1 160)", ACENTO_BG = "oklch(62% 0.12 160)", CABEZA = "oklch(94.5% 0.022 160)";
const ROJO = "oklch(48% 0.18 25)";
/** Colores según la nota final, todos suaves: `suave` tiñe toda la fila, `bg` la nota final. */
const SEMAFORO = {
  rojo: { suave: "oklch(97.6% 0.018 25)", hover: "oklch(95.8% 0.028 25)", bg: "oklch(94.5% 0.035 25)", tinta: "oklch(45% 0.15 25)", imp: "#fbe7e4", nombre: "Rojo" },
  amarillo: { suave: "oklch(98% 0.025 92)", hover: "oklch(96.3% 0.038 92)", bg: "oklch(95.5% 0.05 92)", tinta: "oklch(46% 0.09 75)", imp: "#fdf5d8", nombre: "Amarillo" },
  verde: { suave: "oklch(97.8% 0.018 150)", hover: "oklch(96% 0.028 150)", bg: "oklch(95% 0.04 150)", tinta: "oklch(40% 0.11 150)", imp: "#e6f4e8", nombre: "Verde" }
};

const LABEL = "display:block;font-size:11px;font-weight:700;margin-bottom:5px;color:" + ACENTO + ";text-transform:uppercase;letter-spacing:0.07em;";
const INPUT = "width:100%;padding:10px 12px;border:1.5px solid " + BORDE + ";border-radius:6px;font-size:14px;box-sizing:border-box;background:" + PAPEL + ";color:" + TINTA + ";font-family:inherit;";
const NOTA = "color:" + TINTA3 + ";font-weight:400;text-transform:none;letter-spacing:0;";
const BTN = "display:flex;align-items:center;gap:7px;padding:9px 14px;border-radius:9px;border:1.5px solid " + BORDE + ";background:" + PAPEL + ";color:" + TINTA + ";font-size:13.5px;font-weight:700;cursor:pointer;font-family:inherit;white-space:nowrap;";
const MODAL_FONDO = "position:fixed;inset:0;background:oklch(15% 0.02 160 / 0.5);z-index:300;display:flex;align-items:center;justify-content:center;padding:18px;";
const MODAL_CAJA = "background:" + PAPEL + ";width:100%;max-width:500px;max-height:92vh;overflow-y:auto;border-radius:14px;padding:24px;box-sizing:border-box;border-top:4px solid " + ACENTO_BG + ";";
const BTN_CANCELAR = "padding:12px 18px;background:transparent;color:" + TINTA2 + ";border:1.5px solid " + BORDE + ";border-radius:6px;font-size:14px;cursor:pointer;font-family:inherit;";
const BTN_OK = "flex:1;padding:12px;background:" + ACENTO_BG + ";color:oklch(15% 0.03 160);border:none;border-radius:6px;font-size:14.5px;font-weight:700;font-family:'Fraunces',serif;cursor:pointer;";

const SUGERIDOS = ["Competencias", "Desempeños", "Actitudinal", "Autoevaluación", "Coevaluación"];
const MAX_REJILLAS = 12, MAX_COLUMNAS = 30, MAX_FILAS = 300;
const NOTA_MAX = 5;   // escala 1 a 5 (para pasar puntos de participación a nota)

const ICONO = {
  imprimir: html`<svg width="17" height="17" viewBox="0 0 24 24" fill="none"><path d="M6 9V3h12v6M6 18H4a1 1 0 01-1-1v-6a2 2 0 012-2h14a2 2 0 012 2v6a1 1 0 01-1 1h-2" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M6 14h12v7H6z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>`,
  excel: html`<svg width="17" height="17" viewBox="0 0 24 24" fill="none"><rect x="3" y="3" width="18" height="18" rx="2.5" stroke="currentColor" stroke-width="2"/><path d="M8 8l8 8M16 8l-8 8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  mas: html`<svg width="13" height="13" viewBox="0 0 24 24" fill="none"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>`,
  lupa: html`<svg width="13" height="13" viewBox="0 0 24 24" fill="none"><circle cx="11" cy="11" r="6.5" stroke="currentColor" stroke-width="2.4"/><path d="M16 16l4.5 4.5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`,
  x: html`<svg width="12" height="12" viewBox="0 0 24 24" fill="none"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>`,
  porcentaje: html`<svg width="17" height="17" viewBox="0 0 24 24" fill="none"><path d="M19 5L5 19" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="7" cy="7" r="2.5" stroke="currentColor" stroke-width="2"/><circle cx="17" cy="17" r="2.5" stroke="currentColor" stroke-width="2"/></svg>`,
  reporte: html`<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M4 5h16v11H8l-4 4V5z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M8 9h8M8 12.5h5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  pdf: html`<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M6 2h9l5 5v15H6z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M14 2v6h6M9 13h6M9 17h6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  whatsapp: html`<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M4 20l1.3-4A8 8 0 1112 20a8 8 0 01-3.9-1L4 20z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M9 9.5c.3 2 2.2 4.2 5.5 5l.9-1.4-1.6-.9-.8.8c-1-.4-2-1.4-2.4-2.4l.8-.8-.9-1.6L9 9.5z" fill="currentColor"/></svg>`,
  correo: html`<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><rect x="3" y="5" width="18" height="14" rx="2" stroke="currentColor" stroke-width="2"/><path d="M3.5 6.5L12 13l8.5-6.5" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>`,
  compartir: html`<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><circle cx="18" cy="5" r="2.6" stroke="currentColor" stroke-width="2"/><circle cx="6" cy="12" r="2.6" stroke="currentColor" stroke-width="2"/><circle cx="18" cy="19" r="2.6" stroke="currentColor" stroke-width="2"/><path d="M8.3 10.8l7.4-4.3M8.3 13.2l7.4 4.3" stroke="currentColor" stroke-width="2"/></svg>`,
  qr: html`<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><rect x="3" y="3" width="7" height="7" rx="1" stroke="currentColor" stroke-width="2"/><rect x="14" y="3" width="7" height="7" rx="1" stroke="currentColor" stroke-width="2"/><rect x="3" y="14" width="7" height="7" rx="1" stroke="currentColor" stroke-width="2"/><path d="M14 14h3v3h-3zM18 18h3v3h-3zM14 20h2M20 14v2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  proyectar: html`<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><rect x="3" y="4" width="18" height="12" rx="2" stroke="currentColor" stroke-width="2"/><path d="M12 16v4M8 20h8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  guardar: html`<svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M5 3h11l3 3v13a2 2 0 01-2 2H7a2 2 0 01-2-2V3z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M8 3v5h7V3M8 21v-6h8v6" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>`
};

css("v-notas", `
  .pn-wrap{overflow:auto;max-height:calc(100vh - 270px);min-height:280px;background:${PAPEL};border:1px solid ${BORDE};border-radius:12px;}
  .pn-tabla{border-collapse:separate;border-spacing:0;font-size:13.5px;color:${TINTA};}
  .pn-tabla th,.pn-tabla td{border-right:1px solid ${LINEA};border-bottom:1px solid ${LINEA};padding:0;background:${PAPEL};}
  .pn-tabla thead th{position:sticky;background:${CABEZA};z-index:3;font-size:11.5px;font-weight:800;color:${TINTA2};border-bottom:1.5px solid ${BORDE};}
  .pn-g1 th{top:0;height:40px;box-sizing:border-box;}
  .pn-g2 th{top:40px;height:32px;box-sizing:border-box;}
  .pn-tabla .pn-fijo{position:sticky;z-index:2;}
  .pn-tabla thead th.pn-fijo{z-index:5;top:0;}
  .pn-c-num{left:0;width:44px;min-width:44px;max-width:44px;text-align:center;}
  .pn-c-nom{left:44px;width:250px;min-width:250px;max-width:250px;box-shadow:2px 0 0 ${BORDE};}
  .pn-c-fin{right:0;width:96px;min-width:96px;text-align:center;box-shadow:-2px 0 0 ${BORDE};}
  .pn-tabla td.pn-c-num{font-family:'IBM Plex Mono',monospace;font-size:11.5px;color:${TINTA3};}
  .pn-tabla td.pn-c-num .pn-mini{display:none;margin:0 auto;}
  .pn-tabla tr:hover td.pn-c-num .pn-n{display:none;}
  .pn-tabla tr:hover td.pn-c-num .pn-mini{display:inline-flex;}
  .pn-tabla td.pn-c-fin{font-family:'IBM Plex Mono',monospace;font-size:14.5px;font-weight:800;}
  .pn-tabla thead th.pn-c-fin{background:oklch(90% 0.04 160);color:${TINTA};font-size:12px;text-transform:uppercase;letter-spacing:.05em;}
  .pn-celda{width:100%;height:34px;border:none;background:transparent;text-align:center;font-family:'IBM Plex Mono',monospace;font-size:13.5px;color:${TINTA};padding:0 6px;box-sizing:border-box;display:block;}
  .pn-celda.baja{color:${ROJO};font-weight:700;}
  .pn-celda.cod{font-style:italic;text-decoration:underline dotted oklch(70% 0.03 160);text-underline-offset:3px;}
  .pn-cod{padding:6px 10px;border-radius:8px;border:1.5px solid oklch(85% 0.03 160);background:#fff;font-family:'IBM Plex Mono',monospace;font-weight:800;font-size:13px;color:oklch(30% 0.04 160);cursor:pointer;}
  .pn-cod.on{background:oklch(42% 0.1 160);border-color:oklch(42% 0.1 160);color:#fff;}
  .pn-celda:focus{outline:2px solid ${ACENTO_BG};outline-offset:-2px;background:oklch(100% 0 0);}
  .pn-c-nom .pn-celda{text-align:left;font-family:inherit;font-weight:600;padding:0 10px;}
  .pn-celda::placeholder{color:oklch(78% 0.015 160);font-weight:500;}
  .pn-tabla tbody tr:hover td{background:oklch(97.5% 0.015 160);}
  /* Fila teñida según la nota final (suave en toda la fila, un poco más en la nota final). */
  .pn-tabla tbody tr.pn-tinte td{background:var(--pn-suave);}
  .pn-tabla tbody tr.pn-tinte:hover td{background:var(--pn-hover);}
  .pn-tabla tbody tr.pn-tinte td.pn-c-fin{background:var(--pn-fin);}
  .pn-col{min-width:78px;}
  .pn-mini{width:22px;height:22px;border-radius:6px;border:none;background:transparent;color:${TINTA3};cursor:pointer;display:inline-flex;align-items:center;justify-content:center;padding:0;flex:none;}
  .pn-mini:hover{background:oklch(88% 0.04 160);color:${TINTA};}
  .pn-mini.peligro:hover{background:oklch(93% 0.05 25);color:${ROJO};}
  .pn-colnom{border:none;background:transparent;font:inherit;color:inherit;cursor:pointer;padding:2px 4px;border-radius:5px;max-width:110px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
  .pn-colnom:hover{background:oklch(88% 0.04 160);color:${TINTA};}
  .pn-th-col{display:flex;align-items:center;justify-content:center;gap:1px;padding:0 4px;}
  .pn-th-col .pn-mini{opacity:0;width:18px;height:18px;}
  .pn-th-col:hover .pn-mini,.pn-th-col .pn-mini:focus{opacity:1;}
  .pn-pct{font-family:'IBM Plex Mono',monospace;font-size:10.5px;font-weight:700;color:${ACENTO};background:oklch(97% 0.02 160);border-radius:5px;padding:1px 5px;white-space:nowrap;}
  .pn-menu{position:absolute;right:0;top:calc(100% + 6px);z-index:95;min-width:min(250px, calc(100vw - 16px));width:max-content;max-width:min(340px, calc(100vw - 16px));box-sizing:border-box;overscroll-behavior:contain;background:${PAPEL};border:1px solid ${BORDE};border-radius:11px;padding:5px;box-shadow:0 14px 36px oklch(25% 0.04 160 / 0.24);}
  .pn-menu button{width:100%;display:flex;align-items:center;gap:9px;padding:9px 10px;border:none;background:transparent;border-radius:7px;font-family:inherit;font-size:13.5px;font-weight:600;color:${TINTA};cursor:pointer;text-align:left;}
  .pn-menu button:hover{background:oklch(94% 0.02 160);}
  .pn-menu button.peligro{color:${ROJO};}
  .pn-menu .pn-op-sub{display:block;font-size:11.5px;font-weight:500;color:${TINTA3};margin-top:1px;}
  .pn-btn:hover{border-color:${ACENTO_BG};color:${ACENTO};}

  /* ----- cabecera de la planilla: nombre + selector arriba, acciones abajo ----- */
  .pn-cab-wrap{margin-bottom:14px;}
  .pn-cab{display:flex;align-items:flex-start;gap:10px 18px;}
  .pn-cab-info{flex:1;min-width:0;}
  .pn-cab-sel{flex:none;width:min(240px,40%);}
  .pn-acciones{display:flex;flex-wrap:wrap;align-items:stretch;gap:8px;margin-top:12px;}
  .pn-acciones .pn-btn{position:relative;}
  .pn-mas{margin-left:auto;}
  .pn-mas .pn-btn{height:100%;}
  .pn-t-corto{display:none;}
  .pn-activo{width:8px;height:8px;border-radius:50%;background:oklch(62% 0.15 150);flex:none;}
  /* Angosto (celular o pantalla dividida): selector arriba a todo lo ancho y acciones en cuadrícula. */
  /* La clase .angosta la pone un ResizeObserver según el ancho real (sirve también en pantalla dividida). */
  .angosta .pn-cab{flex-direction:column;align-items:stretch;}
  .angosta .pn-cab-sel{order:-1;width:100%;}
  .angosta .pn-acciones{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px;margin-top:10px;}
  .angosta .pn-mas{margin-left:0;}
  .angosta .pn-acciones .pn-btn{flex-direction:column;justify-content:center;gap:4px !important;padding:9px 4px !important;font-size:11.5px !important;width:100%;min-height:58px;white-space:normal;text-align:center;line-height:1.15;}
  .angosta .pn-t-largo{display:none;}
  .angosta .pn-t-corto{display:inline;}
  .angosta .pn-activo{position:absolute;top:7px;right:7px;}
  .pn-rep{position:absolute;right:5px;top:50%;transform:translateY(-50%);width:26px;height:26px;border-radius:7px;border:1px solid ${BORDE};background:${PAPEL};color:${ACENTO};cursor:pointer;display:none;align-items:center;justify-content:center;padding:0;}
  .pn-rep:hover{background:oklch(93% 0.04 160);}
  .pn-tabla tr:hover .pn-rep,.pn-rep:focus{display:flex;}
  .pn-tabs{display:flex;gap:4px;padding:4px;border-radius:11px;background:oklch(93% 0.02 160);}
  .pn-tabs button{flex:1;display:flex;align-items:center;justify-content:center;gap:6px;padding:9px 8px;border-radius:8px;border:none;background:transparent;color:${TINTA2};font-size:13.5px;font-weight:700;cursor:pointer;font-family:inherit;}
  .pn-tabs button.on{background:${PAPEL};color:${ACENTO};box-shadow:0 1px 3px oklch(30% 0.04 160 / 0.15);}
  .pn-chip{padding:5px 10px;border-radius:999px;border:1.5px solid ${BORDE};background:${PAPEL};color:${TINTA2};font-size:12px;font-weight:700;cursor:pointer;font-family:inherit;}
  .pn-chip.on{border-color:${ACENTO_BG};color:${ACENTO};background:oklch(96% 0.03 160);}
  /* Inasistencias: indicador morado junto al nombre (no cambia los colores de las notas). */
  .pn-falt{display:inline-block;padding:1px 6px;border-radius:999px;background:${MORADO.bg};color:${MORADO.tinta};font-family:'IBM Plex Mono',monospace;font-size:10.5px;font-weight:800;white-space:nowrap;line-height:1.5;pointer-events:none;}
  .pn-c-nom .pn-falt.abs{position:absolute;right:36px;top:50%;transform:translateY(-50%);}

  /* ----- celular: solo lo necesario ----- */
  .pn-movil .pn-c-num{display:none;}
  .pn-movil .pn-c-nom{left:0;width:112px;min-width:112px;max-width:112px;}
  .pn-movil .pn-c-fin{width:62px;min-width:62px;}
  .pn-movil .pn-tabla thead th.pn-c-fin{font-size:10px;letter-spacing:.02em;}
  .pn-movil .pn-col{min-width:54px;}
  .pn-movil .pn-celda{height:42px;font-size:15px;}
  .pn-movil .pn-colnom{max-width:58px;font-size:10.5px;padding:2px;}
  .pn-movil .pn-th-col .pn-mini{display:none;}
  .pn-movil .pn-pct{font-size:9.5px;padding:1px 3px;}
  .pn-movil .pn-wrap{max-height:calc(100vh - 250px);border-radius:10px;}
  .pn-corto{width:100%;height:42px;border:none;background:transparent;text-align:left;padding:0 8px;font:inherit;font-weight:700;font-size:13.5px;color:${TINTA};cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;display:block;}
  .pn-corto.vacio{color:oklch(75% 0.015 160);font-weight:500;}
  .pn-corto:active{background:oklch(93% 0.03 160);}

  /* ----- impresión: solo la planilla, limpia ----- */
  .pn-impresion{display:none;}
  @media print{
    body.pn-imprimiendo > *:not(.pn-impresion){display:none !important;}
    body.pn-imprimiendo .pn-impresion{display:block !important;}
    body.pn-imprimiendo{background:#fff !important;}
    @page{size:landscape;margin:10mm;}
  }
  .pn-impresion{font-family:'Manrope',Arial,sans-serif;color:#111;-webkit-print-color-adjust:exact;print-color-adjust:exact;}
  .pn-impresion h1{font-family:'Fraunces',Georgia,serif;font-size:17px;margin:0 0 2px;}
  .pn-impresion .pn-imp-sub{font-size:10.5px;color:#555;margin-bottom:8px;}
  .pn-impresion table{border-collapse:collapse;width:100%;font-size:10px;}
  .pn-impresion th,.pn-impresion td{border:1px solid #9aa59e;padding:3px 4px;text-align:center;height:15px;}
  .pn-impresion th{background:#e4efe7;font-weight:700;}
  .pn-impresion td.nom{text-align:left;min-width:150px;}
  .pn-impresion td.fin{font-weight:700;}
  .pn-impresion tr{page-break-inside:avoid;}
  .pn-impresion thead{display:table-header-group;}
`);

/* ---------- utilidades ---------- */
// Los cálculos (nota final, colores, números) están en notas-calculo.js.
const esc = (t) => String(t == null ? "" : t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const tieneDatos = (f) => !!(f.nombre && f.nombre.trim()) || Object.values(f.v || {}).some(x => String(x).trim());
const columnasNuevas = (n, desde = 0) => Array.from({ length: n }, (_, i) => ({ id: uid(), nombre: "Nota " + (desde + i + 1) }));
/** Celular: pantalla angosta. */
const esMovil = () => typeof window !== "undefined" && window.innerWidth < 640;
// nombreCorto() ("Pérez A.") está en selector-estudiante.js: también lo usan el croquis y la asistencia.
/** Lee una clave de datos una vez (para juntar la asistencia de otra planilla). */
function leerUnaVez(clave) {
  return new Promise(res => {
    let listo = false, dejar = null;
    dejar = watch([clave], d => {
      if (listo) return;
      listo = true;
      res(d[clave]);
      setTimeout(() => dejar && dejar());
    });
  });
}
const fechaTexto = () => new Date().toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric" });
const hora = (ms) => new Date(ms).toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit" });

/** La planilla como tabla: dos filas de encabezado y el cuerpo (para Excel e impresión). */
function comoTabla(p, filas) {
  const cab1 = ["#", "Nombre"], cab2 = ["", ""], combinar = ["A1:A2", "B1:B2"];
  let col = 2;
  p.rejillas.forEach(r => {
    const n = r.columnas.length;
    cab1.push(r.nombre + (tienePeso(r) ? " (" + fmtNum(r.peso) + "%)" : ""), ...Array(n - 1).fill(""));
    cab2.push(...r.columnas.map(c => c.nombre + (tienePeso(c) ? " (" + fmtNum(c.peso) + "%)" : "")));
    if (n > 1) combinar.push(letraColumna(col) + "1:" + letraColumna(col + n - 1) + "1");
    col += n;
  });
  cab1.push("Nota final");
  cab2.push("");
  combinar.push(letraColumna(col) + "1:" + letraColumna(col) + "2");
  const cuerpo = filas.map((f, i) => {
    const fila = [i + 1, f.nombre || ""];
    p.rejillas.forEach(r => r.columnas.forEach(c => {
      const v = f.v && f.v[c.id];
      const { n, cods } = leerNota(v);
      // Con SE, ET o BC se deja ver lo escrito y la nota que cuenta: "4,5 ET = 3,8".
      fila.push(n === null ? (v || "") : cods.length ? String(v).trim().toUpperCase() + " = " + fmtNum(n) : n);
    }));
    const fin = notaFinal(p, f);
    fila.push(fin === null ? "" : { v: unDecimal(fin), color: colorDe(p, fin) });
    return fila;
  });
  return { cab1, cab2, cuerpo, combinar, total: col + 1 };
}

export default class Notas extends Component {
  state = {
    loaded: false,
    planillas: [],
    selId: (() => { try { return localStorage.getItem(ULTIMA); } catch { return null; } })(),
    filas: [], filasDe: null,
    buscar: "",
    nueva: null,        // { nombre, rejillas:[{ nombre, columnas }], filas, listado }
    pesos: null,        // { aprobar, alto, rejillas:[{ id, nombre, peso, abierta, columnas:[{ id, nombre, peso }] }] }
    menu: null,         // "planilla"
    sinGuardar: false, proximo: 0, guardadoEn: 0,
    movil: esMovil(),   // celular: apellido corto, sin "#", celdas más grandes
    foco: null,         // celular: { fid, col } de la celda en edición (para mostrar el nombre completo)
    estudiante: null,   // celular: { id, nombre } en edición
    columna: null,      // { rid, cid, nombre, descripcion, fecha } en edición
    reporte: null,      // { fid, via: "pdf"|"whatsapp"|"correo", acudiente, telefono, correo, motivo, texto, editado }
    enlace: false,      // ventana "Notas en línea" (enlace + QR para estudiantes)
    enlaceQR: null,     // { url, img }
    qrGrande: false,    // QR a pantalla completa (para proyectar en el tablero)
    publicadoEn: 0,     // última vez que se actualizó el enlace de notas
    pestana: "notas",   // "notas" | "asistencia" (subplanilla de la misma planilla)
    asist: [], asistDe: null,   // tomas de asistencia del grupo `asistDe`
    toma: false,        // ventana «Tomar asistencia»
    croquisEd: false,   // ventana «Editar croquis»
    compartir: false    // ventana «Asistencia del curso» (compartir con otras planillas)
  };

  componentDidMount() {
    this.dejar = watch([K_INDICE], d => {
      const planillas = d[K_INDICE];
      const sel = planillas.some(p => p.id === this.state.selId) ? this.state.selId : (planillas[0] ? planillas[0].id : null);
      this.setState({ loaded: true, planillas, selId: sel });
      this.seguir(sel);
      this.seguirAsist(grupoDe(planillas.find(p => p.id === sel)));
    });
    // Ctrl+P (o el botón) imprime solo la planilla.
    this.antesImprimir = () => this.prepararImpresion();
    this.despuesImprimir = () => this.quitarImpresion();
    // Si se cierra o se esconde la pestaña, se guarda lo pendiente.
    this.alSalir = () => this.guardarAhora();
    this.alOcultar = () => { if (document.visibilityState === "hidden") this.guardarAhora(); };
    // Detector de celular: cambia la vista al girar o cambiar el tamaño.
    this.alRedimensionar = () => { const m = esMovil(); if (m !== this.state.movil) this.setState({ movil: m, foco: null }); };
    window.addEventListener("beforeprint", this.antesImprimir);
    window.addEventListener("afterprint", this.despuesImprimir);
    window.addEventListener("pagehide", this.alSalir);
    window.addEventListener("resize", this.alRedimensionar);
    document.addEventListener("visibilitychange", this.alOcultar);
    // Bandeja: lo que llega de otros módulos entra a la planilla abierta.
    this.dejarRecibir = [
      recibirEn("notas", "actividad", (d) => this.recibirActividad(d)),
      recibirEn("notas", "participacion", (d) => this.recibirParticipacion(d))
    ];
  }
  /** La cabecera se ordena según su ancho real (celular o pantalla dividida = angosta). */
  medirCabecera = (el) => {
    if (this.obsCabecera) { this.obsCabecera.disconnect(); this.obsCabecera = null; }
    if (!el) return;
    const medir = (w) => { const a = w < 640; if (a !== !!this.state.cabAngosta) this.setState({ cabAngosta: a }); };
    medir(el.clientWidth);
    if (typeof ResizeObserver === "undefined") return;
    this.obsCabecera = new ResizeObserver(([e]) => medir(e.contentRect.width));
    this.obsCabecera.observe(el);
  };
  componentWillUnmount() {
    if (this.obsCabecera) this.obsCabecera.disconnect();
    this.dejarRecibir.forEach(f => f());
    this.guardarAhora();
    this.dejar && this.dejar();
    this.dejarFilas && this.dejarFilas();
    this.dejarAsist && this.dejarAsist();
    window.removeEventListener("beforeprint", this.antesImprimir);
    window.removeEventListener("afterprint", this.despuesImprimir);
    window.removeEventListener("pagehide", this.alSalir);
    window.removeEventListener("resize", this.alRedimensionar);
    document.removeEventListener("visibilitychange", this.alOcultar);
    this.quitarImpresion();
  }

  /** Escucha las filas de la planilla elegida. */
  seguir(id) {
    if (id === this.filasId) return;
    this.dejarFilas && this.dejarFilas();
    this.dejarFilas = null;
    this.filasId = id;
    if (!id) { this.setState({ filas: [], filasDe: null }); return; }
    this.dejarFilas = watch([KF(id)], d => {
      if (this.filasId !== id) return;
      // Con cambios pendientes, manda lo de esta pantalla (se guarda en el próximo turno).
      if (this.pendiente === id && this.state.filasDe === id) return;
      this.setState({ filas: d[KF(id)], filasDe: id });
    });
  }
  /** Escucha la asistencia del grupo de la planilla elegida (puede ser compartida con otras del curso). */
  seguirAsist(g) {
    if (g === this.asistId) return;
    // Si quedaba algo sin guardar del grupo anterior, se guarda antes de cambiar.
    if (this.pendienteAsist && this.pendienteAsist === this.asistId && this.asistPend) saveList(KA(this.asistId), this.asistPend);
    this.pendienteAsist = null;
    this.asistPend = null;
    this.dejarAsist && this.dejarAsist();
    this.dejarAsist = null;
    this.asistId = g;
    if (!g) { this.setState({ asist: [], asistDe: null }); return; }
    this.dejarAsist = watch([KA(g)], d => {
      if (this.asistId !== g) return;
      // Con cambios pendientes, manda lo de esta pantalla (igual que con las notas).
      if (this.pendienteAsist === g && this.state.asistDe === g) return;
      this.setState({ asist: d[KA(g)], asistDe: g });
    });
  }
  elegir(id, ancla) {
    this.guardarAhora();
    const p = this.state.planillas.find(x => x.id === id);
    this.setState({ selId: id, buscar: "", menu: null });
    try { localStorage.setItem(ULTIMA, id); } catch {}
    this.seguir(id);
    this.seguirAsist(grupoDe(p));
    if (p && ancla) notificar("Abriendo «" + p.nombre + "»", ancla, "info");
  }
  actual() { return this.state.planillas.find(p => p.id === this.state.selId) || null; }

  /* ----- guardar ----- */
  // Las filas (nombres y notas) quedan en pantalla al instante y se guardan
  // todas juntas cada 3 minutos.
  guardarFilas(filas) {
    this.setState({ filas });
    this.pendiente = this.state.selId;
    this.programarGuardado();
  }
  /** La asistencia usa el mismo guardado por lotes que las notas (cada 3 minutos, al salir, «Guardar ahora»). */
  guardarAsist(tomas) {
    this.asistPend = tomas;
    this.setState({ asist: tomas });
    this.pendienteAsist = this.asistId;
    this.programarGuardado();
  }
  /** Las tomas que se ven ahora (incluye cambios aún sin guardar). */
  tomas() { return this.pendienteAsist && this.asistPend ? this.asistPend : this.state.asist; }
  programarGuardado() {
    if (!this.timer) {
      this.timer = setTimeout(() => this.guardarAhora(this.indicador, true), CADA);
      this.setState({ sinGuardar: true, proximo: Date.now() + CADA });
    }
  }
  guardarAhora(ancla, avisar) {
    clearTimeout(this.timer);
    this.timer = null;
    const id = this.pendiente, ga = this.pendienteAsist;
    if (!id && !ga) { if (avisar && ancla) notificar("No hay cambios por guardar", ancla, "info"); return; }
    this.pendiente = null;
    if (id && this.state.filasDe === id) {
      saveList(KF(id), this.state.filas);
      this.publicar(id);   // el enlace de notas se actualiza con cada guardado
    }
    if (ga) {
      if (this.asistId === ga && this.asistPend) saveList(KA(ga), this.asistPend);
      this.pendienteAsist = null;
      this.asistPend = null;
    }
    this.setState({ sinGuardar: false, guardadoEn: Date.now() });
    if (avisar) notificar("Cambios guardados", ancla || this.indicador);
  }
  guardarPlanilla(p) {
    const planillas = this.state.planillas.map(x => x.id === p.id ? p : x);
    this.setState({ planillas });
    saveList(K_INDICE, planillas);
    if (p.publico) {
      clearTimeout(this.timerPub);
      this.timerPub = setTimeout(() => this.publicar(p.id), 1200);
    }
  }

  /* ----- notas en línea para estudiantes (un enlace por planilla, todo el periodo) ----- */
  docente() { return ((this.props.sesion && this.props.sesion.perfil) || {}).nombre || ""; }
  /** Copia la planilla `id` al enlace público, si está activo. */
  publicar(id, ancla) {
    const p = this.state.planillas.find(x => x.id === id);
    if (!p || !p.publico || this.state.filasDe !== id) return Promise.resolve(false);
    return publicarNotas(p, this.state.filas, this.docente())
      .then(ok => { if (ok) this.setState({ publicadoEn: Date.now() }); return ok; })
      .catch(err => {
        console.error(err);
        notificar("No se pudo actualizar el enlace de notas. Revisa la conexión o publica las reglas de Firestore.", ancla || this.indicador, "error");
        return false;
      });
  }
  abrirEnlace() { this.setState({ menu: null, enlace: true }); }
  async activarEnlace(ancla) {
    const p = { ...this.actual(), publico: { codigo: codigoPublico(), sal: codigoPublico(), completo: false, creado: Date.now() } };
    this.guardarPlanilla(p);
    clearTimeout(this.timerPub);
    const ok = await publicarNotas(p, this.state.filas, this.docente()).then(() => true).catch(err => { console.error(err); return false; });
    if (ok) { this.setState({ publicadoEn: Date.now() }); notificar("Enlace de notas activado", ancla); }
    else notificar("No se pudo activar. Publica las reglas de Firestore (bloque notas_publicas) y revisa la conexión.", ancla, "error");
  }
  async cambiarEnlace(ancla) {
    const ok = await confirmar({
      titulo: "¿Crear un enlace nuevo?",
      mensaje: "El enlace y el QR actuales dejan de funcionar. Tendrás que compartir el nuevo con los estudiantes.",
      aceptar: "Crear enlace nuevo", peligro: true
    });
    if (!ok) return;
    const viejo = this.actual().publico.codigo;
    const p = { ...this.actual(), publico: { ...this.actual().publico, codigo: codigoPublico(), sal: codigoPublico(), creado: Date.now() } };
    this.guardarPlanilla(p);
    clearTimeout(this.timerPub);
    publicarNotas(p, this.state.filas, this.docente())
      .then(() => { this.setState({ publicadoEn: Date.now() }); notificar("Enlace nuevo creado; el anterior ya no funciona", ancla); })
      .catch(err => { console.error(err); notificar("No se pudo crear el enlace nuevo", ancla, "error"); });
    quitarPublicacion(viejo).catch(() => {});
  }
  async desactivarEnlace(ancla) {
    const ok = await confirmar({
      titulo: "¿Desactivar el enlace de notas?",
      mensaje: "Los estudiantes dejan de ver sus notas con este enlace y su QR. Puedes activar uno nuevo cuando quieras.",
      aceptar: "Desactivar", peligro: true
    });
    if (!ok) return;
    const p = this.actual();
    const { publico, ...resto } = p;
    clearTimeout(this.timerPub);
    this.guardarPlanilla(resto);
    quitarPublicacion(publico.codigo).catch(err => console.error(err));
    this.setState({ qrGrande: false });
    notificar("Enlace de notas desactivado", ancla);
  }
  permitirCompleta(completo, ancla) {
    const p = this.actual();
    this.guardarPlanilla({ ...p, publico: { ...p.publico, completo } });
    notificar(completo ? "Se puede ver y proyectar la planilla completa" : "Cada estudiante ve solo sus notas", ancla);
  }
  /** Imagen del QR (se pide una vez por enlace). */
  pedirQR(url) {
    if (this.qrPedido === url) return;
    this.qrPedido = url;
    qrDataURL(url, 10).then(img => this.setState({ enlaceQR: { url, img } })).catch(() => { this.qrPedido = null; });
  }
  /** Matriz del QR para dibujarlo en el PDF (necesita la librería ya cargada). */
  matrizQR(texto) {
    if (!texto || !window.qrcode) return null;
    try {
      const q = window.qrcode(0, "M");
      q.addData(texto);
      q.make();
      const n = q.getModuleCount();
      return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => q.isDark(r, c)));
    } catch { return null; }
  }

  /* ----- nueva planilla (configuración única) ----- */
  abrirNueva() {
    this.setState({ menu: null, nueva: {
      nombre: "",
      rejillas: [{ nombre: SUGERIDOS[0], columnas: 3 }, { nombre: SUGERIDOS[1], columnas: 3 }],
      filas: 30, listado: ""
    } });
  }
  setNueva(campo, valor) { this.setState(s => ({ nueva: { ...s.nueva, [campo]: valor } })); }
  cantidadRejillas(n) {
    n = Math.max(1, Math.min(MAX_REJILLAS, parseInt(n, 10) || 1));
    this.setState(s => {
      const r = s.nueva.rejillas.slice(0, n);
      while (r.length < n) r.push({ nombre: SUGERIDOS[r.length] || "Rejilla " + (r.length + 1), columnas: 3 });
      return { nueva: { ...s.nueva, rejillas: r } };
    });
  }
  setRejilla(i, campo, valor) {
    this.setState(s => ({ nueva: { ...s.nueva, rejillas: s.nueva.rejillas.map((r, j) => j === i ? { ...r, [campo]: valor } : r) } }));
  }
  crearPlanilla = (e) => {
    const ancla = lugar(e);
    const n = this.state.nueva;
    const nombre = n.nombre.trim();
    if (!nombre) { notificar("Escribe el nombre de la planilla", ancla, "error"); return; }
    if (this.state.planillas.some(p => p.nombre.trim().toLowerCase() === nombre.toLowerCase())) {
      notificar("Ya tienes una planilla llamada «" + nombre + "»", ancla, "error"); return;
    }
    if (n.rejillas.some(r => !r.nombre.trim())) { notificar("Escribe el nombre de cada rejilla", ancla, "error"); return; }
    const nombres = nombresDeListado(n.listado);
    const total = Math.max(parseInt(n.filas, 10) || 0, nombres.length);
    if (total < 1) { notificar("Indica cuántas filas necesitas", ancla, "error"); return; }
    if (total > MAX_FILAS) { notificar("Máximo " + MAX_FILAS + " filas por planilla", ancla, "error"); return; }

    const id = uid();
    const p = {
      id, nombre, creada: Date.now(), aprobar: APROBAR, alto: ALTO,
      rejillas: n.rejillas.map(r => ({
        id: uid(), nombre: r.nombre.trim(),
        columnas: columnasNuevas(Math.max(1, Math.min(MAX_COLUMNAS, parseInt(r.columnas, 10) || 1)))
      }))
    };
    const filas = Array.from({ length: total }, (_, i) => ({ id: uid(), nombre: nombres[i] || "", v: {} }));
    this.guardarAhora();
    saveList(KF(id), filas);
    const planillas = [...this.state.planillas, p];
    saveList(K_INDICE, planillas);
    this.setState({ planillas, nueva: null });
    this.elegir(id);
    notificar("Planilla «" + nombre + "» creada · " + plural(p.rejillas.length, "rejilla") + " · " + plural(total, "fila"), ancla);
  };

  /* ----- planilla ----- */
  async renombrarPlanilla(ancla) {
    this.setState({ menu: null });
    const p = this.actual();
    const nombre = await pedirTexto({
      titulo: "Nombre de la planilla", valor: p.nombre,
      validar: (v) => !v ? "Escribe un nombre" : this.state.planillas.some(x => x.id !== p.id && x.nombre.trim().toLowerCase() === v.toLowerCase()) ? "Ya existe una planilla con ese nombre" : ""
    });
    if (!nombre || nombre === p.nombre) return;
    this.guardarPlanilla({ ...p, nombre });
    notificar("Planilla renombrada a «" + nombre + "»", ancla);
  }
  async eliminarPlanilla(ancla) {
    this.setState({ menu: null });
    const p = this.actual();
    const ok = await confirmar({
      titulo: "¿Eliminar la planilla «" + p.nombre + "»?",
      mensaje: "Se borran todas sus filas y notas" + (p.publico ? ", y su enlace de notas deja de funcionar" : "") + ". Si las necesitas, primero expórtala a Excel. Esta acción no se puede deshacer.",
      aceptar: "Eliminar planilla", peligro: true
    });
    if (!ok) return;
    if (p.publico) { clearTimeout(this.timerPub); quitarPublicacion(p.publico.codigo).catch(() => {}); }
    // Asistencia: si otra planilla del curso la comparte, se guarda y se conserva; si no, se borra.
    const g = grupoDe(p);
    const compartida = this.state.planillas.some(x => x.id !== p.id && grupoDe(x) === g);
    if (this.pendienteAsist === g) {
      if (compartida && this.asistPend) saveList(KA(g), this.asistPend);
      this.pendienteAsist = null;
      this.asistPend = null;
    }
    if (!compartida) saveList(KA(g), []);
    if (this.pendiente === p.id || !this.pendiente) { clearTimeout(this.timer); this.timer = null; this.pendiente = null; }
    saveList(KF(p.id), []);
    const planillas = this.state.planillas.filter(x => x.id !== p.id);
    saveList(K_INDICE, planillas);
    const sig = planillas[0] ? planillas[0].id : null;
    this.setState({ planillas, selId: sig, buscar: "", sinGuardar: false });
    this.seguir(sig);
    this.seguirAsist(grupoDe(planillas[0]));
    notificar("Planilla «" + p.nombre + "» eliminada", ancla);
  }

  /* ----- porcentajes y nota para aprobar ----- */
  abrirPesos() {
    const p = this.actual();
    const t = (x) => tienePeso(x) ? fmtNum(x.peso) : "";
    this.setState({ menu: null, pesos: {
      aprobar: fmtNum(aprobarDe(p)), alto: fmtNum(altoDe(p)),
      rejillas: p.rejillas.map(r => ({
        id: r.id, nombre: r.nombre, peso: t(r), abierta: r.columnas.some(tienePeso),
        columnas: r.columnas.map(c => ({ id: c.id, nombre: c.nombre, peso: t(c) }))
      }))
    } });
  }
  setPesos(cambio) { this.setState(s => ({ pesos: { ...s.pesos, ...cambio } })); }
  setPesoRejilla(rid, cambio) {
    this.setState(s => ({ pesos: { ...s.pesos, rejillas: s.pesos.rejillas.map(r => r.id === rid ? { ...r, ...cambio } : r) } }));
  }
  setPesoColumna(rid, cid, peso) {
    this.setState(s => ({ pesos: { ...s.pesos, rejillas: s.pesos.rejillas.map(r => r.id !== rid ? r : { ...r, columnas: r.columnas.map(c => c.id === cid ? { ...c, peso } : c) }) } }));
  }
  /** Repite el 100 % en partes iguales. */
  repartir(lista) {
    const n = lista.length, base = Math.floor(10000 / n) / 100;
    return lista.map((x, i) => fmtNum(i === n - 1 ? redondear(100 - base * (n - 1)) : base));
  }
  /** Revisa un grupo de porcentajes: todos vacíos (valen igual) o todos llenos y sumando 100. */
  revisarGrupo(lista, que) {
    const vacios = lista.filter(x => !String(x.peso).trim()).length;
    if (vacios === lista.length) return { pesos: lista.map(() => null) };
    if (vacios) return { error: "Escribe el porcentaje de " + que + ", o déjalos todos vacíos para que valgan igual" };
    const pesos = lista.map(x => numero(x.peso));
    if (pesos.some(v => v === null || v < 0 || v > 100)) return { error: "Cada porcentaje de " + que + " debe ser un número de 0 a 100" };
    const suma = redondear(pesos.reduce((s, v) => s + v, 0));
    if (Math.abs(suma - 100) > 0.01) return { error: "Los porcentajes de " + que + " suman " + fmtNum(suma) + "%; deben sumar 100%" };
    return { pesos };
  }
  guardarPesos = (e) => {
    const ancla = lugar(e);
    const ps = this.state.pesos;
    const aprobar = numero(ps.aprobar), alto = numero(ps.alto);
    if (aprobar === null) { notificar("Escribe la nota mínima para aprobar", ancla, "error"); return; }
    if (alto === null || alto <= aprobar) { notificar("La nota para verde debe ser mayor que la de aprobar", ancla, "error"); return; }
    const reji = this.revisarGrupo(ps.rejillas, "las rejillas");
    if (reji.error) { notificar(reji.error, ancla, "error"); return; }
    const cols = {};
    for (const r of ps.rejillas) {
      const c = this.revisarGrupo(r.columnas, "«" + r.nombre + "»");
      if (c.error) { notificar(c.error, ancla, "error"); return; }
      cols[r.id] = new Map(r.columnas.map((x, j) => [x.id, c.pesos[j]]));
    }
    const p = this.actual();
    const sinPeso = (x) => { const { peso, ...resto } = x; return resto; };
    const conPeso = (x, w) => w === null ? sinPeso(x) : { ...x, peso: w };
    const rejillas = p.rejillas.map(r => {
      const i = ps.rejillas.findIndex(x => x.id === r.id);
      if (i === -1) return r;
      const cp = cols[r.id];
      return conPeso({ ...r, columnas: r.columnas.map(c => conPeso(c, cp.has(c.id) ? cp.get(c.id) : null)) }, reji.pesos[i]);
    });
    this.guardarPlanilla({ ...p, aprobar, alto, rejillas });
    this.setState({ pesos: null });
    notificar("Porcentajes guardados · la nota final se recalculó", ancla);
  };

  /* ----- rejillas y columnas ----- */
  async agregarRejilla(ancla) {
    this.setState({ menu: null });
    const p = this.actual();
    if (p.rejillas.length >= MAX_REJILLAS) { notificar("Máximo " + MAX_REJILLAS + " rejillas", ancla, "error"); return; }
    const nombre = await pedirTexto({ titulo: "Nueva rejilla", mensaje: "Se añade al final con 3 columnas. Si usas porcentajes, revísalos después.", placeholder: SUGERIDOS[p.rejillas.length] || "Ej. Desempeños", validar: (v) => v ? "" : "Escribe un nombre" });
    if (!nombre) return;
    this.guardarPlanilla({ ...p, rejillas: [...p.rejillas, { id: uid(), nombre, columnas: columnasNuevas(3) }] });
    notificar("Rejilla «" + nombre + "» añadida", ancla);
  }
  async renombrarRejilla(r, ancla) {
    const nombre = await pedirTexto({ titulo: "Nombre de la rejilla", valor: r.nombre, validar: (v) => v ? "" : "Escribe un nombre" });
    if (!nombre || nombre === r.nombre) return;
    const p = this.actual();
    this.guardarPlanilla({ ...p, rejillas: p.rejillas.map(x => x.id === r.id ? { ...x, nombre } : x) });
    notificar("Rejilla renombrada a «" + nombre + "»", ancla);
  }
  async eliminarRejilla(r, ancla) {
    const p = this.actual();
    if (p.rejillas.length === 1) { notificar("La planilla necesita al menos una rejilla", ancla, "error"); return; }
    const ids = new Set(r.columnas.map(c => c.id));
    const conNotas = this.state.filas.filter(f => Object.keys(f.v || {}).some(k => ids.has(k))).length;
    const ok = await confirmar({
      titulo: "¿Eliminar la rejilla «" + r.nombre + "»?",
      mensaje: "Se borran sus " + plural(r.columnas.length, "columna") + (conNotas ? " y las notas de " + plural(conNotas, "estudiante") : "") + ". Si usas porcentajes, revísalos después. Esta acción no se puede deshacer.",
      aceptar: "Eliminar rejilla", peligro: true
    });
    if (!ok) return;
    this.guardarPlanilla({ ...p, rejillas: p.rejillas.filter(x => x.id !== r.id) });
    if (conNotas) this.guardarFilas(this.limpiarValores(ids));
    notificar("Rejilla «" + r.nombre + "» eliminada", ancla);
  }
  agregarColumna(r, ancla) {
    const p = this.actual();
    if (r.columnas.length >= MAX_COLUMNAS) { notificar("Máximo " + MAX_COLUMNAS + " columnas por rejilla", ancla, "error"); return; }
    const usados = new Set(r.columnas.map(c => c.nombre));
    let k = r.columnas.length;
    while (usados.has("Nota " + (k + 1))) k++;
    const col = columnasNuevas(1, k)[0];
    this.guardarPlanilla({ ...p, rejillas: p.rejillas.map(x => x.id === r.id ? { ...x, columnas: [...x.columnas, col] } : x) });
    notificar("Columna «" + col.nombre + "» añadida a " + r.nombre + (r.columnas.some(tienePeso) ? " · revisa sus porcentajes" : ""), ancla);
  }
  /* Actividad (columna): título corto, fecha y descripción (la descripción solo sale en el reporte). */
  abrirColumna(r, c) {
    this.setState({ columna: { rid: r.id, rejilla: r.nombre, cid: c.id, nombre: c.nombre, descripcion: c.descripcion || "", fecha: c.fecha || "" } });
  }
  setColumna(cambio) { this.setState(s => ({ columna: { ...s.columna, ...cambio } })); }
  guardarColumna = (e) => {
    const ancla = lugar(e);
    const ec = this.state.columna;
    const nombre = ec.nombre.trim();
    if (!nombre) { notificar("Escribe el título corto de la actividad", ancla, "error"); return; }
    const p = this.actual();
    const cambiar = (y) => {
      const n = { ...y, nombre };
      const d = ec.descripcion.trim();
      if (d) n.descripcion = d; else delete n.descripcion;
      if (ec.fecha) n.fecha = ec.fecha; else delete n.fecha;
      return n;
    };
    this.guardarPlanilla({ ...p, rejillas: p.rejillas.map(x => x.id === ec.rid ? { ...x, columnas: x.columnas.map(y => y.id === ec.cid ? cambiar(y) : y) } : x) });
    this.setState({ columna: null });
    notificar("Actividad «" + nombre + "» guardada", ancla);
  };
  async eliminarColumna(r, c, ancla) {
    if (r.columnas.length === 1) { notificar("Una rejilla necesita al menos una columna", ancla, "error"); return; }
    const conNotas = this.state.filas.filter(f => f.v && String(f.v[c.id] || "").trim()).length;
    if (conNotas) {
      const ok = await confirmar({
        titulo: "¿Eliminar la columna «" + c.nombre + "»?",
        mensaje: "Tiene notas de " + plural(conNotas, "estudiante") + ". Se borrarán. Esta acción no se puede deshacer.",
        aceptar: "Eliminar columna", peligro: true
      });
      if (!ok) return;
    }
    const p = this.actual();
    this.guardarPlanilla({ ...p, rejillas: p.rejillas.map(x => x.id === r.id ? { ...x, columnas: x.columnas.filter(y => y.id !== c.id) } : x) });
    if (conNotas) this.guardarFilas(this.limpiarValores(new Set([c.id])));
    notificar("Columna «" + c.nombre + "» eliminada", ancla);
  }
  limpiarValores(ids) {
    return this.state.filas.map(f => {
      if (!f.v || !Object.keys(f.v).some(k => ids.has(k))) return f;
      const v = { ...f.v };
      ids.forEach(k => delete v[k]);
      return { ...f, v };
    });
  }

  /* ----- interconexión: lo que llega de otros módulos (bandeja) ----- */
  // Entra siempre a la planilla ABIERTA (para usar otra, se abre primero) y por
  // el estado de esta vista, así nunca choca con el guardado cada 3 minutos.
  planillaParaRecibir() {
    const p = this.actual();
    if (!p) throw new Error("Primero crea o abre una planilla.");
    if (this.state.filasDe !== p.id) throw new Error("La planilla aún está cargando. Intenta de nuevo.");
    return p;
  }
  /** Campos «Rejilla» y «Columna» (nueva o una existente) del formulario de recibir. */
  camposDestino(p, reemplazaNotas) {
    const conNotas = (cid) => this.state.filas.filter(f => f.v && String(f.v[cid] || "").trim()).length;
    return [
      { id: "rid", label: "Rejilla", tipo: "select", valor: p.rejillas[0].id, opciones: p.rejillas.map(r => ({ valor: r.id, label: r.nombre })) },
      { id: "cid", label: "Columna", tipo: "select", valor: "nueva", opciones: (v) => {
          const r = p.rejillas.find(x => x.id === v.rid) || p.rejillas[0];
          return [{ valor: "nueva", label: "+ Columna nueva al final" }, ...r.columnas.map(c => {
            const n = conNotas(c.id);
            return { valor: c.id, label: c.nombre + (n ? " · " + plural(n, "nota") + (reemplazaNotas ? " (se reemplazan)" : "") : " · vacía") };
          })];
        } }
    ];
  }
  /** Crea la columna o cambia la elegida y guarda la planilla. Devuelve { col, rejilla }. */
  ponerColumna(rid, cid, cambios, conFecha) {
    const p = this.actual();
    const r = p.rejillas.find(x => x.id === rid) || p.rejillas[0];
    const antes = cid !== "nueva" && r.columnas.find(c => c.id === cid);
    if (!antes && r.columnas.length >= MAX_COLUMNAS) throw new Error("La rejilla «" + r.nombre + "» ya tiene " + MAX_COLUMNAS + " columnas.");
    const col = antes ? { ...antes, ...cambios } : { id: uid(), ...cambios };
    Object.keys(col).forEach(k => { if (col[k] === "") delete col[k]; });
    if (conFecha && !col.fecha) col.fecha = todayLocal();
    const columnas = antes ? r.columnas.map(c => c.id === col.id ? col : c) : [...r.columnas, col];
    this.guardarPlanilla({ ...p, rejillas: p.rejillas.map(x => x.id === r.id ? { ...x, columnas } : x) });
    return { col, rejilla: r };
  }
  otraPlanillaTexto() { return this.state.planillas.length > 1 ? " Para usar otra planilla, ábrela primero." : ""; }

  /** Diseño de Clase → columna (actividad por calificar) con su descripción. */
  async recibirActividad(d) {
    const p = this.planillaParaRecibir();
    const v = await formulario({
      titulo: "Recibir actividad por calificar", icono: "📘", color: ACENTO,
      mensaje: "Va a la planilla «" + p.nombre + "»." + this.otraPlanillaTexto(),
      campos: [
        ...this.camposDestino(p, false),
        { id: "nombre", label: "Título corto de la columna", valor: d.titulo || "",
          ayuda: (x) => x.cid === "nueva" ? "" : "La columna elegida toma este nombre; sus notas se conservan." },
        { id: "descripcion", label: "Actividad a realizar", tipo: "area", valor: d.actividad || "", ayuda: "Solo sale en el reporte a padres." }
      ],
      validar: (x) => x.nombre.trim() ? "" : "Escribe el título de la columna.",
      aceptar: "Agregar a la planilla"
    });
    if (!v) return false;
    if (!this.actual() || this.actual().id !== p.id) throw new Error("Cambiaste de planilla. Vuelve a intentarlo.");
    const { col, rejilla } = this.ponerColumna(v.rid, v.cid, { nombre: v.nombre.trim(), descripcion: v.descripcion.trim() });
    return "Actividad «" + col.nombre + "» en " + rejilla.nombre + " · " + p.nombre;
  }

  /** Participación → una columna con nota para cada estudiante (se reconocen por el nombre). */
  async recibirParticipacion(d) {
    const p = this.planillaParaRecibir();
    const regs = (d.registros || []).filter(r => r && String(r.estudiante || "").trim());
    const faltan = regs.filter(r => !buscarEstudiante(this.state.filas, r.estudiante));
    const maximo = Math.max(0, Number(d.maximo) || 0, ...regs.map(r => Number(r.puntos) || 0));
    const nota = (pts, v) => {
      const n = Math.max(0, Number(pts) || 0), min = Math.max(0, Number(v.minima) || 0);
      if (v.modo === "puntos") return unDecimal(Math.min(NOTA_MAX, Math.max(min, n)));
      const ref = v.modo === "meta" ? Number(v.meta) : maximo;
      if (!(ref > 0)) return unDecimal(min);
      return unDecimal(Math.min(NOTA_MAX, min + (NOTA_MAX - min) * n / ref));
    };
    const max = fmtNum(NOTA_MAX);
    const v = await formulario({
      titulo: "Recibir participación", icono: "🙋", color: ACENTO,
      mensaje: plural(regs.length, "estudiante") + (d.curso ? " · " + d.curso : "") + (d.periodo ? " · " + d.periodo : "") +
        "\nVa a la planilla «" + p.nombre + "»: " + (regs.length - faltan.length) + " de " + regs.length + " están en ella." + this.otraPlanillaTexto(),
      campos: [
        ...this.camposDestino(p, true),
        { id: "nombre", label: "Nombre de la columna", valor: "Participación" + (d.periodo && d.periodo !== "Todas las fechas" ? " " + d.periodo : "") },
        { id: "modo", label: "Cómo pasar los puntos a nota", tipo: "select", valor: "proporcional", opciones: [
          { valor: "proporcional", label: "Proporcional: quien más tiene (" + maximo + " pts) saca " + max },
          { valor: "meta", label: "Con una meta: tantos puntos = " + max },
          { valor: "puntos", label: "Los puntos tal cual (hasta " + max + ")" }
        ] },
        { id: "meta", label: "Puntos para sacar " + max, tipo: "numero", valor: maximo || 10, visible: (x) => x.modo === "meta" },
        { id: "minima", label: "Nota mínima", tipo: "numero", valor: 1, paso: "0.1", ayuda: "La que saca quien no tiene puntos." },
        { id: "faltan", label: "Los que no están en la planilla (" + faltan.length + ")", tipo: "select", valor: "omitir", visible: () => faltan.length > 0,
          opciones: [{ valor: "omitir", label: "No ponerlos" }, { valor: "agregar", label: "Agregarlos como filas nuevas" }],
          ayuda: faltan.slice(0, 6).map(r => r.estudiante).join(", ") + (faltan.length > 6 ? "…" : "") },
        { tipo: "info", texto: (x) => "Así queda: " + regs.slice(0, 4).map(r => r.estudiante + " " + r.puntos + " pts → " + fmtNum(nota(r.puntos, x))).join(" · ") + (regs.length > 4 ? "…" : "") }
      ],
      validar: (x) => {
        if (!x.nombre.trim()) return "Escribe el nombre de la columna.";
        if (x.modo === "meta" && !(Number(x.meta) > 0)) return "La meta debe ser mayor que 0.";
        const mn = Number(x.minima);
        return x.minima === "" || !(mn >= 0 && mn < NOTA_MAX) ? "La nota mínima va de 0 a menos de " + max + "." : "";
      },
      aceptar: "Poner las notas"
    });
    if (!v) return false;
    if (!this.actual() || this.actual().id !== p.id || this.state.filasDe !== p.id) throw new Error("Cambiaste de planilla. Vuelve a intentarlo.");
    const { col } = this.ponerColumna(v.rid, v.cid, { nombre: v.nombre.trim() }, true);
    let filas = this.state.filas.slice(), puestas = 0, nuevas = 0, sinFila = 0;
    regs.forEach(r => {
      const valor = fmtNum(nota(r.puntos, v));
      const f = buscarEstudiante(filas, r.estudiante);
      if (f) { filas = filas.map(x => x.id === f.id ? { ...x, v: { ...(x.v || {}), [col.id]: valor } } : x); puestas++; return; }
      if (v.faltan !== "agregar") { sinFila++; return; }
      // Primero se usan las filas vacías; luego se añaden al final.
      const vacia = filas.find(x => !tieneDatos(x));
      if (vacia) filas = filas.map(x => x.id === vacia.id ? { ...x, nombre: r.estudiante.trim(), v: { ...(x.v || {}), [col.id]: valor } } : x);
      else if (filas.length < MAX_FILAS) filas.push({ id: uid(), nombre: r.estudiante.trim(), v: { [col.id]: valor } });
      else { sinFila++; return; }
      nuevas++;
    });
    // Se guarda enseguida (no a los 3 minutos): ya quedó marcado como recibido.
    this.pendiente = p.id;
    this.setState({ filas }, () => this.guardarAhora());
    return plural(puestas + nuevas, "nota puesta", "notas puestas") + " en «" + col.nombre + "»" +
      (nuevas ? " · " + plural(nuevas, "estudiante nuevo", "estudiantes nuevos") : "") + (sinFila ? " · " + sinFila + " sin fila" : "");
  }

  /* ----- interconexión: bajo rendimiento → Seguimiento de Estudiantes ----- */
  rendimientoDe(p, f) {
    const a = analizarEstudiante(p, f, this.state.filas, todayLocal());
    const fin = notaFinal(p, f);
    const conNota = (x) => ({ nombre: x.nombre, nota: unDecimal(x.nota) });
    return {
      estudiante: f.nombre.trim(), final: fin === null ? null : unDecimal(fin),
      noPresentadas: a.noPresentadas.map(x => x.nombre), rehacer: a.rehacer.map(conNota), mejorar: a.mejorar.map(conNota)
    };
  }
  enviarRendimiento(filas, ancla) {
    const p = this.actual();
    if (!p || !filas.length) return;
    enviarA({
      de: "notas", para: "seguimiento", tipo: "rendimiento", ancla,
      datos: { planilla: p.nombre, aprobar: aprobarDe(p), estudiantes: filas.map(f => this.rendimientoDe(p, f)) }
    });
  }
  /** Menú ⋮: todos los estudiantes con bajo rendimiento de la planilla. */
  async enviarBajoRendimiento(ancla) {
    this.setState({ menu: null });
    const p = this.actual();
    if (!p || this.state.filasDe !== p.id) { notificar("La planilla aún está cargando", ancla, "error"); return; }
    const hoy = todayLocal();
    const con = this.state.filas.filter(f => f.nombre && f.nombre.trim());
    const bajo = new Set(con.filter(f => colorDe(p, notaFinal(p, f)) === "rojo").map(f => f.id));
    const pend = new Set(con.filter(f => { const a = analizarEstudiante(p, f, this.state.filas, hoy); return a.noPresentadas.length + a.rehacer.length > 0; }).map(f => f.id));
    const elegidos = (x) => con.filter(f => bajo.has(f.id) || (x.criterio === "pendientes" && pend.has(f.id)));
    const v = await formulario({
      titulo: "Enviar bajo rendimiento a Seguimiento", icono: "📉", color: ACENTO,
      mensaje: "Cada estudiante queda en Seguimiento de Estudiantes con una situación «Bajo rendimiento académico» y el detalle de sus notas.",
      campos: [
        { id: "criterio", label: "¿A quiénes?", tipo: "select", valor: "rojo", opciones: [
          { valor: "rojo", label: "Nota final menor que " + fmtNum(aprobarDe(p)) },
          { valor: "pendientes", label: "Nota final baja o con actividades sin presentar o por volver a hacer" }
        ] },
        { tipo: "info", texto: (x) => { const l = elegidos(x); return l.length ? plural(l.length, "estudiante") + ": " + l.slice(0, 8).map(f => f.nombre.trim()).join(", ") + (l.length > 8 ? "…" : "") : "Nadie cumple este criterio por ahora."; } }
      ],
      validar: (x) => elegidos(x).length ? "" : "No hay estudiantes para enviar.",
      aceptar: "Enviar a Seguimiento"
    });
    if (!v) return;
    this.enviarRendimiento(elegidos(v), ancla);
  }

  /* ----- filas y celdas ----- */
  agregarFilas(n, ancla) {
    if (this.state.filas.length + n > MAX_FILAS) { notificar("Máximo " + MAX_FILAS + " filas por planilla", ancla, "error"); return; }
    this.guardarFilas([...this.state.filas, ...Array.from({ length: n }, () => ({ id: uid(), nombre: "", v: {} }))]);
    notificar(plural(n, "fila añadida", "filas añadidas") + " al final", ancla);
  }
  async eliminarFila(f, ancla) {
    if (tieneDatos(f)) {
      const ok = await confirmar({
        titulo: "¿Eliminar la fila de «" + (f.nombre || "sin nombre") + "»?",
        mensaje: "Se borran su nombre y todas sus notas. Esta acción no se puede deshacer.",
        aceptar: "Eliminar fila", peligro: true
      });
      if (!ok) return;
    }
    this.guardarFilas(this.state.filas.filter(x => x.id !== f.id));
    notificar("Fila de «" + (f.nombre || "sin nombre") + "» eliminada", ancla);
  }
  // Nombres y notas: sin aviso por celda; el indicador muestra el guardado cada 3 minutos.
  cambiarNombre(f, valor) {
    const nombre = valor.trim();
    if (nombre === (f.nombre || "")) return;
    this.guardarFilas(this.state.filas.map(x => x.id === f.id ? { ...x, nombre } : x));
    this.renombrarEnAsistencia(f, nombre);
  }
  /** Si se corrige un nombre, sus faltas pasan al nombre nuevo (la asistencia reconoce al estudiante por el nombre). */
  renombrarEnAsistencia(f, nuevo) {
    const p = this.actual();
    const vieja = claveNombre(f.nombre || ""), nueva = claveNombre(nuevo);
    if (!p || !vieja || !nueva || vieja === nueva || this.state.asistDe !== grupoDe(p)) return;
    if (this.state.filas.some(x => x.id !== f.id && x.nombre && claveNombre(x.nombre) === vieja)) return;
    const r = renombrarEnTomas(this.tomas(), vieja, nueva);
    if (r) this.guardarAsist(r);
  }
  cambiarCelda(f, colId, valor) {
    const t = valor.trim();
    if (t === String((f.v && f.v[colId]) || "")) return;
    const v = { ...(f.v || {}) };
    if (t) v[colId] = t; else delete v[colId];
    this.guardarFilas(this.state.filas.map(x => x.id === f.id ? { ...x, v } : x));
    // La actividad toma como fecha el día en que se califica por primera vez.
    if (t) {
      const p = this.actual();
      const sinFecha = p.rejillas.some(r => r.columnas.some(c => c.id === colId && !c.fecha));
      if (sinFecha) {
        const hoy = todayLocal();
        this.guardarPlanilla({ ...p, rejillas: p.rejillas.map(r => ({ ...r, columnas: r.columnas.map(c => c.id === colId ? { ...c, fecha: hoy } : c) })) });
      }
    }
  }
  /* ----- celular ----- */
  /** Al tocar una nota en el celular, arriba de la tabla se ve el nombre completo. */
  alEnfocar = (e) => {
    if (!this.state.movil) return;
    const d = e.currentTarget.dataset;
    this.setState({ foco: { fid: d.fid, col: d.col } });
  };
  /** Celular: pone o quita SE / ET / BC en la celda que se está calificando. */
  aplicarCodigo(cod, ancla) {
    const s = this.state;
    if (!s.foco) return;
    const f = s.filas.find(x => x.id === s.foco.fid);
    if (!f) return;
    const el = document.querySelector('.pn-celda[data-fid="' + f.id + '"][data-col="' + s.foco.col + '"]');
    const actual = String(el ? el.value : ((f.v && f.v[s.foco.col]) || "")).trim();
    const quitar = (t, k) => t.replace(new RegExp("(^|[^A-Za-z])" + k + "(?=$|[^A-Za-z])", "ig"), "$1").replace(/\s+/g, " ").trim();
    const tiene = leerNota(actual).cods.includes(cod) || new RegExp("(^|[^A-Za-z])" + cod + "($|[^A-Za-z])", "i").test(actual);
    let nuevo;
    if (tiene) nuevo = quitar(actual, cod);
    else if (cod === "SE") nuevo = "SE";
    else nuevo = (quitar(actual, "SE") + " " + cod).trim();
    if (el) el.value = nuevo;
    this.cambiarCelda(f, s.foco.col, nuevo);
    const n = leerNota(nuevo).n;
    const nombre = CODIGOS.find(x => x.cod === cod).nombre;
    notificar(tiene ? "Se quitó «" + nombre + "»" : nombre + (n !== null ? " · cuenta " + fmtNum(n) : " · escribe la nota"), ancla, "info");
  }
  abrirEstudiante(f) { this.setState({ estudiante: { id: f.id, nombre: f.nombre || "" } }); }
  guardarEstudiante = (e) => {
    const ancla = lugar(e);
    const est = this.state.estudiante;
    const f = this.state.filas.find(x => x.id === est.id);
    this.setState({ estudiante: null });
    if (!f) return;
    const nombre = est.nombre.trim();
    if (nombre === (f.nombre || "")) return;
    this.cambiarNombre(f, nombre);
    notificar(nombre ? "Nombre actualizado" : "Nombre borrado", ancla);
  };
  async eliminarDesdeFicha(ancla) {
    const f = this.state.filas.find(x => x.id === this.state.estudiante.id);
    this.setState({ estudiante: null });
    if (f) await this.eliminarFila(f, ancla);
  }
  cambiarOrden(ancla) {
    const p = this.actual();
    const orden = p.orden === "apellido" ? "nombre" : "apellido";
    this.setState({ menu: null });
    this.guardarPlanilla({ ...p, orden });
    notificar(orden === "apellido" ? "Los nombres empiezan por el apellido" : "Los nombres empiezan por el nombre", ancla);
  }

  /* ----- asistencia (pestaña dentro de la planilla) ----- */
  componentDidUpdate() {
    // Números fijos: se asignan la primera vez que se abre Asistencia; después,
    // cada estudiante nuevo recibe el siguiente número en cuanto tiene nombre.
    const s = this.state, p = this.actual();
    if (!p || s.filasDe !== p.id) return;
    const numerada = s.pestana === "asistencia" || s.filas.some(f => Number.isInteger(f.num));
    if (numerada && s.filas.some(f => f.nombre && f.nombre.trim() && !Number.isInteger(f.num))) this.numerar();
  }
  /** Da número a quien no lo tiene. Devuelve las filas (ya numeradas). */
  numerar() {
    const p = this.actual();
    if (!p || this.state.filasDe !== p.id) return this.state.filas;
    const r = asignarNumeros(this.state.filas, p.orden, p.ultimoNum);
    if (!r) return this.state.filas;
    this.guardarFilas(r.filas);
    if (r.ultimo !== p.ultimoNum) this.guardarPlanilla({ ...p, ultimoNum: r.ultimo });
    return r.filas;
  }
  /** Faltas de cada fila (Map idFila → n), calculadas una vez por cambio. */
  faltasMapa() {
    const p = this.actual();
    const tomas = p && this.state.asistDe === grupoDe(p) ? this.tomas() : [];
    const c = this.cacheFaltas;
    if (c && c.filas === this.state.filas && c.tomas === tomas) return c.mapa;
    const mapa = faltasPorFila(this.state.filas, tomas);
    this.cacheFaltas = { filas: this.state.filas, tomas, mapa };
    return mapa;
  }
  /** Ids de quienes tienen FALTAS_ALERTA faltas o más (se ven en morado). */
  alertas() {
    const out = new Set();
    this.faltasMapa().forEach((n, id) => { if (enAlerta(n)) out.add(id); });
    return out;
  }
  guardarToma = ({ fecha, hora, faltas }, ancla) => {
    const p = this.actual();
    const lista = estudiantes(this.state.filas);
    const clave = new Map(lista.map(f => [f.id, claveNombre(f.nombre)]));
    const toma = {
      id: uid(), fecha, hora,
      faltas: [...new Set(faltas.map(id => clave.get(id)).filter(Boolean))],
      lista: [...new Set(lista.map(f => clave.get(f.id)))]
    };
    const tomas = ordenTomas([...this.tomas(), toma]);
    this.guardarAsist(tomas);
    this.setState({ toma: false });
    // ¿Alguien llegó con esta toma al número de faltas de alerta?
    const llegaron = lista.filter(f => toma.faltas.includes(clave.get(f.id)) && contarFaltas(tomas, clave.get(f.id)) === FALTAS_ALERTA);
    let texto = "Asistencia " + etiquetaToma(toma) + ": " + (toma.faltas.length ? plural(toma.faltas.length, "falta") : "asistieron todos");
    if (llegaron.length) texto += " · " + llegaron.map(f => nombreCorto(f.nombre, p.orden)).join(", ") + (llegaron.length === 1 ? " llegó" : " llegaron") + " a " + FALTAS_ALERTA + " faltas";
    notificar(texto, ancla, llegaron.length ? "info" : "ok");
  };
  /** Tocar una celda: asistió ↔ no asistió (sin aviso; se guarda con el lote). */
  alternarAsistencia(idToma, clave) {
    this.guardarAsist(this.tomas().map(t => {
      if (t.id !== idToma) return t;
      const faltas = t.faltas.includes(clave) ? t.faltas.filter(x => x !== clave) : [...t.faltas, clave];
      return { ...t, faltas };
    }));
  }
  editarToma(id, cambio, ancla) {
    const t = this.tomas().find(x => x.id === id);
    if (!t) return;
    const nueva = { ...t, ...cambio };
    this.guardarAsist(ordenTomas(this.tomas().map(x => x.id === id ? nueva : x)));
    notificar("Toma cambiada a " + etiquetaToma(nueva), ancla);
  }
  async eliminarToma(id, ancla) {
    const t = this.tomas().find(x => x.id === id);
    if (!t) return;
    const p = this.actual();
    const otras = this.state.planillas.filter(x => x.id !== p.id && grupoDe(x) === grupoDe(p)).length;
    const ok = await confirmar({
      titulo: "¿Eliminar la toma del " + etiquetaToma(t) + "?",
      mensaje: "Se borran sus " + plural(t.faltas.length, "falta") + (otras ? " también en las otras planillas del curso que comparten esta asistencia" : "") + ". Esta acción no se puede deshacer.",
      aceptar: "Eliminar toma", peligro: true
    });
    if (!ok) return;
    this.guardarAsist(this.tomas().filter(x => x.id !== id));
    notificar("Toma del " + etiquetaToma(t) + " eliminada", ancla);
  }
  abrirToma() {
    this.numerar();
    this.setState({ toma: true });
  }
  abrirCroquis() {
    this.numerar();
    this.setState({ croquisEd: true });
  }
  guardarCroquis = (croquis, ancla) => {
    const p = this.actual();
    this.guardarPlanilla({ ...p, croquis });
    this.setState({ croquisEd: false });
    const libres = sinPuesto(croquis, this.state.filas).length;
    notificar("Croquis guardado" + (libres ? " · " + plural(libres, "estudiante") + " sin puesto" : ""), ancla);
  };
  /**
   * Compartir la asistencia con otras planillas del mismo curso. Al unir se juntan
   * las tomas en un grupo nuevo; quien sale se queda con una copia de las tomas.
   */
  async compartirAsistencia(ids, ancla) {
    this.guardarAhora();
    const p = this.actual();
    const g0 = grupoDe(p);
    const pls = this.state.planillas;
    const quiero = new Set([p.id, ...ids]);
    const entran = pls.filter(x => quiero.has(x.id) && grupoDe(x) !== g0);
    const salen = pls.filter(x => x.id !== p.id && grupoDe(x) === g0 && !quiero.has(x.id));
    if (!entran.length && !salen.length) { this.setState({ compartir: false }); notificar("Sin cambios", ancla, "info"); return; }
    const tomas = this.tomas();
    let g = g0, nuevas = tomas;
    if (entran.length) {
      const otras = await Promise.all(entran.map(x => leerUnaVez(KA(grupoDe(x)))));
      nuevas = mezclarTomas(tomas, ...otras);
      if (g0 === p.id) g = uid();   // grupo propio del curso, que no depende de ninguna planilla
      saveList(KA(g), nuevas);
      if (g !== g0) saveList(KA(g0), []);
      entran.forEach(x => { if (grupoDe(x) === x.id) saveList(KA(x.id), []); });
    }
    salen.forEach(x => saveList(KA(x.id), tomas));
    const planillas = this.state.planillas.map(x => {
      if (x.id === p.id || entran.some(y => y.id === x.id)) return { ...x, asistencia: g };
      if (salen.some(y => y.id === x.id)) { const { asistencia, ...resto } = x; return resto; }
      return x;
    });
    saveList(K_INDICE, planillas);
    this.setState({ planillas, compartir: false });
    this.seguirAsist(g);
    const partes = [];
    if (entran.length) partes.push("Asistencia compartida con " + entran.map(x => "«" + x.nombre + "»").join(", "));
    if (salen.length) partes.push(salen.map(x => "«" + x.nombre + "»").join(", ") + (salen.length === 1 ? " ya no la comparte" : " ya no la comparten") + " (se quedó con una copia)");
    notificar(partes.join(" · "), ancla);
  }
  async carnets(ancla) {
    this.setState({ menu: null });
    const p = this.actual();
    if (!p || this.state.filasDe !== p.id) return;
    const filas = this.numerar();
    if (!estudiantes(filas).length) { notificar("Primero escribe los nombres de los estudiantes", ancla, "error"); return; }
    notificar("Creando los carnets…", ancla, "info");
    try {
      const n = await descargarCarnets(p, filas);
      notificar("Carnets descargados · " + plural(n, "estudiante"), ancla);
    } catch (err) {
      console.error(err);
      notificar("No se pudieron crear los carnets. Revisa la conexión: el generador de QR se descarga la primera vez.", ancla, "error");
    }
  }

  /* ----- reporte a padres de familia ----- */
  abrirReporte(f, ancla) {
    const con = this.state.filas.filter(x => x.nombre && x.nombre.trim());
    const fila = f && f.nombre && f.nombre.trim() ? f : con[0];
    if (!fila) { notificar("Primero escribe el nombre de algún estudiante", ancla, "error"); return; }
    this.setState({ estudiante: null, menu: null, reporte: this.datosReporte(fila, "pdf") });
    // El QR del PDF necesita la librería: se carga de una vez.
    cargarQR().then(() => this.forceUpdate()).catch(() => {});
  }
  datosReporte(f, via) {
    const p = this.actual();
    const a = analizarEstudiante(p, f, this.state.filas, todayLocal());
    const fin = notaFinal(p, f);
    const motivo = a.noPresentadas.length || a.rehacer.length ? "Actividades pendientes por entregar"
      : colorDe(p, fin) === "rojo" || a.mejorar.length ? "Bajo rendimiento académico" : "Informe del avance académico";
    return { fid: f.id, via, acudiente: f.acudiente || "", telefono: f.telefono || "", correo: f.correo || "", motivo, texto: "", editado: false };
  }
  setReporte(cambio) { this.setState(s => ({ reporte: { ...s.reporte, ...cambio } })); }
  cambiarEstudianteReporte(fid) {
    const f = this.state.filas.find(x => x.id === fid);
    if (f) this.setState(s => ({ reporte: this.datosReporte(f, s.reporte.via) }));
  }
  /** Todo lo que necesitan el PDF y el mensaje. */
  contenidoReporte() {
    const rep = this.state.reporte, p = this.actual();
    const f = this.state.filas.find(x => x.id === rep.fid);
    if (!f || !p) return null;
    const perfil = (this.props.sesion && this.props.sesion.perfil) || {};
    const fin = notaFinal(p, f);
    const d = {
      estudiante: f.nombre, acudiente: rep.acudiente.trim(), docente: perfil.nombre || "", planilla: p.nombre,
      motivo: rep.motivo.trim(), final: fin === null ? null : unDecimal(fin), color: colorDe(p, fin), aprobar: aprobarDe(p),
      analisis: analizarEstudiante(p, f, this.state.filas, todayLocal()),
      // Con el enlace de notas activo: abre directo las notas de este estudiante.
      enlace: p.publico && p.publico.codigo ? enlaceNotas(p.publico.codigo, idEstudiante(p.publico, f.id)) : ""
    };
    d.qr = this.matrizQR(d.enlace);
    return { f, p, d, mensaje: rep.editado ? rep.texto : mensajeReporte(d) };
  }
  /** Guarda en la fila los datos del acudiente que se escribieron en el reporte. */
  guardarContacto() {
    const rep = this.state.reporte;
    const f = this.state.filas.find(x => x.id === rep.fid);
    if (!f) return;
    const c = { acudiente: rep.acudiente.trim(), telefono: rep.telefono.trim(), correo: rep.correo.trim() };
    if (c.acudiente === (f.acudiente || "") && c.telefono === (f.telefono || "") && c.correo === (f.correo || "")) return;
    this.guardarFilas(this.state.filas.map(x => x.id === f.id ? { ...x, ...c } : x));
  }
  async descargarPDF(ancla) {
    if (this.actual() && this.actual().publico) await cargarQR().catch(() => {});
    const c = this.contenidoReporte();
    if (!c) return;
    try {
      crearReportePDF(c.d).descargar(nombreReporte(c.d.estudiante, c.d.planilla));
      this.guardarContacto();
      notificar("PDF descargado: " + c.d.estudiante + (c.d.enlace ? " · con QR de sus notas" : ""), ancla);
    } catch (err) { console.error(err); notificar("No se pudo crear el PDF", ancla, "error"); }
  }
  /** Celular: comparte el PDF (y el mensaje) directo a WhatsApp, correo, etc. */
  async compartirPDF(ancla) {
    const c = this.contenidoReporte();
    if (!c) return;
    try {
      const archivo = new File([crearReportePDF(c.d).blob()], nombreReporte(c.d.estudiante, c.d.planilla), { type: "application/pdf" });
      this.guardarContacto();
      await navigator.share({ files: [archivo], title: "Reporte de " + c.d.estudiante, text: sinNegrita(c.mensaje) });
      notificar("Reporte compartido", ancla);
    } catch (err) {
      if (err && err.name === "AbortError") { notificar("No se compartió", ancla, "info"); return; }
      console.error(err);
      notificar("Este dispositivo no pudo compartir el PDF; descárgalo y adjúntalo", ancla, "error");
    }
  }
  enviarWhatsApp(ancla) {
    const c = this.contenidoReporte();
    if (!c) return;
    let tel = this.state.reporte.telefono.replace(/\D/g, "");
    if (tel.length === 10) tel = "57" + tel;            // celular colombiano sin indicativo
    if (tel && tel.length < 11) { notificar("Revisa el número de WhatsApp (10 dígitos, o con indicativo del país)", ancla, "error"); return; }
    this.guardarContacto();
    window.open("https://wa.me/" + tel + "?text=" + encodeURIComponent(c.mensaje), "_blank", "noopener");
    notificar(tel ? "WhatsApp abierto con el mensaje listo: solo toca Enviar" : "Elige el contacto en WhatsApp: el mensaje ya va escrito", ancla);
  }
  enviarCorreo(app, ancla) {
    const c = this.contenidoReporte();
    if (!c) return;
    const para = this.state.reporte.correo.trim();
    if (para && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(para)) { notificar("Revisa el correo del acudiente", ancla, "error"); return; }
    const asunto = "Reporte académico de " + c.d.estudiante + " · " + c.d.planilla;
    const cuerpo = sinNegrita(c.mensaje);
    this.guardarContacto();
    if (app === "gmail") {
      window.open("https://mail.google.com/mail/?view=cm&fs=1&to=" + encodeURIComponent(para) + "&su=" + encodeURIComponent(asunto) + "&body=" + encodeURIComponent(cuerpo), "_blank", "noopener");
      notificar("Gmail abierto con el correo listo: solo toca Enviar", ancla);
    } else {
      location.href = "mailto:" + para + "?subject=" + encodeURIComponent(asunto) + "&body=" + encodeURIComponent(cuerpo);
      notificar("Se abrió tu app de correo con el mensaje listo", ancla);
    }
  }

  /** Enter / flechas ↑ ↓ mueven a la celda de arriba o de abajo. */
  teclaCelda = (e) => {
    const k = e.key;
    if (k !== "Enter" && k !== "ArrowDown" && k !== "ArrowUp") return;
    const el = e.currentTarget;
    const f = parseInt(el.dataset.f, 10) + (k === "ArrowUp" || (k === "Enter" && e.shiftKey) ? -1 : 1);
    const destino = this.tabla && this.tabla.querySelector('[data-f="' + f + '"][data-c="' + el.dataset.c + '"]');
    e.preventDefault();
    if (destino) { destino.focus(); destino.select && destino.select(); }
    else el.blur();
  };

  /* ----- exportar e imprimir (REGLA FIJA: siempre disponibles) ----- */
  exportarExcel(ancla) {
    const p = this.actual();
    if (!p) return;
    const t = comoTabla(p, this.state.filas);
    const hojaNotas = {
      hoja: p.nombre,
      filas: [t.cab1, t.cab2, ...t.cuerpo],
      encabezado: 2,
      combinar: t.combinar,
      anchos: [5, 34, ...Array(t.total - 3).fill(11), 12],
      congelar: { columnas: 2, filas: 2 }
    };
    // Con tomas de asistencia, el archivo lleva además la hoja «Asistencia» (con el morado).
    const tomas = this.state.asistDe === grupoDe(p) ? this.tomas() : [];
    try {
      descargarXlsx(tomas.length
        ? { archivo: p.nombre + " - Planilla de Notas", hojas: [hojaNotas, hojaAsistencia(this.state.filas, tomas)] }
        : { archivo: p.nombre + " - Planilla de Notas", ...hojaNotas });
      notificar("Excel descargado: «" + p.nombre + "»" + (tomas.length ? " · con la hoja Asistencia" : ""), ancla);
    } catch (err) {
      console.error(err);
      notificar("No se pudo crear el archivo de Excel", ancla, "error");
    }
  }
  /** modo: "notas" (la planilla, como siempre) · "asistencia" · "croquis". */
  imprimir(ancla, modo = "notas") {
    if (!this.actual()) return;
    this.modoImpresion = modo;
    notificar(modo === "asistencia" ? "Abriendo la impresión de la asistencia" : modo === "croquis" ? "Abriendo la impresión del croquis" : "Abriendo la impresión de la planilla", ancla, "info");
    setTimeout(() => window.print(), 250);
  }
  prepararImpresion() {
    const p = this.actual();
    // Ctrl+P imprime lo que se está viendo: la planilla o, en la pestaña Asistencia, la asistencia.
    const modo = this.modoImpresion || (this.state.pestana === "asistencia" ? "asistencia" : "notas");
    this.modoImpresion = null;
    this.quitarImpresion();
    if (!p) return;
    if (modo === "asistencia" || (modo === "croquis" && p.croquis)) {
      const capa = document.createElement("div");
      capa.className = "pn-impresion";
      const filas = this.state.filasDe === p.id ? this.state.filas : [];
      capa.innerHTML = modo === "croquis"
        ? htmlCroquis(p, filas, this.alertas(), fechaTexto())
        : htmlAsistencia(p, filas, this.state.asistDe === grupoDe(p) ? this.tomas() : [], fechaTexto());
      document.body.appendChild(capa);
      document.body.classList.add("pn-imprimiendo");
      this.capa = capa;
      return;
    }
    const t = comoTabla(p, this.state.filas);
    const fila1 = t.cab1.map((v, i) => {
      if (i < 2 || i === t.cab1.length - 1) return '<th rowspan="2">' + esc(v) + "</th>";
      return "";
    });
    let k = 2;
    p.rejillas.forEach(r => { fila1[k] = '<th colspan="' + r.columnas.length + '">' + esc(t.cab1[k]) + "</th>"; k += r.columnas.length; });
    const fila2 = t.cab2.slice(2, -1).map(v => "<th>" + esc(v) + "</th>").join("");
    const ultima = t.total - 1;
    const cuerpo = t.cuerpo.map(f => {
      const c = f[ultima] && SEMAFORO[f[ultima].color];
      return "<tr" + (c ? ' style="background:' + c.imp + '"' : "") + ">" + f.map((v, i) => {
      if (i === ultima) return '<td class="fin">' + (v ? esc(Number(v.v).toFixed(1)) : "") + "</td>";
      return "<td" + (i === 1 ? ' class="nom"' : "") + ">" + esc(v) + "</td>";
    }).join("") + "</tr>";
    }).join("");
    const capa = document.createElement("div");
    capa.className = "pn-impresion";
    capa.innerHTML = "<h1>" + esc(p.nombre) + '</h1><div class="pn-imp-sub">Planilla de Notas · ' + esc(fechaTexto()) + " · " + esc(plural(this.state.filas.length, "fila")) +
      " · Aprueba con " + esc(fmtNum(aprobarDe(p))) + "</div>" +
      "<table><thead><tr>" + fila1.join("") + "</tr><tr>" + fila2 + "</tr></thead><tbody>" + cuerpo + "</tbody></table>";
    document.body.appendChild(capa);
    document.body.classList.add("pn-imprimiendo");
    this.capa = capa;
  }
  quitarImpresion() {
    if (this.capa) { this.capa.remove(); this.capa = null; }
    document.body.classList.remove("pn-imprimiendo");
  }

  /* ----- render ----- */
  render(_, s) {
    const p = this.actual();
    return html`
<div class=${s.movil ? "pn-movil" : ""} style="min-height:var(--alto-vista,100vh);background:${FONDO};display:flex;flex-direction:column;">
  <${ModuleHeader} tema=${TEMA} titulo=${s.movil ? "Notas" : "Planilla de Notas"} compacto>
    <button onClick=${() => this.abrirNueva()} class="h-bg" style="display:flex;align-items:center;gap:6px;padding:9px 14px;border-radius:8px;border:none;background:${ACENTO_BG};--hbg:oklch(68% 0.12 160);color:oklch(15% 0.03 160);font-size:13.5px;font-weight:700;cursor:pointer;font-family:inherit;flex-shrink:0;">${s.movil ? "+ Nueva" : "+ Nueva planilla"}</button>
  <//>

  <main style="flex:1;min-width:0;padding:${s.movil ? "12px 10px 50px" : "18px clamp(12px,3vw,32px) 60px"};box-sizing:border-box;">
    ${!s.loaded ? html`<${Cargando} color=${TINTA3}/>`
    : !p ? html`
      <div style="text-align:center;padding:60px 20px;">
        <div style="display:inline-block;font-family:'Fraunces',serif;font-style:italic;font-size:15px;color:${TINTA2};border:1.5px dashed ${BORDE};border-radius:10px;padding:18px 26px;max-width:420px;line-height:1.5;">Crea tu primera planilla: eliges sus rejillas (Competencias, Desempeños…) y cuántas filas necesitas.</div>
        <div style="margin-top:16px;"><button onClick=${() => this.abrirNueva()} style="padding:11px 22px;border-radius:8px;border:none;background:${ACENTO_BG};color:oklch(15% 0.03 160);font-size:14px;font-weight:700;cursor:pointer;font-family:inherit;">+ Crear planilla</button></div>
      </div>`
    : this.renderPlanilla(p)}
  </main>

  ${s.nueva && this.renderNueva()}
  ${s.pesos && this.renderPesos()}
  ${s.estudiante && p && this.renderEstudiante(p)}
  ${s.columna && this.renderColumna()}
  ${s.reporte && p && this.renderReporte()}
  ${s.enlace && p && this.renderEnlace(p)}
  ${s.qrGrande && p && p.publico && this.renderQRGrande(p)}
  ${s.codigos && this.renderCodigos()}
  ${s.toma && p && s.filasDe === p.id && html`
    <${TomarAsistencia} p=${p} filas=${s.filas} movil=${s.movil} alertas=${this.alertas()} alGuardar=${this.guardarToma}
      alCerrar=${() => this.setState({ toma: false })} alCroquis=${() => this.abrirCroquis()}/>`}
  ${s.croquisEd && p && s.filasDe === p.id && html`
    <${EditorCroquis} p=${p} filas=${s.filas} movil=${s.movil} alertas=${this.alertas()} alGuardar=${this.guardarCroquis}
      alCerrar=${() => this.setState({ croquisEd: false })}/>`}
  ${s.compartir && p && html`
    <${VentanaCompartir} p=${p} planillas=${s.planillas} alGuardar=${(ids, ancla) => this.compartirAsistencia(ids, ancla)}
      alCerrar=${() => this.setState({ compartir: false })}/>`}
</div>`;
  }

  /* ----- pestaña Asistencia ----- */
  renderAsistencia(p, cargando) {
    const s = this.state;
    if (cargando || s.asistDe !== grupoDe(p)) return html`<${Cargando} color=${TINTA3}/>`;
    return html`
      <${VistaAsistencia} p=${p} filas=${s.filas} tomas=${this.tomas()} movil=${s.movil} faltas=${this.faltasMapa()}
        compartidaCon=${s.planillas.filter(x => x.id !== p.id && grupoDe(x) === grupoDe(p)).map(x => x.nombre)}
        sinPuesto=${p.croquis ? sinPuesto(p.croquis, s.filas).length : 0}
        alTomar=${() => this.abrirToma()} alAlternar=${(idToma, clave) => this.alternarAsistencia(idToma, clave)}
        alEditarToma=${(id, cambio, ancla) => this.editarToma(id, cambio, ancla)} alEliminarToma=${(id, ancla) => this.eliminarToma(id, ancla)}
        alImprimir=${(ancla) => this.imprimir(ancla, "asistencia")} alImprimirCroquis=${(ancla) => this.imprimir(ancla, "croquis")}
        alExcel=${(ancla) => this.exportarExcel(ancla)} alCroquis=${() => this.abrirCroquis()} alCompartir=${() => this.setState({ compartir: true })}/>`;
  }

  /** Indicador de guardado (cada 3 minutos) con "Guardar ahora". */
  renderIndicador() {
    const s = this.state;
    return html`
      <div ref=${(el) => { this.indicador = el; }} role="status" style="display:inline-flex;align-items:center;gap:8px;margin-top:6px;padding:4px 6px 4px 10px;border-radius:999px;font-size:12px;font-weight:600;
        background:${s.sinGuardar ? "oklch(95% 0.05 85)" : "oklch(95% 0.03 160)"};color:${s.sinGuardar ? "oklch(42% 0.09 70)" : ACENTO};">
        <span style="width:8px;height:8px;border-radius:50%;background:${s.sinGuardar ? "oklch(70% 0.14 75)" : "oklch(60% 0.13 150)"};flex:none;"></span>
        <span>${s.sinGuardar ? "Cambios sin guardar · se guardan a las " + hora(s.proximo)
          : s.guardadoEn ? "Guardado a las " + hora(s.guardadoEn) : "Todo guardado · se guarda cada 3 minutos"}</span>
        ${s.sinGuardar && html`
          <button onClick=${(e) => this.guardarAhora(lugar(e), true)} style="display:flex;align-items:center;gap:5px;padding:3px 9px;border-radius:999px;border:none;background:${PAPEL};color:inherit;font-size:11.5px;font-weight:800;cursor:pointer;font-family:inherit;">${ICONO.guardar} Guardar ahora</button>`}
      </div>`;
  }

  renderPlanilla(p) {
    const s = this.state;
    const cargando = s.filasDe !== p.id;
    const q = sinTildes(s.buscar.trim());
    const visibles = s.filas.map((f, i) => ({ f, n: i + 1 })).filter(x => !q || sinTildes(x.f.nombre).includes(q));
    const finales = s.filas.map(f => colorDe(p, notaFinal(p, f)));
    const cuenta = (c) => finales.filter(x => x === c).length;
    const aprobar = aprobarDe(p), alto = altoDe(p);
    const faltas = cargando ? new Map() : this.faltasMapa();
    let alertasN = 0;
    faltas.forEach(n => { if (enAlerta(n)) alertasN++; });

    // Cabecera en dos filas: (1) nombre de la planilla, datos y guardado, con el
    // selector de planilla; (2) barra de acciones. En espacio angosto (celular o
    // pantalla dividida) las acciones son una cuadrícula pareja de ícono + texto corto.
    const texto = (largo, corto) => html`<span class="pn-t-largo">${largo}</span><span class="pn-t-corto">${corto}</span>`;
    return html`
      <div class=${"pn-cab-wrap" + (s.cabAngosta ? " angosta" : "")} ref=${this.medirCabecera}>
      <div class="pn-cab">
        <div class="pn-cab-info">
          <div style="font-family:'Fraunces',serif;font-size:clamp(20px,3vw,25px);font-weight:600;color:${TINTA};line-height:1.15;overflow-wrap:anywhere;">${p.nombre}</div>
          <div style="font-size:12.5px;color:${TINTA2};margin-top:2px;">${plural(s.filas.length, "fila")} · ${p.rejillas.map(r => r.nombre + (tienePeso(r) ? " " + fmtNum(r.peso) + "%" : "")).join(" · ")}</div>
          ${this.renderIndicador()}
        </div>
        ${s.planillas.length > 1 && html`
          <label class="pn-cab-sel">
            <span style="display:block;font-size:10.5px;font-weight:800;text-transform:uppercase;letter-spacing:.06em;color:${TINTA3};margin-bottom:4px;">Planilla</span>
            <select value=${p.id} onChange=${(e) => this.elegir(e.target.value, e.currentTarget)} aria-label="Elegir planilla" style="${INPUT}padding:8px 10px;font-weight:700;">
              ${s.planillas.map(x => html`<option key=${x.id} value=${x.id}>${x.nombre}</option>`)}
            </select>
          </label>`}
      </div>
      <div class="pn-acciones">
        <button class="pn-btn" onClick=${(e) => this.imprimir(lugar(e))} style=${BTN} title="Imprimir la planilla (Ctrl+P)">${ICONO.imprimir} ${texto("Imprimir", "Imprimir")}</button>
        <button class="pn-btn" onClick=${(e) => this.exportarExcel(lugar(e))} style=${BTN} title="Descargar como archivo de Excel (.xlsx)">${ICONO.excel} ${texto("Exportar a Excel", "Excel")}</button>
        <button class="pn-btn" onClick=${(e) => this.abrirReporte(null, lugar(e))} style=${BTN} title="Enviar reporte a padre de familia: PDF, WhatsApp o correo">${ICONO.reporte} ${texto("Reporte a padres", "Padres")}</button>
        <button class="pn-btn" onClick=${() => this.abrirEnlace()} style=${BTN} title="Enlace y QR para que los estudiantes vean sus notas desde el celular">
          ${ICONO.qr} ${texto("Notas en línea", "En línea")}
          ${p.publico && html`<span class="pn-activo" title="Enlace activo"></span>`}
        </button>
        <div class="pn-mas" style="position:relative;">
          <button class="pn-btn" onClick=${() => this.setState(st => ({ menu: st.menu === "planilla" ? null : "planilla" }))} aria-haspopup="menu" aria-expanded=${s.menu === "planilla"} aria-label="Opciones de la planilla" title="Opciones de la planilla" style="${BTN}padding:9px 10px;">${I.puntos}${texto("", "Más")}</button>
          ${s.menu === "planilla" && html`
            <div style="position:fixed;inset:0;z-index:90;" onClick=${() => this.setState({ menu: null })}></div>
            <div class="pn-menu" role="menu" ref=${ajustarMenu}>
              <button role="menuitem" onClick=${() => this.abrirPesos()}>
                <span style="color:${ACENTO};display:flex;flex:none;">${ICONO.porcentaje}</span>
                <span><span>Porcentajes y nota para aprobar</span><span class="pn-op-sub">Cuánto vale cada rejilla y columna</span></span>
              </button>
              <button role="menuitem" onClick=${() => this.setState({ menu: null, codigos: true })}>
                <span style="color:${ACENTO};display:flex;flex:none;font-family:'IBM Plex Mono',monospace;font-weight:800;font-size:11px;">SE</span>
                <span><span>Códigos de notas: SE · ET · BC</span><span class="pn-op-sub">Pendiente, entrega tarde, baja calidad · cómo cuentan y cómo salen en el reporte</span></span>
              </button>
              <button role="menuitem" onClick=${(e) => this.cambiarOrden(lugar(e))}>
                <span style="color:${ACENTO};display:flex;flex:none;">${I.persona}</span>
                <span><span>Nombres escritos como: ${p.orden === "apellido" ? "Apellido Nombre" : "Nombre Apellido"}</span><span class="pn-op-sub">En el celular se muestra solo el apellido · toca para cambiar</span></span>
              </button>
              <button role="menuitem" onClick=${(e) => this.carnets(lugar(e))}>
                <span style="color:${ACENTO};display:flex;flex:none;">${ICONO.qr}</span>
                <span><span>Carnets QR de los estudiantes</span><span class="pn-op-sub">PDF en hoja carta para recortar · sirven para tomar asistencia con QR</span></span>
              </button>
              <button role="menuitem" onClick=${(e) => this.enviarBajoRendimiento(lugar(e))}>
                <span style="display:flex;flex:none;font-size:15px;" aria-hidden="true">📈</span>
                <span><span>Enviar bajo rendimiento a Seguimiento</span><span class="pn-op-sub">Los de nota baja quedan en Seguimiento de Estudiantes con el detalle de sus notas</span></span>
              </button>
              <button role="menuitem" onClick=${(e) => this.agregarRejilla(lugar(e))}>${I.curso} Añadir rejilla</button>
              <button role="menuitem" onClick=${(e) => this.renombrarPlanilla(lugar(e))}>${I.lapiz} Cambiar nombre</button>
              <button role="menuitem" class="peligro" onClick=${(e) => this.eliminarPlanilla(lugar(e))}>${I.basura} Eliminar planilla</button>
            </div>`}
        </div>
      </div>
      </div>

      <div class="pn-tabs" role="tablist" aria-label="Notas o asistencia" style="max-width:380px;margin-bottom:12px;">
        <button role="tab" aria-selected=${s.pestana !== "asistencia"} class=${s.pestana !== "asistencia" ? "on" : ""} onClick=${() => this.setState({ pestana: "notas", menu: null })}>Notas</button>
        <button role="tab" aria-selected=${s.pestana === "asistencia"} class=${s.pestana === "asistencia" ? "on" : ""} onClick=${() => this.setState({ pestana: "asistencia", menu: null, foco: null })}>
          Asistencia
          ${alertasN > 0 && html`<span class="pn-falt" title=${plural(alertasN, "estudiante") + " con " + FALTAS_ALERTA + " faltas o más"}>${alertasN}</span>`}
        </button>
      </div>

      ${s.pestana === "asistencia" ? this.renderAsistencia(p, cargando) : html`
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;font-size:12px;color:${TINTA2};">
        ${[["rojo", s.movil ? "< " + fmtNum(aprobar) : "menos de " + fmtNum(aprobar)],
           ["amarillo", s.movil ? fmtNum(aprobar) + "–" + fmtNum(alto) : "de " + fmtNum(aprobar) + " a menos de " + fmtNum(alto)],
           ["verde", s.movil ? "≥ " + fmtNum(alto) : fmtNum(alto) + " o más"]].map(([c, txt]) => html`
          <span key=${c} style="display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;background:${SEMAFORO[c].bg};color:${SEMAFORO[c].tinta};font-weight:700;">
            ${txt}<span style="font-family:'IBM Plex Mono',monospace;opacity:.8;">${cuenta(c)}</span>
          </span>`)}
        <button onClick=${() => this.abrirPesos()} style="border:none;background:transparent;color:${ACENTO};font-size:12px;font-weight:700;cursor:pointer;font-family:inherit;text-decoration:underline;">Cambiar</button>
      </div>

      ${s.movil && !cargando && this.renderFoco(p)}

      ${cargando ? html`<${Cargando} color=${TINTA3}/>` : html`
        <div class="pn-wrap" ref=${(el) => { this.tabla = el; }}>
          <table class="pn-tabla">
            <thead>
              <tr class="pn-g1">
                <th rowspan="2" class="pn-fijo pn-c-num">#</th>
                <th rowspan="2" class="pn-fijo pn-c-nom" style="text-align:left;padding:6px 8px;vertical-align:top;">
                  <div style="font-size:11.5px;font-weight:800;text-transform:uppercase;letter-spacing:.06em;color:${TINTA2};margin:2px 2px 6px;">${s.movil ? "Apellido" : "Nombre"}</div>
                  <label style="display:flex;align-items:center;gap:6px;background:${PAPEL};border:1.5px solid ${BORDE};border-radius:7px;padding:0 8px;color:${TINTA3};">
                    ${ICONO.lupa}
                    <input type="search" value=${s.buscar} onInput=${(e) => this.setState({ buscar: e.target.value })} placeholder=${s.movil ? "Buscar…" : "Buscar nombre…"} aria-label="Buscar nombre"
                      style="flex:1;min-width:0;border:none;outline:none;background:transparent;padding:6px 0;font-size:13px;font-family:inherit;font-weight:500;color:${TINTA};text-transform:none;letter-spacing:0;"/>
                  </label>
                </th>
                ${p.rejillas.map(r => html`
                  <th key=${r.id} colspan=${r.columnas.length} style="padding:0 6px;">
                    <div style="display:flex;align-items:center;justify-content:center;gap:4px;">
                      <span style="font-size:12.5px;font-weight:800;color:${TINTA};text-transform:uppercase;letter-spacing:.05em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${r.nombre}</span>
                      ${tienePeso(r) && html`<span class="pn-pct">${fmtNum(r.peso)}%</span>`}
                      <button class="pn-mini" title="Añadir columna" aria-label=${"Añadir columna a " + r.nombre} onClick=${(e) => this.agregarColumna(r, lugar(e))}>${ICONO.mas}</button>
                      <button class="pn-mini" title="Cambiar nombre de la rejilla" aria-label=${"Renombrar " + r.nombre} onClick=${(e) => this.renombrarRejilla(r, lugar(e))}>${I.lapiz}</button>
                      <button class="pn-mini peligro" title="Eliminar rejilla" aria-label=${"Eliminar " + r.nombre} onClick=${(e) => this.eliminarRejilla(r, lugar(e))}>${ICONO.x}</button>
                    </div>
                  </th>`)}
                <th rowspan="2" class="pn-fijo pn-c-fin" title=${"Aprueba con " + fmtNum(aprobar)}>Nota final</th>
              </tr>
              <tr class="pn-g2">
                ${p.rejillas.map(r => r.columnas.map(c => html`
                  <th key=${c.id} class="pn-col">
                    <div class="pn-th-col">
                      <button class="pn-colnom" title=${"Editar actividad" + (c.fecha ? " · " + fechaCorta(c.fecha) : "") + (c.descripcion ? "\n" + c.descripcion : "")} onClick=${() => this.abrirColumna(r, c)}>${c.nombre}${c.descripcion ? html`<span style="color:${ACENTO_BG};"> •</span>` : ""}</button>
                      ${tienePeso(c) && html`<span class="pn-pct">${fmtNum(c.peso)}%</span>`}
                      <button class="pn-mini peligro" title="Eliminar columna" aria-label=${"Eliminar columna " + c.nombre} onClick=${(e) => this.eliminarColumna(r, c, lugar(e))}>${ICONO.x}</button>
                    </div>
                  </th>`))}
              </tr>
            </thead>
            <tbody>
              ${visibles.map((x, vi) => this.renderFila(x.f, x.n, vi, p, aprobar, faltas.get(x.f.id) || 0))}
            </tbody>
          </table>
          ${q && visibles.length === 0 && html`
            <div style="padding:26px 20px;font-family:'Fraunces',serif;font-style:italic;font-size:14px;color:${TINTA2};">Ningún nombre coincide con "${s.buscar}"</div>`}
        </div>

        <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap;align-items:center;">
          <button onClick=${(e) => this.agregarFilas(1, lugar(e))} style="padding:9px 16px;border-radius:8px;border:1.5px dashed oklch(78% 0.04 160);background:transparent;color:${ACENTO};font-size:13.5px;font-weight:700;cursor:pointer;font-family:inherit;">+ Fila</button>
          <button onClick=${(e) => this.agregarFilas(5, lugar(e))} style="padding:9px 16px;border-radius:8px;border:1.5px dashed oklch(78% 0.04 160);background:transparent;color:${ACENTO};font-size:13.5px;font-weight:700;cursor:pointer;font-family:inherit;">+ 5 filas</button>
          <span style="font-size:12px;color:${TINTA3};">${s.movil ? "Toca un apellido para ver o editar el nombre completo" : "Enter o ↓ baja a la siguiente fila · ↑ sube · la nota final se calcula sola"}</span>
        </div>`}`}`;
  }

  renderFila(f, n, vi, p, aprobar, nFaltas = 0) {
    let c = 1;
    const fin = notaFinal(p, f);
    const color = SEMAFORO[colorDe(p, fin)];
    // Inasistencias: solo un indicador morado junto al nombre (no cambia los colores de las notas).
    const morado = enAlerta(nFaltas);
    const ayudaFaltas = nFaltas + " faltas de asistencia";
    return html`
      <tr key=${f.id} class=${color ? "pn-tinte" : ""} style=${color ? "--pn-suave:" + color.suave + ";--pn-hover:" + color.hover + ";--pn-fin:" + color.bg + ";" : ""}>
        <td class="pn-fijo pn-c-num">
          <span class="pn-n">${n}</span>
          <button class="pn-mini peligro" title="Eliminar fila" aria-label=${"Eliminar fila " + n} onClick=${(e) => this.eliminarFila(f, lugar(e))}>${I.basura}</button>
        </td>
        <td class="pn-fijo pn-c-nom" style=${this.state.movil && this.state.foco && this.state.foco.fid === f.id ? "box-shadow:inset 3px 0 0 " + ACENTO_BG + ", 2px 0 0 " + BORDE + ";" : ""}>
          ${this.state.movil ? html`
            <button class=${"pn-corto" + (f.nombre ? "" : " vacio")} onClick=${() => this.abrirEstudiante(f)} title=${f.nombre || "Sin nombre"} aria-label=${"Ver o editar: " + (f.nombre || "fila " + n + " sin nombre")}>
              ${f.nombre ? nombreCorto(f.nombre, p.orden) : "+ Nombre"}
              ${morado && html` <span class="pn-falt" title=${ayudaFaltas}>${nFaltas} F</span>`}
            </button>`
          : html`
            <input class="pn-celda" key=${"n|" + (f.nombre || "")} defaultValue=${f.nombre || ""} placeholder="Nombre del estudiante"
              data-f=${vi} data-c="0" onKeyDown=${this.teclaCelda} onChange=${(e) => this.cambiarNombre(f, e.target.value)} style=${"padding-right:" + (morado ? 74 : 36) + "px;"}/>
            ${morado && html`<span class="pn-falt abs" title=${ayudaFaltas} aria-label=${ayudaFaltas}>${nFaltas} F</span>`}
            ${f.nombre && html`<button class="pn-rep" title="Enviar reporte al padre de familia" aria-label=${"Enviar reporte de " + f.nombre} onClick=${(e) => this.abrirReporte(f, lugar(e))}>${ICONO.reporte}</button>`}`}
        </td>
        ${p.rejillas.map(r => r.columnas.map(col => {
          const val = (f.v && f.v[col.id]) || "";
          const info = leerNota(val), num = info.n;
          const ci = c++;
          const ayuda = info.cods.length ? (num !== null ? "Cuenta " + fmtNum(num) + " · " : "") + info.detalle : undefined;
          return html`
            <td key=${col.id} class="pn-col">
              <input class=${"pn-celda" + ((num !== null && num < aprobar) || esNP(val) ? " baja" : "") + (info.cods.length ? " cod" : "")} key=${col.id + "|" + val} defaultValue=${val} inputmode="decimal" title=${ayuda} aria-label=${(f.nombre || "Fila " + n) + " · " + r.nombre + " · " + col.nombre}
                data-f=${vi} data-c=${ci} data-fid=${f.id} data-col=${col.id} onFocus=${this.alEnfocar}
                onKeyDown=${this.teclaCelda} onChange=${(e) => this.cambiarCelda(f, col.id, e.target.value)}/>
            </td>`;
        }))}
        <td class="pn-fijo pn-c-fin" style=${"color:" + (color ? color.tinta : TINTA3) + ";"}>${fin === null ? "–" : fmt(fin)}</td>
      </tr>`;
  }

  /* ----- celular: barra con el nombre completo de quien se está calificando ----- */
  // Siempre ocupa su lugar (aunque no haya celda elegida) para que la tabla no salte.
  renderFoco(p) {
    const s = this.state;
    const f = s.foco && s.filas.find(x => x.id === s.foco.fid);
    let r = null, c = null;
    if (f) p.rejillas.forEach(x => x.columnas.forEach(y => { if (y.id === s.foco.col) { r = x; c = y; } }));
    const fin = f ? notaFinal(p, f) : null;
    const color = SEMAFORO[colorDe(p, fin)];
    return html`
      <div role="status" style="display:flex;align-items:center;gap:10px;min-height:46px;margin-bottom:8px;padding:6px 8px 6px 12px;border-radius:10px;background:${PAPEL};border:1px solid ${f ? ACENTO_BG : BORDE};box-sizing:border-box;">
        ${f ? html`
          <div style="flex:1;min-width:0;">
            <div style="font-weight:800;font-size:14px;color:${TINTA};overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${f.nombre || "Sin nombre"}</div>
            <div style="font-size:11.5px;color:${TINTA2};overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${r ? r.nombre + " · " + c.nombre : ""}</div>
          </div>
          ${c && html`
            <div style="display:flex;gap:4px;flex:none;">
              ${["SE", "ET", "BC"].map(k => html`
                <button key=${k} class=${"pn-cod" + (leerNota(f.v && f.v[c.id]).cods.includes(k) ? " on" : "")} title=${CODIGOS.find(x => x.cod === k).nombre}
                  onPointerDown=${(e) => e.preventDefault()} onClick=${(e) => this.aplicarCodigo(k, lugar(e))}>${k}</button>`)}
            </div>`}
          <div style="flex:none;text-align:center;padding:4px 10px;border-radius:8px;background:${color ? color.bg : CABEZA};color:${color ? color.tinta : TINTA3};">
            <div style="font-size:9.5px;font-weight:800;text-transform:uppercase;letter-spacing:.05em;">Final</div>
            <div style="font-family:'IBM Plex Mono',monospace;font-size:15px;font-weight:800;line-height:1.1;">${fin === null ? "–" : fmt(fin)}</div>
          </div>`
        : html`<span style="font-size:12.5px;color:${TINTA3};">Toca una nota para calificar: aquí verás el nombre completo y su nota final.</span>`}
      </div>`;
  }

  /* ----- celular: ficha del estudiante (nombre completo y eliminar) ----- */
  renderEstudiante(p) {
    const est = this.state.estudiante;
    const f = this.state.filas.find(x => x.id === est.id);
    const cerrar = () => this.setState({ estudiante: null });
    const fin = f ? notaFinal(p, f) : null;
    const color = SEMAFORO[colorDe(p, fin)];
    return html`
      <div onClick=${enFondo(cerrar)} style=${MODAL_FONDO}>
        <div role="dialog" aria-modal="true" aria-label="Estudiante" style=${MODAL_CAJA}>
          <div style="display:flex;align-items:center;gap:12px;">
            <div style="flex:1;min-width:0;">
              <div style="font-family:'Fraunces',serif;font-size:18px;font-weight:600;color:${TINTA};">
                Estudiante${f && Number.isInteger(f.num) && html` <span style="font-family:'IBM Plex Mono',monospace;font-size:12.5px;font-weight:700;color:${TINTA3};">N.º ${f.num}</span>`}
              </div>
              ${f && (() => {
                const n = this.faltasMapa().get(f.id) || 0;
                return n > 0 && html`<div style="font-size:12px;font-weight:700;margin-top:2px;color:${enAlerta(n) ? MORADO.tinta : TINTA2};">${plural(n, "falta")} de asistencia</div>`;
              })()}
            </div>
            <div style="text-align:center;padding:5px 12px;border-radius:9px;background:${color ? color.bg : CABEZA};color:${color ? color.tinta : TINTA3};">
              <div style="font-size:9.5px;font-weight:800;text-transform:uppercase;letter-spacing:.05em;">Nota final</div>
              <div style="font-family:'IBM Plex Mono',monospace;font-size:17px;font-weight:800;">${fin === null ? "–" : fmt(fin)}</div>
            </div>
          </div>
          <label style="${LABEL}margin-top:14px;">Nombre completo</label>
          <input value=${est.nombre} onInput=${(e) => this.setState({ estudiante: { ...est, nombre: e.target.value } })} placeholder="Nombre del estudiante" style=${INPUT} autofocus/>
          <div style="font-size:12px;color:${TINTA3};margin-top:5px;">En el celular se verá como: <b style="color:${TINTA};">${nombreCorto(est.nombre, p.orden) || "—"}</b></div>
          ${f && f.nombre && html`
            <button onClick=${(e) => this.abrirReporte(f, lugar(e))} style="${BTN}width:100%;justify-content:center;margin-top:16px;color:${ACENTO};">${ICONO.reporte} Enviar reporte al padre de familia</button>`}
          <div style="display:flex;gap:10px;margin-top:20px;flex-wrap:wrap;">
            <button onClick=${(e) => this.eliminarDesdeFicha(lugar(e))} style="${BTN_CANCELAR}color:${ROJO};border-color:oklch(85% 0.06 25);display:flex;align-items:center;gap:6px;">${I.basura} Eliminar fila</button>
            <button onClick=${this.guardarEstudiante} style=${BTN_OK}>Guardar</button>
          </div>
        </div>
      </div>`;
  }

  /* ----- códigos de notas: SE, ET, BC (menú ⋮) ----- */
  renderCodigos() {
    const cerrar = () => this.setState({ codigos: false });
    const reporte = {
      SE: "Sale en «Actividades no presentadas» con nota 0 y la palabra «pendiente, sin entrega».",
      ET: "Sale con la nota ya descontada y la aclaración «entrega tarde». Si la nota queda baja, va también a «volver a hacer» o «mejorar».",
      BC: "Sale con la mitad de la nota y la aclaración «baja calidad». Si queda baja, va también a «volver a hacer» o «mejorar»."
    };
    return html`
      <div onClick=${enFondo(cerrar)} style=${MODAL_FONDO}>
        <div role="dialog" aria-modal="true" aria-label="Códigos de notas" style=${MODAL_CAJA}>
          <div style="font-family:'Fraunces',serif;font-size:19px;font-weight:600;color:${TINTA};">Códigos de notas</div>
          <div style="font-size:12.5px;color:${TINTA2};margin-top:4px;line-height:1.5;">Escríbelos en la celda, antes o después de la nota. La nota final, los colores, el reporte a padres, las notas en línea, la impresión y el Excel usan la nota que resulta.</div>
          ${CODIGOS.map(c => html`
            <div key=${c.cod} style="display:flex;gap:12px;margin-top:14px;padding:12px;border-radius:10px;border:1px solid ${BORDE};background:${PAPEL};">
              <div style="flex:none;width:44px;height:44px;border-radius:10px;background:${ACENTO_BG};color:oklch(15% 0.03 160);display:flex;align-items:center;justify-content:center;font-family:'IBM Plex Mono',monospace;font-weight:800;font-size:16px;">${c.cod}</div>
              <div style="flex:1;min-width:0;font-size:13px;color:${TINTA};line-height:1.45;">
                <div><b>${c.nombre}</b> · ${c.regla}</div>
                <div style="font-family:'IBM Plex Mono',monospace;font-size:12px;color:${ACENTO};margin-top:2px;">${c.ejemplo}</div>
                <div style="font-size:12px;color:${TINTA2};margin-top:4px;"><b>En el reporte:</b> ${reporte[c.cod]}</div>
              </div>
            </div>`)}
          <div style="font-size:12px;color:${TINTA3};margin-top:12px;line-height:1.5;">
            Se pueden juntar: <b>4 BC ET</b> = la mitad (2) y luego menos 0,7 → 1,3. La nota nunca baja de 0. «ET» o «BC» sin número aún no cuentan: falta la nota.
            En la celda se ven en cursiva; al pasar el mouse dice cuánto cuenta. En el celular, toca una nota y usa los botones SE · ET · BC de la barra de arriba.
          </div>
          <div style="display:flex;justify-content:flex-end;margin-top:16px;">
            <button onClick=${cerrar} style=${BTN_OK}>Entendido</button>
          </div>
        </div>
      </div>`;
  }

  /* ----- actividad (columna): título corto, fecha y descripción ----- */
  renderColumna() {
    const ec = this.state.columna;
    const cerrar = () => this.setState({ columna: null });
    return html`
      <div onClick=${enFondo(cerrar)} style=${MODAL_FONDO}>
        <div role="dialog" aria-modal="true" aria-label="Editar actividad" style=${MODAL_CAJA}>
          <div style="font-family:'Fraunces',serif;font-size:19px;font-weight:600;color:${TINTA};">Actividad</div>
          <div style="font-size:12.5px;color:${TINTA2};margin-top:3px;">Rejilla «${ec.rejilla}»</div>

          <label style="${LABEL}margin-top:16px;">Título corto <span style=${NOTA}>(el que se ve en la columna)</span></label>
          <input value=${ec.nombre} maxlength="40" onInput=${(e) => this.setColumna({ nombre: e.target.value })} placeholder="Ej. Quiz 1, Debate, Taller" style=${INPUT} autofocus/>

          <label style="${LABEL}margin-top:14px;">Fecha de la actividad</label>
          <div style="display:flex;gap:8px;align-items:center;">
            <input type="date" value=${ec.fecha} onInput=${(e) => this.setColumna({ fecha: e.target.value })} style="${INPUT}width:auto;"/>
            ${ec.fecha && html`<button onClick=${() => this.setColumna({ fecha: "" })} style="border:none;background:transparent;color:${ACENTO};font-size:12.5px;font-weight:700;cursor:pointer;font-family:inherit;">Quitar</button>`}
          </div>
          <div style="font-size:11.5px;color:${TINTA3};margin-top:4px;line-height:1.4;">Si la dejas vacía, se pone sola el día en que calificas la primera nota. Una fecha futura la deja como «por realizar» en el reporte.</div>

          <label style="${LABEL}margin-top:14px;">Descripción <span style=${NOTA}>(qué debe entregar el estudiante)</span></label>
          <textarea value=${ec.descripcion} onInput=${(e) => this.setColumna({ descripcion: e.target.value })} rows="4" placeholder="Ej. Taller de fracciones, páginas 34 a 36, resuelto a mano en el cuaderno." style="${INPUT}resize:vertical;"></textarea>
          <div style="font-size:11.5px;color:${TINTA3};margin-top:4px;">No se ve en la planilla: solo aparece en el reporte a padres, en lo que falta entregar.</div>

          <div style="display:flex;gap:10px;margin-top:20px;">
            <button onClick=${cerrar} style=${BTN_CANCELAR}>Cancelar</button>
            <button onClick=${this.guardarColumna} style=${BTN_OK}>Guardar actividad</button>
          </div>
        </div>
      </div>`;
  }

  /* ----- reporte al padre de familia ----- */
  renderReporte() {
    const rep = this.state.reporte;
    const c = this.contenidoReporte();
    const cerrar = () => this.setState({ reporte: null });
    if (!c) return null;
    const { d, mensaje } = c;
    const a = d.analisis;
    const color = SEMAFORO[d.color];
    const conNombre = this.state.filas.filter(x => x.nombre && x.nombre.trim());
    const puedeCompartir = (() => {
      try { return !!(navigator.canShare && navigator.canShare({ files: [new File([""], "r.pdf", { type: "application/pdf" })] })); } catch { return false; }
    })();
    const MOTIVOS = ["Actividades pendientes por entregar", "Bajo rendimiento académico", "Informe del avance académico", "Felicitación por su desempeño"];
    const tab = (via, icono, texto) => html`<button role="tab" aria-selected=${rep.via === via} class=${rep.via === via ? "on" : ""} onClick=${() => this.setReporte({ via })}>${icono} ${texto}</button>`;
    const enlace = "border:none;background:transparent;color:" + ACENTO + ";font-size:12px;font-weight:700;cursor:pointer;font-family:inherit;padding:0;";
    const nota = (t) => html`<div style="font-size:11.5px;color:${TINTA3};margin-top:8px;line-height:1.45;">${t}</div>`;
    const verde = "flex:1;display:flex;align-items:center;justify-content:center;gap:7px;padding:12px;border:none;border-radius:8px;font-size:14px;font-weight:700;cursor:pointer;font-family:inherit;";

    return html`
      <div onClick=${enFondo(cerrar)} style=${MODAL_FONDO}>
        <div role="dialog" aria-modal="true" aria-label="Reporte al padre de familia" style="${MODAL_CAJA}max-width:580px;">
          <div style="display:flex;align-items:flex-start;gap:12px;">
            <div style="flex:1;min-width:0;">
              <div style="font-family:'Fraunces',serif;font-size:19px;font-weight:600;color:${TINTA};">Reporte al padre de familia</div>
              <select value=${rep.fid} onChange=${(e) => this.cambiarEstudianteReporte(e.target.value)} aria-label="Estudiante" style="${INPUT}margin-top:10px;font-weight:700;">
                ${conNombre.map(x => html`<option key=${x.id} value=${x.id}>${x.nombre}</option>`)}
              </select>
            </div>
            <div style="flex:none;text-align:center;padding:6px 12px;border-radius:10px;background:${color ? color.bg : CABEZA};color:${color ? color.tinta : TINTA3};">
              <div style="font-size:9.5px;font-weight:800;text-transform:uppercase;letter-spacing:.05em;">Nota final</div>
              <div style="font-family:'IBM Plex Mono',monospace;font-size:20px;font-weight:800;">${d.final === null ? "–" : d.final.toFixed(1)}</div>
            </div>
          </div>

          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px;font-size:12px;font-weight:700;">
            <span style="padding:4px 10px;border-radius:999px;background:oklch(95% 0.03 160);color:${ACENTO};">${plural(a.calificadas.length, "calificada", "calificadas")}</span>
            <span style="padding:4px 10px;border-radius:999px;background:${SEMAFORO.rojo.bg};color:${SEMAFORO.rojo.tinta};">${plural(a.noPresentadas.length, "no presentada", "no presentadas")}</span>
            ${a.rehacer.length > 0 && html`<span style="padding:4px 10px;border-radius:999px;background:oklch(94% 0.05 55);color:oklch(48% 0.13 50);">${a.rehacer.length} para volver a hacer</span>`}
            ${a.mejorar.length > 0 && html`<span style="padding:4px 10px;border-radius:999px;background:${SEMAFORO.amarillo.bg};color:${SEMAFORO.amarillo.tinta};">${a.mejorar.length} para mejorar</span>`}
            <span style="padding:4px 10px;border-radius:999px;background:oklch(95% 0.025 250);color:oklch(42% 0.1 250);">${a.porRealizar.length} por realizar</span>
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin-top:14px;">
            <div><label style=${LABEL}>Acudiente</label><input value=${rep.acudiente} onInput=${(e) => this.setReporte({ acudiente: e.target.value })} placeholder="Nombre" style=${INPUT}/></div>
            <div><label style=${LABEL}>WhatsApp</label><input value=${rep.telefono} onInput=${(e) => this.setReporte({ telefono: e.target.value })} type="tel" inputmode="tel" placeholder="300 123 4567" style=${INPUT}/></div>
            <div><label style=${LABEL}>Correo</label><input value=${rep.correo} onInput=${(e) => this.setReporte({ correo: e.target.value })} type="email" placeholder="acudiente@correo.com" style=${INPUT}/></div>
          </div>
          <div style="font-size:11.5px;color:${TINTA3};margin-top:4px;">Se guardan con el estudiante para la próxima vez.</div>

          <label style="${LABEL}margin-top:14px;">Motivo</label>
          <input value=${rep.motivo} onInput=${(e) => this.setReporte({ motivo: e.target.value })} style=${INPUT}/>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;">
            ${MOTIVOS.map(m => html`<button key=${m} class=${"pn-chip" + (rep.motivo === m ? " on" : "")} onClick=${() => this.setReporte({ motivo: m })}>${m}</button>`)}
          </div>

          <div class="pn-tabs" role="tablist" style="margin-top:18px;">
            ${tab("pdf", ICONO.pdf, "PDF")}
            ${tab("whatsapp", ICONO.whatsapp, "WhatsApp")}
            ${tab("correo", ICONO.correo, "Correo")}
          </div>
          <div style="display:flex;align-items:center;gap:8px;margin-top:10px;padding:8px 12px;border-radius:9px;background:${d.enlace ? "oklch(95.5% 0.03 150)" : FONDO};font-size:12px;color:${TINTA2};">
            <span style="color:${ACENTO};display:flex;flex:none;">${ICONO.qr}</span>
            ${d.enlace
              ? html`<span style="flex:1;">Incluye el <b>enlace</b> a las notas de este estudiante${rep.via === "pdf" ? html` y su <b>código QR</b>` : ""}.</span>`
              : html`<span style="flex:1;">Activa «Notas en línea» para incluir el enlace y el QR de sus notas.</span>
                     <button onClick=${() => this.setState({ enlace: true })} style="border:none;background:transparent;color:${ACENTO};font-size:12px;font-weight:800;cursor:pointer;font-family:inherit;white-space:nowrap;">Activar</button>`}
          </div>

          ${rep.via === "pdf" ? html`
            <div style="margin-top:14px;font-size:13px;color:${TINTA2};line-height:1.5;">
              PDF con el nombre del estudiante, su nota final, las actividades no presentadas (nota 0 o sin entregar), las de volver a hacer (nota menor que 2), las de mejorar, las que están por realizar (con su descripción) y las calificadas con su fecha.
            </div>
            <div style="display:flex;gap:10px;margin-top:14px;flex-wrap:wrap;">
              <button onClick=${(e) => this.descargarPDF(lugar(e))} style="${verde}background:${ACENTO_BG};color:oklch(15% 0.03 160);">${ICONO.pdf} Descargar PDF</button>
              ${puedeCompartir && html`<button onClick=${(e) => this.compartirPDF(lugar(e))} style="${verde}background:${PAPEL};color:${ACENTO};border:1.5px solid ${ACENTO_BG};">${ICONO.compartir} Compartir PDF</button>`}
            </div>
            ${nota(puedeCompartir ? "«Compartir PDF» lo envía directo a WhatsApp, correo u otra app, junto con el mensaje." : "En el celular aparece «Compartir PDF» para mandarlo directo a WhatsApp o al correo.")}`
          : html`
            <div style="display:flex;align-items:center;justify-content:space-between;margin-top:14px;">
              <label style=${LABEL + "margin:0;"}>Mensaje <span style=${NOTA}>(puedes editarlo)</span></label>
              <span style="display:flex;gap:12px;">
                ${rep.editado && html`<button style=${enlace} onClick=${() => this.setReporte({ editado: false, texto: "" })}>Restablecer</button>`}
                <button style=${enlace} onClick=${(e) => copiarConAviso(rep.via === "correo" ? sinNegrita(mensaje) : mensaje, lugar(e), "Mensaje")}>Copiar</button>
              </span>
            </div>
            <textarea value=${rep.via === "correo" ? sinNegrita(mensaje) : mensaje} onInput=${(e) => this.setReporte({ editado: true, texto: e.target.value })} rows="11"
              style="${INPUT}margin-top:6px;resize:vertical;font-size:13px;line-height:1.45;"></textarea>
            ${rep.via === "whatsapp" ? html`
              <div style="display:flex;gap:10px;margin-top:12px;">
                <button onClick=${(e) => this.enviarWhatsApp(lugar(e))} style="${verde}background:oklch(62% 0.15 150);color:#fff;">${ICONO.whatsapp} Enviar por WhatsApp</button>
              </div>
              ${nota("Abre WhatsApp con el número y el mensaje ya escritos: solo toca Enviar. Sin número, eliges el contacto. Los *asteriscos* se ven en negrita en WhatsApp.")}`
            : html`
              <div style="display:flex;gap:10px;margin-top:12px;flex-wrap:wrap;">
                <button onClick=${(e) => this.enviarCorreo("gmail", lugar(e))} style="${verde}background:${ACENTO_BG};color:oklch(15% 0.03 160);">${ICONO.correo} Enviar con Gmail</button>
                <button onClick=${(e) => this.enviarCorreo("app", lugar(e))} style="${verde}background:${PAPEL};color:${ACENTO};border:1.5px solid ${ACENTO_BG};">App de correo</button>
              </div>
              ${nota("Abre el correo con destinatario, asunto y mensaje listos: solo toca Enviar. Para adjuntar el PDF, descárgalo en la pestaña PDF (o usa «Compartir PDF» en el celular).")}`}`}

          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-top:18px;">
            <button onClick=${(e) => this.enviarRendimiento([c.f], lugar(e))} title="Registrar el bajo rendimiento de este estudiante en Seguimiento de Estudiantes"
              style="${BTN_CANCELAR}color:${ACENTO};font-weight:700;display:flex;align-items:center;gap:6px;"><span aria-hidden="true">📈</span> Enviar a Seguimiento</button>
            <button onClick=${cerrar} style=${BTN_CANCELAR}>Cerrar</button>
          </div>
        </div>
      </div>`;
  }

  /* ----- notas en línea: enlace + QR + proyectar ----- */
  renderEnlace(p) {
    const s = this.state;
    const cerrar = () => this.setState({ enlace: false });
    const activo = !!p.publico;
    const url = activo ? enlaceNotas(p.publico.codigo) : "";
    if (activo) this.pedirQR(url);
    const qr = activo && s.enlaceQR && s.enlaceQR.url === url ? s.enlaceQR.img : null;
    const btn2 = "display:flex;align-items:center;justify-content:center;gap:7px;padding:10px 12px;border-radius:8px;font-size:13.5px;font-weight:700;cursor:pointer;font-family:inherit;";
    const enlace = "border:none;background:transparent;font-size:12.5px;font-weight:700;cursor:pointer;font-family:inherit;padding:4px 0;";
    return html`
      <div onClick=${enFondo(cerrar)} style=${MODAL_FONDO}>
        <div role="dialog" aria-modal="true" aria-label="Notas en línea" style="${MODAL_CAJA}max-width:520px;">
          <div style="font-family:'Fraunces',serif;font-size:19px;font-weight:600;color:${TINTA};">Notas en línea para estudiantes</div>
          <div style="font-size:13px;color:${TINTA2};margin-top:4px;line-height:1.5;">
            Un solo enlace para todo el periodo. Los estudiantes lo abren en el celular, escriben su nombre y apellido y ven solo sus notas: no pueden cambiar nada. No se muestra la lista del curso ni se sugieren nombres.
            Se actualiza solo cada vez que la planilla se guarda.
          </div>

          ${!activo ? html`
            <div style="margin-top:16px;padding:14px;border-radius:10px;background:${FONDO};font-size:12.5px;color:${TINTA2};line-height:1.5;">
              Se publica una copia de <b>solo lectura</b> con las notas (nunca los datos del acudiente). Cada estudiante queda guardado aparte: para ver unas notas hay que escribir el nombre y el apellido exactos de esa persona. Las notas solo las cambias tú desde esta planilla.
            </div>
            <div style="display:flex;gap:10px;margin-top:18px;">
              <button onClick=${cerrar} style=${BTN_CANCELAR}>Cerrar</button>
              <button onClick=${(e) => this.activarEnlace(lugar(e))} style=${BTN_OK}>Activar enlace y QR</button>
            </div>`
          : html`
            <div style="display:flex;gap:16px;align-items:center;margin-top:16px;flex-wrap:wrap;">
              <div style="width:150px;height:150px;border-radius:10px;background:#fff;border:1px solid ${BORDE};display:flex;align-items:center;justify-content:center;flex:none;">
                ${qr ? html`<img src=${qr} alt="Código QR del enlace de notas" style="width:138px;height:138px;image-rendering:pixelated;"/>` : html`<span style="font-size:12px;color:${TINTA3};">Creando QR…</span>`}
              </div>
              <div style="flex:1;min-width:200px;">
                <div style="display:flex;align-items:center;gap:6px;font-size:12px;font-weight:700;color:oklch(42% 0.12 150);">
                  <span style="width:8px;height:8px;border-radius:50%;background:oklch(62% 0.15 150);"></span>
                  Activo${s.publicadoEn ? " · actualizado a las " + hora(s.publicadoEn) : ""}
                </div>
                <div style="margin-top:8px;padding:8px 10px;border-radius:8px;background:${FONDO};font-family:'IBM Plex Mono',monospace;font-size:11.5px;color:${TINTA};word-break:break-all;">${url}</div>
                <div style="display:flex;gap:14px;margin-top:6px;">
                  <button style="${enlace}color:${ACENTO};" onClick=${(e) => copiarConAviso(url, lugar(e))}>Copiar enlace</button>
                  <button style="${enlace}color:${ACENTO};" onClick=${(e) => { window.open(url, "_blank", "noopener"); notificar("Abriendo la vista de los estudiantes", lugar(e), "info"); }}>Abrir</button>
                  <button style="${enlace}color:${ACENTO};" onClick=${(e) => { this.publicar(p.id, lugar(e)).then(ok => ok && notificar("Enlace actualizado con las notas de ahora", this.indicador)); }}>Actualizar ya</button>
                </div>
              </div>
            </div>

            <div style="display:flex;gap:8px;margin-top:16px;flex-wrap:wrap;">
              <button onClick=${() => this.setState({ qrGrande: true })} style="${btn2}flex:1;background:${ACENTO_BG};color:oklch(15% 0.03 160);border:none;">${ICONO.proyectar} Proyectar QR en el tablero</button>
              ${p.publico.completo && html`
                <button onClick=${(e) => { window.open(enlaceNotas(p.publico.codigo, "todos"), "_blank", "noopener"); notificar("Abriendo la planilla completa para proyectar", lugar(e), "info"); }}
                  style="${btn2}flex:1;background:${PAPEL};color:${ACENTO};border:1.5px solid ${ACENTO_BG};">${ICONO.proyectar} Proyectar planilla completa</button>`}
            </div>

            <label style="display:flex;gap:10px;align-items:flex-start;margin-top:16px;padding:12px;border-radius:10px;border:1px solid ${BORDE};cursor:pointer;">
              <input type="checkbox" checked=${!!p.publico.completo} onChange=${(e) => this.permitirCompleta(e.target.checked, e.currentTarget)} style="margin-top:3px;accent-color:${ACENTO_BG};"/>
              <span style="font-size:13px;color:${TINTA};line-height:1.45;">
                <b>Permitir ver la planilla completa</b>
                <span style="display:block;color:${TINTA3};font-size:12px;">Para proyectarla en el tablero. Al activarla, cualquiera con el enlace ve la lista y las notas de todos. Si está apagado, cada estudiante solo ve las suyas escribiendo su nombre.</span>
              </span>
            </label>

            <div style="display:flex;gap:16px;margin-top:16px;align-items:center;flex-wrap:wrap;">
              <button style="${enlace}color:${TINTA2};" onClick=${(e) => this.cambiarEnlace(lugar(e))}>Crear enlace nuevo</button>
              <button style="${enlace}color:${ROJO};" onClick=${(e) => this.desactivarEnlace(lugar(e))}>Desactivar enlace</button>
              <span style="flex:1;"></span>
              <button onClick=${cerrar} style=${BTN_CANCELAR}>Cerrar</button>
            </div>`}
        </div>
      </div>`;
  }

  /** QR a pantalla completa para que los estudiantes lo escaneen desde el tablero. */
  renderQRGrande(p) {
    const url = enlaceNotas(p.publico.codigo);
    this.pedirQR(url);
    const qr = this.state.enlaceQR && this.state.enlaceQR.url === url ? this.state.enlaceQR.img : null;
    const cerrar = () => this.setState({ qrGrande: false });
    return html`
      <div onClick=${cerrar} onKeyDown=${(e) => e.key === "Escape" && cerrar()} tabindex="-1" role="dialog" aria-label="Código QR de notas"
        style="position:fixed;inset:0;z-index:400;background:oklch(20% 0.04 160);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2.5vh;padding:3vh;box-sizing:border-box;cursor:pointer;">
        <div style="font-size:clamp(13px,2vh,18px);font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:oklch(80% 0.08 160);">Notas en línea</div>
        <div style="font-family:'Fraunces',serif;font-size:clamp(24px,5vh,52px);font-weight:600;color:#fff;text-align:center;line-height:1.1;">${p.nombre}</div>
        <div style="background:#fff;border-radius:22px;padding:2.2vh;">
          ${qr ? html`<img src=${qr} alt="Código QR" style="display:block;width:min(56vh,80vw);height:min(56vh,80vw);image-rendering:pixelated;"/>`
            : html`<div style="width:min(56vh,80vw);height:min(56vh,80vw);display:flex;align-items:center;justify-content:center;color:#666;">Creando QR…</div>`}
        </div>
        <div style="font-size:clamp(15px,2.6vh,26px);color:oklch(92% 0.03 160);text-align:center;font-weight:600;">Escanéalo con la cámara del celular y escribe tu nombre y apellido</div>
        <div style="font-family:'IBM Plex Mono',monospace;font-size:clamp(10px,1.5vh,14px);color:oklch(70% 0.04 160);word-break:break-all;text-align:center;max-width:90vw;">${url}</div>
        <div style="font-size:12px;color:oklch(60% 0.03 160);">Toca en cualquier parte para cerrar</div>
      </div>`;
  }

  /* ----- porcentajes y nota para aprobar ----- */
  renderPesos() {
    const ps = this.state.pesos;
    const cerrar = () => this.setState({ pesos: null });
    const suma = (lista) => {
      const llenos = lista.filter(x => String(x.peso).trim());
      if (!llenos.length) return null;
      return redondear(llenos.reduce((s, x) => s + (numero(x.peso) || 0), 0));
    };
    const total = (lista) => {
      const t = suma(lista);
      if (t === null) return html`<span style="font-size:12px;color:${TINTA3};">Vacíos: todas valen igual</span>`;
      const ok = Math.abs(t - 100) <= 0.01;
      return html`<span style="font-size:12px;font-weight:800;color:${ok ? "oklch(42% 0.12 150)" : ROJO};">Suman ${fmtNum(t)}%${ok ? " ✓" : " · deben sumar 100%"}</span>`;
    };
    const campoPct = (valor, onInput, etiqueta) => html`
      <div style="display:flex;align-items:center;gap:4px;flex:none;">
        <input value=${valor} onInput=${onInput} inputmode="decimal" placeholder="–" aria-label=${etiqueta} style="${INPUT}width:70px;text-align:center;padding:8px 6px;font-weight:700;"/>
        <span style="font-weight:700;color:${TINTA2};">%</span>
      </div>`;
    const enlace = "border:none;background:transparent;color:" + ACENTO + ";font-size:12px;font-weight:700;cursor:pointer;font-family:inherit;padding:2px 0;";
    return html`
      <div onClick=${enFondo(cerrar)} style=${MODAL_FONDO}>
        <div role="dialog" aria-modal="true" aria-label="Porcentajes y nota para aprobar" style=${MODAL_CAJA}>
          <div style="font-family:'Fraunces',serif;font-size:19px;font-weight:600;color:${TINTA};">Porcentajes y nota para aprobar</div>
          <div style="font-size:13px;color:${TINTA2};margin-top:4px;line-height:1.45;">La nota final se calcula con estos valores usando las notas que ya existen, así que cambia a medida que vas calificando.</div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:16px;">
            <div>
              <label style=${LABEL}>Nota para aprobar</label>
              <input value=${ps.aprobar} onInput=${(e) => this.setPesos({ aprobar: e.target.value })} inputmode="decimal" style="${INPUT}font-weight:700;"/>
              <div style="font-size:11.5px;color:${SEMAFORO.rojo.tinta};margin-top:4px;font-weight:600;">Menos de esto: rojo</div>
            </div>
            <div>
              <label style=${LABEL}>Verde desde</label>
              <input value=${ps.alto} onInput=${(e) => this.setPesos({ alto: e.target.value })} inputmode="decimal" style="${INPUT}font-weight:700;"/>
              <div style="font-size:11.5px;color:${SEMAFORO.amarillo.tinta};margin-top:4px;font-weight:600;">Entre las dos: amarillo</div>
            </div>
          </div>

          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin:20px 0 8px;flex-wrap:wrap;">
            <span style=${LABEL + "margin:0;"}>Cuánto vale cada rejilla</span>
            ${total(ps.rejillas)}
          </div>
          ${ps.rejillas.map(r => html`
            <div key=${r.id} style="border:1px solid ${BORDE};border-radius:10px;padding:10px 12px;margin-bottom:8px;">
              <div style="display:flex;align-items:center;gap:10px;">
                <span style="flex:1;min-width:0;font-weight:700;color:${TINTA};font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${r.nombre}</span>
                ${campoPct(r.peso, (e) => this.setPesoRejilla(r.id, { peso: e.target.value }), "Porcentaje de " + r.nombre)}
              </div>
              <button onClick=${() => this.setPesoRejilla(r.id, { abierta: !r.abierta })} style=${enlace} aria-expanded=${r.abierta}>
                ${r.abierta ? "▾" : "▸"} Porcentaje de cada columna ${r.columnas.some(c => String(c.peso).trim()) ? "" : html`<span style=${NOTA}>(ahora valen igual)</span>`}
              </button>
              ${r.abierta && html`
                <div style="margin-top:6px;padding-left:12px;border-left:2px solid ${LINEA};">
                  ${r.columnas.map(c => html`
                    <div key=${c.id} style="display:flex;align-items:center;gap:10px;margin-bottom:5px;">
                      <span style="flex:1;min-width:0;font-size:13px;color:${TINTA2};overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${c.nombre}</span>
                      ${campoPct(c.peso, (e) => this.setPesoColumna(r.id, c.id, e.target.value), "Porcentaje de " + c.nombre)}
                    </div>`)}
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                    ${total(r.columnas)}
                    <span style="display:flex;gap:10px;">
                      <button style=${enlace} onClick=${() => { const v = this.repartir(r.columnas); this.setPesoRejilla(r.id, { columnas: r.columnas.map((c, i) => ({ ...c, peso: v[i] })) }); }}>Repartir igual</button>
                      <button style=${enlace} onClick=${() => this.setPesoRejilla(r.id, { columnas: r.columnas.map(c => ({ ...c, peso: "" })) })}>Vaciar</button>
                    </span>
                  </div>
                </div>`}
            </div>`)}
          <div style="display:flex;gap:10px;">
            <button style=${enlace} onClick=${() => { const v = this.repartir(ps.rejillas); this.setPesos({ rejillas: ps.rejillas.map((r, i) => ({ ...r, peso: v[i] })) }); }}>Repartir igual entre rejillas</button>
            <button style=${enlace} onClick=${() => this.setPesos({ rejillas: ps.rejillas.map(r => ({ ...r, peso: "" })) })}>Vaciar</button>
          </div>

          <div style="display:flex;gap:10px;margin-top:20px;">
            <button onClick=${cerrar} style=${BTN_CANCELAR}>Cancelar</button>
            <button onClick=${this.guardarPesos} style=${BTN_OK}>Guardar porcentajes</button>
          </div>
        </div>
      </div>`;
  }

  /* ----- configuración de la planilla nueva (se hace una sola vez) ----- */
  renderNueva() {
    const n = this.state.nueva;
    const cerrar = () => this.setState({ nueva: null });
    const cuantas = n.rejillas.length;
    const nombres = nombresDeListado(n.listado).length;
    const paso = (num, texto) => html`<div style="display:flex;align-items:center;gap:8px;margin:18px 0 10px;">
      <span style="width:22px;height:22px;border-radius:50%;background:${ACENTO_BG};color:oklch(15% 0.03 160);font-size:12px;font-weight:800;display:flex;align-items:center;justify-content:center;flex:none;">${num}</span>
      <span style="font-family:'Fraunces',serif;font-size:15px;font-weight:600;color:${TINTA};">${texto}</span></div>`;
    const stepper = "width:34px;height:38px;border-radius:7px;border:1.5px solid " + BORDE + ";background:" + PAPEL + ";color:" + TINTA + ";font-size:18px;font-weight:700;cursor:pointer;font-family:inherit;";
    return html`
      <div onClick=${enFondo(cerrar)} style=${MODAL_FONDO}>
        <div role="dialog" aria-modal="true" aria-label="Nueva planilla" style=${MODAL_CAJA}>
          <div style="font-family:'Fraunces',serif;font-size:19px;font-weight:600;color:${TINTA};">Nueva planilla</div>
          <div style="font-size:13px;color:${TINTA2};margin-top:4px;line-height:1.45;">Esta configuración se hace una sola vez. Después podrás añadir o quitar columnas, rejillas y filas, y poner porcentajes desde el menú ⋮.</div>

          <div style="margin-top:16px;">
            <label style=${LABEL}>Nombre de la planilla</label>
            <input value=${n.nombre} onInput=${(e) => this.setNueva("nombre", e.target.value)} placeholder="Ej. 8°A · Matemáticas · Bimestre 1" style=${INPUT} autofocus/>
          </div>

          ${paso(1, "¿Cuántas rejillas y cómo se llaman?")}
          <div style="display:flex;align-items:center;gap:6px;margin-bottom:12px;">
            <button type="button" style=${stepper} onClick=${() => this.cantidadRejillas(cuantas - 1)} aria-label="Una rejilla menos">−</button>
            <input type="number" min="1" max=${MAX_REJILLAS} value=${cuantas} onInput=${(e) => e.target.value && this.cantidadRejillas(e.target.value)} aria-label="Cantidad de rejillas" style="${INPUT}width:64px;text-align:center;font-weight:700;"/>
            <button type="button" style=${stepper} onClick=${() => this.cantidadRejillas(cuantas + 1)} aria-label="Una rejilla más">+</button>
            <span style="font-size:13px;color:${TINTA2};margin-left:6px;">${cuantas === 1 ? "rejilla" : "rejillas"}</span>
          </div>
          <div style="display:grid;grid-template-columns:1fr 96px;gap:6px 8px;align-items:center;">
            <span style=${LABEL + "margin:0;"}>Nombre</span><span style=${LABEL + "margin:0;"}>Columnas</span>
            ${n.rejillas.map((r, i) => [
              html`<input key=${"n" + i} value=${r.nombre} onInput=${(e) => this.setRejilla(i, "nombre", e.target.value)} placeholder=${SUGERIDOS[i] || "Rejilla " + (i + 1)} aria-label=${"Nombre de la rejilla " + (i + 1)} style=${INPUT}/>`,
              html`<input key=${"c" + i} type="number" min="1" max=${MAX_COLUMNAS} value=${r.columnas} onInput=${(e) => this.setRejilla(i, "columnas", e.target.value)} aria-label=${"Columnas de la rejilla " + (i + 1)} style="${INPUT}text-align:center;"/>`
            ])}
          </div>

          ${paso(2, "Número de filas para iniciar")}
          <div style="display:flex;align-items:center;gap:10px;">
            <input type="number" min="1" max=${MAX_FILAS} value=${n.filas} onInput=${(e) => this.setNueva("filas", e.target.value)} aria-label="Número de filas" style="${INPUT}width:100px;text-align:center;font-weight:700;"/>
            <span style="font-size:13px;color:${TINTA2};">filas aprox. (una por estudiante)</span>
          </div>

          <div style="margin-top:16px;">
            <label style=${LABEL}>Lista de nombres <span style=${NOTA}>(opcional · uno por línea)</span></label>
            <textarea value=${n.listado} onInput=${(e) => this.setNueva("listado", e.target.value)} rows="4" placeholder=${"Pega aquí la lista del curso\nAna María Pérez\nJuan Gómez…"} style="${INPUT}resize:vertical;"></textarea>
            <div style="font-size:12px;color:${TINTA3};margin-top:4px;">${n.listado.trim() ? conteoTexto(n.listado) + (nombres > (parseInt(n.filas, 10) || 0) ? " · se crearán " + nombres + " filas" : "") : "Si la dejas vacía, escribes los nombres directamente en la planilla."}</div>
          </div>

          <div style="display:flex;gap:10px;margin-top:22px;">
            <button onClick=${cerrar} style=${BTN_CANCELAR}>Cancelar</button>
            <button onClick=${this.crearPlanilla} style=${BTN_OK}>Crear planilla</button>
          </div>
        </div>
      </div>`;
  }
}
