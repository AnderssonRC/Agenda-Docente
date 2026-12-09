// excel.js — crea un archivo .xlsx de verdad (se abre en Excel, Google Sheets
// y LibreOffice) sin librerías: arma el XML de la hoja y lo empaqueta en ZIP.
//
//   descargarXlsx({
//     archivo: "Notas 8A",              // sin extensión
//     hoja: "8A",                       // nombre de la pestaña
//     filas: [["#", "Nombre", …], [1, "Ana", 4.5, …]],   // texto, número, null o { v, color }
//     encabezado: 2,                    // cuántas filas de arriba van en negrilla
//     combinar: ["C1:E1"],              // celdas combinadas
//     anchos: [5, 32, 10],              // ancho de cada columna (caracteres)
//     congelar: { columnas: 2, filas: 2 }
//   });
//
// Varias hojas: descargarXlsx({ archivo, hojas: [{ hoja, filas, encabezado, combinar, anchos, congelar }, …] }).
// Sin `hojas`, el archivo tiene una sola hoja con las opciones de arriba (como siempre).

const enc = new TextEncoder();

/* ---------- ZIP (sin compresión) ---------- */
const TABLA_CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(b) {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = TABLA_CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function zip(archivos) {
  const partes = [], central = [];
  let offset = 0;
  for (const a of archivos) {
    const nombre = enc.encode(a.nombre);
    const datos = typeof a.datos === "string" ? enc.encode(a.datos) : a.datos;
    const crc = crc32(datos);
    const local = new Uint8Array(30 + nombre.length);
    const l = new DataView(local.buffer);
    l.setUint32(0, 0x04034b50, true);
    l.setUint16(4, 20, true);
    l.setUint16(12, 0x21, true);            // fecha: 1 ene 1980
    l.setUint32(14, crc, true);
    l.setUint32(18, datos.length, true);
    l.setUint32(22, datos.length, true);
    l.setUint16(26, nombre.length, true);
    local.set(nombre, 30);

    const cen = new Uint8Array(46 + nombre.length);
    const c = new DataView(cen.buffer);
    c.setUint32(0, 0x02014b50, true);
    c.setUint16(4, 20, true);
    c.setUint16(6, 20, true);
    c.setUint16(14, 0x21, true);
    c.setUint32(16, crc, true);
    c.setUint32(20, datos.length, true);
    c.setUint32(24, datos.length, true);
    c.setUint16(28, nombre.length, true);
    c.setUint32(42, offset, true);
    cen.set(nombre, 46);

    partes.push(local, datos);
    central.push(cen);
    offset += local.length + datos.length;
  }
  const tamCentral = central.reduce((s, x) => s + x.length, 0);
  const fin = new Uint8Array(22);
  const f = new DataView(fin.buffer);
  f.setUint32(0, 0x06054b50, true);
  f.setUint16(8, archivos.length, true);
  f.setUint16(10, archivos.length, true);
  f.setUint32(12, tamCentral, true);
  f.setUint32(16, offset, true);
  return new Blob([...partes, ...central, fin], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

/* ---------- hoja ---------- */
const esc = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
  .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");

/** 0 → A, 25 → Z, 26 → AA */
export function letraColumna(n) {
  let s = "";
  n++;
  while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
  return s;
}

function hojaXml({ filas, encabezado = 1, combinar = [], anchos = [], congelar }) {
  const vista = congelar && (congelar.columnas || congelar.filas)
    ? `<sheetViews><sheetView workbookViewId="0"><pane${congelar.columnas ? ` xSplit="${congelar.columnas}"` : ""}${congelar.filas ? ` ySplit="${congelar.filas}"` : ""} topLeftCell="${letraColumna(congelar.columnas || 0)}${(congelar.filas || 0) + 1}" activePane="bottomRight" state="frozen"/></sheetView></sheetViews>`
    : "";
  const cols = anchos.length
    ? "<cols>" + anchos.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("") + "</cols>"
    : "";
  const datos = filas.map((fila, r) => {
    const base = r < encabezado ? 1 : 2;
    const celdas = fila.map((v, c) => {
      const ref = letraColumna(c) + (r + 1);
      let estilo = base;
      if (v && typeof v === "object") { estilo = COLOR_CELDA[v.color] || base; v = v.v; }
      if (v === null || v === undefined || v === "") return `<c r="${ref}" s="${estilo}"/>`;
      if (typeof v === "number" && isFinite(v)) return `<c r="${ref}" s="${estilo}"><v>${v}</v></c>`;
      return `<c r="${ref}" s="${estilo}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
    }).join("");
    return `<row r="${r + 1}">${celdas}</row>`;
  }).join("");
  const merges = combinar.length ? `<mergeCells count="${combinar.length}">` + combinar.map(m => `<mergeCell ref="${m}"/>`).join("") + "</mergeCells>" : "";
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${vista}${cols}<sheetData>${datos}</sheetData>${merges}</worksheet>`;
}

/**
 * Celda con color: { v: 4.2, color: "verde" }  (rojo · amarillo · verde · neutro, en negrilla).
 * Asistencia: centro (centrada) · moradoSuave (tinte morado, centrada) · moradoNombre (tinte morado)
 * · morado (morado intenso, en negrilla).
 */
const COLOR_CELDA = { rojo: 3, amarillo: 4, verde: 5, neutro: 6, centro: 7, moradoSuave: 8, moradoNombre: 9, morado: 10 };

const ESTILOS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FF5F2A91"/><name val="Calibri"/></font></fonts>
<fills count="9"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE4EFE7"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFBE4E1"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFDF3D3"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE3F3E6"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFEEF3EF"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF1E6FA"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFDDC4F2"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFB7C4BB"/></left><right style="thin"><color rgb="FFB7C4BB"/></right><top style="thin"><color rgb="FFB7C4BB"/></top><bottom style="thin"><color rgb="FFB7C4BB"/></bottom><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="11"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"/><xf numFmtId="0" fontId="1" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf><xf numFmtId="0" fontId="1" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf><xf numFmtId="0" fontId="1" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf><xf numFmtId="0" fontId="1" fillId="6" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf><xf numFmtId="0" fontId="0" fillId="7" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf><xf numFmtId="0" fontId="0" fillId="7" borderId="1" xfId="0" applyFill="1" applyBorder="1"/><xf numFmtId="0" fontId="2" fillId="8" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf></cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

/** Arma el .xlsx y devuelve un Blob. */
export function crearXlsx(o) {
  const hojas = Array.isArray(o.hojas) && o.hojas.length ? o.hojas : [o];
  // Nombres válidos (máx. 31 caracteres, sin [ ] : * ? / \) y sin repetir.
  const usados = new Set();
  const nombres = hojas.map((h, i) => {
    const base = (h.hoja || "Hoja" + (i + 1)).replace(/[\[\]:*?/\\]/g, " ").slice(0, 31).trim() || "Hoja" + (i + 1);
    let n = base, k = 2;
    while (usados.has(n.toLowerCase())) n = base.slice(0, 26).trim() + " (" + k++ + ")";
    usados.add(n.toLowerCase());
    return n;
  });
  const TIPO_HOJA = "application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml";
  const REL_HOJA = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet";
  return zip([
    { nombre: "[Content_Types].xml", datos: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${hojas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${TIPO_HOJA}"/>`).join("")}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>` },
    { nombre: "_rels/.rels", datos: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
    { nombre: "xl/workbook.xml", datos: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${nombres.map((n, i) => `<sheet name="${esc(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>` },
    { nombre: "xl/_rels/workbook.xml.rels", datos: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${hojas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL_HOJA}" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${hojas.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` },
    { nombre: "xl/styles.xml", datos: ESTILOS },
    ...hojas.map((h, i) => ({ nombre: "xl/worksheets/sheet" + (i + 1) + ".xml", datos: hojaXml(h) }))
  ]);
}

/** Crea el .xlsx y lo descarga. */
export function descargarXlsx(o) {
  const blob = crearXlsx(o);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = (o.archivo || "planilla").replace(/[\\/:*?"<>|]+/g, " ").trim() + ".xlsx";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
