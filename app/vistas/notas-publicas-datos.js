// notas-publicas-datos.js — Enlace de notas para estudiantes (solo lectura).
//
// Un solo enlace por planilla, para todo el periodo: notas.html#CODIGO
//   notas.html#CODIGO/<idFila>  abre directo las notas de un estudiante (reporte a padres)
//   notas.html#CODIGO/todos     planilla completa (para proyectar), si el docente lo permite
//
// notas_publicas/{codigo} = {
//   dueno, planillaId, nombre, docente, aprobar, alto, completo, actualizado,
//   rejillas: [{ nombre, peso?, columnas: [{ id, nombre, fecha?, descripcion?, peso? }] }],
//   filas:    [{ id, nombre, v: { <idColumna>: "4.5" } }]
// }
// Nunca se copian los datos del acudiente (teléfono, correo). Cualquiera con el
// enlace puede LEERLO; solo el docente dueño lo escribe o lo borra (firestore.rules).
// Se actualiza cada vez que la planilla se guarda (cada 3 minutos si hubo cambios).
import { auth, db, doc, setDoc, deleteDoc, onSnapshot } from "../firebase.js";

const COLECCION = "notas_publicas";
const ref = (codigo) => doc(db, COLECCION, codigo);

export function codigoPublico() {
  const abc = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const n = new Uint8Array(20);
  crypto.getRandomValues(n);
  return Array.from(n, x => abc[x % abc.length]).join("");
}

export const enlaceNotas = (codigo, extra) => new URL("notas.html#" + codigo + (extra ? "/" + extra : ""), location.href).href;

/** Copia solo lo que pueden ver los estudiantes. */
function datosPublicos(p, filas, docente) {
  const limpio = (o, campos) => {
    const r = {};
    campos.forEach(k => { if (o[k] !== undefined && o[k] !== "") r[k] = o[k]; });
    return r;
  };
  return {
    planillaId: p.id, nombre: p.nombre, docente: docente || "",
    aprobar: typeof p.aprobar === "number" ? p.aprobar : 3,
    alto: typeof p.alto === "number" ? p.alto : 4,
    completo: !!(p.publico && p.publico.completo),
    rejillas: p.rejillas.map(r => ({ ...limpio(r, ["nombre", "peso"]), columnas: r.columnas.map(c => limpio(c, ["id", "nombre", "fecha", "descripcion", "peso"])) })),
    filas: filas.filter(f => f.nombre && f.nombre.trim()).map(f => ({ id: f.id, nombre: f.nombre.trim(), v: f.v || {} }))
  };
}

/** Escribe (o reescribe) la copia pública. Devuelve la promesa de Firestore. */
export function publicarNotas(p, filas, docente) {
  const user = auth.currentUser;
  if (!user || !p.publico || !p.publico.codigo) return Promise.resolve(false);
  return setDoc(ref(p.publico.codigo), { dueno: user.uid, ...datosPublicos(p, filas, docente), actualizado: Date.now() }).then(() => true);
}

/** Borra la copia: el enlace deja de funcionar. */
export const quitarPublicacion = (codigo) => deleteDoc(ref(codigo));

/** Página pública: escucha en vivo. cb(datos | null). */
export function escucharNotas(codigo, cb, onError) {
  return onSnapshot(ref(codigo), snap => cb(snap.exists() ? snap.data() : null),
    err => { console.error(err); onError ? onError(err) : cb(null); });
}
