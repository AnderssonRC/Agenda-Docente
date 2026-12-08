// notas-calculo.js — cálculos de la Planilla de Notas, compartidos por la
// planilla del docente (notas.js), el reporte a padres (reporte-notas.js) y la
// página de notas para estudiantes (notas-publicas.js). Sin dependencias.

export const APROBAR = 3, ALTO = 4;           // valores por defecto (escala 1 a 5)

export const sinTildes = (t) => (t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
/** "4,5" o "4.5" → 4.5; lo que no es número → null. */
export function numero(v) {
  const t = String(v == null ? "" : v).trim().replace(",", ".");
  return /^-?\d+(\.\d+)?$/.test(t) ? parseFloat(t) : null;
}
export const tienePeso = (x) => typeof x.peso === "number" && isFinite(x.peso);
/** Promedio ponderado de los elementos que ya tienen nota (los pesos se reparten entre ellos). */
function ponderado(items) {
  const conNota = items.filter(x => x.nota !== null);
  if (!conNota.length) return null;
  const usarPeso = items.some(x => x.peso !== null);
  let suma = 0, pesos = 0;
  conNota.forEach(x => { const w = usarPeso ? (x.peso || 0) : 1; suma += w * x.nota; pesos += w; });
  return pesos > 0 ? suma / pesos : null;
}
export function notaRejilla(r, f) {
  return ponderado(r.columnas.map(c => ({ nota: numero(f.v && f.v[c.id]), peso: tienePeso(c) ? c.peso : null })));
}
/** Nota final con las notas que ya existen (cambia a medida que aparecen). */
export function notaFinal(p, f) {
  return ponderado(p.rejillas.map(r => ({ nota: notaRejilla(r, f), peso: tienePeso(r) ? r.peso : null })));
}
export const aprobarDe = (p) => typeof p.aprobar === "number" ? p.aprobar : APROBAR;
export const altoDe = (p) => typeof p.alto === "number" ? p.alto : ALTO;
export const redondear = (n) => Math.round(n * 100) / 100;
export const unDecimal = (n) => Math.round(n * 10) / 10;
/** El color sale de la nota tal como se ve (1 decimal): "rojo" | "amarillo" | "verde" | null. */
export function colorDe(p, n) {
  if (n === null) return null;
  const r = unDecimal(n);
  return r < aprobarDe(p) ? "rojo" : r < altoDe(p) ? "amarillo" : "verde";
}
export const fmt = (n) => n === null ? "" : unDecimal(n).toFixed(1);
export const fmtNum = (n) => String(n).replace(".", ",");
