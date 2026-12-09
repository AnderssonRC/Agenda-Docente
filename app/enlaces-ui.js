// enlaces-ui.js — interfaz de la interconexión entre módulos (núcleo en enlaces.js).
//
//   <BotonBandeja modulo="notas" tema=${TEMA}/>   ya va en el encabezado de cada
//        módulo (ModuleHeader): muestra cuántos envíos esperan y abre la bandeja.
//
//   enviarA({ de: "participacion", tipo: "notas", datos, ancla: lugar(e) })
//        envía un paquete; si hay varios destinos posibles, deja elegir. Avisa en
//        el sitio (notificar). Devuelve el envío o null si se canceló.
//
//   <BotonEnviar de="clases" tipo="clase" datos=${() => ({…})} etiqueta="Enviar"/>
//        botón listo para poner donde haga falta.

import { html, render, useState, useEffect, useRef } from "./lib.js";
import { confirmar, notificar, lugar } from "./dialogo.js";
import {
  TIPOS, moduloInfo, destinosPara, enviar, escucharBandeja, pendientesPara, enviadosDesde, historialDe,
  recibir, descartar, reabrir, limpiarHistorial, puedeRecibir, onReceptores
} from "./enlaces.js";

const TINTA = "oklch(28% 0.03 50)", TINTA2 = "oklch(45% 0.02 55)", TINTA3 = "oklch(58% 0.015 60)";
const BORDE = "oklch(88% 0.014 60)", PAPEL = "oklch(99% 0.005 75)", FONDO = "oklch(96.5% 0.01 70)";
const ACENTO = "oklch(40% 0.08 35)", PELIGRO = "oklch(50% 0.17 25)", VERDE = "oklch(45% 0.1 150)";

const ICONO_BANDEJA = html`<svg width="17" height="17" viewBox="0 0 24 24" fill="none"><path d="M3 13l2.5-8h13L21 13v6a1.5 1.5 0 01-1.5 1.5h-15A1.5 1.5 0 013 19v-6z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M3 13h5l1.5 2.5h5L16 13h5" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>`;
const ICONO_ENVIAR = html`<svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M4 12l16-8-6 16-2.5-6.5L4 12z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>`;

const BTN = "padding:8px 13px;border-radius:8px;font-size:13px;font-weight:700;cursor:pointer;font-family:inherit;";
const BTN_OK = BTN + "border:none;background:" + ACENTO + ";color:oklch(97% 0.01 70);";
const BTN_SUAVE = BTN + "border:1.5px solid " + BORDE + ";background:transparent;color:" + TINTA2 + ";";

function hace(ms) {
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
  if (s < 60) return "hace un momento";
  const m = Math.round(s / 60);
  if (m < 60) return "hace " + m + " min";
  const h = Math.round(m / 60);
  if (h < 24) return "hace " + h + " h";
  return new Date(ms).toLocaleDateString("es-CO", { day: "numeric", month: "short" });
}

/** Vista previa de lo que trae un paquete. */
function Detalle({ envio }) {
  const d = envio.datos || {};
  const fila = (a, b) => html`<div style="display:flex;gap:10px;justify-content:space-between;padding:4px 0;border-bottom:1px dashed ${BORDE};"><span>${a}</span><b style="font-family:'IBM Plex Mono',monospace;">${b}</b></div>`;
  let cuerpo;
  if (envio.tipo === "notas") cuerpo = (d.notas || []).map(n => fila(n.estudiante, n.valor));
  else if (envio.tipo === "participacion") cuerpo = html`
    ${(d.curso || d.periodo) && html`<div style="font-weight:700;color:${TINTA};margin-bottom:4px;">${[d.curso, d.periodo].filter(Boolean).join(" · ")}</div>`}
    ${(d.registros || []).map(r => fila(r.estudiante, r.puntos + " pts"))}`;
  else if (envio.tipo === "actividad") cuerpo = html`
    <div style="font-weight:700;color:${TINTA};">${d.titulo}</div>
    ${[d.materia, d.curso, d.fecha].filter(Boolean).join(" · ")}
    ${d.actividad && html`<div style="margin-top:6px;white-space:pre-wrap;">${d.actividad}</div>`}`;
  else if (envio.tipo === "rendimiento") cuerpo = html`
    ${d.planilla && html`<div style="font-weight:700;color:${TINTA};margin-bottom:4px;">${d.planilla}</div>`}
    ${(d.estudiantes || []).map(e => fila(e.estudiante, e.final == null ? "–" : String(e.final).replace(".", ",")))}`;
  else if (envio.tipo === "estudiantes") cuerpo = (d.nombres || []).map(n => html`<div style="padding:3px 0;">${n}</div>`);
  else if (envio.tipo === "clase") cuerpo = html`
    <div style="font-weight:700;">${d.titulo}</div>
    ${[d.fecha, d.materia, d.curso].filter(Boolean).join(" · ")}
    ${d.objetivo && html`<div style="margin-top:6px;">${d.objetivo}</div>`}`;
  else if (envio.tipo === "situacion") cuerpo = html`<div><b>${d.estudiante}</b>${d.problematica ? " · " + d.problematica : ""}</div>${d.descripcion && html`<div style="margin-top:4px;">${d.descripcion}</div>`}`;
  else cuerpo = html`${d.titulo && html`<div style="font-weight:700;">${d.titulo}</div>`}<div style="white-space:pre-wrap;">${d.texto || ""}</div>`;
  return html`<div style="margin-top:9px;padding:10px 12px;background:${FONDO};border-radius:9px;font-size:13px;color:${TINTA2};max-height:220px;overflow-y:auto;line-height:1.45;">
    ${d.actividad && html`<div style="font-weight:700;color:${TINTA};margin-bottom:4px;">${d.actividad}${d.fecha ? " · " + d.fecha : ""}</div>`}
    ${cuerpo}
  </div>`;
}

const ESTADO = {
  pendiente: { label: "Pendiente", color: "oklch(50% 0.12 70)" },
  recibido: { label: "Recibido", color: VERDE },
  descartado: { label: "Descartado", color: TINTA3 }
};

function Tarjeta({ envio, modo, acento }) {
  const [abierto, setAbierto] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const t = TIPOS[envio.tipo] || { etiqueta: envio.tipo, icono: "•" };
  const otro = moduloInfo(modo === "enviados" ? envio.para : envio.de);
  const listo = puedeRecibir(envio.para, envio.tipo);
  const est = ESTADO[envio.estado] || ESTADO.pendiente;

  const hacer = async (e, fn) => {
    const l = lugar(e);
    setOcupado(true);
    try { await fn(l); } finally { setOcupado(false); }
  };
  const aRecibir = (e) => hacer(e, async (l) => {
    const r = await recibir(envio.id);
    notificar(r.mensaje, l, r.ok ? "ok" : r.cancelado ? "info" : "error");
  });
  const aDescartar = (e) => hacer(e, async (l) => {
    const pend = modo === "enviados";
    if (!(await confirmar({ titulo: pend ? "¿Cancelar este envío?" : "¿Descartar este envío?", mensaje: "«" + envio.resumen + "» no se aplicará.", aceptar: pend ? "Cancelar envío" : "Descartar", cancelar: "Volver", peligro: true }))) return;
    await descartar(envio.id);
    notificar(pend ? "Envío cancelado" : "Descartado", l);
  });
  const aReabrir = (e) => hacer(e, async (l) => { await reabrir(envio.id); notificar("De nuevo en la bandeja", l); });

  return html`
    <div style="border:1px solid ${BORDE};border-radius:12px;padding:12px 14px;background:${PAPEL};">
      <div style="display:flex;gap:11px;align-items:flex-start;">
        <span style="font-size:22px;line-height:1;flex:none;margin-top:2px;" aria-hidden="true">${t.icono}</span>
        <div style="flex:1;min-width:0;">
          <div style="font-size:11.5px;font-weight:700;color:${TINTA3};text-transform:uppercase;letter-spacing:0.05em;">
            ${t.etiqueta} · ${modo === "enviados" ? "para" : "de"} ${otro.emoji} ${otro.titulo}
          </div>
          <div style="font-size:14.5px;font-weight:700;color:${TINTA};margin-top:3px;word-break:break-word;">${envio.resumen}</div>
          <div style="font-size:12px;color:${TINTA3};margin-top:3px;display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <span>${hace(envio.creado)}</span>
            ${modo !== "recibir" && html`<span style="font-weight:700;color:${est.color};">● ${est.label}</span>`}
            ${envio.respuesta && html`<span>· ${envio.respuesta}</span>`}
            <button onClick=${() => setAbierto(a => !a)} style="border:none;background:none;padding:0;color:${acento};font-weight:700;font-size:12px;cursor:pointer;font-family:inherit;">${abierto ? "Ocultar" : "Ver contenido"}</button>
          </div>
          ${abierto && html`<${Detalle} envio=${envio}/>`}
        </div>
      </div>
      ${modo === "recibir" && html`
        <div style="display:flex;gap:8px;justify-content:flex-end;align-items:center;margin-top:10px;flex-wrap:wrap;">
          ${!listo && html`<span style="font-size:12px;color:${TINTA3};flex:1;min-width:160px;">Este módulo aún no recibe «${t.etiqueta}». Queda guardado aquí.</span>`}
          <button disabled=${ocupado} onClick=${aDescartar} style=${BTN_SUAVE}>Descartar</button>
          <button disabled=${ocupado || !listo} onClick=${aRecibir} style=${BTN_OK + "background:" + acento + ";" + (!listo ? "opacity:.45;cursor:not-allowed;" : "")}>Recibir</button>
        </div>`}
      ${modo === "enviados" && envio.estado === "pendiente" && html`
        <div style="display:flex;justify-content:flex-end;margin-top:10px;"><button disabled=${ocupado} onClick=${aDescartar} style=${BTN_SUAVE}>Cancelar envío</button></div>`}
      ${modo === "historial" && html`
        <div style="display:flex;justify-content:flex-end;margin-top:10px;"><button disabled=${ocupado} onClick=${aReabrir} style=${BTN_SUAVE}>Volver a la bandeja</button></div>`}
    </div>`;
}

function PanelBandeja({ modulo, items, acento, onCerrar }) {
  const [pest, setPest] = useState("recibir");
  const [, setVer] = useState(0);
  useEffect(() => onReceptores(() => setVer(v => v + 1)), []);
  useEffect(() => {
    const f = (e) => { if (e.key === "Escape") onCerrar(); };
    document.addEventListener("keydown", f);
    return () => document.removeEventListener("keydown", f);
  }, []);
  const info = moduloInfo(modulo);
  const listas = { recibir: pendientesPara(items, modulo), enviados: enviadosDesde(items, modulo), historial: historialDe(items, modulo) };
  const vacio = { recibir: "No hay nada por recibir.", enviados: "Aún no has enviado nada desde aquí.", historial: "El historial está vacío." };
  const pestanas = [["recibir", "Por recibir"], ["enviados", "Enviados"], ["historial", "Historial"]];
  const limpiar = async (e) => {
    const l = lugar(e);
    if (!(await confirmar({ titulo: "¿Limpiar el historial?", mensaje: "Se borra lo recibido y descartado en " + info.titulo + ". Lo pendiente se queda.", aceptar: "Limpiar", peligro: true }))) return;
    await limpiarHistorial(modulo);
    notificar("Historial limpio", l);
  };

  return html`
    <div onClick=${(e) => { if (e.target === e.currentTarget) onCerrar(); }} role="presentation"
      style="position:fixed;inset:0;z-index:400;background:oklch(20% 0.02 50 / 0.45);display:flex;align-items:center;justify-content:center;padding:16px;font-family:'Manrope',sans-serif;">
      <div role="dialog" aria-modal="true" aria-label=${"Bandeja de " + info.titulo}
        style="background:${PAPEL};width:100%;max-width:540px;max-height:88vh;display:flex;flex-direction:column;border-radius:16px;border-top:4px solid ${acento};box-shadow:0 24px 60px oklch(15% 0.03 50 / 0.35);overflow:hidden;">
        <div style="padding:18px 20px 12px;display:flex;align-items:flex-start;gap:12px;">
          <span style="width:40px;height:40px;border-radius:11px;flex:none;display:flex;align-items:center;justify-content:center;color:${acento};background:color-mix(in oklab, ${acento} 12%, ${PAPEL});">${ICONO_BANDEJA}</span>
          <div style="flex:1;min-width:0;">
            <div style="font-family:'Fraunces',serif;font-size:18px;font-weight:600;color:${TINTA};">Bandeja · ${info.titulo}</div>
            <div style="font-size:12.5px;color:${TINTA3};margin-top:2px;line-height:1.4;">Lo que otros módulos te envían llega aquí y lo que envías desde aquí, también.</div>
          </div>
          <button onClick=${onCerrar} aria-label="Cerrar" style="width:32px;height:32px;border-radius:50%;border:none;background:${FONDO};color:${TINTA2};cursor:pointer;font-size:20px;line-height:1;flex:none;">×</button>
        </div>
        <div style="display:flex;gap:4px;padding:4px;margin:0 20px;border-radius:10px;background:oklch(93% 0.012 65);">
          ${pestanas.map(([id, label]) => html`
            <button key=${id} onClick=${() => setPest(id)} style="flex:1;padding:7px 8px;border-radius:7px;border:none;cursor:pointer;font-family:inherit;font-size:13px;font-weight:700;background:${pest === id ? PAPEL : "transparent"};color:${pest === id ? acento : TINTA2};box-shadow:${pest === id ? "0 1px 3px oklch(30% 0.03 50 / 0.15)" : "none"};">
              ${label}${id === "recibir" && listas.recibir.length ? " (" + listas.recibir.length + ")" : ""}
            </button>`)}
        </div>
        <div style="padding:14px 20px 20px;overflow-y:auto;display:flex;flex-direction:column;gap:10px;">
          ${listas[pest].length === 0
            ? html`<div style="text-align:center;padding:30px 10px;font-family:'Fraunces',serif;font-style:italic;color:${TINTA3};">${vacio[pest]}</div>`
            : listas[pest].map(x => html`<${Tarjeta} key=${x.id} envio=${x} modo=${pest} acento=${acento}/>`)}
          ${pest === "historial" && listas.historial.length > 0 && html`
            <div style="display:flex;justify-content:flex-end;"><button onClick=${limpiar} style=${BTN_SUAVE + "color:" + PELIGRO + ";"}>Limpiar historial</button></div>`}
        </div>
      </div>
    </div>`;
}

/** Botón de la bandeja para el encabezado de un módulo. */
export function BotonBandeja({ modulo, tema }) {
  const [items, setItems] = useState([]);
  const [abierto, setAbierto] = useState(false);
  useEffect(() => escucharBandeja(setItems), []);
  const n = pendientesPara(items, modulo).length;
  return html`
    <button onClick=${() => setAbierto(true)} title=${n ? n + " por recibir" : "Bandeja de envíos"} aria-label=${"Bandeja de envíos" + (n ? ", " + n + " por recibir" : "")}
      style="position:relative;display:flex;align-items:center;gap:6px;padding:7px 10px;border-radius:8px;border:1.5px solid ${tema.sub};background:transparent;color:${tema.volver};font-size:13px;font-weight:600;cursor:pointer;flex-shrink:0;font-family:inherit;">
      ${ICONO_BANDEJA}
      ${n > 0 && html`<span style="position:absolute;top:-7px;right:-7px;min-width:18px;height:18px;padding:0 5px;box-sizing:border-box;border-radius:9px;background:${tema.acento};color:oklch(98% 0.01 70);font-size:11px;font-weight:800;display:flex;align-items:center;justify-content:center;box-shadow:0 0 0 2px ${tema.header};">${n > 99 ? "99+" : n}</span>`}
    </button>
    ${abierto && html`<${PanelBandeja} modulo=${modulo} items=${items} acento=${tema.acento} onCerrar=${() => setAbierto(false)}/>`}`;
}

/* ---------- enviar ---------- */

function Elegir({ tipo, destinos, resumen, cerrar }) {
  const t = TIPOS[tipo];
  const primero = useRef(null);
  useEffect(() => { primero.current && primero.current.focus(); }, []);
  const teclas = (e) => { e.stopPropagation(); if (e.key === "Escape") { e.preventDefault(); cerrar(null); } };
  return html`
    <div onKeyDown=${teclas} onClick=${(e) => { if (e.target === e.currentTarget) cerrar(null); }} role="presentation"
      style="position:fixed;inset:0;z-index:2147483000;background:oklch(20% 0.02 50 / 0.5);display:flex;align-items:center;justify-content:center;padding:18px;font-family:'Manrope',sans-serif;">
      <div role="dialog" aria-modal="true" aria-labelledby="env-titulo" style="background:${PAPEL};width:100%;max-width:400px;border-radius:16px;border-top:4px solid ${ACENTO};box-shadow:0 24px 60px oklch(15% 0.03 50 / 0.35);padding:20px;box-sizing:border-box;">
        <div style="display:flex;gap:12px;align-items:flex-start;">
          <span style="width:40px;height:40px;border-radius:11px;flex:none;display:flex;align-items:center;justify-content:center;color:${ACENTO};background:color-mix(in oklab, ${ACENTO} 12%, ${PAPEL});">${ICONO_ENVIAR}</span>
          <div style="flex:1;min-width:0;">
            <div id="env-titulo" style="font-family:'Fraunces',serif;font-size:18px;font-weight:600;color:${TINTA};">Enviar ${t.etiqueta.toLowerCase()}</div>
            <div style="font-size:13.5px;color:${TINTA2};margin-top:4px;word-break:break-word;">${t.icono} ${resumen}</div>
          </div>
        </div>
        <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.07em;color:${TINTA3};margin:16px 0 8px;">¿A dónde?</div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${destinos.map((r, i) => {
            const m = moduloInfo(r);
            return html`<button key=${r} ref=${i === 0 ? primero : null} onClick=${() => cerrar(r)} style="display:flex;align-items:center;gap:11px;padding:11px 13px;border-radius:10px;border:1.5px solid ${BORDE};background:${PAPEL};cursor:pointer;font-family:inherit;font-size:14.5px;font-weight:700;color:${TINTA};text-align:left;">
              <span style="font-size:20px;">${m.emoji}</span>${m.titulo}</button>`;
          })}
        </div>
        <div style="display:flex;justify-content:flex-end;margin-top:16px;"><button onClick=${() => cerrar(null)} style=${BTN_SUAVE}>Cancelar</button></div>
      </div>
    </div>`;
}

function elegirDestino(tipo, destinos, resumen) {
  return new Promise(resolver => {
    const host = document.createElement("div");
    (document.fullscreenElement || document.body).appendChild(host);
    const previo = document.activeElement;
    const cerrar = (r) => { render(null, host); host.remove(); if (previo && previo.focus) previo.focus(); resolver(r); };
    render(html`<${Elegir} tipo=${tipo} destinos=${destinos} resumen=${resumen} cerrar=${cerrar}/>`, host);
  });
}

/**
 * Envía un paquete con interfaz. `para` opcional: sin él, si hay varios destinos
 * posibles, se pregunta. `ancla` = lugar(e) del botón (tomarlo antes de esperar).
 * Devuelve el envío o null.
 */
export async function enviarA({ de, para, tipo, datos, resumen, ancla }) {
  const t = TIPOS[tipo];
  if (!t) { notificar("Tipo de envío desconocido", ancla, "error"); return null; }
  const destinos = destinosPara(tipo, de);
  let destino = para;
  if (!destino) {
    if (!destinos.length) { notificar("Nadie recibe «" + t.etiqueta + "» todavía", ancla, "error"); return null; }
    const res = resumen || (t.resumen ? t.resumen(datos || {}) : t.etiqueta);
    destino = destinos.length === 1 ? destinos[0] : await elegirDestino(tipo, destinos, res);
    if (!destino) return null;
  }
  try {
    const envio = await enviar({ de, para: destino, tipo, datos, resumen });
    notificar("Enviado a " + moduloInfo(destino).titulo, ancla);
    return envio;
  } catch (e) {
    notificar((e && e.message) || "No se pudo enviar", ancla, "error");
    return null;
  }
}

/* ---------- formulario corto (para enviar o recibir con opciones) ---------- */
// const v = await formulario({ titulo, mensaje, aceptar, campos: [
//   { id: "nombre", label: "Título", valor: "…" },                         texto
//   { id: "desc", label: "Descripción", tipo: "area", valor: "" },          varias líneas
//   { id: "modo", label: "Cómo", tipo: "select", valor: "a",
//     opciones: [{ valor: "a", label: "A" }] | (v) => […] },                 opciones fijas o según lo elegido
//   { id: "meta", label: "Meta", tipo: "numero", valor: 10, visible: (v) => v.modo === "meta" },
//   { tipo: "info", texto: (v) => "…" }                                     texto que se actualiza
// ], validar: (v) => "error" | "" });
// Devuelve los valores ({ id: valor }) o null si se cancela.
const CAMPO = "width:100%;padding:9px 11px;border:1.5px solid " + BORDE + ";border-radius:8px;font-size:14px;box-sizing:border-box;background:" + PAPEL + ";color:" + TINTA + ";font-family:inherit;";

function Formulario({ o, cerrar }) {
  const [v, setV] = useState(() => Object.fromEntries(o.campos.filter(c => c.id).map(c => [c.id, c.valor == null ? "" : c.valor])));
  const [error, setError] = useState("");
  const caja = useRef(null);
  useEffect(() => { const el = caja.current && caja.current.querySelector("input,textarea,select"); el && el.focus(); }, []);
  const opcionesDe = (c) => typeof c.opciones === "function" ? c.opciones(v) : (c.opciones || []);
  // Si cambian las opciones y lo elegido ya no está, se toma la primera.
  const valores = { ...v };
  o.campos.forEach(c => {
    if (c.tipo !== "select") return;
    const ops = opcionesDe(c);
    if (ops.length && !ops.some(x => String(x.valor) === String(valores[c.id]))) valores[c.id] = ops[0].valor;
  });
  const poner = (id, x) => { setV(prev => ({ ...prev, [id]: x })); setError(""); };
  const aceptar = () => {
    const err = o.validar ? o.validar(valores) : "";
    if (err) { setError(err); return; }
    cerrar(valores);
  };
  const teclas = (e) => {
    e.stopPropagation();
    if (e.key === "Escape") { e.preventDefault(); cerrar(null); }
    else if (e.key === "Enter" && !e.shiftKey && e.target.tagName === "INPUT") { e.preventDefault(); aceptar(); }
  };
  const color = o.color || ACENTO;
  return html`
    <div onKeyDown=${teclas} onClick=${(e) => { if (e.target === e.currentTarget) cerrar(null); }} role="presentation"
      style="position:fixed;inset:0;z-index:2147483000;background:oklch(20% 0.02 50 / 0.5);display:flex;align-items:center;justify-content:center;padding:18px;font-family:'Manrope',sans-serif;">
      <div ref=${caja} role="dialog" aria-modal="true" aria-labelledby="form-titulo" style="background:${PAPEL};width:100%;max-width:460px;max-height:92vh;overflow-y:auto;border-radius:16px;border-top:4px solid ${color};box-shadow:0 24px 60px oklch(15% 0.03 50 / 0.35);padding:20px;box-sizing:border-box;">
        <div style="display:flex;gap:12px;align-items:flex-start;">
          <span style="width:40px;height:40px;border-radius:11px;flex:none;display:flex;align-items:center;justify-content:center;font-size:20px;color:${color};background:color-mix(in oklab, ${color} 12%, ${PAPEL});">${o.icono || ICONO_ENVIAR}</span>
          <div style="flex:1;min-width:0;">
            <div id="form-titulo" style="font-family:'Fraunces',serif;font-size:18px;font-weight:600;color:${TINTA};line-height:1.3;">${o.titulo}</div>
            ${o.mensaje && html`<div style="font-size:13.5px;color:${TINTA2};margin-top:4px;line-height:1.45;white-space:pre-line;">${o.mensaje}</div>`}
          </div>
        </div>
        ${o.campos.map((c, i) => {
          if (c.visible && !c.visible(valores)) return null;
          if (c.tipo === "info") {
            const t = typeof c.texto === "function" ? c.texto(valores) : c.texto;
            return t ? html`<div key=${"i" + i} style="margin-top:12px;padding:9px 12px;border-radius:9px;background:${FONDO};font-size:13px;color:${TINTA2};line-height:1.45;white-space:pre-line;">${t}</div>` : null;
          }
          const val = valores[c.id];
          const al = (e) => poner(c.id, e.target.value);
          return html`
            <div key=${c.id} style="margin-top:12px;">
              <label style="display:block;font-size:11px;font-weight:700;margin-bottom:5px;color:${TINTA2};text-transform:uppercase;letter-spacing:0.06em;">${c.label}</label>
              ${c.tipo === "area" ? html`<textarea value=${val} onInput=${al} placeholder=${c.placeholder || ""} rows=${c.filas || 4} style="${CAMPO}resize:vertical;line-height:1.45;"></textarea>`
              : c.tipo === "select" ? html`<select value=${val} onChange=${al} style=${CAMPO}>${opcionesDe(c).map(x => html`<option key=${x.valor} value=${x.valor}>${x.label}</option>`)}</select>`
              : html`<input type=${c.tipo === "numero" ? "number" : "text"} value=${val} onInput=${al} placeholder=${c.placeholder || ""} step=${c.paso || "any"} style=${CAMPO + (c.tipo === "numero" ? "font-family:'IBM Plex Mono',monospace;" : "")}/>`}
              ${c.ayuda && html`<div style="font-size:11.5px;color:${TINTA3};margin-top:4px;line-height:1.4;">${typeof c.ayuda === "function" ? c.ayuda(valores) : c.ayuda}</div>`}
            </div>`;
        })}
        ${error && html`<div role="alert" style="font-size:12.5px;color:${PELIGRO};margin-top:10px;font-weight:700;">${error}</div>`}
        <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:18px;">
          <button onClick=${() => cerrar(null)} style=${BTN_SUAVE}>${o.cancelar || "Cancelar"}</button>
          <button onClick=${aceptar} style=${BTN_OK + "background:" + color + ";min-width:96px;"}>${o.aceptar || "Aceptar"}</button>
        </div>
      </div>
    </div>`;
}

export function formulario(o) {
  return new Promise(resolver => {
    const host = document.createElement("div");
    (document.fullscreenElement || document.body).appendChild(host);
    const previo = document.activeElement;
    const cerrar = (r) => { render(null, host); host.remove(); if (previo && previo.focus) previo.focus(); resolver(r); };
    render(html`<${Formulario} o=${o} cerrar=${cerrar}/>`, host);
  });
}

/** Botón «Enviar». `datos` puede ser un objeto o una función que lo arma al tocarlo. */
export function BotonEnviar({ de, para, tipo, datos, resumen, etiqueta = "Enviar", estilo }) {
  const tocar = (e) => {
    const l = lugar(e);
    const d = typeof datos === "function" ? datos() : datos;
    if (d) enviarA({ de, para, tipo, datos: d, resumen, ancla: l });
  };
  return html`<button onClick=${tocar} title="Enviar a otro módulo" style=${estilo || BTN_SUAVE + "display:inline-flex;align-items:center;gap:6px;"}>${ICONO_ENVIAR}<span>${etiqueta}</span></button>`;
}
