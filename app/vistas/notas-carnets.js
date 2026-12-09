// notas-carnets.js — carnets con QR de los estudiantes (PDF en hoja carta).
//
// 10 carnets por hoja (2 × 5) con guías de corte punteadas. Cada carnet lleva el
// QR, el nombre completo, el número en grande y el nombre de la planilla.
// El QR guarda "ADQR1:" + el nombre normalizado (ver selector-estudiante.js):
// nunca el id de la fila ni el código del enlace público.
// Usa DocPDF (app/pdf.js) y el mismo generador de QR de Notas en línea y del reporte.
import { DocPDF, CARTA, medir } from "../pdf.js?v=20261208";
import { cargarQR } from "./clases-comun.js";
import { estudiantes } from "./notas-asistencia.js";
import { textoCarnet } from "./selector-estudiante.js";

const M = 36, COLS = 2, FILAS = 5;
const ANCHO = (CARTA.ancho - M * 2) / COLS, ALTO = (CARTA.alto - M * 2) / FILAS;
const OSCURO = [0.12, 0.2, 0.17], SUAVE = [0.45, 0.5, 0.48], GUIA = [0.62, 0.65, 0.64], ACENTO = [0.18, 0.45, 0.35];

/** Dibuja el QR de `texto` en un cuadrado de lado `lado`. */
function dibujarQR(pdf, texto, x, y, lado) {
  const q = window.qrcode(0, "M");
  q.addData(texto);
  q.make();
  const n = q.getModuleCount();
  const m = lado / n;
  for (let r = 0; r < n; r++) {
    let c = 0;
    while (c < n) {
      if (!q.isDark(r, c)) { c++; continue; }
      let fin = c;
      while (fin + 1 < n && q.isDark(r, fin + 1)) fin++;
      // Un poquito más alto para que no queden rayas blancas entre filas.
      pdf.rect(x + c * m, y + r * m, (fin - c + 1) * m, m + 0.15, { relleno: [0, 0, 0] });
      c = fin + 1;
    }
  }
}

/** Corta un texto con «…» para que quepa en `ancho`. */
function ajustar(t, ancho, size, bold) {
  if (medir(t, size, bold) <= ancho) return t;
  let s = t;
  while (s.length > 1 && medir(s + "…", size, bold) > ancho) s = s.slice(0, -1);
  return s.trimEnd() + "…";
}

function carnet(pdf, p, f, x, y) {
  const lado = 104;
  pdf.rect(x + 12, y + (ALTO - lado) / 2 - 4, lado + 8, lado + 8, { relleno: [1, 1, 1] });
  dibujarQR(pdf, textoCarnet(f.nombre), x + 16, y + (ALTO - lado) / 2, lado);

  const tx = x + 16 + lado + 14, ancho = x + ANCHO - 12 - tx;
  pdf.texto(ajustar(p.nombre, ancho, 7.5, true), tx, y + 22, { size: 7.5, bold: true, color: ACENTO });
  pdf.texto("N.º", tx, y + 40, { size: 8, color: SUAVE });
  pdf.texto(String(Number.isInteger(f.num) ? f.num : ""), tx, y + 74, { size: 36, bold: true, color: OSCURO });
  let renglones = pdf.partir(f.nombre, ancho, 10.5, true);
  if (renglones.length > 3) renglones = [...renglones.slice(0, 2), ajustar(renglones.slice(2).join(" "), ancho, 10.5, true)];
  renglones.forEach((r, i) => pdf.texto(r, tx, y + 94 + i * 13, { size: 10.5, bold: true, color: OSCURO }));
  pdf.texto("Carnet de asistencia · Agenda Docente", tx, y + ALTO - 10, { size: 6.5, color: SUAVE });
}

function guias(pdf) {
  const op = { color: GUIA, grosor: 0.5, guion: [4, 3] };
  for (let i = 0; i <= FILAS; i++) pdf.linea(M - 18, M + i * ALTO, CARTA.ancho - M + 18, M + i * ALTO, op);
  for (let j = 0; j <= COLS; j++) pdf.linea(M + j * ANCHO, M - 18, M + j * ANCHO, CARTA.alto - M + 18, op);
  pdf.texto("Recorta por las líneas punteadas", CARTA.ancho / 2, 16, { size: 7, color: SUAVE, alinear: "centro" });
}

/**
 * Crea y descarga el PDF de carnets de la planilla `p` (filas ya numeradas).
 * Devuelve cuántos carnets se hicieron.
 */
export async function descargarCarnets(p, filas) {
  const lista = estudiantes(filas);
  if (!lista.length) return 0;
  await cargarQR();
  const pdf = new DocPDF({ tam: CARTA });
  const porHoja = COLS * FILAS;
  lista.forEach((f, i) => {
    const pos = i % porHoja;
    if (pos === 0) { if (i > 0) pdf.nuevaPagina(); guias(pdf); }
    carnet(pdf, p, f, M + (pos % COLS) * ANCHO, M + Math.floor(pos / COLS) * ALTO);
  });
  pdf.descargar(("Carnets QR - " + p.nombre).replace(/[\\/:*?"<>|]+/g, " ").trim() + ".pdf");
  return lista.length;
}
