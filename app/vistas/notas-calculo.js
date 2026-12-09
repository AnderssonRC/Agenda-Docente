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

/* ---------- códigos que se escriben en la celda junto a la nota ---------- */
export const DESCUENTO_TARDE = 0.7;
export const CODIGOS = [
  { cod: "SE", nombre: "Pendiente", regla: "Sin entrega: cuenta como 0", ejemplo: "SE → 0" },
  { cod: "ET", nombre: "Entrega tarde", regla: "Se restan 0,7 a la nota", ejemplo: "4,5 ET → 3,8" },
  { cod: "BC", nombre: "Baja calidad", regla: "Vale la mitad de la nota", ejemplo: "4 BC → 2" }
];
const NOMBRE_COD = { SE: "pendiente, sin entrega", ET: "entrega tarde", BC: "baja calidad" };
/**
 * Lee lo que hay en una celda:
 *   "4,5"     → 4,5
 *   "SE"      → 0 (pendiente: no hay entrega)
 *   "4,5 ET"  → 3,8 (entrega tarde: menos 0,7)
 *   "4 BC"    → 2 (baja calidad: la mitad)
 *   "4 BC ET" → 1,3 (primero la mitad, luego menos 0,7)
 * El código puede ir antes o después del número, con o sin espacio. ET o BC sin
 * número aún no es nota. Nunca baja de 0.
 * Devuelve { n (nota que cuenta | null), base (número escrito | null), cods: ["ET", …], detalle }.
 */
export function leerNota(v) {
  const t = String(v == null ? "" : v).trim().toUpperCase().replace(",", ".");
  const cods = ["SE", "ET", "BC"].filter(c => new RegExp("(^|[^A-Z])" + c + "($|[^A-Z])").test(t));
  if (!cods.length) { const n = numero(t); return { n, base: n, cods, detalle: "" }; }
  const resto = t.replace(/(^|[^A-Z])(SE|ET|BC)(?=$|[^A-Z])/g, "$1 ").trim();
  const base = resto ? numero(resto) : null;
  if (resto && base === null) return { n: null, base: null, cods: [], detalle: "" };   // texto que no es nota
  const detalle = cods.map(c => NOMBRE_COD[c]).join(" y ");
  if (cods.includes("SE")) return { n: 0, base, cods: ["SE"], detalle: NOMBRE_COD.SE };
  if (base === null) return { n: null, base, cods, detalle };
  let n = base;
  if (cods.includes("BC")) n = n / 2;
  if (cods.includes("ET")) n = n - DESCUENTO_TARDE;
  return { n: Math.max(0, Math.round(n * 100) / 100), base, cods, detalle };
}
/** La nota que cuenta para los promedios (con SE, ET y BC aplicados), o null. */
export const notaDe = (v) => leerNota(v).n;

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
  return ponderado(r.columnas.map(c => ({ nota: notaDe(f.v && f.v[c.id]), peso: tienePeso(c) ? c.peso : null })));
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
