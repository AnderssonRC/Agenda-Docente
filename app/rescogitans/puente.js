// puente.js — Conecta la marca Res Cogitans (BETA 1.1) con Agenda Docente.
//
// Equivale a rescogitans-puente.js del paquete. Allá las piezas usaban
// window.fbAuth / window.fbDB / window.AIP sobre Firebase compat; aquí la app
// usa Firebase v10 modular y su propia sesión (session.js), así que este
// módulo les da lo mismo con lo que ya existe:
//   usuario()   -> { uid, nombre, esAdmin } o null
//   onUsuario() -> escucha los cambios de sesión
//   salir()     -> cierra la sesión
//   leerTerminos(uid) / guardarTerminos(uid, datos, merge)
// El administrador se reconoce como en el resto de la app: usuarios/{uid}.rol === "admin".

import { getSession, onSession, cerrarSesion } from "../session.js";
import { db, doc, getDoc, setDoc } from "../firebase.js";

function desdeSesion(s) {
  if (!s || s.status !== "dentro" || !s.user) return null;
  const perfil = s.perfil || {};
  return {
    uid: s.user.uid,
    nombre: (perfil.nombre || s.user.displayName || "").trim(),
    esAdmin: !!s.esAdmin
  };
}

export const usuario = () => desdeSesion(getSession());

/** Llama a fn(usuario|null) cada vez que cambia quién está dentro. Devuelve la función para dejar de escuchar. */
export function onUsuario(fn) {
  let ultimo = undefined;
  const avisar = (s) => {
    const u = desdeSesion(s);
    const clave = u ? u.uid + "|" + u.esAdmin : "";
    if (clave === ultimo) return;
    ultimo = clave;
    fn(u);
  };
  avisar(getSession());
  return onSession(avisar);
}

export const salir = () => cerrarSesion();

export async function leerTerminos(uid) {
  const snap = await getDoc(doc(db, "terminos", uid));
  return snap.exists() ? snap.data() : {};
}

export function guardarTerminos(uid, datos, merge = false) {
  return setDoc(doc(db, "terminos", uid), datos, merge ? { merge: true } : {});
}
