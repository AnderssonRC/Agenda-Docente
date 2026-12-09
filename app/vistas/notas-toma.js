// notas-toma.js — tomar asistencia rápido (ventana de la pestaña Asistencia).
//
// La toma empieza con la fecha y la hora actuales (se pueden cambiar). Tres formas:
//   · Croquis: todos empiezan como «asistió»; se tocan los puestos de quienes faltan.
//   · Por número: se escriben los números de quienes faltan («3 7 15» + Enter).
//   · QR: todos empiezan sin marcar y cada carnet leído marca «asistió»; al guardar,
//     los que no escanearon quedan como ausentes (después de confirmarlo).
// Se recuerda la última forma usada. En el celular ocupa toda la pantalla.
import { html, Component } from "../lib.js";
import { confirmar, lugar } from "../dialogo.js";
import { todayLocal } from "../ui.js";
import { plural } from "./cursos-comun.js";
import { MapaCroquis, sinPuesto, limpiarCroquis, croquisNuevo } from "./notas-croquis.js";
import { estudiantes, horaActual } from "./notas-asistencia.js";
import { CampoNumeros, LectorQR, buscarCarnet, razonSinQR, nombreCorto } from "./selector-estudiante.js";
import {
  TINTA, TINTA2, TINTA3, BORDE, FONDO, ACENTO, ROJO,
  LABEL, INPUT, MODAL_FONDO, BTN_CANCELAR, BTN_OK, ENLACE, VENTANA_GRANDE
} from "./notas-estilo.js";

const METODO = "pn-asist-metodo";
const leerMetodo = () => { try { return localStorage.getItem(METODO) || "croquis"; } catch { return "croquis"; } };
const recordarMetodo = (m) => { try { localStorage.setItem(METODO, m); } catch { /* sin almacenamiento */ } };
const vibrar = (patron) => { try { if (navigator.vibrate) navigator.vibrate(patron); } catch { /* no vibra */ } };

/**
 * props: p, filas, movil, alertas (Set de ids con muchas faltas),
 *        alGuardar({ fecha, hora, faltas:[idFila] }, ancla), alCerrar(), alCroquis()
 */
export class TomarAsistencia extends Component {
  constructor(props) {
    super(props);
    const razon = razonSinQR();
    let metodo = leerMetodo();
    if (metodo === "qr" && razon) metodo = "croquis";
    if (!["croquis", "numero", "qr"].includes(metodo)) metodo = "croquis";
    this.state = { metodo, razonQR: razon, fecha: todayLocal(), hora: horaActual(), faltan: new Set(), leidos: new Set(), ultimo: null };
  }

  elegirMetodo(metodo) {
    recordarMetodo(metodo);
    this.setState({ metodo, ultimo: null });
  }
  alternar = (id) => {
    this.setState(s => { const f = new Set(s.faltan); f.has(id) ? f.delete(id) : f.add(id); return { faltan: f }; });
  };
  marcarFalta = (id) => this.setState(s => ({ faltan: new Set(s.faltan).add(id) }));
  quitarFalta = (id) => this.setState(s => { const f = new Set(s.faltan); f.delete(id); return { faltan: f }; });

  alLeer = (texto) => {
    const r = buscarCarnet(texto, estudiantes(this.props.filas));
    if (r.fila) {
      const repetido = this.state.leidos.has(r.fila.id);
      vibrar(repetido ? 40 : 90);
      this.setState(s => ({ leidos: new Set(s.leidos).add(r.fila.id), ultimo: { ok: true, nombre: r.fila.nombre, num: r.fila.num, repetido } }));
    } else {
      vibrar([40, 60, 40]);
      this.setState({ ultimo: { ok: false, error: r.error, leido: r.leido } });
    }
  };

  async cerrar() {
    if (this.state.faltan.size || this.state.leidos.size) {
      const ok = await confirmar({ titulo: "¿Salir sin guardar la asistencia?", mensaje: "Se pierde lo que marcaste en esta toma.", aceptar: "Salir sin guardar", peligro: true });
      if (!ok) return;
    }
    this.props.alCerrar();
  }
  guardar = async (e) => {
    const ancla = lugar(e);
    const s = this.state;
    if (!s.fecha || !s.hora) return;
    const lista = estudiantes(this.props.filas);
    let faltas;
    if (s.metodo === "qr") {
      const no = lista.filter(f => !s.leidos.has(f.id));
      if (no.length === lista.length) {
        const ok = await confirmar({ titulo: "Nadie ha escaneado su carnet", mensaje: "Si guardas ahora, todos quedan como ausentes. ¿Guardar así?", aceptar: "Guardar así", peligro: true });
        if (!ok) return;
      } else if (no.length) {
        const ok = await confirmar({
          titulo: "¿Marcar " + plural(no.length, "estudiante") + " como " + (no.length === 1 ? "ausente" : "ausentes") + "?",
          mensaje: "No " + (no.length === 1 ? "escaneó" : "escanearon") + " el carnet: " + no.map(f => f.nombre).join(", ") + ".",
          aceptar: "Guardar asistencia"
        });
        if (!ok) return;
      }
      faltas = no.map(f => f.id);
    } else {
      faltas = lista.filter(f => s.faltan.has(f.id)).map(f => f.id);
    }
    this.props.alGuardar({ fecha: s.fecha, hora: s.hora, faltas }, ancla);
  };

  render({ p, filas, movil, alertas, alCroquis }, s) {
    const lista = estudiantes(filas);
    const total = lista.length;
    const qr = s.metodo === "qr";
    const presentes = qr ? lista.filter(f => s.leidos.has(f.id)).length : total - lista.filter(f => s.faltan.has(f.id)).length;
    const tab = (id, texto) => html`<button role="tab" aria-selected=${s.metodo === id} class=${s.metodo === id ? "on" : ""} onClick=${() => this.elegirMetodo(id)} style="padding:12px 8px;font-size:14.5px;">${texto}</button>`;

    return html`
      <div style=${MODAL_FONDO}>
        <div role="dialog" aria-modal="true" aria-label="Tomar asistencia" style=${VENTANA_GRANDE(movil, 820)}>
          <div style="display:flex;align-items:center;gap:10px;padding:${movil ? "10px 12px" : "16px 22px 10px"};border-bottom:1px solid ${BORDE};flex-wrap:wrap;">
            <div style="flex:1;min-width:140px;">
              <div style="font-family:'Fraunces',serif;font-size:19px;font-weight:600;color:${TINTA};">Tomar asistencia</div>
              <div style="font-size:12px;color:${TINTA2};overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${p.nombre}</div>
            </div>
            <input type="date" value=${s.fecha} onInput=${(e) => this.setState({ fecha: e.target.value })} aria-label="Fecha" style="${INPUT}width:auto;padding:7px 8px;font-size:13px;"/>
            <input type="time" value=${s.hora} onInput=${(e) => this.setState({ hora: e.target.value })} aria-label="Hora" style="${INPUT}width:auto;padding:7px 8px;font-size:13px;"/>
          </div>

          <div style="padding:${movil ? "10px 12px 0" : "12px 22px 0"};">
            <div class="pn-tabs" role="tablist">
              ${tab("croquis", "Croquis")}
              ${tab("numero", "Por número")}
              ${!s.razonQR && tab("qr", "QR")}
            </div>
            ${s.razonQR && html`<div style="font-size:11.5px;color:${TINTA3};margin-top:5px;">QR no disponible: ${s.razonQR}</div>`}
            <div role="status" aria-live="polite" style="display:flex;align-items:baseline;justify-content:center;gap:8px;margin:10px 0 2px;font-size:16px;font-weight:800;color:${TINTA};">
              <span style="color:oklch(45% 0.12 150);">${presentes} ${presentes === 1 ? "presente" : "presentes"}</span>
              <span style="color:${TINTA3};">·</span>
              <span style="color:${total - presentes ? ROJO : TINTA3};">${total - presentes} ${qr ? "sin escanear" : total - presentes === 1 ? "falta" : "faltan"}</span>
            </div>
          </div>

          <div style="flex:1;overflow:auto;padding:${movil ? "8px 12px" : "10px 22px"};">
            ${s.metodo === "croquis" ? this.renderCroquis(p, filas, lista, alertas, alCroquis)
            : s.metodo === "numero" ? html`
              <div style="font-size:13px;color:${TINTA2};margin-bottom:8px;">Todos empiezan como presentes. Escribe solo los números de quienes <b>faltan</b>.</div>
              <${CampoNumeros} filas=${lista} marcados=${lista.filter(f => s.faltan.has(f.id)).map(f => f.id)} orden=${p.orden} titulo="Faltan"
                alMarcar=${this.marcarFalta} alQuitar=${this.quitarFalta}/>`
            : this.renderQR(lista)}
          </div>

          <div style="display:flex;gap:10px;padding:${movil ? "10px 12px calc(10px + env(safe-area-inset-bottom))" : "12px 22px 18px"};border-top:1px solid ${BORDE};">
            <button onClick=${() => this.cerrar()} style=${BTN_CANCELAR}>Cancelar</button>
            <button onClick=${this.guardar} disabled=${!s.fecha || !s.hora} style=${BTN_OK}>Guardar asistencia</button>
          </div>
        </div>
      </div>`;
  }

  renderCroquis(p, filas, lista, alertas, alCroquis) {
    const s = this.state;
    const chips = (gente) => html`
      <div style="display:flex;flex-wrap:wrap;gap:6px;">
        ${gente.map(f => html`
          <button key=${f.id} class=${"cq-chip" + (s.faltan.has(f.id) ? " falta" : "") + (alertas.has(f.id) ? " alerta" : "")} onClick=${() => this.alternar(f.id)}
            aria-pressed=${String(s.faltan.has(f.id))} title=${f.nombre} style="padding:9px 12px;font-size:14px;">
            ${Number.isInteger(f.num) && html`<span class="cq-num">${f.num}</span>`}${nombreCorto(f.nombre, p.orden)}
          </button>`)}
      </div>`;
    if (!p.croquis) {
      return html`
        <div style="padding:10px 12px;border-radius:10px;background:${FONDO};font-size:12.5px;color:${TINTA2};margin-bottom:10px;line-height:1.45;">
          Aún no hay croquis del salón. Toca a quienes faltan en la lista, o <button onClick=${alCroquis} style=${ENLACE}>crea el croquis</button> (toma menos de un minuto).
        </div>
        ${chips(lista)}`;
    }
    const cq = limpiarCroquis({ ...croquisNuevo(), ...p.croquis }, new Set(lista.map(f => f.id)));
    const libres = sinPuesto(cq, filas);
    return html`
      <div style="font-size:12.5px;color:${TINTA2};margin-bottom:8px;text-align:center;">Toca a quienes <b>faltan</b> (quedan tachados en rojo). Toca otra vez para corregir.</div>
      <${MapaCroquis} cq=${cq} filas=${lista} orden=${p.orden} modo="asistencia" alertas=${alertas} faltan=${s.faltan}
        alTocar=${(x, f) => f && this.alternar(f.id)}/>
      ${libres.length > 0 && html`
        <div style="margin-top:14px;padding:10px;border-radius:10px;background:${FONDO};">
          <div style="${LABEL}margin-bottom:6px;">Sin puesto · ${libres.length}</div>
          ${chips(libres)}
        </div>`}`;
  }

  renderQR(lista) {
    const s = this.state;
    const u = s.ultimo;
    return html`
      <div style="font-size:12.5px;color:${TINTA2};margin-bottom:8px;text-align:center;">Cada estudiante muestra su carnet a la cámara al entrar. Los que no escaneen quedan como ausentes al guardar.</div>
      <div style="max-width:520px;margin:0 auto;">
        <${LectorQR} alLeer=${this.alLeer}/>
        <div role="status" aria-live="assertive" style="margin-top:10px;min-height:66px;padding:10px 14px;border-radius:12px;text-align:center;box-sizing:border-box;
          background:${!u ? FONDO : u.ok ? "oklch(95% 0.05 150)" : "oklch(95.5% 0.04 25)"};border:1.5px solid ${!u ? BORDE : u.ok ? "oklch(75% 0.1 150)" : "oklch(78% 0.1 25)"};">
          ${!u ? html`<span style="font-size:13px;color:${TINTA3};line-height:44px;">Esperando un carnet…</span>`
          : u.ok ? html`
            <div style="font-family:'Fraunces',serif;font-size:clamp(20px,5vw,28px);font-weight:600;color:oklch(32% 0.09 150);line-height:1.2;">${u.nombre}</div>
            <div style="font-size:12.5px;font-weight:700;color:oklch(42% 0.1 150);">${Number.isInteger(u.num) ? "N.º " + u.num + " · " : ""}${u.repetido ? "ya estaba marcado" : "asistió ✓"}</div>`
          : html`
            <div style="font-size:15px;font-weight:800;color:${ROJO};">${u.error}</div>
            ${u.leido && html`<div style="font-size:13px;color:${TINTA2};margin-top:2px;">Leído: «${u.leido}»</div>`}`}
        </div>
        ${s.leidos.size > 0 && html`
          <div style="margin-top:10px;font-size:12px;color:${TINTA2};line-height:1.6;">
            <b style="color:${ACENTO};">Escanearon (${s.leidos.size}):</b> ${lista.filter(f => s.leidos.has(f.id)).map(f => nombreCorto(f.nombre, this.props.p.orden)).join(" · ")}
          </div>`}
      </div>`;
  }
}
