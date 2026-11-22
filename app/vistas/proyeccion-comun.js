// proyeccion-comun.js — Modo proyección para estudiantes (modo diapositiva).
//
// Al proyectar, la clase se copia a proyecciones/{codigo}: un documento
// temporal que cualquiera con el enlace puede LEER (sin cuenta), y que solo el
// docente dueño puede cambiar o borrar (ver firestore.rules). Se copia solo lo
// que se muestra: nunca las notas "Recordar" ni el detalle de los momentos.
//
//   proyecciones/{codigo} = {
//     dueno, creado, expira, actividadId,
//     datos:   { titulo, materia, color, fecha, objetivo, keywords, momentos[{nombre,minutos}], descripcion, contenido, archivos },
//     ocultas: { [clave de sección o diapositiva]: true },   // el "ojo"
//     diapo:   clave de la diapositiva que ve el grupo,
//     tablero: true = se muestra el tablero en blanco,
//     momento: índice del momento que el docente tiene abierto,
//     trazos:  { [clave]: [{ c, w, a, p:[x,y,…] }] }        // lápiz/resaltador (0–1)
//   }
//
// Lo usan: clases.js (docente), mando.js (mando externo) y proyeccion.js (estudiantes).

import { html, useState, useEffect, useRef } from "../lib.js";
import {
  auth, db, doc, setDoc, updateDoc, deleteDoc, onSnapshot, getDocs,
  collection, query, where, arrayUnion, arrayRemove
} from "../firebase.js";
import {
  PAPEL, parseKeywords, parseEnlaces, nombreEnlace, hrefSeguro, fechaLarga, mezcla, tintaSobre,
  textoPlano, partirEnumeracion, bloquesContenido, qrDataURL
} from "./clases-comun.js";
import { Medio, VisorImagen, partirMedios } from "./medios.js";

const COLECCION = "proyecciones";
const DURACION = 12 * 60 * 60 * 1000; // un enlace olvidado deja de servir a las 12 h
const TINTA = "oklch(26% 0.03 50)", TINTA2 = "oklch(42% 0.02 55)", TINTA3 = "oklch(58% 0.015 60)";
const BORDE = "oklch(88% 0.014 60)";

/* ---------------- datos (Firestore) ---------------- */

function codigoNuevo() {
  const abc = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const n = new Uint8Array(20);
  crypto.getRandomValues(n);
  return Array.from(n, x => abc[x % abc.length]).join("");
}
const ref = (codigo) => doc(db, COLECCION, codigo);

/** Solo lo que se puede mostrar a los estudiantes. */
export function datosParaProyectar(a, materia) {
  return {
    titulo: a.titulo || "",
    materia: materia ? (materia.curso ? materia.nombre + " · " + materia.curso : materia.nombre) : "",
    color: materia ? materia.color : "oklch(55% 0.11 48)",
    fecha: a.fecha || "",
    objetivo: a.objetivo || "",
    keywords: a.keywords || "",
    momentos: (a.momentos || []).map(m => ({ nombre: m.nombre || "", minutos: m.minutos || "" })),
    descripcion: a.descripcion || "",
    contenido: a.contenido || "",
    archivos: a.archivos || ""
  };
}

export async function crearProyeccion(actividad, materia) {
  const user = auth.currentUser;
  if (!user) throw new Error("sin sesión");
  const codigo = codigoNuevo();
  const ahora = Date.now();
  await setDoc(ref(codigo), {
    dueno: user.uid, creado: ahora, expira: ahora + DURACION, actividadId: actividad.id,
    datos: datosParaProyectar(actividad, materia),
    ocultas: { momentos: true }, diapo: "portada", tablero: false, momento: 0, trazos: {}
  });
  return codigo;
}

/** Escucha en vivo. `cb(datos)`; `datos` es null si ya no existe o venció. */
export function escucharProyeccion(codigo, cb, onError) {
  return onSnapshot(ref(codigo), snap => {
    const d = snap.exists() ? snap.data() : null;
    cb(d && (!d.expira || d.expira > Date.now()) ? d : null);
  }, err => { console.error(err); onError ? onError(err) : cb(null); });
}

export function actualizarProyeccion(codigo, cambios) {
  return updateDoc(ref(codigo), cambios).catch(e => console.error("proyección:", e));
}
export const agregarTrazo = (codigo, clave, t) => actualizarProyeccion(codigo, { ["trazos." + clave]: arrayUnion(t) });
export const quitarTrazo = (codigo, clave, t) => actualizarProyeccion(codigo, { ["trazos." + clave]: arrayRemove(t) });
export const borrarTrazos = (codigo, clave) => actualizarProyeccion(codigo, { ["trazos." + clave]: [] });

/** Borra el enlace: deja de funcionar para todos y no queda nada guardado. */
export function terminarProyeccion(codigo) {
  return deleteDoc(ref(codigo)).catch(e => console.error("proyección:", e));
}

/** Borra los enlaces vencidos de este docente (p. ej. si se cerró el navegador sin terminar). */
export async function limpiarProyeccionesViejas() {
  const user = auth.currentUser;
  if (!user) return;
  try {
    const snap = await getDocs(query(collection(db, COLECCION), where("dueno", "==", user.uid)));
    const ahora = Date.now();
    snap.forEach(s => { if (!s.data().expira || s.data().expira < ahora) deleteDoc(s.ref).catch(() => {}); });
  } catch (e) { console.error("proyección:", e); }
}

export const enlaceAlumnos = (codigo) => new URL("proyeccion.html#" + codigo, location.href).href;
export const enlaceMando = (codigo) => new URL("index.html#/mando?c=" + codigo, location.href).href;

/** Texto de la ventana de confirmación al terminar (docente y mando). */
export const CONFIRMAR_TERMINAR = {
  titulo: "¿Terminar la proyección?",
  mensaje: "El enlace se borra y los estudiantes dejan de ver la clase.",
  aceptar: "Terminar", peligro: true
};

/* ---------------- diapositivas ---------------- */

/** Secciones con "ojo" (en el orden de la clase). */
export const SECCIONES_PROY = [
  ["objetivo", "Objetivo"], ["keywords", "Palabras clave"], ["momentos", "Momentos"],
  ["descripcion", "De qué trata la clase"], ["contenido", "Contenido"], ["enlaces", "Enlaces (QR)"]
];

/** Todas las diapositivas posibles de la clase, visibles u ocultas. */
export function construirDiapos(d) {
  if (!d) return [];
  const out = [{ clave: "portada", seccion: "portada", tipo: "portada", nombre: "Portada" }];
  if (d.objetivo) out.push({ clave: "objetivo", seccion: "objetivo", tipo: "objetivo", nombre: "Objetivo" });
  if (parseKeywords(d.keywords).length) out.push({ clave: "keywords", seccion: "keywords", tipo: "keywords", nombre: "Palabras clave" });
  if ((d.momentos || []).length) out.push({ clave: "momentos", seccion: "momentos", tipo: "momentos", nombre: "Momentos" });
  if (textoPlano(d.descripcion)) out.push({ clave: "descripcion", seccion: "descripcion", tipo: "descripcion", nombre: "De qué trata la clase" });
  if (textoPlano(d.contenido) || /<img\b/i.test(d.contenido || "")) {
    const bloques = bloquesContenido(d.contenido);
    if (bloques) bloques.forEach((b, i) => out.push({
      clave: "c" + i, seccion: "contenido", tipo: "bloque", bloque: b,
      nombre: b.titulo || (b.tipo === "imagen" ? "Imagen" : textoPlano(b.partes.join(" ")).slice(0, 48) || "Contenido")
    }));
    else out.push({ clave: "contenido", seccion: "contenido", tipo: "html", nombre: "Contenido" });
  }
  if (parseEnlaces(d.archivos).length) out.push({ clave: "enlaces", seccion: "enlaces", tipo: "enlaces", nombre: "Enlaces (QR)" });
  return out;
}
export const esVisible = (dp, ocultas) => !(ocultas && (ocultas[dp.clave] || ocultas[dp.seccion]));
export function diaposVisibles(p) {
  return p ? construirDiapos(p.datos).filter(dp => esVisible(dp, p.ocultas)) : [];
}
/** Índice de la diapositiva actual entre las visibles (0 si la actual se ocultó). */
export function indiceActual(p, vis) {
  const i = vis.findIndex(dp => dp.clave === (p && p.diapo));
  return i === -1 ? 0 : i;
}
/** Clave de la diapositiva a `delta` pasos de la actual. */
export function claveVecina(p, delta) {
  const vis = diaposVisibles(p);
  if (!vis.length) return "portada";
  const i = Math.max(0, Math.min(vis.length - 1, indiceActual(p, vis) + delta));
  return vis[i].clave;
}

/* ---------------- HTML seguro para mostrar a estudiantes ---------------- */

const PROHIBIDAS = "script,style,iframe,object,embed,link,meta,base,form,input,button,textarea,select,svg,math";
export function sanitizar(h) {
  const t = document.createElement("template");
  t.innerHTML = String(h || "");
  t.content.querySelectorAll(PROHIBIDAS).forEach(n => n.remove());
  t.content.querySelectorAll("*").forEach(el => {
    for (const at of Array.from(el.attributes)) {
      const n = at.name.toLowerCase();
      if (n.startsWith("on") || n === "srcdoc" || n === "formaction" || n === "contenteditable") el.removeAttribute(at.name);
      else if ((n === "href" || n === "src" || n === "xlink:href") && !/^https?:/i.test(at.value.trim())) el.removeAttribute(at.name);
    }
    if (el.tagName === "A") { el.setAttribute("target", "_blank"); el.setAttribute("rel", "noopener"); }
  });
  return t.innerHTML;
}

/* ---------------- dibujo de diapositivas (unidades relativas al escenario) ---------------- */

const CSS_ID = "proy-estilos";
function estilos() {
  if (document.getElementById(CSS_ID)) return;
  const s = document.createElement("style");
  s.id = CSS_ID;
  s.textContent = `
  .px-caja{container-type:size;width:100%;height:100%;display:flex;align-items:center;justify-content:center;}
  .px-esc{position:relative;width:min(100cqw, calc(100cqh * 16 / 9));aspect-ratio:16/9;container-type:size;background:${PAPEL};overflow:hidden;color:${TINTA};font-family:'Manrope',sans-serif;}
  .px-esc img{cursor:zoom-in;}
  .px-esc img{max-width:100%;max-height:62cqh;object-fit:contain;border-radius:1.2cqh;display:block;margin:1.2cqh auto;}
  .px-esc ul,.px-esc ol{margin:.6em 0;padding-left:1.3em;}
  .px-esc p{margin:0 0 .5em;}
  .px-cuerpo{position:absolute;inset:0;display:flex;flex-direction:column;padding:7cqh 7cqw 9cqh;box-sizing:border-box;}
  .px-etq{font-size:2.3cqh;font-weight:800;letter-spacing:.12em;text-transform:uppercase;margin-bottom:2.4cqh;}
  .px-scroll{flex:1;min-height:0;overflow:auto;}
  .px-pie{position:absolute;left:7cqw;right:7cqw;bottom:2.8cqh;display:flex;justify-content:space-between;gap:2cqw;font-size:1.9cqh;color:${TINTA3};font-weight:600;white-space:nowrap;overflow:hidden;}
  @keyframes px-entra{from{opacity:0;transform:translateY(4cqh) scale(.9)}to{opacity:1;transform:none}}
  @keyframes px-latido{0%,100%{box-shadow:0 0 0 0 oklch(55% 0.13 45 / .45)}55%{box-shadow:0 0 0 2.2cqh oklch(55% 0.13 45 / 0)}}
  @keyframes px-escanea{0%,100%{top:6%}50%{top:90%}}
  .px-qr{animation:px-entra .7s cubic-bezier(.2,.9,.3,1.25) both;}
  .px-qr-caja{position:relative;animation:px-latido 2.8s ease-in-out 1s infinite;}
  .px-qr-caja::after{content:"";position:absolute;left:6%;right:6%;height:.5cqh;border-radius:1cqh;background:oklch(60% 0.15 40 / .55);box-shadow:0 0 1.5cqh oklch(60% 0.15 40 / .6);animation:px-escanea 2.6s ease-in-out infinite;pointer-events:none;}
  @media (prefers-reduced-motion:reduce){.px-qr,.px-qr-caja,.px-qr-caja::after{animation:none!important;}}
  .px-trazos{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;}
  `;
  document.head.appendChild(s);
}

/** Tamaño de letra según la cantidad de texto, para que quepa en la diapositiva. */
function tamTexto(t, base) {
  const n = textoPlano(t).length;
  return n > 900 ? base * 0.55 : n > 600 ? base * 0.66 : n > 350 ? base * 0.8 : n > 160 ? base * 0.9 : base;
}

function QRs({ enlaces }) {
  const [imgs, setImgs] = useState({});
  useEffect(() => {
    let vivo = true;
    enlaces.forEach(l => qrDataURL(hrefSeguro(l), 6).then(img => vivo && setImgs(x => ({ ...x, [l]: img }))).catch(() => {}));
    return () => { vivo = false; };
  }, [enlaces.join("\n")]);
  const lado = enlaces.length > 3 ? 26 : enlaces.length > 1 ? 34 : 50;
  return html`
    <div style="display:flex;flex-wrap:wrap;gap:4cqh 5cqw;justify-content:center;align-items:flex-start;">
      ${enlaces.map((l, k) => html`
        <a href=${hrefSeguro(l)} target="_blank" rel="noopener" class="px-qr" style="text-align:center;color:inherit;text-decoration:none;animation-delay:${0.15 + k * 0.18}s;">
          <div class="px-qr-caja" style="width:${lado}cqh;height:${lado}cqh;background:white;border-radius:1.4cqh;padding:1cqh;box-sizing:border-box;border:1px solid ${BORDE};animation-delay:${1 + k * 0.4}s;">
            ${imgs[l] ? html`<img src=${imgs[l]} alt=${"Código QR de " + nombreEnlace(l)} style="width:100%;height:100%;max-height:none;margin:0;image-rendering:pixelated;"/>` : ""}
          </div>
          <div style="font-size:2.4cqh;font-weight:700;margin-top:1.2cqh;">${nombreEnlace(l)}</div>
        </a>`)}
    </div>`;
}

function Parte({ h, color, tam }) {
  const en = !/</.test(h) ? partirEnumeracion(textoPlano(h)) : null;
  if (!en) return html`<div dangerouslySetInnerHTML=${{ __html: sanitizar(h) }} style="font-size:${tam}cqh;line-height:1.45;white-space:pre-wrap;"></div>`;
  return html`
    <div>
      ${en.intro && html`<div style="font-size:${tam}cqh;line-height:1.45;margin-bottom:2cqh;">${en.intro}</div>`}
      <div style="display:grid;grid-template-columns:repeat(${en.items.length > 4 ? 3 : 2},1fr);gap:2cqh 2cqw;">
        ${en.items.map((it, i) => html`
          <div style="display:flex;gap:1.4cqw;align-items:flex-start;background:${mezcla(color, 12)};border-radius:1.6cqh;padding:2cqh 1.6cqw;">
            <span style="width:5cqh;height:5cqh;border-radius:50%;flex:none;background:${color};color:${tintaSobre(color)};font-weight:800;font-size:2.6cqh;display:flex;align-items:center;justify-content:center;">${i + 1}</span>
            <span style="font-size:${tam * 0.85}cqh;font-weight:700;line-height:1.3;">${it}</span>
          </div>`)}
      </div>
    </div>`;
}

/** Contenido de una diapositiva (sin el escenario). */
function Contenido({ dp, p }) {
  const d = p.datos, color = d.color;
  const etq = (t) => html`<div class="px-etq" style="color:${TINTA2};"><span style="display:inline-block;width:3cqh;height:.8cqh;border-radius:1cqh;background:${color};vertical-align:middle;margin-right:1.4cqh;"></span>${t}</div>`;

  if (dp.tipo === "portada") return html`
    <div class="px-cuerpo" style="justify-content:center;padding-left:9cqw;">
      <div style="font-size:2.8cqh;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:${TINTA2};">${d.materia}</div>
      <div style="font-family:'Fraunces',serif;font-size:${d.titulo.length > 60 ? 7.5 : 10}cqh;font-weight:600;line-height:1.08;margin:2.5cqh 0 3.5cqh;max-width:80cqw;">${d.titulo}</div>
      <div style="width:14cqw;height:1.2cqh;border-radius:1cqh;background:${color};"></div>
      <div style="font-size:2.8cqh;color:${TINTA3};margin-top:3cqh;font-weight:600;">${fechaLarga(d.fecha)}</div>
    </div>`;

  if (dp.tipo === "objetivo") return html`
    <div class="px-cuerpo" style="justify-content:center;">
      ${etq("Objetivo de la clase")}
      <div style="font-family:'Fraunces',serif;font-size:${tamTexto(d.objetivo, 6.4)}cqh;font-weight:500;line-height:1.3;border-left:1.2cqh solid ${color};padding-left:3cqw;">${d.objetivo}</div>
    </div>`;

  if (dp.tipo === "keywords") {
    const kws = parseKeywords(d.keywords);
    return html`
    <div class="px-cuerpo" style="justify-content:center;">
      ${etq("Palabras clave")}
      <div style="display:flex;flex-wrap:wrap;gap:2.6cqh 2cqw;">
        ${kws.map(k => html`<span style="font-size:${kws.length > 8 ? 4.4 : 5.6}cqh;font-weight:700;padding:1.6cqh 3cqw;border-radius:99cqh;background:${mezcla(color, 22)};border:.3cqh solid ${mezcla(color, 55)};">${k}</span>`)}
      </div>
    </div>`;
  }

  if (dp.tipo === "momentos") {
    const ms = d.momentos || [];
    const act = Math.min(p.momento || 0, ms.length - 1);
    return html`
    <div class="px-cuerpo" style="justify-content:center;">
      ${etq("Momentos de la clase")}
      <div style="display:flex;flex-direction:column;gap:2cqh;">
        ${ms.map((m, i) => html`
          <div style="display:flex;align-items:center;gap:2.4cqw;padding:2.2cqh 2.4cqw;border-radius:2cqh;background:${i === act ? mezcla(color, 22) : "transparent"};border:.3cqh solid ${i === act ? mezcla(color, 60) : BORDE};">
            <span style="width:7cqh;height:7cqh;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;font-size:3.4cqh;font-weight:800;background:${i === act ? color : PAPEL};color:${i === act ? tintaSobre(color) : TINTA2};border:.3cqh solid ${mezcla(color, 60)};">${i + 1}</span>
            <span style="flex:1;font-size:${ms.length > 5 ? 3.8 : 4.8}cqh;font-weight:700;">${m.nombre || "Momento " + (i + 1)}</span>
            ${m.minutos && html`<span style="font-size:3cqh;font-weight:700;color:${TINTA2};">${m.minutos} min</span>`}
          </div>`)}
      </div>
    </div>`;
  }

  if (dp.tipo === "descripcion") return html`
    <div class="px-cuerpo">
      ${etq("De qué trata la clase")}
      <div class="px-scroll" style="display:flex;align-items:center;"><div dangerouslySetInnerHTML=${{ __html: sanitizar(d.descripcion) }} style="font-size:${tamTexto(d.descripcion, 4.8)}cqh;line-height:1.5;white-space:pre-wrap;"></div></div>
    </div>`;

  if (dp.tipo === "html") return html`
    <div class="px-cuerpo">
      ${etq("Contenido")}
      <div class="px-scroll" style="font-size:${tamTexto(d.contenido, 4.2)}cqh;line-height:1.5;white-space:pre-wrap;">
        ${partirMedios(d.contenido).map((t, k) => t.medio
          ? html`<div key=${k} style="margin:2cqh 0;white-space:normal;font-size:14px;"><${Medio} url=${t.medio.url} tipo=${t.medio.tipo} compacto/></div>`
          : html`<div key=${k} dangerouslySetInnerHTML=${{ __html: sanitizar(t.html) }}></div>`)}
      </div>
    </div>`;

  if (dp.tipo === "bloque") {
    const b = dp.bloque;
    if (b.tipo === "media") return html`
      <div class="px-cuerpo" style="padding:4.5cqh 5cqw 8cqh;font-size:14px;"><${Medio} url=${b.medio.url} tipo=${b.medio.tipo} relleno/></div>`;
    if (b.tipo === "imagen") return html`
      <div class="px-cuerpo" style="justify-content:center;"><div dangerouslySetInnerHTML=${{ __html: sanitizar(b.partes[0]) }} style="text-align:center;"></div></div>`;
    if (b.tipo === "pregunta") return html`
      <div class="px-cuerpo" style="justify-content:center;align-items:center;text-align:center;background:${mezcla(color, 14)};">
        <div style="width:13cqh;height:13cqh;border-radius:50%;background:${color};color:${tintaSobre(color)};font-family:'Fraunces',serif;font-size:8cqh;font-weight:700;display:flex;align-items:center;justify-content:center;margin-bottom:4cqh;">?</div>
        ${b.titulo && html`<div class="px-etq" style="color:${TINTA2};">${b.titulo}</div>`}
        ${b.partes.map(h => html`<div dangerouslySetInnerHTML=${{ __html: sanitizar(h) }} style="font-family:'Fraunces',serif;font-size:${tamTexto(h, 7)}cqh;font-weight:500;line-height:1.3;max-width:80cqw;"></div>`)}
      </div>`;
    const tam = tamTexto(b.partes.join(" "), 4.6);
    return html`
      <div class="px-cuerpo">
        ${b.titulo ? html`<div style="font-family:'Fraunces',serif;font-size:7cqh;font-weight:600;line-height:1.15;margin-bottom:3.5cqh;padding-bottom:2cqh;border-bottom:.8cqh solid ${color};align-self:flex-start;">${b.titulo}</div>` : etq("Contenido")}
        <div class="px-scroll" style="display:flex;flex-direction:column;justify-content:center;gap:2cqh;">
          ${b.partes.map(h => html`<${Parte} h=${h} color=${color} tam=${tam}/>`)}
        </div>
      </div>`;
  }

  if (dp.tipo === "enlaces") return html`
    <div class="px-cuerpo" style="justify-content:center;">
      ${etq("Escanea con la cámara del celular")}
      <${QRs} enlaces=${parseEnlaces(d.archivos)}/>
    </div>`;

  if (dp.tipo === "tablero") return html`<div class="px-cuerpo"></div>`;
  return null;
}

/** Trazos de lápiz/resaltador sobre el escenario (coordenadas 0–1). */
export function Trazos({ lista, extra }) {
  const todos = (lista || []).concat(extra ? [extra] : []);
  if (!todos.length) return null;
  const camino = (pts) => {
    let s = "";
    for (let i = 0; i + 1 < pts.length; i += 2) s += (i ? " L" : "M") + (pts[i] * 1600).toFixed(1) + " " + (pts[i + 1] * 900).toFixed(1);
    return pts.length === 2 ? s + " l0.1 0" : s;
  };
  return html`
    <svg class="px-trazos" viewBox="0 0 1600 900" preserveAspectRatio="none" aria-hidden="true">
      ${todos.map((t, i) => html`<path key=${i} d=${camino(t.p || [])} fill="none" stroke=${t.c} stroke-width=${t.w} stroke-linecap="round" stroke-linejoin="round" opacity=${t.a || 1} style=${t.a && t.a < 1 ? "mix-blend-mode:multiply;" : ""}/>`)}
    </svg>`;
}

/** Captura un trazo con el dedo, lápiz o mouse. `herr` = { c, w, a }. */
export function Lienzo({ herr, onTrazo }) {
  const [vivo, setVivo] = useState(null);
  const pts = useRef(null);
  const pos = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    return [Math.round(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * 1000) / 1000,
            Math.round(Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) * 1000) / 1000];
  };
  const bajar = (e) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    pts.current = pos(e);
    setVivo({ ...herr, p: pts.current.slice() });
  };
  const mover = (e) => {
    if (!pts.current) return;
    const [x, y] = pos(e);
    const n = pts.current.length;
    if (Math.abs(x - pts.current[n - 2]) + Math.abs(y - pts.current[n - 1]) < 0.004) return;
    pts.current.push(x, y);
    setVivo({ ...herr, p: pts.current.slice() });
  };
  const subir = () => {
    if (!pts.current) return;
    const p = pts.current.length > 1200 ? pts.current.filter((_, i) => (i >> 1) % 2 === 0) : pts.current;
    pts.current = null;
    setVivo(null);
    onTrazo({ ...herr, p, id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5) });
  };
  return html`
    <div onPointerDown=${bajar} onPointerMove=${mover} onPointerUp=${subir} onPointerCancel=${subir}
      style="position:absolute;inset:0;z-index:3;touch-action:none;cursor:crosshair;">
      <${Trazos} extra=${vivo}/>
    </div>`;
}

/**
 * La diapositiva en su escenario 16:9, que se adapta al espacio disponible.
 * `dp` = diapositiva (o { tipo:"tablero" }), `p` = documento de la proyección.
 * `children` va encima (p. ej. un <Lienzo/>).
 */
export function Escenario({ dp, p, trazos, children, fondo }) {
  estilos();
  const [visor, setVisor] = useState(null); // imagen ampliada
  const color = p && p.datos ? p.datos.color : "oklch(55% 0.11 48)";
  const tablero = dp && dp.tipo === "tablero";
  const clic = (e) => {
    const img = e.target && e.target.tagName === "IMG" && !e.target.closest(".md-caja") ? e.target : null;
    if (img) setVisor({ src: img.getAttribute("src"), alt: img.getAttribute("alt") || "" });
  };
  return html`
    <div class="px-caja" style="background:${fondo || "transparent"};">
      ${visor && html`<${VisorImagen} src=${visor.src} alt=${visor.alt} onCerrar=${() => setVisor(null)}/>`}
      <div class="px-esc" onClick=${clic} style=${tablero ? "background:oklch(99.5% 0.003 100);" : ""}>
        ${!tablero && html`<div style="position:absolute;left:0;right:0;top:0;height:1.2cqh;background:${color};"></div>`}
        ${dp && p && html`<${Contenido} dp=${dp} p=${p}/>`}
        ${!tablero && dp && dp.tipo !== "portada" && p && html`
          <div class="px-pie"><span style="overflow:hidden;text-overflow:ellipsis;">${p.datos.titulo}</span><span>${p.datos.materia}</span></div>`}
        <${Trazos} lista=${trazos}/>
        ${children}
      </div>
    </div>`;
}

/** Diapositiva que debe verse ahora según el documento (tablero o la actual). */
export function diapoActual(p) {
  if (!p) return null;
  if (p.tablero) return { clave: "tablero", tipo: "tablero", nombre: "Tablero" };
  const vis = diaposVisibles(p);
  return vis[indiceActual(p, vis)] || null;
}
export const trazosDe = (p, clave) => (p && p.trazos && p.trazos[clave]) || [];
