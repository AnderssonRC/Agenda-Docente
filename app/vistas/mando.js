// mando.js — Mando externo de la proyección (index.html#/mando?c=CODIGO).
// Pensado para el celular o la tableta del docente (con su sesión iniciada):
// pasar diapositivas, ocultar/mostrar elementos con el ojo, subrayar con
// lápiz o resaltador sobre la diapositiva y usar un tablero en blanco.

import { html, useState, useEffect } from "../lib.js";
import { auth } from "../firebase.js";
import {
  escucharProyeccion, actualizarProyeccion, terminarProyeccion, agregarTrazo, quitarTrazo, borrarTrazos,
  construirDiapos, diaposVisibles, indiceActual, claveVecina, diapoActual, trazosDe, esVisible,
  Escenario, Lienzo, SECCIONES_PROY, CONFIRMAR_TERMINAR
} from "./proyeccion-comun.js";
import { confirmar, notificar, lugar } from "../dialogo.js";

const TINTA = "oklch(28% 0.03 50)", TINTA2 = "oklch(45% 0.02 55)", TINTA3 = "oklch(60% 0.015 60)";
const BORDE = "oklch(88% 0.014 60)", PAPEL = "oklch(99% 0.005 75)", FONDO = "oklch(96% 0.012 75)";
const ACENTO = "oklch(40% 0.08 35)";

const LAPICES = ["oklch(45% 0.2 25)", "oklch(45% 0.15 255)", "oklch(50% 0.15 145)", "oklch(25% 0.02 50)"];
const RESALTADORES = ["oklch(90% 0.19 100)", "oklch(85% 0.15 145)", "oklch(85% 0.12 350)", "oklch(85% 0.1 230)"];

const ojo = (abierto) => abierto
  ? html`<svg width="19" height="19" viewBox="0 0 24 24" fill="none"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3" stroke="currentColor" stroke-width="2"/></svg>`
  : html`<svg width="19" height="19" viewBox="0 0 24 24" fill="none"><path d="M3 3l18 18M10.6 5.1A10 10 0 0112 5c6.4 0 10 7 10 7a17 17 0 01-3 3.9M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7a9.6 9.6 0 004.4-1.1" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;

function codigoDeRuta() {
  const q = location.hash.split("?")[1] || "";
  return new URLSearchParams(q).get("c") || "";
}

export default function Mando() {
  const [codigo] = useState(codigoDeRuta);
  const [p, setP] = useState(undefined);
  const [herr, setHerr] = useState(null);           // null = navegar; { tipo, c, w, a }
  const [mios, setMios] = useState([]);             // trazos hechos aquí, para deshacer

  useEffect(() => codigo ? escucharProyeccion(codigo, setP) : setP(null), [codigo]);

  const BTN = "border:1.5px solid " + BORDE + ";background:" + PAPEL + ";color:" + TINTA + ";border-radius:12px;font-family:inherit;font-weight:700;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:6px;";

  if (p === undefined) return html`<div style="min-height:var(--alto-vista,100vh);display:flex;align-items:center;justify-content:center;background:${FONDO};color:${TINTA2};font-family:'Fraunces',serif;font-style:italic;">Conectando con la proyección…</div>`;
  if (p === null) return html`
    <div style="min-height:var(--alto-vista,100vh);display:flex;align-items:center;justify-content:center;background:${FONDO};padding:20px;text-align:center;">
      <div>
        <div style="font-family:'Fraunces',serif;font-size:22px;font-weight:600;color:${TINTA};margin-bottom:8px;">La proyección terminó</div>
        <div style="font-size:14px;color:${TINTA2};margin-bottom:18px;">El enlace se borró. Para proyectar de nuevo, abre la clase y pulsa "Proyectar".</div>
        <a href="#/clases" style="display:inline-block;padding:11px 20px;border-radius:10px;background:${ACENTO};color:oklch(97% 0.01 70);font-weight:700;">Ir a Diseño de Clase</a>
      </div>
    </div>`;
  if (auth.currentUser && p.dueno !== auth.currentUser.uid) return html`
    <div style="min-height:var(--alto-vista,100vh);display:flex;align-items:center;justify-content:center;background:${FONDO};padding:20px;text-align:center;color:${TINTA2};">
      Este mando pertenece a otra cuenta. Inicia sesión con la cuenta del docente que proyecta.
    </div>`;

  const todas = construirDiapos(p.datos);
  const vis = diaposVisibles(p);
  const i = indiceActual(p, vis);
  const dp = diapoActual(p);
  const claveTrazos = dp ? dp.clave : "portada";
  const ocultas = p.ocultas || {};

  const ir = (delta) => actualizarProyeccion(codigo, { diapo: claveVecina(p, delta), tablero: false });
  const irA = (clave) => actualizarProyeccion(codigo, { diapo: clave, tablero: false });
  const alternar = (clave, e) => {
    const ocultar = !ocultas[clave];
    actualizarProyeccion(codigo, { ["ocultas." + clave]: ocultar });
    notificar(ocultar ? "Oculto para los estudiantes" : "Visible para los estudiantes", lugar(e), ocultar ? "info" : "ok");
  };
  const trazo = (t) => { agregarTrazo(codigo, claveTrazos, t); setMios(m => [...m, { clave: claveTrazos, t }]); };
  const deshacer = (e) => {
    const ult = [...mios].reverse().find(x => x.clave === claveTrazos);
    if (!ult) { notificar("No hay trazos tuyos para deshacer aquí", lugar(e), "info"); return; }
    quitarTrazo(codigo, ult.clave, ult.t);
    setMios(m => m.filter(x => x !== ult));
    notificar("Último trazo deshecho", lugar(e));
  };
  const limpiar = async (e) => {
    const l = lugar(e);
    if (!trazosDe(p, claveTrazos).length) { notificar("No hay nada dibujado aquí", l, "info"); return; }
    if (!(await confirmar({ titulo: "¿Borrar el dibujo?", mensaje: "Se borra todo lo dibujado en esta " + (p.tablero ? "pizarra del tablero" : "diapositiva") + ", también en la pantalla de los estudiantes.", aceptar: "Borrar dibujo", peligro: true }))) return;
    borrarTrazos(codigo, claveTrazos);
    setMios(m => m.filter(x => x.clave !== claveTrazos));
    notificar("Dibujo borrado", l);
  };
  const tablero = (e) => {
    actualizarProyeccion(codigo, { tablero: !p.tablero });
    notificar(p.tablero ? "Tablero cerrado: vuelve la diapositiva" : "Tablero en blanco en pantalla", lugar(e));
  };
  const momento = (k, e) => {
    actualizarProyeccion(codigo, { momento: k });
    notificar("Momento actual: " + (p.datos.momentos[k].nombre || k + 1), lugar(e));
  };
  const terminar = async () => {
    if (!(await confirmar(CONFIRMAR_TERMINAR))) return;
    terminarProyeccion(codigo);
  };
  const herramienta = (tipo, c) => setHerr(h => h && h.tipo === tipo && h.c === c ? null : tipo === "lapiz" ? { tipo, c, w: 6, a: 1 } : { tipo, c, w: 34, a: 0.4 });
  const quitarTipo = (h) => h && { c: h.c, w: h.w, a: h.a };

  const muestra = (c, tipo) => {
    const on = herr && herr.tipo === tipo && herr.c === c;
    return html`<button onClick=${() => herramienta(tipo, c)} aria-label=${tipo === "lapiz" ? "Lápiz" : "Resaltador"} aria-pressed=${on}
      style="width:34px;height:34px;border-radius:50%;cursor:pointer;padding:0;background:${c};${tipo === "resaltador" ? "opacity:.85;" : ""}border:${on ? "3px solid " + TINTA : "2px solid " + PAPEL};box-shadow:0 0 0 1px ${BORDE};flex:none;"></button>`;
  };

  return html`
  <div style="min-height:var(--alto-vista,100vh);background:${FONDO};color:${TINTA};padding-bottom:30px;">
    <div style="background:oklch(24% 0.025 50);color:oklch(96% 0.01 70);padding:12px 16px;display:flex;align-items:center;gap:10px;position:sticky;top:0;z-index:10;">
      <div style="flex:1;min-width:0;">
        <div style="font-size:11px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:oklch(72% 0.06 50);">Mando · en proyección</div>
        <div style="font-family:'Fraunces',serif;font-size:17px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${p.datos.titulo}</div>
      </div>
      <button onClick=${terminar} style="padding:9px 13px;border-radius:10px;border:1.5px solid oklch(60% 0.15 25);background:transparent;color:oklch(85% 0.08 25);font-weight:700;font-size:13px;cursor:pointer;font-family:inherit;">Terminar</button>
    </div>

    <div style="max-width:760px;margin:0 auto;padding:14px 16px 0;">
      <div style="width:100%;aspect-ratio:16/9;border-radius:12px;overflow:hidden;box-shadow:0 4px 18px oklch(25% 0.03 50 / 0.18);border:1px solid ${BORDE};background:oklch(30% 0.01 60);">
        <${Escenario} dp=${dp} p=${p} trazos=${trazosDe(p, claveTrazos)}>
          ${herr && html`<${Lienzo} herr=${quitarTipo(herr)} onTrazo=${trazo}/>`}
        <//>
      </div>

      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:12px;">
        <button onClick=${() => setHerr(null)} aria-pressed=${!herr} style="${BTN}height:38px;padding:0 12px;font-size:13px;${!herr ? "border-color:" + ACENTO + ";color:" + ACENTO + ";" : ""}">✋ Navegar</button>
        <span style="font-size:11px;font-weight:700;color:${TINTA3};text-transform:uppercase;letter-spacing:.06em;margin-left:4px;">Lápiz</span>
        ${LAPICES.map(c => muestra(c, "lapiz"))}
        <span style="font-size:11px;font-weight:700;color:${TINTA3};text-transform:uppercase;letter-spacing:.06em;margin-left:4px;">Subrayar</span>
        ${RESALTADORES.map(c => muestra(c, "resaltador"))}
      </div>
      <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;">
        <button onClick=${deshacer} style="${BTN}height:38px;padding:0 12px;font-size:13px;">↶ Deshacer</button>
        <button onClick=${limpiar} style="${BTN}height:38px;padding:0 12px;font-size:13px;">Borrar dibujo</button>
        <button onClick=${tablero} aria-pressed=${!!p.tablero}
          style="${BTN}height:38px;padding:0 14px;font-size:13px;margin-left:auto;${p.tablero ? "background:" + ACENTO + ";color:oklch(97% 0.01 70);border-color:" + ACENTO + ";" : ""}">
          ▭ ${p.tablero ? "Salir del tablero" : "Modo tablero"}
        </button>
      </div>

      <div style="display:grid;grid-template-columns:1fr auto 1fr;gap:10px;align-items:center;margin-top:16px;">
        <button onClick=${() => ir(-1)} disabled=${p.tablero || i === 0} style="${BTN}height:60px;font-size:16px;opacity:${p.tablero || i === 0 ? 0.45 : 1};">‹ Anterior</button>
        <div style="text-align:center;font-family:'IBM Plex Mono',monospace;font-size:14px;font-weight:600;color:${TINTA2};min-width:60px;">${p.tablero ? "Tablero" : (i + 1) + " / " + vis.length}</div>
        <button onClick=${() => ir(1)} disabled=${p.tablero || i >= vis.length - 1} style="${BTN}height:60px;font-size:16px;background:${ACENTO};color:oklch(97% 0.01 70);border-color:${ACENTO};opacity:${p.tablero || i >= vis.length - 1 ? 0.45 : 1};">Siguiente ›</button>
      </div>

      ${(p.datos.momentos || []).length > 0 && html`
        <div style="margin-top:18px;">
          <div style="font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:${ACENTO};margin-bottom:8px;">Momento actual</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${p.datos.momentos.map((m, k) => html`<button onClick=${(e) => momento(k, e)} style="${BTN}padding:8px 12px;font-size:13px;${(p.momento || 0) === k ? "background:" + ACENTO + ";color:oklch(97% 0.01 70);border-color:" + ACENTO + ";" : ""}">${k + 1}. ${m.nombre || "Momento"}</button>`)}
          </div>
        </div>`}

      <div style="margin-top:20px;background:${PAPEL};border:1px solid ${BORDE};border-radius:14px;padding:6px;">
        <div style="font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:${ACENTO};padding:8px 10px 4px;">Diapositivas · toca el ojo para mostrar u ocultar</div>
        ${todas.filter(d => d.seccion === "portada").map(d => fila(d, null))}
        ${SECCIONES_PROY.map(([sec, nombre]) => {
          const hijas = todas.filter(d => d.seccion === sec);
          if (!hijas.length) return null;
          const secOculta = !!ocultas[sec];
          if (hijas.length === 1 && hijas[0].clave === sec) return fila(hijas[0], sec);
          return html`
            <div key=${sec}>
              <div style="display:flex;align-items:center;gap:8px;padding:8px 10px 4px;">
                <span style="flex:1;font-size:13px;font-weight:800;color:${secOculta ? TINTA3 : TINTA};">${nombre} <span style="font-weight:500;color:${TINTA3};">· ${hijas.length}</span></span>
                ${botonOjo(sec, !secOculta)}
              </div>
              ${!secOculta && hijas.map(d => fila(d, d.clave, true))}
            </div>`;
        })}
      </div>
    </div>
  </div>`;

  function botonOjo(clave, abierto) {
    return html`<button onClick=${(e) => alternar(clave, e)} aria-label=${abierto ? "Ocultar a los estudiantes" : "Mostrar a los estudiantes"} title=${abierto ? "Visible: toca para ocultar" : "Oculto: toca para mostrar"}
      style="width:40px;height:36px;border-radius:9px;border:1px solid ${abierto ? BORDE : "oklch(80% 0.06 25)"};background:${abierto ? PAPEL : "oklch(95% 0.03 25)"};color:${abierto ? TINTA2 : "oklch(50% 0.15 25)"};cursor:pointer;display:flex;align-items:center;justify-content:center;flex:none;">${ojo(abierto)}</button>`;
  }
  function fila(d, claveOjo, sangria) {
    const visible = esVisible(d, ocultas);
    const actual = !p.tablero && dp && dp.clave === d.clave;
    return html`
      <div key=${d.clave} style="display:flex;align-items:center;gap:8px;padding:5px 6px 5px ${sangria ? 22 : 6}px;border-radius:10px;background:${actual ? "oklch(93% 0.03 60)" : "transparent"};">
        <button onClick=${() => visible && irA(d.clave)} disabled=${!visible} style="flex:1;min-width:0;text-align:left;border:none;background:transparent;font-family:inherit;font-size:14px;font-weight:${actual ? 800 : 600};color:${visible ? TINTA : TINTA3};text-decoration:${visible ? "none" : "line-through"};padding:8px 4px;cursor:${visible ? "pointer" : "default"};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
          ${actual ? "▶ " : ""}${d.nombre}
        </button>
        ${claveOjo && botonOjo(claveOjo, !ocultas[claveOjo])}
      </div>`;
  }
}
