// reporte-notas.js — Reporte para padres de familia desde la Planilla de Notas.
//
//   analizarEstudiante(p, fila, filas, hoy) → { calificadas, noPresentadas, porRealizar }
//   crearReportePDF(d)   → DocPDF (PDF elegante de una o más páginas)
//   mensajeReporte(d)    → texto para WhatsApp / correo
//
// Cada actividad es una columna de la planilla: { nombre (título corto), descripcion, fecha }.
// La descripción solo aparece en el reporte, en lo que el estudiante debe entregar.
//
// Estado de una actividad para un estudiante:
//   - no presentada:  nota 0, "NP", o vacía cuando la actividad ya se calificó
//                     (su fecha ya pasó o algún compañero ya tiene nota);
//   - volver a hacer: nota mayor que 0 y menor que 2 (p. ej. 1);
//   - mejorar:        nota desde 2 hasta antes de la nota para aprobar;
//   - calificada:     cualquier nota mayor que 0 (incluye las de volver a hacer y mejorar);
//   - por realizar:   vacía y la actividad aún no se ha calificado a nadie.
// Códigos (notas-calculo.js → leerNota): SE = pendiente, cuenta 0 (no presentada);
// ET = entrega tarde, menos 0,7; BC = baja calidad, la mitad. El reporte los nombra.
export const NOTA_REHACER = 2;   // menos de esto (y más de 0): volver a hacer
import { DocPDF, A4, medir } from "../pdf.js";
import { fechaCorta } from "./cursos-comun.js";
import { leerNota, notaDe } from "./notas-calculo.js";
/** "NP", "N.P.", "np" = no presentó. */
export const esNP = (v) => /^n\.?\s*p\.?$/i.test(String(v == null ? "" : v).trim());

export function analizarEstudiante(p, f, filas, hoy) {
  const aprobar = typeof p.aprobar === "number" ? p.aprobar : 3;
  const calificadas = [], noPresentadas = [], rehacer = [], mejorar = [], porRealizar = [];
  p.rejillas.forEach(r => r.columnas.forEach(c => {
    const val = f.v && f.v[c.id];
    const { n, cods, detalle } = leerNota(val);
    const act = { rejilla: r.nombre, nombre: c.nombre, descripcion: (c.descripcion || "").trim(), fecha: c.fecha || "" };
    if (detalle) { act.detalle = detalle; act.cods = cods.join(" "); }   // SE, ET, BC
    if (n !== null) {
      if (n <= 0) { noPresentadas.push({ ...act, nota: n }); return; }   // 0 = no la hizo
      calificadas.push({ ...act, nota: n });
      if (n < NOTA_REHACER) rehacer.push({ ...act, nota: n });
      else if (n < aprobar) mejorar.push({ ...act, nota: n });
      return;
    }
    if (cods.length) return;   // "ET" o "BC" sin número: entregada, falta la nota
    const yaSeCalifico = (c.fecha && c.fecha <= hoy) ||
      filas.some(x => x.v && (notaDe(x.v[c.id]) !== null || esNP(x.v[c.id])));
    if (esNP(val) || yaSeCalifico) noPresentadas.push(act); else porRealizar.push(act);
  }));
  const porFecha = (a, b) => (a.fecha || "9999").localeCompare(b.fecha || "9999");
  return {
    calificadas: calificadas.sort(porFecha), noPresentadas: noPresentadas.sort(porFecha),
    rehacer: rehacer.sort(porFecha), mejorar: mejorar.sort(porFecha), porRealizar: porRealizar.sort(porFecha)
  };
}

/* ---------- mensaje (WhatsApp / correo) ---------- */
export function saludo() {
  const h = new Date().getHours();
  return h < 12 ? "Buenos días" : h < 19 ? "Buenas tardes" : "Buenas noches";
}

/**
 * d = { estudiante, acudiente, docente, planilla, motivo, analisis }
 * Usa *negrita* de WhatsApp; para correo se quitan los asteriscos (sinNegrita).
 */
export function mensajeReporte(d) {
  const b = (t) => "*" + t + "*";
  const linea = (a, prefijo) => "• " + a.nombre + " (" + a.rejilla +
    (a.nota !== undefined ? ", nota " + coma(a.nota) : "") + (a.detalle ? ", " + a.detalle : "") +
    (a.fecha ? ", " + prefijo + fechaCorta(a.fecha) : "") + ")" +
    (a.descripcion ? ": " + a.descripcion : "");
  const { noPresentadas, rehacer, mejorar, porRealizar } = d.analisis;
  // Volver a hacer y mejorar solo aparecen si hay algo.
  const grupo = (titulo, lista) => lista.length ? [b(titulo), ...lista.map(a => linea(a, "")), ""] : [];
  const L = [
    saludo() + ", " + (d.acudiente && d.acudiente.trim() ? d.acudiente.trim() : "señor(a) acudiente") + ".",
    "",
    "Le escribe " + (d.docente || "el docente") + ", docente de " + d.planilla + ".",
    "",
    b("Estudiante:") + " " + d.estudiante,
    b("Motivo:") + " " + (d.motivo && d.motivo.trim() ? d.motivo.trim() : "Informe académico"),
    "",
    b("Actividades no presentadas:"),
    ...(noPresentadas.length ? noPresentadas.map(a => linea(a, "")) : ["Ninguna. ¡Va al día!"]),
    "",
    ...grupo("Actividades para volver a hacer:", rehacer),
    ...grupo("Actividades para mejorar:", mejorar),
    b("Actividades por realizar:"),
    ...(porRealizar.length ? porRealizar.map(a => linea(a, "entrega ")) : ["Por ahora no hay actividades pendientes."]),
    "",
    ...(d.enlace ? [b("Notas en línea:") + " puede consultarlas actualizadas cuando quiera aquí:", d.enlace, ""] : []),
    "Le agradezco confirmar que leyó este mensaje respondiendo «Leído».",
    "",
    "Cordialmente,",
    d.docente || ""
  ];
  return L.join("\n").trim();
}
export const sinNegrita = (t) => String(t || "").replace(/\*([^*\n]+)\*/g, "$1");

/* ---------- PDF ---------- */
const M = 50;
const ANCHO = A4.ancho - M * 2;
const TINTA = [0.12, 0.15, 0.14], TINTA2 = [0.35, 0.4, 0.38], SUAVE = [0.56, 0.6, 0.58];
const OSCURO = [0.11, 0.25, 0.2], ACENTO = [0.17, 0.47, 0.36], ACENTO_CLARO = [0.68, 0.86, 0.77];
const FONDO = [0.955, 0.972, 0.962], LINEA = [0.83, 0.87, 0.85], CEBRA = [0.975, 0.985, 0.98];
const TONOS = {
  rojo: { tinta: [0.72, 0.2, 0.15], fondo: [0.99, 0.92, 0.91] },
  amarillo: { tinta: [0.6, 0.45, 0.04], fondo: [0.995, 0.965, 0.86] },
  verde: { tinta: [0.14, 0.48, 0.28], fondo: [0.91, 0.965, 0.925] },
  nada: { tinta: SUAVE, fondo: FONDO }
};
const AZUL = [0.2, 0.38, 0.62], NARANJA = [0.76, 0.38, 0.08];
/** "Nota 1 · 17 nov 2026" (o solo la fecha si no hay nota). */
const etiqueta = (a) => [a.nota !== undefined ? "Nota " + coma(a.nota) : "", a.detalle ? a.detalle.charAt(0).toUpperCase() + a.detalle.slice(1) : "", a.fecha ? fechaCorta(a.fecha) : "Sin fecha"].filter(Boolean).join(" · ");
const fechaLarga = (ms) => new Date(ms).toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric" });
const coma = (n) => String(n).replace(".", ",");

/** Nombre de archivo: "Reporte - Ana Pérez - 8A Matemáticas.pdf" */
export function nombreReporte(estudiante, planilla) {
  const limpio = (t) => String(t || "").replace(/[\\/:*?"<>|]+/g, "").trim();
  return "Reporte - " + limpio(estudiante) + " - " + limpio(planilla) + ".pdf";
}

/**
 * d = { estudiante, acudiente, docente, planilla, motivo, final (número o null),
 *       color ("rojo" | "amarillo" | "verde" | null), aprobar, analisis }
 */
export function crearReportePDF(d) {
  const pdf = new DocPDF();
  const ALTO_UTIL = A4.alto - 62;
  let y = 0;
  const asegurar = (h) => { if (y + h > ALTO_UTIL) { pdf.nuevaPagina(); y = M; } };
  const { calificadas, noPresentadas, rehacer, mejorar, porRealizar } = d.analisis;
  const tono = TONOS[d.color] || TONOS.nada;

  /* --- encabezado --- */
  pdf.rect(0, 0, A4.ancho, 104, { relleno: OSCURO });
  pdf.rect(0, 104, A4.ancho, 3, { relleno: ACENTO });
  pdf.texto("REPORTE ACADÉMICO", M, 40, { size: 8.5, bold: true, color: ACENTO_CLARO });
  pdf.texto("Informe para padres de familia", M, 68, { size: 21, bold: true, color: [1, 1, 1] });
  pdf.texto(d.planilla, M, 88, { size: 10, color: [0.8, 0.88, 0.84] });
  pdf.texto("Emitido el " + fechaLarga(Date.now()), M + ANCHO, 40, { size: 8.5, color: [0.8, 0.88, 0.84], alinear: "der" });
  y = 107 + 26;

  /* --- tarjeta del estudiante + nota final --- */
  const anchoNota = 118;
  const anchoDatos = ANCHO - anchoNota - 14;
  const lineasNombre = pdf.partir(d.estudiante, anchoDatos - 28, 15, true);
  const datos = [["Docente", d.docente || "—"], ["Acudiente", d.acudiente || "—"], ["Motivo", d.motivo || "Informe académico"]];
  const altoTarjeta = Math.max(112, 38 + lineasNombre.length * 19 + datos.length * 16 + 8);
  pdf.rect(M, y, anchoDatos, altoTarjeta, { relleno: FONDO });
  pdf.rect(M, y, 4, altoTarjeta, { relleno: ACENTO });
  let yt = y + 22;
  pdf.texto("ESTUDIANTE", M + 18, yt, { size: 8, bold: true, color: ACENTO });
  yt += 20;
  lineasNombre.forEach(l => { pdf.texto(l, M + 18, yt, { size: 15, bold: true, color: TINTA }); yt += 19; });
  yt += 2;
  datos.forEach(([k, v]) => {
    pdf.texto(k.toUpperCase(), M + 18, yt, { size: 7.5, bold: true, color: SUAVE });
    const t = pdf.partir(v, anchoDatos - 110, 9.5, false)[0];
    pdf.texto(t, M + 88, yt, { size: 9.5, color: TINTA });
    yt += 16;
  });
  const xn = M + ANCHO - anchoNota;
  pdf.rect(xn, y, anchoNota, altoTarjeta, { relleno: tono.fondo });
  pdf.texto("NOTA FINAL", xn + anchoNota / 2, y + 26, { size: 8, bold: true, color: tono.tinta, alinear: "centro" });
  pdf.texto(d.final === null ? "–" : coma(d.final.toFixed(1)), xn + anchoNota / 2, y + altoTarjeta / 2 + 14, { size: 34, bold: true, color: tono.tinta, alinear: "centro" });
  pdf.texto(d.final === null ? "Sin notas aún" : "Aprueba con " + coma(d.aprobar), xn + anchoNota / 2, y + altoTarjeta - 16, { size: 8.5, color: tono.tinta, alinear: "centro" });
  y += altoTarjeta + 18;

  /* --- resumen --- */
  // Cada caja: número, nombre, qué significa y qué hacer (si hay alguna).
  const cajas = [
    [calificadas.length, "Calificadas", ACENTO, "Actividades que ya tienen nota.",
      "Revise sus notas en la tabla de abajo.", "Aún no tiene notas."],
    [noPresentadas.length, "No presentadas", TONOS.rojo.tinta, "No las entregó (nota 0 o SE).",
      "Debe entregarlas cuanto antes.", "¡Va al día!"],
    [rehacer.length + mejorar.length, "Por corregir", NARANJA, "Nota baja: volver a hacer o mejorar.",
      "Debe corregirlas y entregarlas de nuevo.", "Nada por corregir."],
    [porRealizar.length, "Por realizar", AZUL, "Próximas actividades del curso.",
      "Prepárelas antes de la fecha de entrega.", "Sin actividades próximas."]
  ];
  const anchoCaja = (ANCHO - 3 * 10) / 4;
  const anchoTexto = anchoCaja - 24;
  const textos = cajas.map(([n, , , que, hacer, nada]) => ({
    que: pdf.partir(que, anchoTexto, 7.5, false),
    hacer: pdf.partir(n > 0 ? hacer : nada, anchoTexto, 7.5, n > 0)
  }));
  const altoCaja = 52 + Math.max(...textos.map(t => (t.que.length + t.hacer.length) * 10)) + 8;
  cajas.forEach(([n, t, c], i) => {
    const x = M + i * (anchoCaja + 10);
    pdf.rect(x, y, anchoCaja, altoCaja, { borde: LINEA, grosor: 0.7 });
    pdf.texto(String(n), x + 12, y + 26, { size: 19, bold: true, color: c });
    pdf.texto(t, x + 12, y + 41, { size: 8.5, bold: true, color: TINTA2 });
    let yy = y + 56;
    textos[i].que.forEach(l => { pdf.texto(l, x + 12, yy, { size: 7.5, color: SUAVE }); yy += 10; });
    textos[i].hacer.forEach(l => { pdf.texto(l, x + 12, yy, { size: 7.5, bold: n > 0, color: n > 0 ? c : SUAVE }); yy += 10; });
  });
  y += altoCaja + 30;

  const seccion = (titulo, color, sub) => {
    asegurar(70);
    pdf.rect(M, y - 9, 8, 8, { relleno: color });
    pdf.texto(titulo.toUpperCase(), M + 16, y - 1, { size: 10, bold: true, color: TINTA });
    if (sub) pdf.texto(sub, M + ANCHO, y - 1, { size: 8.5, color: SUAVE, alinear: "der" });
    pdf.linea(M, y + 8, M + ANCHO, y + 8, { color: LINEA, grosor: 0.7 });
    y += 24;
  };
  const vacio = (t) => { pdf.texto(t, M + 16, y, { size: 10, color: TINTA2 }); y += 26; };

  /* --- actividades no presentadas --- */
  seccion("Actividades no presentadas", TONOS.rojo.tinta, noPresentadas.length ? "Nota 0 o sin entregar · debe presentarlas" : "");
  if (!noPresentadas.length) vacio("Ninguna. El estudiante va al día con sus entregas.");
  noPresentadas.forEach(a => tarjeta(a, TONOS.rojo.tinta, TONOS.rojo.fondo, etiqueta(a)));
  y += 10;

  /* --- volver a hacer (nota menor que 2) y mejorar (desde 2 hasta antes de aprobar) --- */
  if (rehacer.length) {
    seccion("Actividades para volver a hacer", NARANJA, "Nota menor que " + coma(NOTA_REHACER));
    rehacer.forEach(a => tarjeta(a, NARANJA, [1, 0.94, 0.88], etiqueta(a)));
    y += 10;
  }
  if (mejorar.length) {
    seccion("Actividades para mejorar", TONOS.amarillo.tinta, "Nota menor que " + coma(d.aprobar));
    mejorar.forEach(a => tarjeta(a, TONOS.amarillo.tinta, TONOS.amarillo.fondo, etiqueta(a)));
    y += 10;
  }

  /* --- actividades por realizar --- */
  seccion("Actividades por realizar", AZUL, "");
  if (!porRealizar.length) vacio("Por ahora no hay actividades pendientes.");
  porRealizar.forEach(a => tarjeta(a, AZUL, [0.93, 0.95, 0.985], a.fecha ? "Entrega: " + fechaCorta(a.fecha) : "Fecha por definir"));
  y += 10;

  /* --- actividades calificadas --- */
  seccion("Actividades calificadas", ACENTO, calificadas.length ? plural(calificadas.length, "actividad", "actividades") : "");
  if (!calificadas.length) vacio("Aún no tiene actividades calificadas.");
  else {
    const cols = { fecha: M + 10, act: M + 92, rej: M + ANCHO - 176, nota: M + ANCHO - 12 };
    const anchoAct = cols.rej - cols.act - 12;
    const cabecera = () => {
      pdf.rect(M, y - 13, ANCHO, 20, { relleno: FONDO });
      [["FECHA", cols.fecha], ["ACTIVIDAD", cols.act], ["REJILLA", cols.rej]].forEach(([t, x]) => pdf.texto(t, x, y, { size: 7.5, bold: true, color: ACENTO }));
      pdf.texto("NOTA", cols.nota, y, { size: 7.5, bold: true, color: ACENTO, alinear: "der" });
      y += 20;
    };
    asegurar(44);
    cabecera();
    calificadas.forEach((a, i) => {
      const lineas = pdf.partir(a.nombre, anchoAct, 9.5, true);
      const alto = lineas.length * 13 + 9;
      if (y + alto > ALTO_UTIL) { pdf.nuevaPagina(); y = M + 14; cabecera(); }
      if (i % 2) pdf.rect(M, y - 13, ANCHO, alto, { relleno: CEBRA });
      pdf.texto(a.fecha ? fechaCorta(a.fecha) : "—", cols.fecha, y, { size: 9, color: TINTA2 });
      lineas.forEach((l, j) => pdf.texto(l, cols.act, y + j * 13, { size: 9.5, bold: true, color: TINTA }));
      pdf.texto(pdf.partir(a.rejilla, 150, 9, false)[0], cols.rej, y, { size: 9, color: TINTA2 });
      const baja = a.nota < d.aprobar;
      pdf.texto(coma(a.nota), cols.nota, y, { size: 10.5, bold: true, color: baja ? TONOS.rojo.tinta : TINTA, alinear: "der" });
      if (a.cods) pdf.texto(a.cods, cols.nota - 30, y, { size: 7.5, bold: true, color: SUAVE, alinear: "der" });   // ET, BC
      y += alto;
    });
    pdf.linea(M, y - 11, M + ANCHO, y - 11, { color: LINEA, grosor: 0.6 });
    y += 14;
  }

  /* --- notas en línea: QR + enlace (si el docente activó el enlace) --- */
  if (d.enlace) {
    const tam = d.qr ? 84 : 0;
    const xt = M + (d.qr ? tam + 30 : 18);
    const anchoT = M + ANCHO - xt - 16;
    const txt = pdf.partir("Escanee el código con la cámara del celular o abra el enlace: verá las notas de " + d.estudiante + " actualizadas cada vez que el docente califica.", anchoT, 9.5, false);
    const enlace = partirLargo(d.enlace, anchoT, 7.5);
    const alto = Math.max(tam + 24, 40 + txt.length * 13.5 + enlace.length * 10);
    asegurar(alto + 20);
    pdf.rect(M, y, ANCHO, alto, { relleno: FONDO });
    if (d.qr) dibujarQR(pdf, d.qr, M + 12, y + 12, tam);
    pdf.texto("CONSULTE LAS NOTAS EN LÍNEA", xt, y + 24, { size: 8, bold: true, color: ACENTO });
    let yy = y + 40;
    txt.forEach(l => { pdf.texto(l, xt, yy, { size: 9.5, color: TINTA2 }); yy += 13.5; });
    yy += 2;
    enlace.forEach(l => { pdf.texto(l, xt, yy, { size: 7.5, bold: true, color: ACENTO }); yy += 10; });
    y += alto + 22;
  }

  /* --- cierre y firmas --- */
  asegurar(150);
  y += 6;
  y = pdf.parrafo("Le agradecemos revisar este reporte con el estudiante, acompañarlo en las entregas pendientes y firmar como constancia de que lo leyó.", M, y, ANCHO, { size: 9.5, color: TINTA2, interlinea: 1.45 });
  y = Math.max(y + 60, Math.min(ALTO_UTIL - 40, y + 60));
  const firmas = [["Docente", d.docente], ["Acudiente", d.acudiente]];
  const col = (ANCHO - 60) / 2;
  firmas.forEach(([rol, nombre], i) => {
    const x = M + i * (col + 60);
    pdf.linea(x, y, x + col, y, { color: TINTA2, grosor: 0.8 });
    pdf.texto(rol, x, y + 14, { size: 9, bold: true, color: TINTA });
    if (nombre) pdf.texto(pdf.partir(nombre, col, 8.5, false)[0], x, y + 27, { size: 8.5, color: TINTA2 });
  });

  /* --- pie --- */
  const total = pdf.numPaginas;
  pdf.paginas.forEach((ops, i) => {
    pdf.ops = ops;
    pdf.linea(M, A4.alto - 42, M + ANCHO, A4.alto - 42, { color: LINEA, grosor: 0.5 });
    pdf.texto(d.estudiante + " · " + d.planilla, M, A4.alto - 28, { size: 8, color: SUAVE });
    pdf.texto("Página " + (i + 1) + " de " + total, M + ANCHO, A4.alto - 28, { size: 8, color: SUAVE, alinear: "der" });
  });
  return pdf;

  /** Tarjeta de una actividad pendiente: título, rejilla, fecha y qué debe entregar. */
  function tarjeta(a, color, fondo, fechaTxt) {
    const anchoTexto = ANCHO - 34;
    const desc = a.descripcion ? pdf.partir("Qué debe entregar: " + a.descripcion, anchoTexto, 9.5, false) : [];
    const alto = 40 + desc.length * 13.5 + (desc.length ? 6 : 0);
    asegurar(alto + 8);
    pdf.rect(M, y, ANCHO, alto, { relleno: fondo });
    pdf.rect(M, y, 3.5, alto, { relleno: color });
    const anchoFecha = medir(fechaTxt, 9, true);
    pdf.texto(pdf.partir(a.nombre, anchoTexto - anchoFecha - 20, 11, true)[0], M + 18, y + 18, { size: 11, bold: true, color: TINTA });
    pdf.texto(fechaTxt, M + ANCHO - 14, y + 18, { size: 9, bold: true, color, alinear: "der" });
    pdf.texto(a.rejilla, M + 18, y + 32, { size: 8.5, color: SUAVE });
    let yy = y + 48;
    desc.forEach((l, j) => {
      if (j === 0) {
        const k = "Qué debe entregar: ";
        pdf.texto(k, M + 18, yy, { size: 9.5, bold: true, color: TINTA2 });
        pdf.texto(l.slice(k.length), M + 18 + medir(k, 9.5, true), yy, { size: 9.5, color: TINTA });
      } else pdf.texto(l, M + 18, yy, { size: 9.5, color: TINTA });
      yy += 13.5;
    });
    y += alto + 8;
  }
}

const plural = (n, s, p) => n + " " + (n === 1 ? s : p);

/** Parte un texto sin espacios (un enlace) en renglones que caben en `ancho`. */
function partirLargo(t, ancho, size) {
  const out = [];
  let linea = "";
  for (const c of String(t)) {
    if (medir(linea + c, size, true) > ancho && linea) { out.push(linea); linea = c; }
    else linea += c;
  }
  if (linea) out.push(linea);
  return out;
}

/** Dibuja un QR (matriz de booleanos) como cuadritos negros, uniendo los seguidos de cada fila. */
function dibujarQR(pdf, matriz, x, y, tam) {
  const n = matriz.length, celda = tam / n;
  pdf.rect(x - 4, y - 4, tam + 8, tam + 8, { relleno: [1, 1, 1] });
  for (let r = 0; r < n; r++) {
    let c = 0;
    while (c < n) {
      if (!matriz[r][c]) { c++; continue; }
      let fin = c;
      while (fin + 1 < n && matriz[r][fin + 1]) fin++;
      pdf.rect(x + c * celda, y + r * celda, (fin - c + 1) * celda + 0.05, celda + 0.05, { relleno: [0.05, 0.08, 0.07] });
      c = fin + 1;
    }
  }
}
