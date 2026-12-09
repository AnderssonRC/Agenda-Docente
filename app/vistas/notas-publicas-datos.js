// notas-publicas-datos.js — Enlace de notas para estudiantes (solo lectura).
//
// Un solo enlace por planilla, para todo el periodo: notas.html#CODIGO
//   notas.html#CODIGO/<idEstudiante>  abre directo las notas de un estudiante (reporte a padres)
//   notas.html#CODIGO/todos           planilla completa (para proyectar), si el docente lo permite
//
// Para que nadie pueda ver la lista del curso, la copia se reparte así:
//   notas_publicas/{codigo} = {
//     dueno, planillaId, nombre, docente, aprobar, alto, completo, actualizado,
//     rejillas: [{ nombre, peso?, columnas: [{ id, nombre, fecha?, descripcion?, peso?, calificada? }] }],
//     filas?    ← SOLO si el docente permitió ver la planilla completa
//   }
//   notas_publicas/{codigo}/estudiantes/{idEstudiante} = { dueno, nombre, v, firma }
//       idEstudiante = huella(sal secreta + id de la fila): no se puede adivinar.
//   notas_publicas/{codigo}/claves/{huella del nombre} = { dueno, e: [idEstudiante], firma }
//       El estudiante escribe su nombre; la página calcula la huella y pide ESE
//       documento. No hay lista ni sugerencias: hay que saber el nombre (al menos un
//       nombre y un apellido). Ninguna subcolección se puede listar sin ser el dueño.
// Nunca se copian los datos del acudiente (teléfono, correo). Solo el docente dueño
// escribe o borra (firestore.rules). Se actualiza cada vez que la planilla se guarda;
// solo se reescriben los estudiantes cuyas notas cambiaron.
import { auth, db, doc, getDoc, setDoc, deleteDoc, onSnapshot, collection, getDocs, query, where } from "../firebase.js";
import { sinTildes, notaDe } from "./notas-calculo.js";

const COLECCION = "notas_publicas";
const ref = (codigo) => doc(db, COLECCION, codigo);
const refHijo = (codigo, sub, id) => doc(db, COLECCION, codigo, sub, id);

export function codigoPublico() {
  const abc = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const n = new Uint8Array(20);
  crypto.getRandomValues(n);
  return Array.from(n, x => abc[x % abc.length]).join("");
}

export const enlaceNotas = (codigo, extra) => new URL("notas.html#" + codigo + (extra ? "/" + extra : ""), location.href).href;

/* ---------- SHA-256 (síncrono, para que funcione igual en la app y en la página pública) ---------- */
const K256 = [];
(function () {
  const primo = (n) => { for (let i = 2; i * i <= n; i++) if (n % i === 0) return false; return true; };
  for (let n = 2, k = 0; k < 64; n++) if (primo(n)) { K256.push((Math.pow(n, 1 / 3) % 1) * 4294967296 | 0); k++; }
})();
export function sha256(texto) {
  const bytes = new TextEncoder().encode(texto);
  const largo = bytes.length, total = ((largo + 9 + 63) >> 6) << 6;
  const m = new Uint8Array(total);
  m.set(bytes); m[largo] = 0x80;
  const bits = largo * 8;
  m[total - 4] = bits >>> 24; m[total - 3] = bits >>> 16; m[total - 2] = bits >>> 8; m[total - 1] = bits;
  m[total - 8] = Math.floor(bits / 4294967296);
  const h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const w = new Array(64);
  const rot = (x, n) => (x >>> n) | (x << (32 - n));
  for (let o = 0; o < total; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = (m[o + i * 4] << 24) | (m[o + i * 4 + 1] << 16) | (m[o + i * 4 + 2] << 8) | m[o + i * 4 + 3];
    for (let i = 16; i < 64; i++) {
      const s0 = rot(w[i - 15], 7) ^ rot(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rot(w[i - 2], 17) ^ rot(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const t1 = (hh + (rot(e, 6) ^ rot(e, 11) ^ rot(e, 25)) + ((e & f) ^ (~e & g)) + K256[i] + w[i]) | 0;
      const t2 = ((rot(a, 2) ^ rot(a, 13) ^ rot(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    h[0] = (h[0] + a) | 0; h[1] = (h[1] + b) | 0; h[2] = (h[2] + c) | 0; h[3] = (h[3] + d) | 0;
    h[4] = (h[4] + e) | 0; h[5] = (h[5] + f) | 0; h[6] = (h[6] + g) | 0; h[7] = (h[7] + hh) | 0;
  }
  return h.map(x => (x >>> 0).toString(16).padStart(8, "0")).join("");
}
const huella = (t) => sha256(t).slice(0, 32);

/** Id público y secreto de un estudiante (va en el enlace del reporte a padres). */
export const idEstudiante = (publico, filaId) => huella("e|" + (publico.sal || publico.codigo) + "|" + filaId);

/** Palabras del nombre: sin tildes, minúsculas, sin signos. */
export const palabrasNombre = (t) => sinTildes(t).replace(/[^a-z0-9ñ]+/g, " ").trim().split(" ").filter(Boolean);
/** Huella de un nombre escrito (el orden de las palabras no importa). */
export const claveNombre = (codigo, palabras) => huella("n|" + codigo + "|" + [...palabras].sort().join(" "));

/** Combinaciones de 2 o más palabras (de las 5 primeras) más el nombre completo. */
function combinaciones(pal) {
  const base = pal.slice(0, 5), r = new Set([[...pal].sort().join(" ")]);
  for (let mask = 1; mask < (1 << base.length); mask++) {
    const sel = base.filter((_, i) => mask & (1 << i));
    if (sel.length >= 2) r.add(sel.sort().join(" "));
  }
  return [...r];
}

/** Lo que va en cada documento, con su firma para saber si cambió. */
function documentosDeseados(p, filas) {
  const codigo = p.publico.codigo;
  const con = filas.filter(f => f.nombre && f.nombre.trim());
  const docs = new Map();   // "sub/id" → datos
  const porClave = new Map(), completas = new Set();
  con.forEach(f => {
    const e = idEstudiante(p.publico, f.id);
    const datos = { nombre: f.nombre.trim(), v: f.v || {} };
    docs.set("estudiantes/" + e, { ...datos, firma: JSON.stringify(datos) });
    const pal = palabrasNombre(f.nombre);
    if (!pal.length) return;
    const completa = [...pal].sort().join(" ");
    completas.add(completa);
    combinaciones(pal).forEach(k => {
      if (!porClave.has(k)) porClave.set(k, new Set());
      porClave.get(k).add(e);
    });
  });
  porClave.forEach((ids, k) => {
    // Una parte del nombre que comparten dos estudiantes no sirve: hay que escribir más.
    if (ids.size > 1 && !completas.has(k)) return;
    const e = [...ids].sort();
    docs.set("claves/" + claveNombre(codigo, k.split(" ")), { e, firma: e.join(",") });
  });
  return docs;
}

/** Datos generales (sin nombres, salvo que el docente permita la planilla completa). */
function datosGenerales(p, filas, docente) {
  const limpio = (o, campos) => {
    const r = {};
    campos.forEach(k => { if (o[k] !== undefined && o[k] !== "") r[k] = o[k]; });
    return r;
  };
  const con = filas.filter(f => f.nombre && f.nombre.trim());
  const completo = !!p.publico.completo;
  const d = {
    planillaId: p.id, nombre: p.nombre, docente: docente || "",
    aprobar: typeof p.aprobar === "number" ? p.aprobar : 3,
    alto: typeof p.alto === "number" ? p.alto : 4,
    completo,
    rejillas: p.rejillas.map(r => ({
      ...limpio(r, ["nombre", "peso"]),
      columnas: r.columnas.map(c => {
        const o = limpio(c, ["id", "nombre", "fecha", "descripcion", "peso"]);
        // ¿Ya se le calificó a alguien? (sirve para saber qué es "no presentada").
        if (con.some(f => f.v && (notaDe(f.v[c.id]) !== null || /^n\.?\s*p\.?$/i.test(String(f.v[c.id] || "").trim())))) o.calificada = true;
        return o;
      })
    }))
  };
  if (completo) d.filas = con.map(f => ({ id: idEstudiante(p.publico, f.id), nombre: f.nombre.trim(), v: f.v || {} }));
  return d;
}

/* Lo que ya está publicado, por código: "sub/id" → firma. Se lee una vez por sesión. */
const publicado = new Map();
const cola = new Map();

async function leerPublicado(codigo, uid) {
  if (publicado.has(codigo)) return publicado.get(codigo);
  const m = new Map();
  for (const sub of ["estudiantes", "claves"]) {
    const snap = await getDocs(query(collection(db, COLECCION, codigo, sub), where("dueno", "==", uid)));
    snap.forEach(d => m.set(sub + "/" + d.id, d.data().firma || ""));
  }
  publicado.set(codigo, m);
  return m;
}

/** Escribe en grupos pequeños para no saturar la conexión. */
async function enGrupos(tareas, n = 40) {
  for (let i = 0; i < tareas.length; i += n) await Promise.all(tareas.slice(i, i + n).map(t => t()));
}

async function publicarAhora(p, filas, docente, uid) {
  const codigo = p.publico.codigo;
  // 1) El documento general primero: las reglas lo usan para saber quién es el dueño.
  await setDoc(ref(codigo), { dueno: uid, ...datosGenerales(p, filas, docente), actualizado: Date.now() });
  // 2) Solo lo que cambió.
  const antes = await leerPublicado(codigo, uid);
  const quiero = documentosDeseados(p, filas);
  const tareas = [];
  quiero.forEach((datos, ruta) => {
    if (antes.get(ruta) === datos.firma) return;
    const [sub, id] = ruta.split("/");
    tareas.push(() => setDoc(refHijo(codigo, sub, id), { dueno: uid, ...datos }).then(() => antes.set(ruta, datos.firma)));
  });
  [...antes.keys()].forEach(ruta => {
    if (quiero.has(ruta)) return;
    const [sub, id] = ruta.split("/");
    tareas.push(() => deleteDoc(refHijo(codigo, sub, id)).then(() => antes.delete(ruta)));
  });
  await enGrupos(tareas);
  return true;
}

/** Escribe (o actualiza) la copia pública. Las publicaciones de un mismo enlace van en fila. */
export function publicarNotas(p, filas, docente) {
  const user = auth.currentUser;
  if (!user || !p.publico || !p.publico.codigo) return Promise.resolve(false);
  const codigo = p.publico.codigo;
  const previa = cola.get(codigo) || Promise.resolve();
  const esta = previa.catch(() => {}).then(() => publicarAhora(p, filas, docente, user.uid));
  cola.set(codigo, esta);
  return esta;
}

/** Borra toda la copia: el enlace deja de funcionar. */
export async function quitarPublicacion(codigo) {
  const user = auth.currentUser;
  if (user) {
    await (cola.get(codigo) || Promise.resolve()).catch(() => {});
    const tareas = [];
    for (const sub of ["estudiantes", "claves"]) {
      const snap = await getDocs(query(collection(db, COLECCION, codigo, sub), where("dueno", "==", user.uid)));
      snap.forEach(d => tareas.push(() => deleteDoc(d.ref)));
    }
    await enGrupos(tareas);
  }
  publicado.delete(codigo);
  await deleteDoc(ref(codigo));
}

/* ---------- página pública ---------- */
const escuchar = (r, cb, onError) => onSnapshot(r, snap => cb(snap.exists() ? snap.data() : null),
  err => { console.error(err); onError ? onError(err) : cb(null); });

/** Datos generales de la planilla, en vivo. cb(datos | null). */
export const escucharNotas = (codigo, cb, onError) => escuchar(ref(codigo), cb, onError);
/** Notas de un estudiante, en vivo. cb(datos | null). */
export const escucharEstudiante = (codigo, id, cb, onError) => escuchar(refHijo(codigo, "estudiantes", id), cb, onError);
/** Busca un nombre escrito completo. Devuelve los ids de estudiante, o [] si no existe. */
export function buscarNombre(codigo, texto) {
  const pal = palabrasNombre(texto);
  if (!pal.length) return Promise.resolve([]);
  return getDoc(refHijo(codigo, "claves", claveNombre(codigo, pal)))
    .then(snap => snap.exists() ? (snap.data().e || []) : []);
}
