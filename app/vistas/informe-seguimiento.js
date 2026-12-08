// informe-seguimiento.js — Informe en PDF de un estudiante en alerta (Seguimiento).
import { DocPDF, A4, medir } from "../pdf.js";

const M = 56;                          // margen
const ANCHO = A4.ancho - M * 2;
const TINTA = [0.13, 0.12, 0.13], TINTA2 = [0.38, 0.36, 0.37], SUAVE = [0.62, 0.6, 0.6];
const ACENTO = [0.62, 0.16, 0.13], FONDO = [0.97, 0.94, 0.93], LINEA = [0.78, 0.75, 0.75];
const COLOR_ESTADO = { "No solucionado": [0.7, 0.15, 0.12], "En proceso": [0.62, 0.45, 0.05], "Arreglado": [0.15, 0.5, 0.25] };

const fechaLarga = (ms) => new Date(ms).toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric" });

/** Nombre de archivo seguro: "Informe - Ana García - Décimo A.pdf" */
export function nombreInforme(estudiante, curso) {
  const limpio = (t) => String(t || "").replace(/[\\/:*?"<>|]+/g, "").trim();
  return "Informe - " + limpio(estudiante) + (curso ? " - " + limpio(curso) : "") + ".pdf";
}

/**
 * d = { estudiante, curso, asignatura, docente, periodo (texto o ""), estado ("Alerta"),
 *       situaciones: [{ fecha, problematica, estado, reparacion, seguimiento }], observaciones }
 */
export function crearInforme(d) {
  const pdf = new DocPDF();
  let y = M;
  const ALTO_UTIL = A4.alto - 64;
  const asegurar = (h) => { if (y + h > ALTO_UTIL) { pdf.nuevaPagina(); y = M; } };

  /* --- título --- */
  pdf.rect(M, y - 8, ANCHO, 4, { relleno: ACENTO });
  y += 22;
  y = pdf.parrafo("Informe de comportamiento académico y/o convivencial", M, y, ANCHO, { size: 17, bold: true, color: TINTA, interlinea: 1.25 });
  pdf.texto("Emitido el " + fechaLarga(Date.now()), M, y + 2, { size: 9.5, color: SUAVE });
  y += 22;

  /* --- datos --- */
  const datos = [
    ["Estudiante", d.estudiante],
    ["Curso", d.curso || "—"],
    ["Asignatura", d.asignatura || "—"],
    ["Docente", d.docente || "—"],
    ["Periodo", d.periodo || "Todas las fechas"],
    ["Estado", d.estado + " · " + d.situaciones.filter(s => s.estado === "No solucionado").length + " situaciones sin solucionar de " + d.situaciones.length + " registradas"]
  ];
  const altoDatos = datos.length * 17 + 16;
  pdf.rect(M, y, ANCHO, altoDatos, { relleno: FONDO });
  let yd = y + 20;
  datos.forEach(([k, v]) => {
    pdf.texto(k.toUpperCase(), M + 14, yd, { size: 8.5, bold: true, color: ACENTO });
    pdf.texto(v, M + 110, yd, { size: 10.5, bold: k === "Estudiante", color: k === "Estado" ? ACENTO : TINTA });
    yd += 17;
  });
  y += altoDatos + 26;

  const seccion = (titulo) => {
    asegurar(48);
    pdf.texto(titulo.toUpperCase(), M, y, { size: 10, bold: true, color: ACENTO });
    pdf.linea(M, y + 6, M + ANCHO, y + 6, { color: LINEA });
    y += 24;
  };

  /* --- situaciones registradas --- */
  seccion("Situaciones registradas");
  if (!d.situaciones.length) { pdf.texto("No hay situaciones registradas.", M, y, { size: 10.5, color: TINTA2 }); y += 18; }
  d.situaciones.forEach((s, i) => {
    const lineas = [s.reparacion && ["Acuerdo / reparación: ", s.reparacion], s.seguimiento && ["Seguimiento: ", s.seguimiento]].filter(Boolean);
    const alto = 18 + lineas.reduce((a, [k, v]) => a + pdf.partir(k + v, ANCHO - 18, 10, false).length * 14, 0) + 10;
    asegurar(Math.min(alto, 140));
    const cab = (i + 1) + ".  " + fechaLarga(s.fecha) + "  ·  " + (s.problematica || "Sin problemática especificada");
    pdf.texto(cab, M, y, { size: 10.5, bold: true, color: TINTA });
    const est = s.estado;
    const wEst = medir(est, 8.5, true) + 14;
    pdf.rect(M + ANCHO - wEst, y - 10, wEst, 14, { relleno: COLOR_ESTADO[est] || SUAVE });
    pdf.texto(est, M + ANCHO - wEst / 2, y, { size: 8.5, bold: true, color: [1, 1, 1], alinear: "centro" });
    y += 16;
    lineas.forEach(([k, v]) => {
      pdf.partir(k + v, ANCHO - 18, 10, false).forEach((r, j) => {
        asegurar(14);
        if (j === 0) {
          pdf.texto(k, M + 18, y, { size: 10, bold: true, color: TINTA2 });
          pdf.texto(r.slice(k.length), M + 18 + medir(k, 10, true), y, { size: 10, color: TINTA });
        } else pdf.texto(r, M + 18, y, { size: 10, color: TINTA });
        y += 14;
      });
    });
    y += 10;
  });
  y += 6;

  /* --- acuerdos no cumplidos --- */
  seccion("Acuerdos no cumplidos");
  const incumplidos = d.situaciones.filter(s => s.estado === "No solucionado");
  if (!incumplidos.length) { pdf.texto("No hay acuerdos incumplidos.", M, y, { size: 10.5, color: TINTA2 }); y += 18; }
  incumplidos.forEach(s => {
    const t = (s.reparacion || "No se registró el acuerdo.") + "  (" + fechaLarga(s.fecha) + (s.problematica ? " · " + s.problematica : "") + ")";
    const r = pdf.partir(t, ANCHO - 16, 10.5, false);
    asegurar(r.length * 15 + 6);
    pdf.texto("•", M + 2, y, { size: 10.5, color: ACENTO });
    y = pdf.parrafo(t, M + 16, y, ANCHO - 16, { size: 10.5, color: TINTA, interlinea: 1.43 }) + 4;
  });
  y += 10;

  /* --- observaciones --- */
  seccion("Observaciones");
  if (d.observaciones && d.observaciones.trim()) {
    const r = pdf.partir(d.observaciones.trim(), ANCHO, 10.5, false);
    asegurar(Math.min(r.length * 15, 200));
    r.forEach(t => { asegurar(15); pdf.texto(t, M, y, { size: 10.5, color: TINTA }); y += 15; });
    y += 8;
  }
  // Renglones para escribir a mano.
  asegurar(6 * 22);
  for (let i = 0; i < 6; i++) { y += 22; pdf.linea(M, y, M + ANCHO, y, { color: LINEA, grosor: 0.6 }); }
  y += 30;

  /* --- firmas --- */
  asegurar(110);
  y = Math.max(y, Math.min(ALTO_UTIL - 90, y + 30));
  const firmas = [["Docente", d.docente], ["Estudiante", d.estudiante], ["Acudiente", ""]];
  const col = (ANCHO - 2 * 28) / 3;
  firmas.forEach(([rol, nombre], i) => {
    const x = M + i * (col + 28);
    pdf.linea(x, y, x + col, y, { color: TINTA2, grosor: 0.9 });
    pdf.texto(rol, x + col / 2, y + 14, { size: 9.5, bold: true, color: TINTA, alinear: "centro" });
    if (nombre) pdf.parrafo(nombre, x + col / 2, y + 27, col, { size: 8.5, color: TINTA2, alinear: "centro", interlinea: 1.3 });
  });

  /* --- pie con número de página --- */
  const total = pdf.numPaginas;
  pdf.paginas.forEach((ops, i) => {
    pdf.ops = ops;
    pdf.linea(M, A4.alto - 44, M + ANCHO, A4.alto - 44, { color: LINEA, grosor: 0.5 });
    pdf.texto(d.estudiante + " · " + (d.curso || ""), M, A4.alto - 30, { size: 8.5, color: SUAVE });
    pdf.texto("Página " + (i + 1) + " de " + total, M + ANCHO, A4.alto - 30, { size: 8.5, color: SUAVE, alinear: "der" });
  });
  return pdf;
}
