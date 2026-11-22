// clases-comun.js — utilidades compartidas por Diseño de Clase, el mando y la
// vista de proyección para estudiantes (proyeccion.html). No depende de la sesión.

import { leerMedio } from "./medios.js";

export const PAPEL ="oklch(99% 0.005 75)";
const QR_SRC = "https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js";

export function parseKeywords(s) { return s ? s.split(",").map(k => k.trim()).filter(Boolean) : []; }
export function parseEnlaces(s) { return s ? s.split(/\n+/).map(l => l.trim()).filter(Boolean) : []; }
export function nombreEnlace(url) {
  if (url.indexOf("docs.google.com/document") !== -1) return "Documento de Google";
  if (url.indexOf("docs.google.com/presentation") !== -1) return "Presentación";
  if (url.indexOf("docs.google.com/spreadsheets") !== -1) return "Hoja de cálculo";
  if (url.indexOf("docs.google.com/forms") !== -1) return "Formulario";
  if (url.indexOf("drive.google.com") !== -1) return "Archivo en Drive";
  if (url.indexOf("youtube.com") !== -1 || url.indexOf("youtu.be") !== -1) return "Video de YouTube";
  return url.replace(/^https?:\/\//, "").split("/")[0] || url;
}
// Solo se abren enlaces web; evita que un "javascript:" pegado se ejecute.
export function hrefSeguro(url) { return /^https?:\/\//i.test(url) ? url : "https://" + url.replace(/^[a-z]+:/i, ""); }

export function fechaLarga(f) {
  if (!f) return "";
  const d = new Date(f + "T12:00:00");
  if (isNaN(d)) return f;
  const t = d.toLocaleDateString("es-CO", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export const mezcla = (c, p) => "color-mix(in oklab, " + c + " " + p + "%, " + PAPEL + ")";
/** Texto claro u oscuro según qué tan oscuro sea el color de fondo. */
export function tintaSobre(c) {
  const claro = "oklch(98% 0.005 75)", oscuro = "oklch(22% 0.02 50)";
  const ok = /oklch\(\s*([\d.]+)%/.exec(c || "");
  if (ok) return parseFloat(ok[1]) < 62 ? claro : oscuro;
  const hx = /^#([0-9a-f]{6})$/i.exec(c || "");
  if (hx) { const n = parseInt(hx[1], 16); return (0.299 * (n >> 16) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) < 150 ? claro : oscuro; }
  return oscuro;
}
export function textoPlano(h) {
  return String(h || "").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&").trim();
}

/** "Intro: 1. A, 2. B, 3. C" → { intro, items }. Solo si hay al menos 3 seguidos. */
export function partirEnumeracion(t) {
  const re = /(?:^|\s)(\d{1,2})[.)]\s+/g;
  const pos = [];
  let m, esperado = 1;
  while ((m = re.exec(t))) {
    if (+m[1] !== esperado) continue;
    const ini = m.index + (/^\s/.test(m[0]) ? 1 : 0);
    pos.push([ini, m.index + m[0].length]);
    esperado++;
  }
  if (pos.length < 3) return null;
  const items = pos.map((p, i) => t.slice(p[1], i + 1 < pos.length ? pos[i + 1][0] : t.length)
    .trim().replace(/\s*[,;]\s*(?:y\s*)?$/i, "").replace(/\s+y$/i, "").trim());
  return { intro: t.slice(0, pos[0][0]).trim(), items };
}

const RE_ETIQUETA = /^(?:<(?:b|strong)>)?\s*([^<:]{2,60}?)\s*(?:<\/(?:b|strong)>)?\s*:\s*(?:<\/(?:b|strong)>)?\s*([\s\S]*)$/i;
/**
 * Convierte el contenido (HTML del editor o texto pegado de la IA) en bloques:
 * tarjetas "Concepto: explicación", preguntas, párrafos e imágenes.
 * Devuelve null si el contenido ya trae su propia estructura (listas, tablas…).
 */
export function bloquesContenido(fuente) {
  const h = String(fuente || "");
  if (!h.trim() || /<(?:ul|ol|table|h[1-6]|blockquote|pre)\b/i.test(h)) return null;
  const lineas = h.replace(/\r/g, "").replace(/<br\s*\/?>/gi, "\n").replace(/<\/(?:div|p)>/gi, "\n").replace(/<(?:div|p)(?:\s[^>]*)?>/gi, "\n")
    .split("\n").map(l => l.trim()).filter(l => textoPlano(l) || /<img\b/i.test(l));
  const bloques = [];
  let grupo = null;
  for (const l of lineas) {
    const t = textoPlano(l);
    if (/<img\b/i.test(l)) { grupo = null; bloques.push({ tipo: "imagen", partes: [l] }); continue; }
    const medio = /class="dc-media"/i.test(l) ? leerMedio(l) : null;
    if (medio) { grupo = null; bloques.push({ tipo: "media", medio, titulo: "", partes: [l] }); continue; }
    const m = RE_ETIQUETA.exec(l);
    const etiqueta = m && !/https?$/i.test(m[1]) && m[1].trim().split(/\s+/).length <= 7;
    if (etiqueta && !textoPlano(m[2])) {
      grupo = { tipo: "tarjeta", titulo: textoPlano(m[1]), partes: [] };
      bloques.push(grupo);
    } else if (etiqueta) {
      grupo = null;
      const titulo = textoPlano(m[1]);
      bloques.push({ tipo: /pregunta/i.test(titulo) || /\?\s*$/.test(t) ? "pregunta" : "tarjeta", titulo, partes: [m[2]] });
    } else if (grupo) {
      grupo.partes.push(l);
    } else {
      bloques.push({ tipo: /^¿[^?]+\?$/.test(t) ? "pregunta" : "parrafo", titulo: "", partes: [l] });
    }
  }
  return bloques.length ? bloques : null;
}

let qrPromesa = null;
export function cargarQR() {
  if (window.qrcode) return Promise.resolve(window.qrcode);
  if (!qrPromesa) {
    qrPromesa = new Promise((ok, mal) => {
      const s = document.createElement("script");
      s.src = QR_SRC; s.async = true;
      s.onload = () => window.qrcode ? ok(window.qrcode) : mal(new Error("qr"));
      s.onerror = () => { qrPromesa = null; mal(new Error("qr")); };
      document.head.appendChild(s);
    });
  }
  return qrPromesa;
}
/** Imagen (data URL) del código QR de un texto. */
export function qrDataURL(texto, escala = 8) {
  return cargarQR().then(qrcode => {
    const q = qrcode(0, "M");
    q.addData(texto);
    q.make();
    return q.createDataURL(escala, 2);
  });
}
