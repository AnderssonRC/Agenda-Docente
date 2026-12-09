// pdf.js — generador mínimo de PDF (texto, líneas y rectángulos) sin librerías.
// Usa las fuentes estándar Helvetica / Helvetica-Bold con codificación WinAnsi
// (tildes, ñ, «», –, “” y • se ven bien). Las coordenadas van en puntos, con el
// origen arriba a la izquierda (se convierten al sistema del PDF al escribir).
//
//   const pdf = new DocPDF();
//   pdf.texto("Hola", 56, 80, { size: 14, bold: true });
//   const y = pdf.parrafo("Texto largo…", 56, 100, 480, { size: 10 });
//   pdf.descargar("informe.pdf");

export const A4 = { ancho: 595.28, alto: 841.89 };
/** Hoja carta (8,5 × 11 pulgadas): new DocPDF({ tam: CARTA }). */
export const CARTA = { ancho: 612, alto: 792 };

// Anchos de Helvetica (AFM estándar) para los caracteres 32–126, en milésimas.
const ANCHOS = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278,
  556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
  1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778,
  667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
  333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556,
  556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
const ESPECIALES = { "–": 0x96, "—": 0x97, "‘": 0x91, "’": 0x92, "“": 0x93, "”": 0x94, "•": 0x95, "…": 0x85, "€": 0x80 };

function anchoCaracter(c) {
  const n = c.charCodeAt(0);
  if (n >= 32 && n <= 126) return ANCHOS[n - 32];
  if (c === "«" || c === "»") return 556;
  if (c === "–" || c === "•") return c === "•" ? 350 : 556;
  if (c === "—" || c === "…") return 1000;
  const base = c.normalize("NFD").charAt(0);   // á -> a
  const b = base.charCodeAt(0);
  return b >= 32 && b <= 126 ? ANCHOS[b - 32] : 556;
}
/** Ancho de un texto en puntos. */
export function medir(texto, size, bold) {
  let w = 0;
  for (const c of String(texto)) w += anchoCaracter(c);
  return w * size / 1000 * (bold ? 1.07 : 1);
}

/** Texto a un byte por carácter (WinAnsi), con los caracteres especiales del PDF escapados. */
function codificar(t) {
  let out = "";
  for (const c of String(t)) {
    let n = ESPECIALES[c] !== undefined ? ESPECIALES[c] : c.charCodeAt(0);
    if (n > 255 || (n >= 0x80 && n < 0xA0 && ESPECIALES[c] === undefined)) n = 63; // "?"
    const ch = String.fromCharCode(n);
    out += ch === "\\" || ch === "(" || ch === ")" ? "\\" + ch : ch;
  }
  return out;
}
const num = (n) => (Math.round(n * 100) / 100).toString();
/** "oklch" no existe en PDF: los colores se pasan como [r,g,b] entre 0 y 1. */
const rgb = (c) => c.map(num).join(" ");

export class DocPDF {
  constructor({ tam = A4 } = {}) { this.tam = tam; this.paginas = []; this.nuevaPagina(); }

  nuevaPagina() { this.ops = []; this.paginas.push(this.ops); return this; }
  get numPaginas() { return this.paginas.length; }

  texto(t, x, y, { size = 11, bold = false, color = [0.13, 0.13, 0.15], alinear = "izq" } = {}) {
    let xx = x;
    if (alinear !== "izq") { const w = medir(t, size, bold); xx = alinear === "centro" ? x - w / 2 : x - w; }
    this.ops.push("BT /" + (bold ? "F2" : "F1") + " " + num(size) + " Tf " + rgb(color) + " rg " +
      num(xx) + " " + num(this.tam.alto - y) + " Td (" + codificar(t) + ") Tj ET");
    return this;
  }

  /** Parte un texto en renglones que caben en `ancho`. */
  partir(t, ancho, size, bold) {
    const renglones = [];
    String(t || "").split("\n").forEach(parrafo => {
      let linea = "";
      parrafo.split(/\s+/).filter(Boolean).forEach(pal => {
        const prueba = linea ? linea + " " + pal : pal;
        if (medir(prueba, size, bold) <= ancho || !linea) linea = prueba;
        else { renglones.push(linea); linea = pal; }
      });
      renglones.push(linea);
    });
    return renglones;
  }

  /** Escribe un párrafo con salto de línea automático. Devuelve la `y` siguiente. */
  parrafo(t, x, y, ancho, { size = 10.5, bold = false, color, interlinea = 1.4, alinear } = {}) {
    const alto = size * interlinea;
    this.partir(t, ancho, size, bold).forEach(r => { this.texto(r, x, y, { size, bold, color, alinear }); y += alto; });
    return y;
  }

  /** `guion` = [trazo, espacio] en puntos para una línea punteada (p. ej. guías de corte). */
  linea(x1, y1, x2, y2, { color = [0.6, 0.6, 0.62], grosor = 0.8, guion = null } = {}) {
    const d = guion ? "[" + guion.map(num).join(" ") + "] 0 d " : "";
    this.ops.push(d + rgb(color) + " RG " + num(grosor) + " w " + num(x1) + " " + num(this.tam.alto - y1) + " m " + num(x2) + " " + num(this.tam.alto - y2) + " l S" + (guion ? " [] 0 d" : ""));
    return this;
  }

  rect(x, y, w, h, { relleno = null, borde = null, grosor = 0.8 } = {}) {
    const r = num(x) + " " + num(this.tam.alto - y - h) + " " + num(w) + " " + num(h) + " re ";
    if (relleno && borde) this.ops.push(rgb(relleno) + " rg " + rgb(borde) + " RG " + num(grosor) + " w " + r + "B");
    else if (relleno) this.ops.push(rgb(relleno) + " rg " + r + "f");
    else this.ops.push(rgb(borde || [0.6, 0.6, 0.62]) + " RG " + num(grosor) + " w " + r + "S");
    return this;
  }

  /** Arma el archivo PDF (bytes). */
  bytes() {
    const objs = [];
    const add = (s) => { objs.push(s); return objs.length; };
    const catalogo = add(null), paginasId = add(null);
    const f1 = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
    const f2 = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
    const kids = this.paginas.map(ops => {
      const cont = ops.join("\n");
      const c = add("<< /Length " + cont.length + " >>\nstream\n" + cont + "\nendstream");
      return add("<< /Type /Page /Parent " + paginasId + " 0 R /MediaBox [0 0 " + num(this.tam.ancho) + " " + num(this.tam.alto) + "] " +
        "/Resources << /Font << /F1 " + f1 + " 0 R /F2 " + f2 + " 0 R >> >> /Contents " + c + " 0 R >>");
    });
    objs[catalogo - 1] = "<< /Type /Catalog /Pages " + paginasId + " 0 R >>";
    objs[paginasId - 1] = "<< /Type /Pages /Kids [" + kids.map(k => k + " 0 R").join(" ") + "] /Count " + kids.length + " >>";

    let out = "%PDF-1.4\n%\xE2\xE3\xCF\xD3\n";
    const offsets = [];
    objs.forEach((o, i) => { offsets.push(out.length); out += (i + 1) + " 0 obj\n" + o + "\nendobj\n"; });
    const xref = out.length;
    out += "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n" +
      offsets.map(o => String(o).padStart(10, "0") + " 00000 n \n").join("") +
      "trailer\n<< /Size " + (objs.length + 1) + " /Root " + catalogo + " 0 R >>\nstartxref\n" + xref + "\n%%EOF";
    const b = new Uint8Array(out.length);
    for (let i = 0; i < out.length; i++) b[i] = out.charCodeAt(i) & 0xFF;
    return b;
  }

  /** El PDF como Blob (para compartirlo, p. ej. con navigator.share). */
  blob() { return new Blob([this.bytes()], { type: "application/pdf" }); }

  descargar(nombre) {
    const url = URL.createObjectURL(this.blob());
    const a = document.createElement("a");
    a.href = url; a.download = nombre;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
}
