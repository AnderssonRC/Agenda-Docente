// enlaces.js — interconexión entre módulos (Diseño de Clase, Participación,
// Seguimiento y Planilla de Notas). Núcleo sin interfaz: la parte visual está
// en enlaces-ui.js.
//
// IDEA: un módulo ENVÍA un paquete (un nombre con una nota, una clase, una
// lista de estudiantes…) a otro módulo. El paquete queda en una BANDEJA
// compartida hasta que el módulo de destino lo RECIBE (lo aplica a sus datos)
// o el docente lo descarta. Así funciona aunque el destino no esté abierto,
// en pantalla dividida (llega al instante) y entre dispositivos.
//
// Datos: usuarios/{uid}/datos/enlaces_bandeja (las reglas actuales ya lo cubren)
//   [{ id, tipo, de, para, creado(ms), estado: "pendiente"|"recibido"|"descartado",
//      resumen, datos, cerrado?(ms), respuesta? }]
//
// ENVIAR (desde cualquier módulo):
//   import { enviar } from "../enlaces.js";
//   await enviar({ de: "participacion", para: "notas", tipo: "notas",
//                  datos: { actividad: "Participación", notas: [{ estudiante: "Ana Pérez", valor: 4.5 }] } });
//   (con interfaz: enviarA(...) de enlaces-ui.js, que deja elegir el destino y avisa en el sitio)
//
// RECIBIR (en la vista de destino, al montarse):
//   this.dejarRecibir = recibirEn("notas", "notas", async (datos, envio) => {
//     …aplicar a this.state y guardar como siempre…
//     return "3 notas puestas en «Participación»";   // mensaje para el docente
//     // return false  → el docente canceló: el paquete sigue pendiente
//   });
//   componentWillUnmount() { this.dejarRecibir(); }
//
//   El receptor lo registra la PROPIA vista porque cada módulo guarda a su
//   manera (la Planilla, por ejemplo, guarda en lote cada 3 minutos): así el
//   dato entra en su estado y nunca se pisa con un guardado pendiente.
//
// PARA AGREGAR UN TIPO NUEVO: añádelo a TIPOS (etiqueta, icono, resumen,
// validar y, si se quiere limitar, destinos).

import { watch, saveList } from "./data.js";
import { MODULOS } from "./rutas.js";
import { claveNombre } from "./vistas/selector-estudiante.js";

export const K_BANDEJA = "enlaces_bandeja";

/** Módulos que se pueden interconectar (los mismos del Inicio). */
export const MODULOS_ENLACE = MODULOS.map(m => m.ruta);
export const moduloInfo = (ruta) => MODULOS.find(m => m.ruta === ruta) || { ruta, titulo: ruta, emoji: "•" };

const DIAS_HISTORIAL = 30;          // lo recibido o descartado se borra a los 30 días
const MAX_BANDEJA = 250;            // tope de paquetes guardados (el documento no puede pasar de 1 MiB)
const MAX_PAQUETE = 150 * 1024;     // tamaño máximo de un paquete (en caracteres de JSON)

/* ---------- tipos de paquete ---------- */
// destinos: a qué módulos puede ir (sin la propiedad = a cualquiera, menos al que lo envía).
const lista = (x) => Array.isArray(x) ? x : [];
const texto = (x) => typeof x === "string" ? x.trim() : "";
const plural = (n, s, p) => n + " " + (n === 1 ? s : (p || s + "s"));

export const TIPOS = {
  estudiantes: {
    etiqueta: "Lista de estudiantes", icono: "👥",
    // { curso?, nombres: ["Ana Pérez", …] }
    validar: (d) => lista(d.nombres).filter(texto).length ? "" : "La lista no tiene nombres.",
    resumen: (d) => plural(lista(d.nombres).length, "estudiante") + (texto(d.curso) ? " · " + d.curso : "")
  },
  notas: {
    etiqueta: "Notas", icono: "📝",
    // { actividad?, fecha?(YYYY-MM-DD), curso?, notas: [{ estudiante, valor, comentario? }] }
    validar: (d) => lista(d.notas).some(n => n && texto(n.estudiante)) ? "" : "No hay notas para enviar.",
    resumen: (d) => {
      const ns = lista(d.notas);
      if (ns.length === 1) return ns[0].estudiante + ": " + ns[0].valor + (texto(d.actividad) ? " · " + d.actividad : "");
      return plural(ns.length, "nota") + (texto(d.actividad) ? " · " + d.actividad : "");
    },
    destinos: ["notas", "seguimiento", "participacion"]
  },
  clase: {
    etiqueta: "Planeación de clase", icono: "📘",
    // { titulo, fecha?, materia?, curso?, objetivo?, keywords?, momentos?, descripcion?(html), contenido?(html), actividadId? }
    validar: (d) => texto(d.titulo) ? "" : "La clase no tiene título.",
    resumen: (d) => d.titulo + (texto(d.fecha) ? " · " + d.fecha : "") + (texto(d.curso) ? " · " + d.curso : "")
  },
  actividad: {
    etiqueta: "Actividad por calificar", icono: "📘",
    // Diseño de Clase → Planilla: { titulo, actividad (lo que se debe realizar), fecha?, materia?, curso? }
    validar: (d) => texto(d.titulo) ? "" : "La actividad no tiene título.",
    resumen: (d) => d.titulo + (texto(d.curso) ? " · " + d.curso : ""),
    destinos: ["notas"]
  },
  participacion: {
    etiqueta: "Participación", icono: "🙋",
    // Participación → Planilla: { curso?, periodo?, maximo (más puntos del curso en el periodo),
    //   registros: [{ estudiante, puntos, dias? }] }
    validar: (d) => lista(d.registros).some(r => r && texto(r.estudiante)) ? "" : "No hay participación para enviar.",
    resumen: (d) => {
      const rs = lista(d.registros);
      const donde = [texto(d.curso), texto(d.periodo)].filter(Boolean).join(" · ");
      return (rs.length === 1 ? rs[0].estudiante + ": " + plural(rs[0].puntos, "punto") : plural(rs.length, "estudiante")) + (donde ? " · " + donde : "");
    },
    destinos: ["notas"]
  },
  rendimiento: {
    etiqueta: "Bajo rendimiento académico", icono: "📉",
    // Planilla → Seguimiento: { planilla, aprobar, estudiantes: [{ estudiante, final, noPresentadas[], rehacer[], mejorar[] }] }
    //   (noPresentadas: nombres de actividad; rehacer y mejorar: [{ nombre, nota }])
    validar: (d) => lista(d.estudiantes).some(e => e && texto(e.estudiante)) ? "" : "No hay estudiantes en el reporte.",
    resumen: (d) => {
      const es = lista(d.estudiantes);
      const uno = es[0] || {};
      return (es.length === 1 ? uno.estudiante + (uno.final != null ? " · nota final " + String(uno.final).replace(".", ",") : "") : plural(es.length, "estudiante"))
        + (texto(d.planilla) ? " · " + d.planilla : "");
    },
    destinos: ["seguimiento"]
  },
  situacion: {
    etiqueta: "Situación de seguimiento", icono: "📈",
    // { estudiante, problematica?, fecha?(ms), descripcion?, estado? }
    validar: (d) => texto(d.estudiante) ? "" : "Falta el estudiante.",
    resumen: (d) => d.estudiante + (texto(d.problematica) ? " · " + d.problematica : "")
  },
  texto: {
    etiqueta: "Nota rápida", icono: "🗒️",
    // { titulo?, texto }
    validar: (d) => texto(d.texto) ? "" : "El mensaje está vacío.",
    resumen: (d) => texto(d.titulo) || texto(d.texto).slice(0, 80)
  }
};

/** Módulos a los que se puede enviar un tipo desde `de`. */
export function destinosPara(tipo, de) {
  const t = TIPOS[tipo];
  if (!t) return [];
  return (t.destinos || MODULOS_ENLACE).filter(r => r !== de && MODULOS_ENLACE.includes(r));
}

/* ---------- estudiantes: reconocerlos entre módulos ---------- */
// Cada módulo tiene su propia lista; se reconoce al mismo estudiante por su
// nombre completo normalizado (sin tildes ni importar el orden de las palabras),
// igual que la asistencia compartida de la Planilla.
export const mismoEstudiante = (a, b) => !!a && !!b && claveNombre(a) === claveNombre(b);
/** Busca en `items` (con `.nombre`, o el campo que diga `campo`) al estudiante llamado `nombre`. */
export function buscarEstudiante(items, nombre, campo = "nombre") {
  const k = claveNombre(nombre || "");
  return k ? (items || []).find(x => x && claveNombre(x[campo] || "") === k) || null : null;
}
/** Reparte nombres en { encontrados: [{ nombre, item }], faltan: [nombre] }. */
export function cruzarEstudiantes(items, nombres, campo = "nombre") {
  const encontrados = [], faltan = [];
  (nombres || []).forEach(n => {
    const item = buscarEstudiante(items, n, campo);
    if (item) encontrados.push({ nombre: n, item }); else faltan.push(n);
  });
  return { encontrados, faltan };
}

/* ---------- datos de cada módulo (solo lectura) ---------- */
// Para elegir a dónde va algo (qué planilla, qué curso…). Para CAMBIAR datos
// de otro módulo se envía un paquete: nunca se escribe directo en sus claves.
export const FUENTES = {
  clases: ["materias", "actividades", "clases_cursos", "clases_periodos"],
  participacion: ["participacion_cursos", "participacion_estudiantes"],
  seguimiento: ["seguimiento_cursos", "seguimiento_estudiantes", "seguimiento_problematicas"],
  notas: ["notas_planillas"]
};
/** Lee una vez unas claves: leer(["notas_planillas"]).then(d => d.notas_planillas). */
export function leer(claves) {
  return new Promise(res => {
    let off = null, hecho = false;
    off = watch(claves, d => {
      if (hecho) return;
      hecho = true;
      res(d);
      if (off) off();
    });
    if (hecho) off();
  });
}
/** Lee todas las fuentes de un módulo. */
export const leerModulo = (modulo) => leer(FUENTES[modulo] || []);
/** Filas (estudiantes y notas) de una planilla, tal como están guardadas. */
export const filasPlanilla = (id) => leer(["notas_filas_" + id]).then(d => d["notas_filas_" + id]);

/* ---------- bandeja ---------- */
const nuevoId = () => "e" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/** Escucha la bandeja completa. Devuelve la función para dejar de escuchar. */
export const escucharBandeja = (cb) => watch([K_BANDEJA], d => cb(lista(d[K_BANDEJA])));
const leerBandeja = () => leer([K_BANDEJA]).then(d => lista(d[K_BANDEJA]).slice());

/** Quita lo viejo ya cerrado y respeta el tope (nunca borra lo pendiente). */
function podar(items) {
  const limite = Date.now() - DIAS_HISTORIAL * 86400000;
  let out = items.filter(x => x.estado === "pendiente" || (x.cerrado || x.creado) >= limite);
  if (out.length > MAX_BANDEJA) {
    const cerrados = out.filter(x => x.estado !== "pendiente").sort((a, b) => (a.cerrado || a.creado) - (b.cerrado || b.creado));
    const sobran = new Set(cerrados.slice(0, out.length - MAX_BANDEJA).map(x => x.id));
    out = out.filter(x => !sobran.has(x.id));
  }
  return out;
}

export const pendientesPara = (items, modulo) => lista(items).filter(x => x.para === modulo && x.estado === "pendiente").sort((a, b) => b.creado - a.creado);
export const enviadosDesde = (items, modulo) => lista(items).filter(x => x.de === modulo).sort((a, b) => b.creado - a.creado);
export const historialDe = (items, modulo) => lista(items).filter(x => x.para === modulo && x.estado !== "pendiente").sort((a, b) => (b.cerrado || 0) - (a.cerrado || 0));

/**
 * Envía un paquete. Devuelve el envío guardado; lanza Error con un mensaje
 * para el docente si algo no cuadra.
 */
export async function enviar({ de, para, tipo, datos, resumen }) {
  const t = TIPOS[tipo];
  if (!t) throw new Error("Tipo de envío desconocido: " + tipo);
  if (!destinosPara(tipo, de).includes(para)) throw new Error(moduloInfo(para).titulo + " no recibe «" + t.etiqueta + "».");
  const d = datos && typeof datos === "object" ? JSON.parse(JSON.stringify(datos)) : {};
  const err = t.validar ? t.validar(d) : "";
  if (err) throw new Error(err);
  if (JSON.stringify(d).length > MAX_PAQUETE) throw new Error("El envío es demasiado grande. Envía menos datos a la vez.");
  const envio = {
    id: nuevoId(), tipo, de, para, creado: Date.now(), estado: "pendiente",
    resumen: String(resumen || (t.resumen ? t.resumen(d) : t.etiqueta)).slice(0, 200),
    datos: d
  };
  const items = await leerBandeja();
  items.push(envio);
  await saveList(K_BANDEJA, podar(items));
  return envio;
}

async function cerrar(id, estado, respuesta) {
  const items = await leerBandeja();
  const i = items.findIndex(x => x.id === id);
  if (i < 0) return null;
  items[i] = { ...items[i], estado, cerrado: Date.now(), ...(respuesta ? { respuesta: String(respuesta).slice(0, 300) } : {}) };
  await saveList(K_BANDEJA, podar(items));
  return items[i];
}

/** Descarta un paquete pendiente (no se aplica). */
export const descartar = (id) => cerrar(id, "descartado");
/** Vuelve a dejar pendiente uno ya recibido o descartado (p. ej. para recibirlo otra vez). */
export async function reabrir(id) {
  const items = await leerBandeja();
  const i = items.findIndex(x => x.id === id);
  if (i < 0) return;
  const { cerrado, respuesta, ...resto } = items[i];
  items[i] = { ...resto, estado: "pendiente" };
  await saveList(K_BANDEJA, items);
}
/** Borra del historial lo recibido y descartado de un módulo. */
export async function limpiarHistorial(modulo) {
  const items = await leerBandeja();
  await saveList(K_BANDEJA, items.filter(x => x.estado === "pendiente" || (modulo && x.para !== modulo)));
}

/* ---------- receptores ---------- */
// receptores[modulo][tipo] = fn(datos, envio) → mensaje | false | Promise de eso
const receptores = {};
const avisosReceptores = new Set();
const avisarReceptores = () => avisosReceptores.forEach(fn => fn());

/** La vista de destino dice cómo aplica un tipo de paquete. Devuelve la función para quitarlo. */
export function recibirEn(modulo, tipo, fn) {
  (receptores[modulo] = receptores[modulo] || {})[tipo] = fn;
  avisarReceptores();
  return () => {
    if (receptores[modulo] && receptores[modulo][tipo] === fn) { delete receptores[modulo][tipo]; avisarReceptores(); }
  };
}
/** ¿Hay alguien (abierto ahora) que sepa recibir ese tipo en ese módulo? */
export const puedeRecibir = (modulo, tipo) => !!(receptores[modulo] && receptores[modulo][tipo]);
/** Avisa cuando cambian los receptores (para activar o no el botón «Recibir»). */
export function onReceptores(fn) { avisosReceptores.add(fn); return () => avisosReceptores.delete(fn); }

/**
 * Aplica un paquete pendiente con el receptor de su módulo.
 * Devuelve { ok, mensaje }. Si el receptor devuelve false, sigue pendiente.
 */
export async function recibir(id) {
  const items = await leerBandeja();
  const envio = items.find(x => x.id === id);
  if (!envio || envio.estado !== "pendiente") return { ok: false, mensaje: "Este envío ya no está pendiente." };
  const fn = receptores[envio.para] && receptores[envio.para][envio.tipo];
  const t = TIPOS[envio.tipo] || { etiqueta: envio.tipo };
  if (!fn) return { ok: false, mensaje: moduloInfo(envio.para).titulo + " todavía no sabe recibir «" + t.etiqueta + "»." };
  let r;
  try { r = await fn(envio.datos, envio); }
  catch (e) { console.error(e); return { ok: false, mensaje: (e && e.message) || "No se pudo recibir." }; }
  if (r === false) return { ok: false, cancelado: true, mensaje: "Sigue en la bandeja." };
  const mensaje = typeof r === "string" && r ? r : "Recibido";
  await cerrar(id, "recibido", mensaje);
  return { ok: true, mensaje };
}
