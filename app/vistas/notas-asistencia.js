// notas-asistencia.js — pestaña «Asistencia» dentro de cada planilla de notas.
//
// La asistencia es una subplanilla de la planilla: no añade columnas a la tabla
// de notas. Varias planillas del MISMO CURSO (p. ej. tres materias de 8°A)
// pueden compartir una sola asistencia: todas leen y escriben la misma clave.
//
// Datos (usuarios/{uid}/datos/...):
//   notas_asist_<grupo>: [{ id, fecha:"2026-12-08", hora:"07:15", faltas:[clave…], lista:[clave…] }]
//     grupo = planilla.asistencia (si está compartida) o el id de la planilla.
//     clave = el nombre del estudiante normalizado (claveNombre): es lo que une al
//             mismo estudiante en las distintas planillas del curso.
//     lista = quiénes estaban en la planilla al tomarla; quien no está en `faltas`
//             asistió, y quien no estaba en `lista` no cuenta en esa toma («—»).
//   En cada fila de la planilla: num (número fijo; nunca cambia ni se reutiliza).
//   En la planilla: ultimoNum (el número más alto entregado) y asistencia (grupo).
//
// Morado: desde FALTAS_ALERTA faltas en el curso, el estudiante se marca en morado
// (aquí, en el croquis y con un indicador junto al nombre en la tabla de notas).
import { html, Component } from "../lib.js";
import { css, enFondo } from "../ui.js";
import { lugar } from "../dialogo.js";
import { plural } from "./cursos-comun.js";
import { claveNombre, nombreCorto, ordenApellido } from "./selector-estudiante.js";
import {
  TINTA, TINTA2, TINTA3, BORDE, LINEA, PAPEL, FONDO, ACENTO, ACENTO_BG, CABEZA, ROJO, MORADO,
  LABEL, INPUT, BTN, MODAL_FONDO, MODAL_CAJA, BTN_CANCELAR, BTN_OK, ENLACE, esc
} from "./notas-estilo.js";

/** Desde cuántas faltas un estudiante se marca en morado. */
export const FALTAS_ALERTA = 4;
export const KA = (grupo) => "notas_asist_" + grupo;
/** Grupo de asistencia de una planilla (compartido por las planillas del mismo curso). */
export const grupoDe = (p) => p ? (p.asistencia || p.id) : null;
export const conNombre = (filas) => filas.filter(f => f.nombre && f.nombre.trim());
const porNum = (a, b) => (Number.isInteger(a.num) ? a.num : 1e9) - (Number.isInteger(b.num) ? b.num : 1e9);
/** Estudiantes (filas con nombre) ordenados por número. */
export const estudiantes = (filas) => conNombre(filas).sort(porNum);

/* ---------- números fijos ---------- */
/**
 * Da número a quien no lo tiene. La primera vez (nadie tiene número) se numera
 * en orden alfabético por apellido desde 1; después, cada estudiante nuevo recibe
 * el siguiente al más alto entregado (los de estudiantes eliminados no se reutilizan).
 * Devuelve { filas, ultimo } o null si no hay nada que numerar.
 */
export function asignarNumeros(filas, orden, ultimoGuardado) {
  const faltan = conNombre(filas).filter(f => !Number.isInteger(f.num));
  if (!faltan.length) return null;
  const yaHay = filas.some(f => Number.isInteger(f.num));
  let ultimo = Math.max(ultimoGuardado || 0, 0, ...filas.map(f => Number.isInteger(f.num) ? f.num : 0));
  const enOrden = yaHay ? faltan
    : faltan.slice().sort((a, b) => ordenApellido(a.nombre, orden).localeCompare(ordenApellido(b.nombre, orden), "es"));
  const nuevos = new Map();
  enOrden.forEach(f => nuevos.set(f.id, ++ultimo));
  return { filas: filas.map(f => nuevos.has(f.id) ? { ...f, num: nuevos.get(f.id) } : f), ultimo };
}

/* ---------- tomas ---------- */
const cache = new WeakMap();
function conjuntos(t) {
  let s = cache.get(t);
  if (!s) { s = { lista: Array.isArray(t.lista) ? new Set(t.lista) : null, faltas: new Set(t.faltas || []) }; cache.set(t, s); }
  return s;
}
/** true = asistió · false = no asistió · null = no estaba en la planilla en esa toma («—»). */
export function marca(t, clave) {
  if (!clave) return null;
  const s = conjuntos(t);
  if (s.lista && !s.lista.has(clave)) return null;
  return !s.faltas.has(clave);
}
export function contarFaltas(tomas, clave) {
  let n = 0;
  for (const t of tomas) if (marca(t, clave) === false) n++;
  return n;
}
/** Map idFila → faltas. */
export function faltasPorFila(filas, tomas) {
  const m = new Map();
  conNombre(filas).forEach(f => m.set(f.id, contarFaltas(tomas, claveNombre(f.nombre))));
  return m;
}
export const enAlerta = (n) => n >= FALTAS_ALERTA;
export const ordenTomas = (tomas) => tomas.slice().sort((a, b) => (a.fecha + " " + a.hora).localeCompare(b.fecha + " " + b.hora));

/** "2026-12-08", "07:15" → "08/12 · 7:15" */
export function etiquetaToma(t) {
  const [, m, d] = String(t.fecha || "").split("-");
  const [h, mi] = String(t.hora || "").split(":");
  return (d && m ? d + "/" + m : t.fecha || "") + (h ? " · " + parseInt(h, 10) + ":" + (mi || "00") : "");
}
export function horaActual() {
  const d = new Date();
  return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
}

/** Cambia la clave de un estudiante en todas las tomas (cuando se corrige su nombre). null si no cambia nada. */
export function renombrarEnTomas(tomas, vieja, nueva) {
  if (!vieja || !nueva || vieja === nueva) return null;
  let cambio = false;
  const cambiar = (l) => [...new Set(l.map(x => x === vieja ? nueva : x))];
  const out = tomas.map(t => {
    if (!(t.faltas || []).includes(vieja) && !(t.lista || []).includes(vieja)) return t;
    cambio = true;
    return { ...t, faltas: cambiar(t.faltas || []), ...(Array.isArray(t.lista) ? { lista: cambiar(t.lista) } : {}) };
  });
  return cambio ? out : null;
}

/** Junta las tomas de varias planillas; las de la misma fecha y hora quedan en una sola. */
export function mezclarTomas(...listas) {
  const porMomento = new Map();
  listas.flat().forEach(t => {
    const k = t.fecha + " " + t.hora;
    const y = porMomento.get(k);
    if (!y) { porMomento.set(k, { ...t, faltas: [...(t.faltas || [])], ...(t.lista ? { lista: [...t.lista] } : {}) }); return; }
    y.faltas = [...new Set([...y.faltas, ...(t.faltas || [])])];
    if (y.lista && t.lista) y.lista = [...new Set([...y.lista, ...t.lista])];
    else delete y.lista;
  });
  return ordenTomas([...porMomento.values()]);
}

/* ---------- impresión y Excel ---------- */
/** La asistencia como tabla: encabezado y filas con ✓ ✗ — y el total de faltas. */
export function tablaAsistencia(filas, tomas) {
  const ts = ordenTomas(tomas);
  const cab = ["N.º", "Nombre", ...ts.map(etiquetaToma), "Faltas"];
  const cuerpo = estudiantes(filas).map(f => {
    const clave = claveNombre(f.nombre);
    const marcas = ts.map(t => { const m = marca(t, clave); return m === null ? "—" : m ? "✓" : "✗"; });
    const total = marcas.filter(x => x === "✗").length;
    return { num: Number.isInteger(f.num) ? f.num : "", nombre: f.nombre, marcas, total, alerta: enAlerta(total) };
  });
  return { cab, cuerpo, tomas: ts };
}
/** Hoja «Asistencia» para el .xlsx (ver excel.js). */
export function hojaAsistencia(filas, tomas) {
  const t = tablaAsistencia(filas, tomas);
  return {
    hoja: "Asistencia",
    filas: [t.cab, ...t.cuerpo.map(r => {
      // En morado: la fila con tinte suave y el total en morado intenso.
      const c = (v) => ({ v, color: r.alerta ? "moradoSuave" : "centro" });
      return [c(r.num), r.alerta ? { v: r.nombre, color: "moradoNombre" } : r.nombre, ...r.marcas.map(c), { v: r.total, color: r.alerta ? "morado" : "centro" }];
    })],
    encabezado: 1,
    anchos: [6, 34, ...t.tomas.map(() => 9), 8],
    congelar: { columnas: 2, filas: 1 }
  };
}
/** Capa de impresión de la asistencia (horizontal), con las filas en morado. */
export function htmlAsistencia(p, filas, tomas, fecha) {
  const t = tablaAsistencia(filas, tomas);
  const alerta = t.cuerpo.filter(r => r.alerta).length;
  const cuerpo = t.cuerpo.map(r => "<tr" + (r.alerta ? ' style="background:' + MORADO.imp + '"' : "") + "><td>" + esc(r.num) + '</td><td class="nom">' + esc(r.nombre) + "</td>" +
    r.marcas.map(m => '<td style="color:' + (m === "✗" ? "#b3261e" : m === "✓" ? "#2e7d4f" : "#999") + ';font-weight:700;">' + m + "</td>").join("") +
    '<td class="fin"' + (r.alerta ? ' style="color:' + MORADO.impFuerte + ';font-size:11.5px;"' : "") + ">" + r.total + "</td></tr>").join("");
  return "<h1>" + esc(p.nombre) + ' · Asistencia</h1><div class="pn-imp-sub">' + esc(fecha) + " · " + esc(plural(t.cuerpo.length, "estudiante")) + " · " + esc(plural(t.tomas.length, "toma")) +
    " · ✓ asistió · ✗ no asistió · — no estaba en la lista" + (alerta ? ' · <b style="color:' + MORADO.impFuerte + '">en morado: ' + FALTAS_ALERTA + " faltas o más (" + alerta + ")</b>" : "") + "</div>" +
    "<table><thead><tr>" + t.cab.map(c => "<th>" + esc(c) + "</th>").join("") + "</tr></thead><tbody>" + cuerpo + "</tbody></table>";
}

/* ---------- vista ---------- */
css("v-notas-asist", `
  .pa-wrap{overflow:auto;max-height:calc(100vh - 300px);min-height:240px;background:${PAPEL};border:1px solid ${BORDE};border-radius:12px;}
  .pa-tabla{border-collapse:separate;border-spacing:0;font-size:13.5px;color:${TINTA};}
  .pa-tabla th,.pa-tabla td{border-right:1px solid ${LINEA};border-bottom:1px solid ${LINEA};padding:0;background:${PAPEL};text-align:center;}
  .pa-tabla thead th{position:sticky;top:0;background:${CABEZA};z-index:3;font-size:11.5px;font-weight:800;color:${TINTA2};border-bottom:1.5px solid ${BORDE};height:46px;}
  .pa-tabla .pa-fijo{position:sticky;z-index:2;}
  .pa-tabla thead th.pa-fijo{z-index:5;}
  .pa-num{left:0;width:46px;min-width:46px;max-width:46px;font-family:'IBM Plex Mono',monospace;font-size:12px;color:${TINTA3};}
  .pa-nom{left:46px;width:230px;min-width:230px;max-width:230px;text-align:left!important;box-shadow:2px 0 0 ${BORDE};}
  .pa-nom div{padding:0 10px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
  .pa-tot{right:0;width:64px;min-width:64px;box-shadow:-2px 0 0 ${BORDE};font-family:'IBM Plex Mono',monospace;font-weight:800;font-size:14px;}
  .pa-tabla thead th.pa-tot{background:oklch(90% 0.04 160);color:${TINTA};text-transform:uppercase;letter-spacing:.04em;}
  .pa-cab{border:none;background:transparent;font:inherit;color:inherit;cursor:pointer;padding:4px 3px;border-radius:6px;width:62px;line-height:1.25;}
  .pa-cab:hover{background:oklch(88% 0.04 160);color:${TINTA};}
  .pa-m{width:100%;height:36px;border:none;background:transparent;cursor:pointer;font-size:16px;font-weight:800;font-family:inherit;display:block;}
  .pa-m.si{color:oklch(50% 0.12 150);}
  .pa-m.no{color:${ROJO};background:oklch(96% 0.03 25);}
  .pa-m:hover{outline:2px solid ${ACENTO_BG};outline-offset:-2px;}
  .pa-m.na{color:oklch(78% 0.01 160);cursor:default;font-weight:500;}
  .pa-m.na:hover{outline:none;}
  .pa-tabla tbody tr:hover td{background:oklch(97.5% 0.015 160);}
  .pa-tabla tbody tr.pa-alerta td{background:${MORADO.suave};}
  .pa-tabla tbody tr.pa-alerta:hover td{background:${MORADO.hover};}
  .pa-tabla tbody tr.pa-alerta td.pa-tot{background:${MORADO.bg};color:${MORADO.tinta};}
  .pa-tabla tbody tr.pa-alerta td.pa-nom div{color:${MORADO.tinta};}
  .pa-movil .pa-nom{left:40px;width:118px;min-width:118px;max-width:118px;}
  .pa-movil .pa-num{width:40px;min-width:40px;max-width:40px;}
  .pa-movil .pa-tot{width:52px;min-width:52px;}
  .pa-movil .pa-m{height:42px;}
  .pa-punto{position:absolute;top:-3px;right:-3px;width:10px;height:10px;border-radius:50%;background:oklch(62% 0.2 30);border:2px solid ${PAPEL};}
`);

/**
 * Pestaña Asistencia.
 * props: p, filas, tomas, movil, faltas (Map idFila → n), compartidaCon ([nombres]), sinPuesto (n),
 *        alTomar(e), alAlternar(idToma, clave), alEditarToma(id, {fecha,hora}, ancla), alEliminarToma(id, ancla),
 *        alImprimir(ancla), alImprimirCroquis(ancla), alExcel(ancla), alCroquis(), alCompartir()
 */
export class VistaAsistencia extends Component {
  state = { editando: null };   // { id, fecha, hora }

  componentDidMount() { this.alFinal(); }
  componentDidUpdate(prev) { if (prev.tomas.length !== this.props.tomas.length) this.alFinal(); }
  /** Las tomas más recientes quedan a la vista (a la derecha). */
  alFinal() { requestAnimationFrame(() => { if (this.wrap) this.wrap.scrollLeft = this.wrap.scrollWidth; }); }

  guardarEdicion = (e) => {
    const ed = this.state.editando;
    if (!ed.fecha || !ed.hora) return;
    this.props.alEditarToma(ed.id, { fecha: ed.fecha, hora: ed.hora }, lugar(e));
    this.setState({ editando: null });
  };
  eliminar = (e) => {
    const ancla = lugar(e);
    const id = this.state.editando.id;
    this.setState({ editando: null });
    this.props.alEliminarToma(id, ancla);
  };

  render(props, s) {
    const { p, filas, movil, faltas } = props;
    const tomas = ordenTomas(props.tomas);
    const lista = estudiantes(filas);
    const alerta = lista.filter(f => enAlerta(faltas.get(f.id) || 0)).length;
    const claves = new Map();
    lista.forEach(f => { const k = claveNombre(f.nombre); claves.set(k, [...(claves.get(k) || []), f.nombre]); });
    const repetidos = [...claves.values()].filter(v => v.length > 1).map(v => v[0]);
    const peq = "font-size:12.5px;";

    return html`
      <div class=${movil ? "pa-movil" : ""}>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px;">
          <button onClick=${props.alTomar} disabled=${!lista.length} style="${BTN}background:${ACENTO_BG};border-color:${ACENTO_BG};color:oklch(15% 0.03 160);font-size:14.5px;padding:11px 18px;${lista.length ? "" : "opacity:.5;cursor:default;"}">✓ Tomar asistencia</button>
          <button class="pn-btn" onClick=${props.alCroquis} style="${BTN}position:relative;" title="Mapa del salón: dónde se sienta cada estudiante">
            ${p.croquis ? "Editar croquis" : "Crear croquis"}
            ${props.sinPuesto > 0 && p.croquis && html`<span class="pa-punto" title=${plural(props.sinPuesto, "estudiante") + " sin puesto"}></span>`}
          </button>
          <span style="flex:1;"></span>
          <button class="pn-btn" onClick=${(e) => props.alImprimir(lugar(e))} style=${BTN} title="Imprimir la tabla de asistencia (horizontal)">Imprimir${movil ? "" : " asistencia"}</button>
          ${p.croquis && html`<button class="pn-btn" onClick=${(e) => props.alImprimirCroquis(lugar(e))} style=${BTN} title="Imprimir el mapa del salón con los nombres">Imprimir croquis</button>`}
          <button class="pn-btn" onClick=${(e) => props.alExcel(lugar(e))} style=${BTN} title="Excel de la planilla con la hoja «Asistencia»">Excel</button>
        </div>

        <div style="display:flex;align-items:center;gap:6px 10px;flex-wrap:wrap;margin-bottom:10px;${peq}color:${TINTA2};">
          <span>${plural(tomas.length, "toma")} · ${plural(lista.length, "estudiante")}</span>
          <span style="display:inline-flex;align-items:center;gap:6px;padding:3px 10px;border-radius:999px;background:${MORADO.bg};color:${MORADO.tinta};font-weight:700;">
            ${FALTAS_ALERTA} faltas o más<span style="font-family:'IBM Plex Mono',monospace;opacity:.85;">${alerta}</span>
          </span>
          <span style="flex:1;"></span>
          <span>${props.compartidaCon.length
            ? html`Asistencia del curso, compartida con <b style="color:${TINTA};">${props.compartidaCon.map(n => "«" + n + "»").join(", ")}</b>`
            : "Asistencia solo de esta planilla"}</span>
          <button onClick=${props.alCompartir} style=${ENLACE}>${props.compartidaCon.length ? "Cambiar" : "Compartir con otras planillas del curso"}</button>
        </div>

        ${repetidos.length > 0 && html`
          <div role="note" style="margin-bottom:10px;padding:8px 12px;border-radius:9px;background:oklch(96% 0.04 85);color:oklch(42% 0.09 70);${peq}font-weight:600;">
            Hay nombres repetidos (${repetidos.join(", ")}): su asistencia se lleva junta. Escríbelos distintos (por ejemplo con el segundo apellido) para separarla.
          </div>`}

        ${!lista.length ? html`
          <div style="padding:40px 20px;text-align:center;font-family:'Fraunces',serif;font-style:italic;font-size:15px;color:${TINTA2};border:1.5px dashed ${BORDE};border-radius:12px;">Escribe los nombres de los estudiantes en la pestaña Notas para tomar asistencia.</div>`
        : html`
          <div class="pa-wrap" ref=${(el) => { this.wrap = el; }}>
            <table class="pa-tabla">
              <thead>
                <tr>
                  <th class="pa-fijo pa-num">N.º</th>
                  <th class="pa-fijo pa-nom"><div style="font-weight:800;text-transform:uppercase;letter-spacing:.06em;">Nombre</div></th>
                  ${tomas.map(t => html`
                    <th key=${t.id}><button class="pa-cab" title="Cambiar fecha y hora, o eliminar esta toma" onClick=${() => this.setState({ editando: { id: t.id, fecha: t.fecha, hora: t.hora } })}>${etiquetaToma(t)}</button></th>`)}
                  ${tomas.length === 0 && html`<th style="min-width:200px;font-weight:600;text-transform:none;color:${TINTA3};padding:0 12px;">Aún no hay tomas · toca «Tomar asistencia»</th>`}
                  <th class="pa-fijo pa-tot">Faltas</th>
                </tr>
              </thead>
              <tbody>
                ${lista.map(f => {
                  const clave = claveNombre(f.nombre);
                  const n = faltas.get(f.id) || 0;
                  return html`
                    <tr key=${f.id} class=${enAlerta(n) ? "pa-alerta" : ""}>
                      <td class="pa-fijo pa-num">${Number.isInteger(f.num) ? f.num : "·"}</td>
                      <td class="pa-fijo pa-nom"><div title=${f.nombre}>${movil ? nombreCorto(f.nombre, p.orden) : f.nombre}</div></td>
                      ${tomas.map(t => {
                        const m = marca(t, clave);
                        return html`<td key=${t.id}>${m === null
                          ? html`<span class="pa-m na" title="No estaba en la planilla cuando se tomó" style="line-height:${movil ? 42 : 36}px;">—</span>`
                          : html`<button class=${"pa-m " + (m ? "si" : "no")} onClick=${() => props.alAlternar(t.id, clave)}
                              aria-label=${f.nombre + " · " + etiquetaToma(t) + ": " + (m ? "asistió (toca para marcar que no)" : "no asistió (toca para marcar que sí)")}>${m ? "✓" : "✗"}</button>`}</td>`;
                      })}
                      ${tomas.length === 0 && html`<td></td>`}
                      <td class="pa-fijo pa-tot" style=${enAlerta(n) ? "" : "color:" + (n ? TINTA : TINTA3) + ";"}>${n}</td>
                    </tr>`;
                })}
              </tbody>
            </table>
          </div>
          <div style="font-size:12px;color:${TINTA3};margin-top:8px;">Toca ✓ o ✗ para corregir · toca la fecha de una toma para cambiarla o eliminarla · en morado: ${FALTAS_ALERTA} faltas o más</div>`}

        ${s.editando && this.renderEdicion()}
      </div>`;
  }

  renderEdicion() {
    const ed = this.state.editando;
    const cerrar = () => this.setState({ editando: null });
    return html`
      <div onClick=${enFondo(cerrar)} style=${MODAL_FONDO}>
        <div role="dialog" aria-modal="true" aria-label="Toma de asistencia" style="${MODAL_CAJA}max-width:400px;">
          <div style="font-family:'Fraunces',serif;font-size:19px;font-weight:600;color:${TINTA};">Toma de asistencia</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:16px;">
            <div><label style=${LABEL}>Fecha</label><input type="date" value=${ed.fecha} onInput=${(e) => this.setState({ editando: { ...ed, fecha: e.target.value } })} style=${INPUT}/></div>
            <div><label style=${LABEL}>Hora</label><input type="time" value=${ed.hora} onInput=${(e) => this.setState({ editando: { ...ed, hora: e.target.value } })} style=${INPUT}/></div>
          </div>
          <div style="display:flex;gap:10px;margin-top:20px;flex-wrap:wrap;">
            <button onClick=${this.eliminar} style="${BTN_CANCELAR}color:${ROJO};border-color:oklch(85% 0.06 25);">Eliminar toma</button>
            <button onClick=${this.guardarEdicion} disabled=${!ed.fecha || !ed.hora} style=${BTN_OK}>Guardar</button>
          </div>
        </div>
      </div>`;
  }
}

/**
 * Ventana para compartir la asistencia con otras planillas del mismo curso.
 * props: p, planillas, alGuardar(idsElegidos, ancla), alCerrar()
 */
export class VentanaCompartir extends Component {
  constructor(props) {
    super(props);
    const g = grupoDe(props.p);
    this.state = { elegidas: new Set(props.planillas.filter(x => x.id !== props.p.id && grupoDe(x) === g).map(x => x.id)) };
  }
  alternar(id) {
    this.setState(s => { const e = new Set(s.elegidas); e.has(id) ? e.delete(id) : e.add(id); return { elegidas: e }; });
  }
  render({ p, planillas, alGuardar, alCerrar }, s) {
    const otras = planillas.filter(x => x.id !== p.id);
    const g = grupoDe(p);
    return html`
      <div onClick=${enFondo(alCerrar)} style=${MODAL_FONDO}>
        <div role="dialog" aria-modal="true" aria-label="Asistencia del curso" style="${MODAL_CAJA}max-width:480px;">
          <div style="font-family:'Fraunces',serif;font-size:19px;font-weight:600;color:${TINTA};">Asistencia del curso</div>
          <div style="font-size:13px;color:${TINTA2};margin-top:4px;line-height:1.5;">
            Si tienes varias planillas del mismo curso (por ejemplo, tres materias de 8°A), pueden compartir una sola asistencia:
            la tomas en cualquiera de ellas y todas ven las mismas faltas. Los estudiantes se reconocen por su nombre completo.
          </div>
          ${otras.length === 0 ? html`
            <div style="margin-top:16px;padding:14px;border-radius:10px;background:${FONDO};font-size:13px;color:${TINTA2};">No tienes otras planillas. Crea la planilla de otra materia del curso y vuelve aquí.</div>`
          : html`
            <div style="${LABEL}margin-top:16px;">Compartir con</div>
            <div style="display:flex;flex-direction:column;gap:6px;">
              ${otras.map(x => {
                const otroGrupo = x.asistencia && grupoDe(x) !== g;
                return html`
                  <label key=${x.id} style="display:flex;gap:10px;align-items:center;padding:10px 12px;border-radius:10px;border:1.5px solid ${s.elegidas.has(x.id) ? ACENTO_BG : BORDE};cursor:pointer;background:${PAPEL};">
                    <input type="checkbox" checked=${s.elegidas.has(x.id)} onChange=${() => this.alternar(x.id)} style="width:18px;height:18px;accent-color:${ACENTO_BG};"/>
                    <span style="flex:1;min-width:0;">
                      <span style="display:block;font-weight:700;color:${TINTA};font-size:14px;">${x.nombre}</span>
                      ${otroGrupo && html`<span style="display:block;font-size:11.5px;color:${TINTA3};">Ya comparte asistencia con otras planillas; se pasará a esta</span>`}
                    </span>
                  </label>`;
              })}
            </div>
            <div style="font-size:12px;color:${TINTA3};margin-top:10px;line-height:1.45;">
              Al unir, las tomas que ya tenga cada planilla se juntan (las de la misma fecha y hora quedan en una). Al quitar una, se queda con una copia de las tomas hasta hoy.
              El croquis y los números siguen siendo de cada planilla.
            </div>`}
          <div style="display:flex;gap:10px;margin-top:20px;">
            <button onClick=${alCerrar} style=${BTN_CANCELAR}>Cancelar</button>
            ${otras.length > 0 && html`<button onClick=${(e) => alGuardar([...s.elegidas], lugar(e))} style=${BTN_OK}>Guardar</button>`}
          </div>
        </div>
      </div>`;
  }
}
