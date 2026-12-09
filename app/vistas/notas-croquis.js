// notas-croquis.js — croquis (mapa) del salón de una planilla.
//
// Se guarda en la planilla:
//   croquis: { filas, columnas, mesa:"arriba"|"abajo", puestos:{ "f-c": idFila }, pasillos:["f-c"] }
//   f = 0 es la fila más cercana a la mesa del docente; c = 0 la columna de la izquierda.
//   pasillos = puestos sin pupitre (no se muestran al tomar asistencia).
//
// Crearlo toma menos de un minuto: tamaño (6 × 6 por defecto) y mesa, «Llenar en
// orden alfabético» o «Llenar por número», y ajustes a mano (arrastrar en el
// computador; en el celular tocar al estudiante y luego el puesto). Quien no
// tiene puesto (por ejemplo, un estudiante nuevo) queda en la bandeja «Sin puesto».
import { html, Component } from "../lib.js";
import { css, enFondo } from "../ui.js";
import { confirmar, lugar, notificar } from "../dialogo.js";
import { plural } from "./cursos-comun.js";
import { nombreCorto, ordenApellido } from "./selector-estudiante.js";
import { estudiantes, FALTAS_ALERTA } from "./notas-asistencia.js";
import {
  TINTA, TINTA2, TINTA3, BORDE, PAPEL, FONDO, ACENTO, ACENTO_BG, ROJO, MORADO,
  LABEL, BTN, MODAL_FONDO, BTN_CANCELAR, BTN_OK, VENTANA_GRANDE, esc
} from "./notas-estilo.js";

export const MAX_LADO = 12;
export const croquisNuevo = (filas = 6, columnas = 6, mesa = "arriba") => ({ filas, columnas, mesa, puestos: {}, pasillos: [] });
const k = (f, c) => f + "-" + c;

/** Puestos en el orden de llenado: fila por fila desde la mesa, de izquierda a derecha. */
function puestosEnOrden(cq) {
  const pas = new Set(cq.pasillos || []);
  const out = [];
  for (let f = 0; f < cq.filas; f++) for (let c = 0; c < cq.columnas; c++) if (!pas.has(k(f, c))) out.push(k(f, c));
  return out;
}
/** Quita del croquis los puestos fuera del tamaño y los estudiantes que ya no existen. */
export function limpiarCroquis(cq, idsValidos) {
  const dentro = (x) => { const [f, c] = x.split("-").map(Number); return f < cq.filas && c < cq.columnas; };
  const puestos = {};
  Object.entries(cq.puestos || {}).forEach(([x, id]) => { if (dentro(x) && (!idsValidos || idsValidos.has(id))) puestos[x] = id; });
  return { ...cq, puestos, pasillos: (cq.pasillos || []).filter(dentro) };
}
/** Estudiantes (con nombre) que no tienen puesto. */
export function sinPuesto(cq, filas) {
  if (!cq) return [];
  const sentados = new Set(Object.values(cq.puestos || {}));
  return estudiantes(filas).filter(f => !sentados.has(f.id));
}
/** Llena los puestos libres con la lista dada (en ese orden). Los que no caben quedan sin puesto. */
function llenar(cq, lista) {
  const puestos = {};
  puestosEnOrden(cq).forEach((x, i) => { if (lista[i]) puestos[x] = lista[i].id; });
  return { ...cq, puestos };
}
/** Las filas del croquis como se dibujan: la mesa arriba o abajo. */
const filasVista = (cq) => {
  const fs = Array.from({ length: cq.filas }, (_, i) => i);
  return cq.mesa === "abajo" ? fs.reverse() : fs;
};

/* ---------- impresión ---------- */
/** Croquis para imprimir: puestos con nombre corto y número; borde morado para alertas. */
export function htmlCroquis(p, filas, alertas, fecha) {
  const cq = p.croquis;
  const porId = new Map(filas.map(f => [f.id, f]));
  const pas = new Set(cq.pasillos || []);
  const mesa = '<tr><td colspan="' + cq.columnas + '" style="border:none;padding:6px 0;"><div style="margin:0 auto;width:40%;border:2px solid #555;border-radius:6px;padding:6px;font-weight:700;text-align:center;">Mesa del docente</div></td></tr>';
  const cuerpo = filasVista(cq).map(f => "<tr>" + Array.from({ length: cq.columnas }, (_, c) => {
    const x = k(f, c);
    if (pas.has(x)) return '<td style="border:none;"></td>';
    const e = porId.get((cq.puestos || {})[x]);
    if (!e) return '<td style="border:1px dashed #bbb;height:42px;"></td>';
    const al = alertas.has(e.id);
    return '<td style="height:42px;border:' + (al ? "2.5px solid " + MORADO.impFuerte : "1px solid #888") + ";" + (al ? "background:" + MORADO.imp + ";" : "") + '">' +
      '<div style="font-size:9px;color:#666;text-align:left;">' + esc(Number.isInteger(e.num) ? e.num : "") + "</div>" +
      '<div style="font-weight:700;font-size:10.5px;">' + esc(nombreCorto(e.nombre, p.orden)) + "</div></td>";
  }).join("") + "</tr>").join("");
  const libres = sinPuesto(cq, filas);
  return "<h1>" + esc(p.nombre) + ' · Croquis del salón</h1><div class="pn-imp-sub">' + esc(fecha) + " · " + cq.filas + " × " + cq.columnas +
    (alertas.size ? ' · <b style="color:' + MORADO.impFuerte + '">borde morado: ' + FALTAS_ALERTA + ' faltas o más</b>' : "") + "</div>" +
    '<table style="table-layout:fixed;border-collapse:separate;border-spacing:5px;">' + (cq.mesa === "abajo" ? cuerpo + mesa : mesa + cuerpo) + "</table>" +
    (libres.length ? '<div class="pn-imp-sub" style="margin-top:8px;">Sin puesto: ' + libres.map(f => esc(f.nombre)).join(" · ") + "</div>" : "");
}

/* ---------- mapa ---------- */
css("v-notas-croquis", `
  .cq-grid{display:grid;gap:6px;}
  .cq-p{position:relative;container-type:inline-size;min-width:0;height:56px;border-radius:9px;border:1.5px solid ${BORDE};background:${PAPEL};color:${TINTA};
    font-family:inherit;cursor:pointer;padding:3px 4px;display:flex;flex-direction:column;align-items:stretch;justify-content:center;gap:1px;box-sizing:border-box;touch-action:manipulation;}
  .cq-p .cq-num{position:absolute;top:2px;left:5px;font-family:'IBM Plex Mono',monospace;font-size:10px;font-weight:700;color:${TINTA3};}
  .cq-p .cq-nom{display:block;font-weight:800;font-size:clamp(10.5px, 17cqw, 14px);line-height:1.15;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:center;padding-top:7px;}
  .cq-p.vacio{border-style:dashed;background:transparent;color:${TINTA3};font-size:11px;}
  .cq-p.pasillo{border:1.5px dashed transparent;background:repeating-linear-gradient(135deg, oklch(94% 0.01 160) 0 6px, transparent 6px 12px);color:${TINTA3};font-size:10.5px;}
  .cq-p.oculto{visibility:hidden;pointer-events:none;}
  .cq-p.sel{outline:3px solid ${ACENTO_BG};outline-offset:1px;}
  .cq-p.alerta{border:2.5px solid ${MORADO.borde};}
  .cq-p.falta{background:oklch(95.5% 0.04 25);border-color:oklch(75% 0.12 25);}
  .cq-p.falta .cq-nom{color:${ROJO};text-decoration:line-through;text-decoration-thickness:2px;}
  .cq-p.falta.alerta{border-color:${MORADO.borde};}
  .cq-p.sobre{outline:3px dashed ${ACENTO_BG};}
  .cq-p:not(.vacio):not(.pasillo):hover{border-color:${ACENTO_BG};}
  .cq-mesa{margin:4px auto;width:min(60%,280px);padding:7px;border-radius:8px;background:oklch(40% 0.06 160);color:#fff;text-align:center;font-size:12px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;}
  .cq-chip{display:inline-flex;align-items:center;gap:6px;padding:7px 11px;border-radius:999px;border:1.5px solid ${BORDE};background:${PAPEL};font-family:inherit;font-size:13px;font-weight:700;color:${TINTA};cursor:pointer;}
  .cq-chip.sel{outline:3px solid ${ACENTO_BG};}
  .cq-chip.alerta{border-color:${MORADO.borde};}
  .cq-chip.falta{background:oklch(95.5% 0.04 25);color:${ROJO};text-decoration:line-through;}
  .cq-chip .cq-num{font-family:'IBM Plex Mono',monospace;font-size:11px;color:${TINTA3};}
  .cq-paso{width:34px;height:36px;border-radius:7px;border:1.5px solid ${BORDE};background:${PAPEL};color:${TINTA};font-size:18px;font-weight:700;cursor:pointer;font-family:inherit;}
`);

/**
 * Dibuja el croquis.
 * props: cq, filas, orden, modo ("editar" | "asistencia"), alertas (Set de ids), faltan (Set de ids, modo asistencia),
 *        sel (clave del puesto elegido), alTocar(x, fila|null), arrastrable (bool), alSoltar(idFila, x)
 */
export function MapaCroquis(props) {
  const { cq, filas, orden, modo, alertas, faltan, sel, alTocar, arrastrable, alSoltar } = props;
  const porId = new Map(filas.map(f => [f.id, f]));
  const pas = new Set(cq.pasillos || []);
  const editar = modo === "editar";
  const mesa = html`<div class="cq-mesa">Mesa del docente</div>`;
  const celda = (f, c) => {
    const x = k(f, c);
    const e = porId.get((cq.puestos || {})[x]);
    if (pas.has(x)) {
      return editar
        ? html`<button key=${x} class="cq-p pasillo" onClick=${() => alTocar(x, null)} title="Sin pupitre · toca para volver a ponerlo" aria-label="Pasillo o sin pupitre">pasillo</button>`
        : html`<span key=${x} class="cq-p oculto" aria-hidden="true"></span>`;
    }
    if (!e) {
      return html`<button key=${x} class=${"cq-p vacio" + (sel === x ? " sel" : "")} onClick=${() => alTocar(x, null)}
        onDragOver=${arrastrable ? (ev) => { ev.preventDefault(); ev.currentTarget.classList.add("sobre"); } : null}
        onDragLeave=${arrastrable ? (ev) => ev.currentTarget.classList.remove("sobre") : null}
        onDrop=${arrastrable ? (ev) => { ev.preventDefault(); ev.currentTarget.classList.remove("sobre"); alSoltar(ev.dataTransfer.getData("text/plain"), x); } : null}
        aria-label="Puesto vacío" disabled=${!editar}>${editar ? "vacío" : ""}</button>`;
    }
    const falta = faltan && faltan.has(e.id);
    const cls = "cq-p" + (sel === x ? " sel" : "") + (alertas && alertas.has(e.id) ? " alerta" : "") + (falta ? " falta" : "");
    return html`<button key=${x} class=${cls} onClick=${() => alTocar(x, e)} title=${e.nombre}
      aria-label=${e.nombre + (Number.isInteger(e.num) ? ", número " + e.num : "") + (modo === "asistencia" ? (falta ? ": no asistió" : ": asistió") : "")}
      aria-pressed=${modo === "asistencia" ? String(!!falta) : undefined}
      draggable=${arrastrable ? "true" : undefined}
      onDragStart=${arrastrable ? (ev) => { ev.dataTransfer.setData("text/plain", e.id); ev.dataTransfer.effectAllowed = "move"; } : null}
      onDragOver=${arrastrable ? (ev) => { ev.preventDefault(); ev.currentTarget.classList.add("sobre"); } : null}
      onDragLeave=${arrastrable ? (ev) => ev.currentTarget.classList.remove("sobre") : null}
      onDrop=${arrastrable ? (ev) => { ev.preventDefault(); ev.currentTarget.classList.remove("sobre"); alSoltar(ev.dataTransfer.getData("text/plain"), x); } : null}>
      ${Number.isInteger(e.num) && html`<span class="cq-num">${e.num}</span>`}
      <span class="cq-nom">${nombreCorto(e.nombre, orden)}</span>
    </button>`;
  };
  return html`
    <div>
      ${cq.mesa !== "abajo" && mesa}
      <div class="cq-grid" style=${"grid-template-columns:repeat(" + cq.columnas + ",minmax(0,1fr));"}>
        ${filasVista(cq).map(f => Array.from({ length: cq.columnas }, (_, c) => celda(f, c)))}
      </div>
      ${cq.mesa === "abajo" && mesa}
    </div>`;
}

/* ---------- editor ---------- */
/**
 * Ventana «Editar croquis».
 * props: p, filas, movil, alertas (Set), alGuardar(croquis, ancla), alCerrar()
 */
export class EditorCroquis extends Component {
  constructor(props) {
    super(props);
    const ids = new Set(estudiantes(props.filas).map(f => f.id));
    const cq = props.p.croquis ? limpiarCroquis({ ...croquisNuevo(), ...props.p.croquis }, ids) : croquisNuevo();
    this.state = { cq, sel: null, cambios: false };   // sel = { x?: "f-c", id }
  }
  cambiar(cq, extra) { this.setState({ cq, cambios: true, sel: null, ...(extra || {}) }); }

  tamano(campo, n) {
    n = Math.max(1, Math.min(MAX_LADO, n));
    this.cambiar(limpiarCroquis({ ...this.state.cq, [campo]: n }));
  }
  /** Pone al estudiante `id` en el puesto x; si estaba ocupado, se intercambian. */
  mover(id, x) {
    if (!id) return;
    const cq = this.state.cq;
    const puestos = { ...cq.puestos };
    const origen = Object.keys(puestos).find(y => puestos[y] === id);
    if (origen === x) { this.setState({ sel: null }); return; }
    const ocupante = puestos[x];
    if (origen) { if (ocupante) puestos[origen] = ocupante; else delete puestos[origen]; }
    puestos[x] = id;
    this.cambiar({ ...cq, puestos, pasillos: (cq.pasillos || []).filter(y => y !== x) });
  }
  quitarDePuesto(id) {
    const puestos = { ...this.state.cq.puestos };
    Object.keys(puestos).forEach(y => { if (puestos[y] === id) delete puestos[y]; });
    this.cambiar({ ...this.state.cq, puestos });
  }
  tocar = (x, fila) => {
    const s = this.state;
    if (s.sel) {
      if (s.sel.x === x) { this.setState({ sel: null }); return; }
      this.mover(s.sel.id, x);
      return;
    }
    if (fila) { this.setState({ sel: { x, id: fila.id } }); return; }
    // Puesto vacío sin nadie elegido: pasa a pasillo (o vuelve a ser puesto).
    const cq = s.cq, pas = new Set(cq.pasillos || []);
    pas.has(x) ? pas.delete(x) : pas.add(x);
    this.cambiar({ ...cq, pasillos: [...pas] });
  };
  async llenarCon(tipo, e) {
    const ancla = lugar(e);
    const cq = this.state.cq;
    if (Object.keys(cq.puestos).length) {
      const ok = await confirmar({ titulo: "¿Volver a llenar el croquis?", mensaje: "Se reemplazan los puestos que ya asignaste.", aceptar: "Llenar" });
      if (!ok) return;
    }
    const orden = this.props.p.orden;
    const lista = estudiantes(this.props.filas);
    if (tipo === "alfabetico") lista.sort((a, b) => ordenApellido(a.nombre, orden).localeCompare(ordenApellido(b.nombre, orden), "es"));
    const lleno = llenar(cq, lista);
    const quedan = lista.length - Object.keys(lleno.puestos).length;
    this.cambiar(lleno);
    notificar((tipo === "alfabetico" ? "Llenado en orden alfabético" : "Llenado por número") + (quedan > 0 ? " · " + plural(quedan, "estudiante") + " sin puesto: agrega filas o columnas" : ""), ancla, quedan > 0 ? "info" : "ok");
  }
  async vaciar(e) {
    const ancla = lugar(e);
    const ok = await confirmar({ titulo: "¿Vaciar el croquis?", mensaje: "Todos los estudiantes quedan sin puesto y se quitan los pasillos. El tamaño y la mesa se mantienen.", aceptar: "Vaciar croquis", peligro: true });
    if (!ok) return;
    this.cambiar({ ...this.state.cq, puestos: {}, pasillos: [] });
    notificar("Croquis vaciado", ancla);
  }
  async cerrar() {
    if (this.state.cambios) {
      const ok = await confirmar({ titulo: "¿Salir sin guardar el croquis?", mensaje: "Se pierden los cambios que hiciste en el croquis.", aceptar: "Salir sin guardar", peligro: true });
      if (!ok) return;
    }
    this.props.alCerrar();
  }

  render({ p, filas, movil, alertas, alGuardar }, s) {
    const cq = s.cq;
    const libres = sinPuesto(cq, filas);
    const arrastrable = !movil;
    const selFila = s.sel && filas.find(f => f.id === s.sel.id);
    const paso = (campo, etiqueta) => html`
      <div>
        <div style=${LABEL}>${etiqueta}</div>
        <div style="display:flex;align-items:center;gap:5px;">
          <button class="cq-paso" onClick=${() => this.tamano(campo, cq[campo] - 1)} aria-label=${"Menos " + etiqueta.toLowerCase()}>−</button>
          <span style="min-width:26px;text-align:center;font-family:'IBM Plex Mono',monospace;font-weight:800;font-size:16px;color:${TINTA};">${cq[campo]}</span>
          <button class="cq-paso" onClick=${() => this.tamano(campo, cq[campo] + 1)} aria-label=${"Más " + etiqueta.toLowerCase()}>+</button>
        </div>
      </div>`;
    const chico = "padding:8px 12px;font-size:13px;";
    return html`
      <div onClick=${movil ? null : enFondo(() => this.cerrar())} style=${MODAL_FONDO}>
        <div role="dialog" aria-modal="true" aria-label="Croquis del salón" style=${VENTANA_GRANDE(movil, 860)}>
          <div style="display:flex;align-items:center;gap:10px;padding:${movil ? "12px 14px" : "18px 22px 10px"};border-bottom:1px solid ${BORDE};">
            <div style="flex:1;min-width:0;">
              <div style="font-family:'Fraunces',serif;font-size:19px;font-weight:600;color:${TINTA};">Croquis del salón</div>
              <div style="font-size:12px;color:${TINTA2};">${p.nombre}</div>
            </div>
            <button onClick=${() => this.cerrar()} style="${BTN_CANCELAR}padding:8px 14px;">Cerrar</button>
          </div>

          <div style="flex:1;overflow:auto;padding:${movil ? "12px" : "16px 22px"};">
            <div style="display:flex;gap:14px 18px;flex-wrap:wrap;align-items:flex-end;">
              ${paso("filas", "Filas")}
              ${paso("columnas", "Columnas")}
              <div>
                <div style=${LABEL}>Mesa del docente</div>
                <div class="pn-tabs" style="padding:3px;">
                  ${["arriba", "abajo"].map(m => html`<button key=${m} class=${cq.mesa === m ? "on" : ""} onClick=${() => this.cambiar({ ...cq, mesa: m })} style="padding:7px 12px;">${m === "arriba" ? "Arriba" : "Abajo"}</button>`)}
                </div>
              </div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin:14px 0 12px;">
              <button class="pn-btn" onClick=${(e) => this.llenarCon("alfabetico", e)} style="${BTN}${chico}">Llenar en orden alfabético</button>
              <button class="pn-btn" onClick=${(e) => this.llenarCon("numero", e)} style="${BTN}${chico}">Llenar por número</button>
              <button class="pn-btn" onClick=${(e) => this.vaciar(e)} style="${BTN}${chico}color:${ROJO};">Vaciar croquis</button>
            </div>

            <div role="status" style="min-height:20px;font-size:12.5px;color:${s.sel ? ACENTO : TINTA3};font-weight:${s.sel ? 700 : 500};margin-bottom:8px;">
              ${selFila ? "Elegiste a " + selFila.nombre + ": toca el puesto de destino (si está ocupado, se intercambian)" + (s.sel.x ? " o «Sin puesto» para quitarlo." : ".")
                : movil ? "Toca un estudiante y luego el puesto de destino · toca un puesto vacío para marcarlo como pasillo"
                : "Arrastra un nombre a otro puesto (si está ocupado, se intercambian) · toca un puesto vacío para marcarlo como pasillo"}
            </div>

            <${MapaCroquis} cq=${cq} filas=${filas} orden=${p.orden} modo="editar" alertas=${alertas} sel=${s.sel && s.sel.x}
              alTocar=${this.tocar} arrastrable=${arrastrable} alSoltar=${(id, x) => this.mover(id, x)}/>

            <div onClick=${() => { if (s.sel && s.sel.x) this.quitarDePuesto(s.sel.id); }}
              onDragOver=${arrastrable ? (e) => e.preventDefault() : null}
              onDrop=${arrastrable ? (e) => { e.preventDefault(); const id = e.dataTransfer.getData("text/plain"); if (id) this.quitarDePuesto(id); } : null}
              style="margin-top:16px;padding:12px;border-radius:12px;border:1.5px dashed ${s.sel && s.sel.x ? ACENTO_BG : BORDE};background:${FONDO};min-height:48px;">
              <div style="${LABEL}margin-bottom:8px;">Sin puesto · ${libres.length}</div>
              ${libres.length === 0
                ? html`<div style="font-size:12.5px;color:${TINTA3};">Todos tienen puesto.${arrastrable ? " Arrastra aquí a alguien para quitarle el puesto." : ""}</div>`
                : html`<div style="display:flex;flex-wrap:wrap;gap:6px;">
                    ${libres.map(f => html`
                      <button key=${f.id} class=${"cq-chip" + (s.sel && s.sel.id === f.id ? " sel" : "") + (alertas.has(f.id) ? " alerta" : "")}
                        draggable=${arrastrable ? "true" : undefined}
                        onDragStart=${arrastrable ? (e) => { e.dataTransfer.setData("text/plain", f.id); e.dataTransfer.effectAllowed = "move"; } : null}
                        onClick=${(e) => { e.stopPropagation(); this.setState({ sel: s.sel && s.sel.id === f.id ? null : { id: f.id } }); }} title=${f.nombre}>
                        ${Number.isInteger(f.num) && html`<span class="cq-num">${f.num}</span>`}${nombreCorto(f.nombre, p.orden)}
                      </button>`)}
                  </div>`}
            </div>
          </div>

          <div style="display:flex;gap:10px;padding:${movil ? "10px 12px calc(10px + env(safe-area-inset-bottom))" : "12px 22px 18px"};border-top:1px solid ${BORDE};">
            <button onClick=${() => this.cerrar()} style=${BTN_CANCELAR}>Cancelar</button>
            <button onClick=${(e) => alGuardar(cq, lugar(e))} style=${BTN_OK}>Guardar croquis</button>
          </div>
        </div>
      </div>`;
  }
}
