// seguimiento.js — Seguimiento de Estudiantes (situaciones, semáforo y tablas).
// Datos: usuarios/{uid}/datos/...
//   seguimiento_cursos:        { id, nombre, descripcion, color }
//   seguimiento_estudiantes:   { id, nombre, cursoId }
//   seguimiento_situaciones:   { id, estudianteId, fecha(ms), problematicaId, reparacion, seguimiento, estado }
//   seguimiento_problematicas: { id, nombre }
//   clases_periodos:           bimestres, compartidos con Diseño de Clase y Participación.
// El semáforo se calcula con las situaciones del bimestre elegido: al empezar uno nuevo,
// todos arrancan sin novedad y lo anterior queda guardado para consultarlo.
import { html, Component, createRef } from "../lib.js";
import { getSession } from "../session.js";
import { crearInforme, nombreInforme } from "./informe-seguimiento.js";
import { watch, saveList } from "../data.js";
import {
  uid, todayLocal, enFondo, css, fechaHoyTexto, nombresDeListado, conteoTexto,
  ModuleHeader, Cargando, construirGrafico, MiniChart, ajustarMenu
} from "../ui.js";
import { PanelCtx } from "../panel.js";
import { confirmar, notificar, lugar } from "../dialogo.js";
// Interconexión: recibe el bajo rendimiento académico que envía la Planilla de Notas.
import { recibirEn, buscarEstudiante } from "../enlaces.js";
import { formulario } from "../enlaces-ui.js";
import {
  K_PERIODOS, COLORES_PERIODO, fechaCorta, estadoPeriodo, sumarDias, diasEntre, rangoCorto, avancePeriodo,
  ESTADO_P, regEnPeriodo, plural, I, SelectorColor
} from "./cursos-comun.js";

const TEMA = {
  header: "oklch(26% 0.05 25)", acento: "oklch(52% 0.19 25)",
  volver: "oklch(85% 0.03 25)", volverHover: "oklch(96% 0.01 25)",
  titulo: "oklch(97% 0.01 25)", sub: "oklch(70% 0.02 25)",
  tabActivo: "oklch(45% 0.16 25)", tabActivoBg: "oklch(96% 0.02 25)", tabInactivo: "oklch(70% 0.02 25)"
};
const COLORS = ["oklch(55% 0.14 25)", "oklch(50% 0.12 10)", "oklch(58% 0.16 40)", "oklch(48% 0.1 350)", "oklch(52% 0.14 15)", "oklch(60% 0.12 45)",
  "oklch(55% 0.13 250)", "oklch(55% 0.13 150)", "oklch(62% 0.14 80)", "oklch(52% 0.15 300)"];
const SEM = {
  rojo: { color: "oklch(52% 0.19 25)", ring: "oklch(90% 0.06 25)", bg: "oklch(93% 0.06 25)", text: "oklch(45% 0.19 25)", label: "Alerta" },
  amarillo: { color: "oklch(70% 0.15 85)", ring: "oklch(92% 0.06 85)", bg: "oklch(94% 0.06 90)", text: "oklch(45% 0.12 80)", label: "En proceso" },
  verde: { color: "oklch(52% 0.13 145)", ring: "oklch(90% 0.06 145)", bg: "oklch(94% 0.045 145)", text: "oklch(38% 0.1 145)", label: "Sin novedad" }
};
const SEMS = ["rojo", "amarillo", "verde"];
const SEVERIDAD = { rojo: 0, amarillo: 1, verde: 2 };
const MIN_INFORME = 3;   // situaciones sin solucionar para pasar a rojo y ofrecer el informe
const DEFAULT_PROBLEMATICAS = ["Mal uso del celular", "Llegada tarde", "Mal uso del lenguaje", "Mal porte del uniforme"];
const K = { cursos: "seguimiento_cursos", estudiantes: "seguimiento_estudiantes", situaciones: "seguimiento_situaciones", problematicas: "seguimiento_problematicas", periodos: K_PERIODOS };

const TINTA = "oklch(26% 0.03 20)", TINTA2 = "oklch(45% 0.02 20)", TINTA3 = "oklch(60% 0.02 20)";
const BORDE = "oklch(88% 0.02 20)", PAPEL = "oklch(99% 0.005 25)", FONDO = "oklch(96% 0.02 25)";
const ACENTO = "oklch(45% 0.16 25)", ACENTO_BG = "oklch(52% 0.19 25)";

const LABEL = "display:block;font-size:11px;font-weight:700;margin-bottom:5px;color:" + ACENTO + ";text-transform:uppercase;letter-spacing:0.07em;";
const INPUT = "width:100%;padding:10px 12px;border:1.5px solid " + BORDE + ";border-radius:6px;font-size:14px;box-sizing:border-box;background:" + PAPEL + ";color:" + TINTA + ";font-family:inherit;";
const AREA = "width:100%;min-height:56px;padding:9px 12px;border:1.5px solid oklch(85% 0.02 20);border-radius:6px;font-size:13.5px;box-sizing:border-box;resize:vertical;background:" + PAPEL + ";color:" + TINTA + ";font-family:inherit;";
const NOTA = "color:oklch(65% 0.02 20);font-weight:400;text-transform:none;";
const BTN_CANCELAR = "padding:12px 18px;background:transparent;color:" + TINTA2 + ";border:1.5px solid " + BORDE + ";border-radius:6px;font-size:14px;cursor:pointer;font-family:inherit;";
const BTN_OK = "flex:1;padding:12px;background:" + ACENTO_BG + ";color:oklch(97% 0.02 25);border:none;border-radius:6px;font-size:14.5px;font-weight:700;font-family:'Fraunces',serif;cursor:pointer;";
const SECCION = "font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:" + ACENTO + ";";
const MODAL_FONDO = "position:fixed;inset:0;background:oklch(15% 0.02 25 / 0.5);z-index:300;display:flex;align-items:center;justify-content:center;padding:18px;";
const MODAL_CAJA = "background:" + PAPEL + ";width:100%;max-width:420px;max-height:92vh;overflow-y:auto;border-radius:14px;padding:24px;box-sizing:border-box;border-top:4px solid " + ACENTO_BG + ";";
const MODAL_TITULO = "font-family:'Fraunces',serif;font-size:17px;font-weight:600;margin-bottom:16px;color:" + TINTA + ";";

css("v-seguimiento", `
  .sg-raiz{container-type:inline-size;}
  .sg-cuerpo{display:flex;flex:1;position:relative;min-height:0;}
  .sg-barra{position:absolute;z-index:60;top:0;left:0;bottom:0;width:min(290px,86%);background:oklch(97.5% 0.01 25);border-right:1px solid ${BORDE};
    box-shadow:8px 0 30px oklch(20% 0.03 25 / 0.18);overflow-y:auto;box-sizing:border-box;padding:16px 12px 30px;}
  .sg-velo{position:absolute;inset:0;z-index:55;background:oklch(20% 0.03 25 / 0.3);}
  @container (min-width:820px){
    .sg-barra{position:sticky;top:0;height:var(--alto-vista,100vh);box-shadow:none;width:270px;flex:none;}
    .sg-velo{display:none;}
  }
  .sg-item{display:flex;align-items:center;gap:9px;padding:8px 9px;border-radius:9px;cursor:pointer;color:${TINTA};position:relative;}
  .sg-item:hover{background:oklch(93% 0.02 25);}
  .sg-item.on{background:oklch(91% 0.04 25);}
  .sg-puntos{width:28px;height:28px;border-radius:7px;border:none;background:transparent;color:${TINTA3};cursor:pointer;display:flex;align-items:center;justify-content:center;flex:none;padding:0;}
  .sg-puntos:hover{background:oklch(88% 0.03 25);color:${TINTA};}
  .sg-menu{position:absolute;right:4px;top:calc(100% + 2px);z-index:95;min-width:210px;background:${PAPEL};border:1px solid ${BORDE};border-radius:11px;padding:5px;box-shadow:0 14px 36px oklch(25% 0.04 25 / 0.24);}
  .sg-menu button{width:100%;display:flex;align-items:center;gap:9px;padding:9px 10px;border:none;background:transparent;border-radius:7px;font-family:inherit;font-size:13.5px;font-weight:600;color:${TINTA};cursor:pointer;text-align:left;}
  .sg-menu button:hover{background:oklch(94% 0.02 25);}
  .sg-menu button.peligro{color:${SEM.rojo.text};}
  .sg-menu .sg-op-sub{display:block;font-size:11.5px;font-weight:500;color:${TINTA3};margin-top:1px;}
  .sg-sub{display:flex;gap:4px;padding:4px;border-radius:11px;background:oklch(92% 0.02 22);width:max-content;max-width:100%;}
  .sg-sub button{padding:8px 16px;border-radius:8px;border:none;background:transparent;color:${TINTA2};font-size:13.5px;font-weight:700;cursor:pointer;font-family:inherit;}
  .sg-sub button.on{background:${PAPEL};color:${ACENTO};box-shadow:0 1px 3px oklch(30% 0.04 25 / 0.15);}
  .sg-tabla-wrap{overflow-x:auto;background:${PAPEL};border:1px solid ${BORDE};border-radius:12px;}
  .sg-tabla{width:100%;border-collapse:collapse;font-size:13.5px;color:${TINTA};}
  .sg-tabla th{text-align:left;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.06em;color:${TINTA2};padding:10px 12px;border-bottom:1.5px solid ${BORDE};white-space:nowrap;background:oklch(96.5% 0.012 25);}
  .sg-tabla th.ord{cursor:pointer;user-select:none;}
  .sg-tabla th.ord:hover{color:${ACENTO};}
  .sg-tabla td{padding:9px 12px;border-bottom:1px solid oklch(93% 0.012 25);vertical-align:middle;}
  .sg-tabla tr.fila{cursor:pointer;}
  .sg-tabla tr.fila:hover td{background:oklch(96% 0.02 25);}
  .sg-tabla tr.total td{font-weight:800;background:oklch(95% 0.015 25);border-bottom:none;}
  .sg-tabla .num{font-family:'IBM Plex Mono',monospace;text-align:right;white-space:nowrap;}
  .sg-chip{padding:6px 12px;border-radius:999px;border:1.5px solid ${BORDE};background:${PAPEL};color:${TINTA2};font-size:12.5px;font-weight:700;cursor:pointer;font-family:inherit;}
  .sg-chip.on{border-color:currentColor;}
  .sg-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,220px),1fr));gap:10px;}
  .sg-tarjeta{position:relative;display:flex;flex-direction:column;gap:4px;min-height:92px;padding:10px 12px 10px 14px;border-radius:10px;cursor:pointer;
    box-sizing:border-box;border:1.5px solid transparent;text-align:left;font-family:inherit;transition:box-shadow .15s, background-color .4s, border-color .4s;}
  .sg-tarjeta:hover{box-shadow:0 6px 16px oklch(30% 0.05 25 / 0.16);}
  .sg-tarjeta:focus-visible{outline:2px solid ${ACENTO};outline-offset:2px;}
  .sg-num{min-width:26px;height:26px;padding:0 6px;border-radius:7px;display:inline-flex;align-items:center;justify-content:center;font-family:'IBM Plex Mono',monospace;font-size:13px;font-weight:700;box-sizing:border-box;flex:none;}
  .sg-res{font-size:11.5px;line-height:1.35;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;}
  .sg-pdf{display:inline-flex;align-items:center;gap:5px;margin-top:auto;align-self:flex-start;padding:4px 9px;border-radius:6px;border:none;font-size:11.5px;font-weight:800;cursor:pointer;font-family:inherit;}
  @media (prefers-reduced-motion:reduce){.sg-tarjeta{transition:none;}}
`);

/** Texto del campo «Seguimiento» para una situación de bajo rendimiento (llega de la Planilla de Notas). */
function detalleRendimiento(d, e) {
  const coma = (n) => String(n).replace(".", ",");
  const conNota = (xs) => (xs || []).map(x => x.nombre + " (" + coma(x.nota) + ")").join(", ");
  return [
    "Reporte de la Planilla de Notas" + (d.planilla ? " «" + d.planilla + "»" : "") + ": nota final " +
      (e.final == null ? "sin calcular" : coma(e.final)) + (d.aprobar != null ? " (se aprueba con " + coma(d.aprobar) + ")" : "") + ".",
    e.noPresentadas && e.noPresentadas.length ? "No presentadas: " + e.noPresentadas.join(", ") + "." : "",
    e.rehacer && e.rehacer.length ? "Para volver a hacer: " + conNota(e.rehacer) + "." : "",
    e.mejorar && e.mejorar.length ? "Para mejorar: " + conNota(e.mejorar) + "." : ""
  ].filter(Boolean).join("\n");
}
function blankSituacionForm() { return { problematicaId: "", reparacion: "", seguimiento: "", estado: "En proceso" }; }

const valorEstado = (estado) => estado === "Arreglado" ? 1 : estado === "No solucionado" ? -1 : 0;
const colorEstado = (estado) => estado === "Arreglado" ? SEM.verde.color : estado === "No solucionado" ? SEM.rojo.color : SEM.amarillo.color;

/** Rojo: 3 o más sin solucionar · Amarillo: alguna sin solucionar o en proceso · Verde: todo arreglado o sin situaciones. */
export function semaforo(sits) {   // también lo usa el Inicio (tarjeta «Seguimiento en rojo»)
  const noSol = sits.filter(s => s.estado === "No solucionado").length;
  if (noSol >= MIN_INFORME) return "rojo";
  if (noSol > 0 || sits.some(s => s.estado === "En proceso")) return "amarillo";
  return "verde";
}
/** "Llegada tarde ×2 · Mal uso del celular" (las más repetidas primero). */
function resumenSits(sits, probPorId) {
  if (!sits.length) return "Sin situaciones registradas";
  const veces = new Map();
  sits.forEach(s => {
    const p = probPorId.get(s.problematicaId);
    const k = p ? p.nombre : "Otra situación";
    veces.set(k, (veces.get(k) || 0) + 1);
  });
  return Array.from(veces).sort((a, b) => b[1] - a[1]).map(([k, n]) => n > 1 ? k + " ×" + n : k).join(" · ");
}
const puntaje = (sits) => sits.reduce((sum, s) => sum + valorEstado(s.estado), 0);
const contar = (sits) => ({
  total: sits.length,
  noSol: sits.filter(s => s.estado === "No solucionado").length,
  proceso: sits.filter(s => s.estado === "En proceso").length,
  arreglo: sits.filter(s => s.estado === "Arreglado").length
});
const fechaHora = (ms) => new Date(ms).toLocaleString("es-CO", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Botones Arreglado / En proceso / No solucionado. */
function EstadoSelector({ valor, onCambio }) {
  const op = (estado, sem) => {
    const on = valor === estado;
    return html`<div onClick=${() => onCambio(estado)} style="flex:1;text-align:center;padding:8px 6px;font-size:12.5px;font-weight:700;cursor:pointer;border-radius:6px;border:${on ? "2px solid " + sem.color : "1.5px dashed oklch(85% 0.02 20)"};color:${on ? sem.text : "oklch(60% 0.02 20)"};background:${on ? sem.bg : "transparent"};">${estado}</div>`;
  };
  return html`<div style="display:flex;gap:6px;flex-wrap:wrap;">${op("Arreglado", SEM.verde)}${op("En proceso", SEM.amarillo)}${op("No solucionado", SEM.rojo)}</div>`;
}

export default class Seguimiento extends Component {
  static contextType = PanelCtx;
  state = {
    loaded: false,
    cursos: [], estudiantes: [], situaciones: [], problematicas: [], periodos: [],
    view: "todos",            // "todos" o id del curso
    subview: "listado",       // "listado" | "tablas"
    search: "",
    barraAbierta: true,
    menu: null,               // "agregar" | "per" | "c:<id>" | "b:<id>"
    cursoModal: null,         // { editId, nombre, descripcion, color, ests:[{id,nombre}], quitados:[], listado }
    estModalOpen: false, estForm: { listado: "", cursoId: "" },
    problematicasModalOpen: false, nuevaProblematica: "",
    periodoSel: null,         // null = bimestre en curso · "todas" · id
    periodoModal: null,
    verTerminados: false,
    viewingId: null,
    situacionForm: blankSituacionForm(),
    editSitId: null,
    editSitForm: { estado: "En proceso", reparacion: "", seguimiento: "" },
    filtroSem: "todos",
    orden: { col: "estado", dir: 1 },
    informe: null             // { estId, asignatura, docente, observaciones }
  };
  gridRef = createRef();

  /* ----- las tarjetas se deslizan a su nuevo puesto (técnica FLIP) ----- */
  getSnapshotBeforeUpdate() {
    const g = this.gridRef.current;
    if (!g) return null;
    const pos = new Map();
    g.querySelectorAll("[data-est]").forEach(el => pos.set(el.dataset.est, el.getBoundingClientRect()));
    return pos;
  }
  componentDidUpdate(_, __, pos) {
    const g = this.gridRef.current;
    if (!pos || !g || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    g.querySelectorAll("[data-est]").forEach(el => {
      const antes = pos.get(el.dataset.est);
      if (!antes) return;
      const r = el.getBoundingClientRect();
      const dx = antes.left - r.left, dy = antes.top - r.top;
      if (!dx && !dy) return;
      el.style.transition = "none";
      el.style.transform = "translate(" + dx + "px," + dy + "px)";
      el.style.zIndex = "2";
      requestAnimationFrame(() => {
        el.style.transition = "transform .45s cubic-bezier(.2,.8,.2,1), box-shadow .15s, background-color .4s, border-color .4s";
        el.style.transform = "";
        setTimeout(() => { el.style.zIndex = ""; }, 460);
      });
    });
  }

  componentDidMount() {
    // La primera vez, se siembran las problemáticas por defecto.
    const semillas = { [K.problematicas]: DEFAULT_PROBLEMATICAS.map(nombre => ({ id: uid(), nombre })) };
    this.dejar = watch([K.cursos, K.estudiantes, K.situaciones, K.problematicas, K.periodos], d => this.setState({
      loaded: true,
      cursos: d[K.cursos], estudiantes: d[K.estudiantes],
      situaciones: d[K.situaciones], problematicas: d[K.problematicas], periodos: d[K.periodos]
    }), semillas);
    this.dejarRecibir = recibirEn("seguimiento", "rendimiento", (d) => this.recibirRendimiento(d));
  }
  componentWillUnmount() { this.dejar && this.dejar(); this.dejarRecibir && this.dejarRecibir(); }

  /* ----- interconexión: bajo rendimiento académico (desde la Planilla de Notas) ----- */
  // Cada estudiante recibe una situación con la problemática «Bajo rendimiento
  // académico» (se crea si no existe) y en «Seguimiento» el detalle de sus notas.
  async recibirRendimiento(d) {
    const s = this.state;
    if (!s.loaded) throw new Error("Seguimiento aún está cargando. Intenta de nuevo.");
    const lista = (d.estudiantes || []).filter(e => e && String(e.estudiante || "").trim());
    const estan = lista.filter(e => buscarEstudiante(s.estudiantes, e.estudiante));
    const faltan = lista.filter(e => !buscarEstudiante(s.estudiantes, e.estudiante));
    // Curso sugerido para los que faltan: donde están la mayoría de sus compañeros.
    const votos = new Map();
    estan.forEach(e => { const c = buscarEstudiante(s.estudiantes, e.estudiante).cursoId; votos.set(c, (votos.get(c) || 0) + 1); });
    const sugerido = [...votos.entries()].sort((a, b) => b[1] - a[1]).map(x => x[0])[0] || (s.cursos[0] && s.cursos[0].id) || "__nuevo__";
    const nombreNuevo = (d.planilla || "Planilla de Notas").trim();
    const v = await formulario({
      titulo: "Recibir bajo rendimiento académico", icono: "📉", color: ACENTO_BG,
      mensaje: plural(lista.length, "estudiante") + (d.planilla ? " de la planilla «" + d.planilla + "»" : "") + ": " +
        estan.length + " ya están en Seguimiento" + (faltan.length ? ", " + faltan.length + " no." : "."),
      campos: [
        { id: "problematica", label: "Problemática", valor: "Bajo rendimiento académico" },
        { id: "estado", label: "Estado", tipo: "select", valor: "En proceso", opciones: [
          { valor: "En proceso", label: "En proceso" }, { valor: "No solucionado", label: "No solucionado" }
        ] },
        { id: "reparacion", label: "Reparación (opcional)", tipo: "area", filas: 2, valor: "", placeholder: "Ej: plan de mejoramiento, entregar las actividades pendientes" },
        { id: "curso", label: "Curso para los que no están (" + faltan.length + ")", tipo: "select", valor: sugerido, visible: () => faltan.length > 0,
          opciones: [...s.cursos.map(c => ({ valor: c.id, label: c.nombre })), { valor: "__nuevo__", label: "+ Crear el curso «" + nombreNuevo + "»" }, { valor: "__omitir__", label: "No agregarlos" }],
          ayuda: faltan.slice(0, 6).map(e => e.estudiante).join(", ") + (faltan.length > 6 ? "…" : "") }
      ],
      validar: (x) => x.problematica.trim() ? "" : "Escribe la problemática.",
      aceptar: "Registrar"
    });
    if (!v) return false;

    const st = this.state;   // pudo cambiar mientras se respondía
    let { cursos, estudiantes, problematicas } = st;
    const clave = (t) => t.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    let prob = problematicas.find(p => clave(p.nombre) === clave(v.problematica));
    if (!prob) { prob = { id: uid(), nombre: v.problematica.trim() }; problematicas = [...problematicas, prob]; }
    let cursoId = v.curso;
    const hayFaltan = lista.some(e => !buscarEstudiante(estudiantes, e.estudiante));
    if (hayFaltan && cursoId === "__nuevo__") {
      const existe = cursos.find(c => clave(c.nombre) === clave(nombreNuevo));
      if (existe) cursoId = existe.id;
      else { cursoId = uid(); cursos = [...cursos, { id: cursoId, nombre: nombreNuevo, descripcion: "Desde la Planilla de Notas", color: COLORS[cursos.length % 6] }]; }
    }
    const fecha = Date.now();
    const nuevas = [];
    let agregados = 0, omitidos = 0;
    lista.forEach(e => {
      let est = buscarEstudiante(estudiantes, e.estudiante);
      if (!est) {
        if (!cursos.some(c => c.id === cursoId)) { omitidos++; return; }   // «No agregarlos»
        est = { id: uid(), nombre: e.estudiante.trim(), cursoId };
        estudiantes = [...estudiantes, est];
        agregados++;
      }
      nuevas.push({ id: uid(), estudianteId: est.id, fecha, problematicaId: prob.id, reparacion: v.reparacion.trim(), seguimiento: detalleRendimiento(d, e), estado: v.estado });
    });
    const situaciones = [...st.situaciones, ...nuevas];
    this.setState({ cursos, estudiantes, problematicas, situaciones });
    if (cursos !== st.cursos) saveList(K.cursos, cursos);
    if (estudiantes !== st.estudiantes) saveList(K.estudiantes, estudiantes);
    if (problematicas !== st.problematicas) saveList(K.problematicas, problematicas);
    saveList(K.situaciones, situaciones);
    return plural(nuevas.length, "situación registrada", "situaciones registradas") +
      (agregados ? " · " + plural(agregados, "estudiante nuevo", "estudiantes nuevos") : "") + (omitidos ? " · " + omitidos + " sin agregar" : "");
  }

  /* ----- navegación ----- */
  elegir(view) {
    // Al elegir, la barra se esconde para dejar espacio al listado.
    this.setState({ view, barraAbierta: false, menu: null, search: "" });
  }

  /* ----- cursos: crear / editar (nombre, color y estudiantes) ----- */
  abrirCursoModal(c) {
    if (c) {
      const ests = this.state.estudiantes.filter(e => e.cursoId === c.id).map(e => ({ id: e.id, nombre: e.nombre }));
      this.setState({ menu: null, cursoModal: { editId: c.id, nombre: c.nombre, descripcion: c.descripcion || "", color: c.color, ests, quitados: [], listado: "" } });
    } else {
      this.setState({ menu: null, cursoModal: { editId: null, nombre: "", descripcion: "", color: COLORS[this.state.cursos.length % 6], ests: [], quitados: [], listado: "" } });
    }
  }
  setCurso(campo, valor) { this.setState(s => ({ cursoModal: { ...s.cursoModal, [campo]: valor } })); }
  renombrarEnModal(id, nombre) { this.setState(s => ({ cursoModal: { ...s.cursoModal, ests: s.cursoModal.ests.map(e => e.id === id ? { ...e, nombre } : e) } })); }
  alternarQuitado(id) {
    this.setState(s => {
      const q = s.cursoModal.quitados;
      return { cursoModal: { ...s.cursoModal, quitados: q.includes(id) ? q.filter(x => x !== id) : [...q, id] } };
    });
  }
  guardarCurso = async (e) => {
    const ancla = lugar(e);
    const cm = this.state.cursoModal;
    const nombre = cm.nombre.trim();
    if (!nombre) { notificar("Escribe el nombre del curso", ancla, "error"); return; }
    if (this.state.cursos.some(c => c.id !== cm.editId && c.nombre.trim().toLowerCase() === nombre.toLowerCase())) {
      notificar("Ya tienes un curso llamado «" + nombre + "»", ancla, "error"); return;
    }
    const nuevos = nombresDeListado(cm.listado);
    const quitados = new Set(cm.quitados);
    if (quitados.size) {
      const ok = await confirmar({
        titulo: "¿Quitar " + plural(quitados.size, "estudiante") + " de «" + nombre + "»?",
        mensaje: "También se borra su historial de situaciones. Esta acción no se puede deshacer.",
        aceptar: "Quitar y guardar", peligro: true
      });
      if (!ok) return;
    }
    const s = this.state;
    const id = cm.editId || uid();
    const datos = { nombre, descripcion: cm.descripcion.trim(), color: cm.color || COLORS[0] };
    const cursos = cm.editId ? s.cursos.map(c => c.id === id ? { ...c, ...datos } : c) : [...s.cursos, { id, ...datos }];
    const renombres = new Map(cm.ests.map(x => [x.id, x.nombre.trim()]));
    const estudiantes = s.estudiantes
      .filter(x => !quitados.has(x.id))
      .map(x => renombres.get(x.id) && renombres.get(x.id) !== x.nombre ? { ...x, nombre: renombres.get(x.id) } : x)
      .concat(nuevos.map(n => ({ id: uid(), nombre: n, cursoId: id })));
    const situaciones = quitados.size ? s.situaciones.filter(r => !quitados.has(r.estudianteId)) : s.situaciones;
    this.setState({ cursos, estudiantes, situaciones, cursoModal: null, view: cm.editId ? s.view : id });
    saveList(K.cursos, cursos);
    saveList(K.estudiantes, estudiantes);
    if (quitados.size) saveList(K.situaciones, situaciones);
    const extra = [nuevos.length && plural(nuevos.length, "estudiante nuevo", "estudiantes nuevos"), quitados.size && plural(quitados.size, "quitado", "quitados")].filter(Boolean).join(" · ");
    notificar((cm.editId ? "Curso «" + nombre + "» guardado" : "Curso «" + nombre + "» creado") + (extra ? " · " + extra : ""), ancla);
  };
  async eliminarCurso(id, ancla) {
    this.setState({ menu: null });
    const c = this.state.cursos.find(x => x.id === id);
    if (!c) return;
    const ids = new Set(this.state.estudiantes.filter(e => e.cursoId === id).map(e => e.id));
    const ok = await confirmar({
      titulo: "¿Eliminar el curso «" + c.nombre + "»?",
      mensaje: ids.size ? "Se borrarán sus " + plural(ids.size, "estudiante") + " y todo su historial de situaciones. Esta acción no se puede deshacer." : "",
      aceptar: "Eliminar curso", peligro: true
    });
    if (!ok) return;
    const cursos = this.state.cursos.filter(x => x.id !== id);
    const estudiantes = this.state.estudiantes.filter(e => !ids.has(e.id));
    const situaciones = this.state.situaciones.filter(r => !ids.has(r.estudianteId));
    this.setState({ cursos, estudiantes, situaciones, view: this.state.view === id ? "todos" : this.state.view });
    saveList(K.cursos, cursos);
    saveList(K.estudiantes, estudiantes);
    saveList(K.situaciones, situaciones);
    notificar("Curso «" + c.nombre + "» eliminado", ancla);
  }
  importarPlanilla(ancla) {
    this.setState({ menu: null });
    notificar("La Planilla de Notas aún no está lista. Cuando exista, podrás traer sus cursos desde aquí.", ancla, "info");
  }

  /* ----- estudiantes ----- */
  openEstModal = (ancla, cursoId) => {
    if (this.state.cursos.length === 0) {
      this.setState({ menu: null });
      notificar("Primero crea un curso", ancla, "info");
      this.abrirCursoModal();
      return;
    }
    const defaultCurso = cursoId || (this.state.view !== "todos" ? this.state.view : this.state.cursos[0].id);
    this.setState({ menu: null, estModalOpen: true, estForm: { listado: "", cursoId: defaultCurso } });
  };
  closeEstModal = () => this.setState({ estModalOpen: false });
  guardarEstudiante = (e) => {
    const ancla = lugar(e);
    const { listado, cursoId } = this.state.estForm;
    const nombres = nombresDeListado(listado);
    if (!cursoId) { notificar("Elige el curso", ancla, "error"); return; }
    if (nombres.length === 0) { notificar("Escribe al menos un nombre", ancla, "error"); return; }
    const estudiantes = [...this.state.estudiantes, ...nombres.map(nombre => ({ id: uid(), nombre, cursoId }))];
    this.setState({ estudiantes, estModalOpen: false });
    saveList(K.estudiantes, estudiantes);
    const c = this.state.cursos.find(x => x.id === cursoId);
    notificar(plural(nombres.length, "estudiante añadido", "estudiantes añadidos") + (c ? " a «" + c.nombre + "»" : ""), ancla);
  };
  async eliminarEstudiante(id, ancla) {
    if (!(await confirmar({ titulo: "¿Eliminar este estudiante?", mensaje: "También se borra su historial. Esta acción no se puede deshacer.", aceptar: "Eliminar", peligro: true }))) return;
    const est = this.state.estudiantes.find(e => e.id === id);
    const estudiantes = this.state.estudiantes.filter(e => e.id !== id);
    const situaciones = this.state.situaciones.filter(s => s.estudianteId !== id);
    this.setState({ estudiantes, situaciones, viewingId: null });
    saveList(K.estudiantes, estudiantes);
    saveList(K.situaciones, situaciones);
    notificar("«" + (est ? est.nombre : "Estudiante") + "» eliminado", ancla);
  }
  /** Borra las situaciones del bimestre que se ve (o todas, si se ven todas las fechas). */
  async reiniciarHistorial(id, periodo, ancla) {
    const ok = await confirmar({
      titulo: periodo ? "¿Borrar las situaciones de «" + periodo.nombre + "»?" : "¿Borrar el historial?",
      mensaje: periodo ? "Se borran solo las de este bimestre; las de otros bimestres se conservan." : "Se borran todas las situaciones registradas de este estudiante.",
      aceptar: "Borrar historial", peligro: true
    });
    if (!ok) return;
    const situaciones = this.state.situaciones.filter(s => !(s.estudianteId === id && regEnPeriodo(s, periodo)));
    this.setState({ situaciones });
    saveList(K.situaciones, situaciones);
    notificar(periodo ? "Situaciones de «" + periodo.nombre + "» borradas" : "Historial borrado", ancla);
  }

  /* ----- problemáticas ----- */
  openProblematicasModal = () => this.setState({ problematicasModalOpen: true, nuevaProblematica: "", menu: null });
  closeProblematicasModal = () => this.setState({ problematicasModalOpen: false });
  agregarProblematica = (ancla) => {
    const nombre = this.state.nuevaProblematica.trim();
    if (!nombre) { notificar("Escribe la problemática", ancla, "error"); return; }
    const problematicas = [...this.state.problematicas, { id: uid(), nombre }];
    this.setState({ problematicas, nuevaProblematica: "" });
    saveList(K.problematicas, problematicas);
    notificar("Problemática «" + nombre + "» añadida", ancla);
  };
  eliminarProblematica(id, ancla) {
    const p = this.state.problematicas.find(x => x.id === id);
    const problematicas = this.state.problematicas.filter(x => x.id !== id);
    this.setState({ problematicas });
    saveList(K.problematicas, problematicas);
    notificar("Problemática «" + (p ? p.nombre : "") + "» eliminada", ancla);
  }

  /* ----- situaciones ----- */
  openSlide(id) { this.setState({ viewingId: id, situacionForm: blankSituacionForm() }); }
  closeSlide = () => this.setState({ viewingId: null });
  setSit(campo, valor) { this.setState(s => ({ situacionForm: { ...s.situacionForm, [campo]: valor } })); }

  guardarSituacion = (e) => {
    const ancla = lugar(e);
    if (!this.state.viewingId) return;
    const f = this.state.situacionForm;
    const nueva = { id: uid(), estudianteId: this.state.viewingId, fecha: Date.now(), problematicaId: f.problematicaId, reparacion: f.reparacion.trim(), seguimiento: f.seguimiento.trim(), estado: f.estado };
    const situaciones = [...this.state.situaciones, nueva];
    this.setState({ situaciones, situacionForm: blankSituacionForm() });
    saveList(K.situaciones, situaciones);
    notificar("Situación guardada · " + f.estado, ancla);
  };

  abrirEditarSituacion(id) {
    const sit = this.state.situaciones.find(s => s.id === id);
    if (!sit) return;
    this.setState({ editSitId: id, editSitForm: { estado: sit.estado, reparacion: sit.reparacion || "", seguimiento: sit.seguimiento || "" } });
  }
  cerrarEditarSituacion = () => this.setState({ editSitId: null });
  setEditSit(campo, valor) { this.setState(s => ({ editSitForm: { ...s.editSitForm, [campo]: valor } })); }
  guardarEdicionSituacion = (e) => {
    const ancla = lugar(e);
    if (!this.state.editSitId) return;
    const f = this.state.editSitForm;
    const situaciones = this.state.situaciones.map(s => s.id === this.state.editSitId
      ? { ...s, estado: f.estado, reparacion: f.reparacion.trim(), seguimiento: f.seguimiento.trim() }
      : s);
    this.setState({ situaciones, editSitId: null });
    saveList(K.situaciones, situaciones);
    notificar("Situación actualizada · " + f.estado, ancla);
  };

  /* ----- informe en PDF (estudiantes en rojo) ----- */
  abrirInforme(est) {
    const curso = this.state.cursos.find(c => c.id === est.cursoId);
    const ses = getSession();
    const docente = ((ses.perfil && ses.perfil.nombre) || (ses.user && ses.user.displayName) || "").trim();
    this.setState({ informe: { estId: est.id, asignatura: (curso && curso.descripcion) || "", docente, observaciones: "" } });
  }
  setInforme(campo, valor) { this.setState(s => ({ informe: { ...s.informe, [campo]: valor } })); }
  descargarInforme = (e) => {
    const ancla = lugar(e);
    const s = this.state, inf = s.informe;
    const est = s.estudiantes.find(x => x.id === inf.estId);
    if (!est) return;
    const curso = s.cursos.find(c => c.id === est.cursoId);
    const periodo = this.periodoVista(todayLocal());
    const probPorId = new Map(s.problematicas.map(p => [p.id, p.nombre]));
    const situaciones = s.situaciones
      .filter(x => x.estudianteId === est.id && regEnPeriodo(x, periodo))
      .sort((a, b) => a.fecha - b.fecha)
      .map(x => ({ ...x, problematica: probPorId.get(x.problematicaId) || "" }));
    try {
      const pdf = crearInforme({
        estudiante: est.nombre, curso: curso ? curso.nombre : "", asignatura: inf.asignatura.trim(), docente: inf.docente.trim(),
        periodo: periodo ? periodo.nombre + " (" + rangoCorto(periodo) + ")" : "", estado: SEM[semaforo(situaciones)].label,
        situaciones, observaciones: inf.observaciones
      });
      pdf.descargar(nombreInforme(est.nombre, curso && curso.nombre));
      this.setState({ informe: null });
      notificar("Informe de " + est.nombre + " descargado", ancla);
    } catch (err) {
      console.error(err);
      notificar("No se pudo crear el informe", ancla, "error");
    }
  };

  /* ----- bimestres ----- */
  periodosOrden() { return this.state.periodos.slice().sort((a, b) => (a.inicio || "").localeCompare(b.inicio || "")); }
  periodoVista(hoy) {
    const sel = this.state.periodoSel;
    if (sel === "todas") return null;
    if (sel) { const p = this.state.periodos.find(x => x.id === sel); if (p) return p; }
    return this.state.periodos.find(p => estadoPeriodo(p, hoy) === "actual") || null;
  }
  elegirPeriodo(sel, ancla) {
    this.setState({ periodoSel: sel, menu: null });
    const p = sel && sel !== "todas" ? this.state.periodos.find(x => x.id === sel) : null;
    notificar(sel === "todas" ? "Mostrando situaciones de todas las fechas" : p ? "Mostrando «" + p.nombre + "»" : "Mostrando el bimestre en curso", ancla, "info");
  }
  abrirPeriodoModal(p) {
    if (p) { this.setState({ menu: null, periodoModal: { editId: p.id, nombre: p.nombre, inicio: p.inicio, fin: p.fin, color: p.color } }); return; }
    const orden = this.periodosOrden();
    const ult = orden[orden.length - 1];
    const inicio = ult ? sumarDias(ult.fin, 1) : todayLocal();
    this.setState({ menu: null, periodoModal: {
      editId: null, nombre: "Bimestre " + (orden.length + 1), inicio, fin: sumarDias(inicio, 62),
      color: COLORES_PERIODO[orden.length % COLORES_PERIODO.length]
    } });
  }
  setPeriodo(campo, valor) { this.setState(s => ({ periodoModal: { ...s.periodoModal, [campo]: valor } })); }
  guardarPeriodo = (e) => {
    const ancla = lugar(e);
    const pm = this.state.periodoModal;
    const nombre = pm.nombre.trim();
    if (!nombre) { notificar("Escribe el nombre del bimestre", ancla, "error"); return; }
    if (!pm.inicio || !pm.fin) { notificar("Elige la fecha de inicio y la de cierre", ancla, "error"); return; }
    if (pm.fin < pm.inicio) { notificar("El cierre debe ser después del inicio", ancla, "error"); return; }
    const cruce = this.state.periodos.find(p => p.id !== pm.editId && pm.inicio <= p.fin && pm.fin >= p.inicio);
    if (cruce) { notificar("Las fechas se cruzan con «" + cruce.nombre + "» (" + rangoCorto(cruce) + ")", ancla, "error"); return; }
    const datos = { nombre, inicio: pm.inicio, fin: pm.fin, color: pm.color || COLORES_PERIODO[0] };
    const nuevoId = pm.editId || uid();
    const periodos = pm.editId
      ? this.state.periodos.map(p => p.id === pm.editId ? { ...p, ...datos } : p)
      : [...this.state.periodos, { id: nuevoId, notas: "", ...datos }];
    const periodoSel = pm.editId ? this.state.periodoSel : estadoPeriodo(datos, todayLocal()) === "actual" ? null : nuevoId;
    this.setState({ periodos, periodoModal: null, periodoSel });
    saveList(K.periodos, periodos);
    notificar(pm.editId ? "Bimestre «" + nombre + "» guardado" : "Bimestre «" + nombre + "» creado", ancla);
  };
  async eliminarPeriodo(id, ancla) {
    this.setState({ menu: null });
    const p = this.state.periodos.find(x => x.id === id);
    if (!p) return;
    const ok = await confirmar({
      titulo: "¿Eliminar «" + p.nombre + "»?",
      mensaje: "Solo se borra el bimestre (" + rangoCorto(p) + "), también en Diseño de Clase y Participación. Las situaciones no se borran: seguirán en «Todas las fechas».",
      aceptar: "Eliminar bimestre", peligro: true
    });
    if (!ok) return;
    const periodos = this.state.periodos.filter(x => x.id !== id);
    this.setState({ periodos, periodoSel: this.state.periodoSel === id ? null : this.state.periodoSel });
    saveList(K.periodos, periodos);
    notificar("Bimestre «" + p.nombre + "» eliminado; las situaciones se conservan", ancla);
  }

  ordenarPor(col) {
    this.setState(s => ({ orden: { col, dir: s.orden.col === col ? -s.orden.dir : (col === "nombre" || col === "estado" ? 1 : -1) } }));
  }

  /* ----- render ----- */
  render(_, s) {
    const hoy = todayLocal();
    const v = (el) => this.context.ver("seguimiento", el);
    const cursoPorId = new Map(s.cursos.map(c => [c.id, c]));
    const periodo = this.periodoVista(hoy);
    const estPer = periodo ? estadoPeriodo(periodo, hoy) : null;
    // Se pueden registrar situaciones si lo que se ve incluye el día de hoy.
    const editable = !periodo || estPer === "actual";

    // Situaciones del bimestre, agrupadas por estudiante (se calcula una vez por render).
    const sitsDe = new Map();
    s.situaciones.forEach(sit => {
      if (!regEnPeriodo(sit, periodo)) return;
      if (!sitsDe.has(sit.estudianteId)) sitsDe.set(sit.estudianteId, []);
      sitsDe.get(sit.estudianteId).push(sit);
    });
    const SIN = [];
    const sitsDeEst = (id) => sitsDe.get(id) || SIN;
    const semDe = (id) => semaforo(sitsDeEst(id));

    const estudiantesVista = s.view === "todos" ? s.estudiantes : s.estudiantes.filter(e => e.cursoId === s.view);
    const q = s.search.trim().toLowerCase();
    const conteo = { rojo: 0, amarillo: 0, verde: 0 };
    estudiantesVista.forEach(e => { conteo[semDe(e.id)]++; });

    // Tarjetas: las de más situaciones sin solucionar van primero.
    const pesos = new Map(estudiantesVista.map(e => { const c = contar(sitsDeEst(e.id)); return [e.id, c]; }));
    let ordenados = estudiantesVista.slice().sort((a, b) => {
      const A = pesos.get(a.id), B = pesos.get(b.id);
      return B.noSol - A.noSol || B.proceso - A.proceso || B.total - A.total || a.nombre.localeCompare(b.nombre);
    });
    // Con la ficha abierta, el orden se congela; al cerrarla, la tarjeta se desliza a su nuevo puesto.
    if (s.viewingId && this.ordenFijo) {
      const idx = new Map(this.ordenFijo.map((id, i) => [id, i]));
      ordenados.sort((a, b) => (idx.has(a.id) ? idx.get(a.id) : 1e9) - (idx.has(b.id) ? idx.get(b.id) : 1e9));
    } else this.ordenFijo = ordenados.map(e => e.id);
    const filtrados = q ? ordenados.filter(e => e.nombre.toLowerCase().includes(q)) : ordenados;

    const viendo = s.viewingId ? s.estudiantes.find(e => e.id === s.viewingId) : null;
    const cursoVista = s.view !== "todos" ? cursoPorId.get(s.view) : null;
    const verBarra = v("barra");
    const probPorId = new Map(s.problematicas.map(p => [p.id, p]));
    const ctx = { hoy, periodo, estPer, editable, sitsDeEst, semDe, cursoPorId, estudiantesVista, probPorId };

    return html`
<div class="sg-raiz" style="min-height:var(--alto-vista,100vh);background:${FONDO};display:flex;flex-direction:column;">

  ${v("encabezado") && html`
  <${ModuleHeader} tema=${TEMA} titulo="Seguimiento de Estudiantes" compacto>
    <button onClick=${this.openProblematicasModal} class="solo-amplio" style="padding:9px 14px;border-radius:8px;border:1.5px dashed oklch(60% 0.03 25 / 0.5);background:transparent;color:oklch(85% 0.02 25);font-size:13px;font-weight:600;cursor:pointer;flex-shrink:0;font-family:inherit;">Problemáticas</button>
    ${this.renderMenuAgregar()}
  <//>`}

  <div class="sg-cuerpo">
    ${verBarra && s.barraAbierta && html`
      <div class="sg-velo" onClick=${() => this.setState({ barraAbierta: false })}></div>
      ${this.renderBarra(hoy, periodo)}`}

    <main style="flex:1;min-width:0;padding:20px clamp(16px,3.5vw,36px) 70px;box-sizing:border-box;">
      <div style="max-width:880px;margin:0 auto;">
      ${!s.loaded ? html`<${Cargando} color="oklch(50% 0.02 25)"/>`
      : s.cursos.length === 0 ? html`
        <div style="text-align:center;padding:60px 20px;">
          <div style="display:inline-block;font-family:'Fraunces',serif;font-style:italic;font-size:15px;color:oklch(50% 0.02 25);border:1.5px dashed oklch(85% 0.02 20);border-radius:10px;padding:18px 26px;">Crea tu primer curso para comenzar el seguimiento.</div>
          <div style="margin-top:16px;display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
            <button onClick=${() => this.abrirCursoModal()} style="padding:11px 22px;border-radius:8px;border:none;background:${ACENTO_BG};color:oklch(97% 0.02 25);font-size:14px;font-weight:700;cursor:pointer;">+ Crear curso</button>
            <button onClick=${(e) => this.importarPlanilla(lugar(e))} style="padding:11px 18px;border-radius:8px;border:1.5px dashed oklch(75% 0.05 25);background:transparent;color:${ACENTO};font-size:14px;font-weight:700;cursor:pointer;">Importar de Planilla de Notas</button>
          </div>
        </div>`
      : html`
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:16px;flex-wrap:wrap;">
          ${verBarra ? html`
            <button onClick=${() => this.setState(st => ({ barraAbierta: !st.barraAbierta }))} aria-label="Mostrar cursos" title="Cursos y bimestres" style="display:flex;align-items:center;gap:7px;padding:8px 12px;border-radius:9px;border:1.5px solid ${BORDE};background:${PAPEL};color:${TINTA};font-size:13px;font-weight:700;cursor:pointer;font-family:inherit;">${I.menu}<span>Cursos</span></button>`
          : html`
            <select value=${s.view} onChange=${(e) => this.elegir(e.target.value)} style="${INPUT}width:auto;padding:8px 10px;">
              <option value="todos">Todos los cursos</option>
              ${s.cursos.map(c => html`<option key=${c.id} value=${c.id}>${c.nombre}</option>`)}
            </select>`}
          <div style="flex:1;min-width:180px;display:flex;align-items:center;gap:10px;">
            <span style="width:12px;height:30px;border-radius:4px;background:${cursoVista ? cursoVista.color : ACENTO_BG};flex:none;"></span>
            <div style="min-width:0;">
              <div style="font-family:'Fraunces',serif;font-size:clamp(20px,3vw,25px);font-weight:600;color:${TINTA};line-height:1.15;">${cursoVista ? cursoVista.nombre : "Todos los cursos"}</div>
              <div style="font-size:12.5px;color:${TINTA2};margin-top:2px;">${plural(estudiantesVista.length, "estudiante")}${cursoVista && cursoVista.descripcion ? " · " + cursoVista.descripcion : ""}</div>
            </div>
            ${cursoVista && html`<button onClick=${() => this.abrirCursoModal(cursoVista)} title="Editar curso" aria-label="Editar curso" class="sg-puntos">${I.lapiz}</button>`}
          </div>
          ${this.renderSelectorPeriodo(periodo, hoy)}
        </div>

        ${periodo && estPer !== "actual" && html`
          <div role="status" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:-4px 0 16px;padding:10px 14px;border-radius:11px;background:color-mix(in oklab, ${periodo.color} 12%, ${PAPEL});border:1px solid color-mix(in oklab, ${periodo.color} 35%, ${BORDE});font-size:13px;color:${TINTA};">
            <span style="width:10px;height:10px;border-radius:50%;background:${periodo.color};flex:none;"></span>
            <span style="flex:1;min-width:200px;">${estPer === "terminado"
              ? html`<b>${periodo.nombre}</b> terminó el ${fechaCorta(periodo.fin)} y quedó guardado. Aquí están sus situaciones para consultar.`
              : html`<b>${periodo.nombre}</b> aún no empieza (${fechaCorta(periodo.inicio)}).`}</span>
            <button onClick=${(e) => this.elegirPeriodo(null, lugar(e))} style="padding:6px 11px;border-radius:8px;border:1px solid ${BORDE};background:${PAPEL};color:${ACENTO};font-size:12.5px;font-weight:700;cursor:pointer;font-family:inherit;">Ir al bimestre en curso</button>
          </div>`}

        ${v("vistas") && html`
        <div class="sg-sub" role="tablist" style="margin-bottom:16px;">
          <button role="tab" aria-selected=${s.subview === "listado"} class=${s.subview === "listado" ? "on" : ""} onClick=${() => this.setState({ subview: "listado" })}>Listado</button>
          <button role="tab" aria-selected=${s.subview === "tablas"} class=${s.subview === "tablas" ? "on" : ""} onClick=${() => this.setState({ subview: "tablas" })}>Seguimiento</button>
        </div>`}

        ${v("resumen") && html`
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin-bottom:18px;">
          ${SEMS.map(k => html`
            <div key=${k} onClick=${() => this.setState({ subview: "tablas", filtroSem: k })} title="Ver en la tabla" style="background:${SEM[k].bg};border-radius:8px;padding:12px 14px;cursor:pointer;">
              <div style="font-family:'IBM Plex Mono',monospace;font-size:20px;font-weight:600;color:${SEM[k].text};line-height:1;">${conteo[k]}</div>
              <div style="display:flex;align-items:center;gap:6px;font-size:11px;color:${SEM[k].text};margin-top:5px;font-weight:600;"><span style="width:8px;height:8px;border-radius:50%;background:${SEM[k].color};"></span>${SEM[k].label.toLowerCase()}</div>
            </div>`)}
        </div>`}

        ${s.subview === "tablas" && v("vistas") ? this.renderTablas(ctx) : html`
          ${estudiantesVista.length === 0 ? html`
            <div style="text-align:center;padding:52px 20px;">
              <span style="display:inline-block;font-family:'Fraunces',serif;font-style:italic;font-size:14px;color:oklch(50% 0.02 25);border:1.5px dashed oklch(85% 0.02 20);border-radius:8px;padding:12px 22px;">Aún no hay estudiantes en este listado</span>
              <div style="margin-top:14px;"><button onClick=${(e) => this.openEstModal(lugar(e))} style="padding:10px 18px;border-radius:8px;border:1.5px solid ${ACENTO};background:transparent;color:${ACENTO};font-size:13.5px;font-weight:700;cursor:pointer;">+ Nuevo estudiante</button></div>
            </div>`
          : v("buscador") && html`
            <input type="text" value=${s.search} onInput=${(e) => this.setState({ search: e.target.value })} placeholder="Buscar estudiante…" style="width:100%;padding:10px 14px;border:1.5px solid oklch(85% 0.02 20);border-radius:8px;font-size:14px;box-sizing:border-box;background:${PAPEL};color:${TINTA};margin-bottom:14px;font-family:inherit;"/>`}

          ${q && estudiantesVista.length > 0 && filtrados.length === 0 && html`
            <div style="text-align:center;padding:30px 20px;">
              <span style="font-size:13.5px;color:oklch(50% 0.02 25);font-style:italic;font-family:'Fraunces',serif;">Sin resultados para "${s.search}"</span>
            </div>`}

          <div class="sg-grid" ref=${this.gridRef}>
            ${filtrados.map(e => this.renderTarjeta(e, ctx))}
          </div>
        `}
      `}
      </div>
    </main>
  </div>

  ${s.cursoModal && this.renderCursoModal()}
  ${s.estModalOpen && this.renderEstModal()}
  ${s.problematicasModalOpen && this.renderProblematicasModal()}
  ${s.periodoModal && this.renderPeriodoModal()}
  ${viendo && this.renderSlide(viendo, cursoPorId.get(viendo.cursoId), ctx)}
  ${s.editSitId && this.renderEditarSituacion()}
  ${s.informe && this.renderInformeModal()}
</div>`;
  }

  /* ----- botón "+ Agregar" del encabezado ----- */
  renderMenuAgregar() {
    const abierto = this.state.menu === "agregar";
    const op = (icono, titulo, sub, fn, extra) => html`
      <button role="menuitem" onClick=${fn}>
        <span style="color:${ACENTO};display:flex;flex:none;">${icono}</span>
        <span style="flex:1;min-width:0;"><span style="display:flex;align-items:center;gap:6px;">${titulo}${extra}</span><span class="sg-op-sub">${sub}</span></span>
      </button>`;
    return html`
      <div style="position:relative;flex-shrink:0;">
        <button onClick=${() => this.setState(st => ({ menu: st.menu === "agregar" ? null : "agregar" }))} aria-haspopup="menu" aria-expanded=${abierto} class="h-bg"
          style="display:flex;align-items:center;gap:6px;padding:9px 14px;border-radius:8px;border:none;background:${ACENTO_BG};--hbg:oklch(45% 0.19 25);color:oklch(97% 0.02 25);font-size:13.5px;font-weight:700;cursor:pointer;font-family:inherit;">+ Agregar ${I.flecha}</button>
        ${abierto && html`
          <div style="position:fixed;inset:0;z-index:90;" onClick=${() => this.setState({ menu: null })}></div>
          <div class="sg-menu" role="menu" style="min-width:270px;right:0;top:calc(100% + 8px);" ref=${ajustarMenu}>
            ${op(I.curso, "Crear curso", "Nombre, color y listado de estudiantes", () => this.abrirCursoModal())}
            ${op(I.importar, "Importar curso", "Desde la Planilla de Notas", (e) => this.importarPlanilla(lugar(e)),
              html`<span style="font-size:10px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;padding:2px 6px;border-radius:5px;background:oklch(94% 0.05 80);color:${SEM.amarillo.text};">Pronto</span>`)}
            ${op(I.persona, "Nuevo estudiante", "Añadir a un curso que ya existe", (e) => this.openEstModal(lugar(e)))}
            <div style="height:1px;background:${BORDE};margin:5px 4px;"></div>
            ${op(I.lapiz, "Problemáticas", "Las que usas para registrar más rápido", this.openProblematicasModal)}
          </div>`}
      </div>`;
  }

  /* ----- barra lateral: cursos y bimestres ----- */
  renderBarra(hoy, periodo) {
    const s = this.state;
    const menuDe = (clave, items) => s.menu === clave && html`
      <div style="position:fixed;inset:0;z-index:90;" onClick=${(e) => { e.stopPropagation(); this.setState({ menu: null }); }}></div>
      <div class="sg-menu" onClick=${(e) => e.stopPropagation()} ref=${ajustarMenu}>${items}</div>`;
    const puntos = (clave) => html`
      <button class="sg-puntos" aria-label="Opciones" title="Opciones" onClick=${(e) => { e.stopPropagation(); this.setState(st => ({ menu: st.menu === clave ? null : clave })); }}>${I.puntos}</button>`;
    // Alertas (rojo y reincidente) del bimestre, por curso.
    const alertas = new Map();
    const sitsPor = new Map();
    s.situaciones.forEach(x => { if (!regEnPeriodo(x, periodo)) return; if (!sitsPor.has(x.estudianteId)) sitsPor.set(x.estudianteId, []); sitsPor.get(x.estudianteId).push(x); });
    s.estudiantes.forEach(e => { const k = semaforo(sitsPor.get(e.id) || []); if (k === "rojo") alertas.set(e.cursoId, (alertas.get(e.cursoId) || 0) + 1); });
    const cuenta = (n, alerta) => html`
      ${alerta > 0 && html`<span title=${plural(alerta, "estudiante") + " en alerta"} style="font-family:'IBM Plex Mono',monospace;font-size:11px;font-weight:700;color:${SEM.rojo.text};background:${SEM.rojo.bg};padding:1px 6px;border-radius:999px;">${alerta}</span>`}
      <span style="font-family:'IBM Plex Mono',monospace;font-size:11px;color:${TINTA3};">${n}</span>`;
    const totalAlertas = Array.from(alertas.values()).reduce((a, b) => a + b, 0);

    return html`
    <aside class="sg-barra" aria-label="Cursos y bimestres">
      <div style="display:flex;align-items:center;justify-content:space-between;margin:0 4px 10px;">
        <div style=${SECCION}>Tus cursos</div>
        <button onClick=${() => this.setState({ barraAbierta: false })} class="sg-puntos" aria-label="Esconder barra" title="Esconder">${I.cerrar}</button>
      </div>

      <div class=${"sg-item" + (s.view === "todos" ? " on" : "")} onClick=${() => this.elegir("todos")}>
        <span style="width:14px;height:14px;border-radius:4px;background:conic-gradient(${(s.cursos.length ? s.cursos.map(c => c.color) : [ACENTO_BG, ACENTO_BG]).concat(s.cursos.length === 1 ? [s.cursos[0].color] : []).join(",")});flex:none;"></span>
        <span style="flex:1;font-weight:700;font-size:14px;">Todos</span>
        ${cuenta(s.estudiantes.length, totalAlertas)}
      </div>

      ${s.cursos.map(c => {
        const clave = "c:" + c.id;
        const n = s.estudiantes.filter(e => e.cursoId === c.id).length;
        return html`
        <div key=${c.id} class=${"sg-item" + (s.view === c.id ? " on" : "")} onClick=${() => this.elegir(c.id)} style=${s.view === c.id ? "box-shadow:inset 3px 0 0 " + c.color + ";" : ""}>
          <span style="width:14px;height:14px;border-radius:4px;background:${c.color};flex:none;"></span>
          <span style="flex:1;min-width:0;font-weight:700;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${c.nombre}</span>
          ${cuenta(n, alertas.get(c.id) || 0)}
          ${puntos(clave)}
          ${menuDe(clave, html`
            <button onClick=${() => this.abrirCursoModal(c)}>${I.lapiz} Editar nombre, color y estudiantes</button>
            <button onClick=${(e) => this.openEstModal(lugar(e), c.id)}>${I.persona} Añadir estudiantes</button>
            <button class="peligro" onClick=${(e) => this.eliminarCurso(c.id, lugar(e))}>${I.basura} Eliminar curso</button>`)}
        </div>`;
      })}

      <button onClick=${() => this.abrirCursoModal()} style="width:100%;margin-top:8px;padding:10px;border-radius:9px;border:1.5px dashed oklch(80% 0.03 25);background:transparent;color:${ACENTO};font-size:13.5px;font-weight:700;cursor:pointer;font-family:inherit;">+ Curso</button>

      ${this.renderBarraPeriodos(hoy, periodo, menuDe, puntos)}
    </aside>`;
  }

  renderBarraPeriodos(hoy, actual, menuDe, puntos) {
    const s = this.state;
    const orden = this.periodosOrden();
    const vigentes = orden.filter(p => estadoPeriodo(p, hoy) !== "terminado");
    const terminados = orden.filter(p => estadoPeriodo(p, hoy) === "terminado").reverse();
    const fila = (p) => {
      const est = estadoPeriodo(p, hoy);
      const clave = "b:" + p.id;
      const sel = actual && actual.id === p.id;
      return html`
        <div key=${p.id} class=${"sg-item" + (sel ? " on" : "")} aria-current=${sel ? "true" : null}
          style="padding:6px 6px 6px 9px;${sel ? "box-shadow:inset 3px 0 0 " + p.color + ";background:color-mix(in oklab, " + p.color + " 13%, " + PAPEL + ");" : ""}"
          onClick=${(e) => this.elegirPeriodo(est === "actual" ? null : p.id, lugar(e))}>
          <span style="width:10px;height:10px;border-radius:50%;background:${p.color};flex:none;${sel ? "box-shadow:0 0 0 3px color-mix(in oklab, " + p.color + " 28%, transparent);" : "opacity:.75;"}"></span>
          <span style="flex:1;min-width:0;">
            <span style="display:block;font-size:13.5px;font-weight:${sel ? 800 : 600};color:${sel ? TINTA : TINTA2};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${p.nombre}${sel ? html` <span style="font-size:10px;font-weight:800;color:${ACENTO};letter-spacing:.05em;">· VIENDO</span>` : ""}</span>
            <span style="display:block;font-size:11px;color:${TINTA3};white-space:nowrap;">${est === "actual" ? "En curso · " : est === "proximo" ? "Próximo · " : ""}${rangoCorto(p)}</span>
          </span>
          ${puntos(clave)}
          ${menuDe(clave, html`
            <button onClick=${() => this.abrirPeriodoModal(p)}>${I.lapiz} Editar fechas, nombre y color</button>
            <button class="peligro" onClick=${(e) => this.eliminarPeriodo(p.id, lugar(e))}>${I.basura} Eliminar bimestre</button>`)}
        </div>`;
    };
    return html`
      <div style="height:1px;background:${BORDE};margin:14px 4px 10px;"></div>
      <div style="display:flex;align-items:center;justify-content:space-between;margin:0 4px 6px;">
        <div style="${SECCION}display:flex;align-items:center;gap:6px;">${I.calendario} Bimestres</div>
        <button onClick=${() => this.abrirPeriodoModal()} title="Nuevo bimestre" style="border:none;background:transparent;color:${ACENTO};font-size:12.5px;font-weight:800;cursor:pointer;font-family:inherit;padding:4px 6px;border-radius:6px;">+ Bimestre</button>
      </div>
      ${!orden.length && html`
        <div style="font-size:12px;color:${TINTA3};line-height:1.45;margin:0 6px 4px;">Crea tus bimestres con inicio y cierre: el semáforo arranca de nuevo en cada uno y los anteriores quedan guardados.</div>`}
      ${vigentes.map(fila)}
      ${terminados.length > 0 && html`
        <button onClick=${() => this.setState(st => ({ verTerminados: !st.verTerminados }))} aria-expanded=${s.verTerminados}
          style="width:100%;display:flex;align-items:center;gap:6px;padding:6px 9px;border:none;background:transparent;color:${TINTA2};font-size:12px;font-weight:700;cursor:pointer;font-family:inherit;border-radius:8px;">
          <span style="display:inline-block;transition:transform .15s;transform:rotate(${s.verTerminados ? 90 : 0}deg);">▸</span> Terminados · guardados (${terminados.length})
        </button>
        ${s.verTerminados && terminados.map(fila)}`}
      ${orden.length > 0 && html`
        <div class=${"sg-item" + (s.periodoSel === "todas" ? " on" : "")} onClick=${(e) => this.elegirPeriodo("todas", lugar(e))} style="padding:6px 9px;">
          <span style="color:${TINTA3};display:flex;">${I.calendario}</span>
          <span style="flex:1;font-size:13px;font-weight:600;color:${TINTA2};">Todas las fechas</span>
        </div>`}`;
  }

  /* ----- selector de bimestre (junto al título) ----- */
  renderSelectorPeriodo(periodo, hoy) {
    const s = this.state;
    if (!s.periodos.length) return html`
      <button onClick=${() => this.abrirPeriodoModal()} title="Crea tus bimestres: el semáforo se reinicia en cada uno"
        style="display:flex;align-items:center;gap:7px;padding:9px 14px;border-radius:10px;border:1.5px dashed oklch(75% 0.05 25);background:transparent;color:${ACENTO};font-size:13px;font-weight:700;cursor:pointer;font-family:inherit;">${I.calendario} + Crear bimestre</button>`;
    const abierto = s.menu === "per";
    const est = periodo ? estadoPeriodo(periodo, hoy) : null;
    const orden = this.periodosOrden();
    const grupos = [["actual", "En curso"], ["proximo", "Próximos"], ["terminado", "Terminados · guardados"]]
      .map(([e, t]) => [t, orden.filter(p => estadoPeriodo(p, hoy) === e)]).filter(g => g[1].length);
    const item = (p) => {
      const on = periodo && periodo.id === p.id;
      return html`<button key=${p.id} role="menuitemradio" aria-checked=${!!on} onClick=${(e) => this.elegirPeriodo(estadoPeriodo(p, hoy) === "actual" ? null : p.id, lugar(e))}>
        <span style="width:10px;height:10px;border-radius:50%;background:${p.color};flex:none;"></span>
        <span style="flex:1;min-width:0;"><span style="display:block;">${p.nombre}</span><span style="display:block;font-size:11.5px;font-weight:500;color:${TINTA3};">${rangoCorto(p)}</span></span>
        ${on && I.check}
      </button>`;
    };
    return html`
      <div style="position:relative;flex:none;">
        <button onClick=${() => this.setState(st => ({ menu: st.menu === "per" ? null : "per" }))} aria-haspopup="menu" aria-expanded=${abierto} title="Cambiar de bimestre"
          style="display:flex;align-items:center;gap:10px;padding:7px 12px 7px 10px;border-radius:11px;border:1.5px solid ${periodo ? "color-mix(in oklab, " + periodo.color + " 45%, " + BORDE + ")" : BORDE};background:${periodo ? "color-mix(in oklab, " + periodo.color + " 9%, " + PAPEL + ")" : PAPEL};cursor:pointer;font-family:inherit;text-align:left;max-width:300px;">
          <span style="width:12px;height:12px;border-radius:50%;flex:none;background:${periodo ? periodo.color : "conic-gradient(" + orden.map(p => p.color).concat(orden.length === 1 ? [orden[0].color] : []).join(",") + ")"};${est === "actual" ? "box-shadow:0 0 0 3px color-mix(in oklab, " + periodo.color + " 25%, transparent);" : ""}"></span>
          <span style="min-width:0;">
            <span style="display:flex;align-items:center;gap:6px;font-size:13.5px;font-weight:800;color:${TINTA};white-space:nowrap;">
              ${periodo ? periodo.nombre : "Todas las fechas"}
              ${est && html`<span style="font-size:10px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;padding:2px 6px;border-radius:5px;background:${est === "actual" ? SEM.verde.bg : est === "terminado" ? "oklch(93% 0.01 25)" : SEM.amarillo.bg};color:${est === "actual" ? SEM.verde.text : est === "terminado" ? TINTA2 : SEM.amarillo.text};">${ESTADO_P[est]}</span>`}
            </span>
            <span style="display:block;font-size:11.5px;color:${TINTA2};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${periodo ? avancePeriodo(periodo, hoy) : "Historial completo sin reiniciar"}</span>
          </span>
          <span style="flex:none;color:${TINTA3};display:flex;">${I.flecha}</span>
        </button>
        ${abierto && html`
          <div style="position:fixed;inset:0;z-index:90;" onClick=${() => this.setState({ menu: null })}></div>
          <div class="sg-menu" role="menu" style="min-width:260px;max-height:70vh;overflow-y:auto;" ref=${ajustarMenu}>
            ${grupos.map(([t, ps]) => html`
              <div style="font-size:10.5px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:${TINTA3};padding:8px 10px 3px;">${t}</div>
              ${ps.map(item)}`)}
            <div style="height:1px;background:${BORDE};margin:5px 4px;"></div>
            <button role="menuitemradio" aria-checked=${!periodo} onClick=${(e) => this.elegirPeriodo("todas", lugar(e))}>${I.calendario} <span style="flex:1;">Todas las fechas</span>${!periodo && I.check}</button>
            ${periodo && html`<button onClick=${() => this.abrirPeriodoModal(periodo)}>${I.lapiz} Editar «${periodo.nombre}»</button>`}
            <button onClick=${() => this.abrirPeriodoModal()} style="color:${ACENTO};">+ Nuevo bimestre</button>
          </div>`}
      </div>`;
  }

  /* ----- tarjeta del estudiante ----- */
  renderTarjeta(e, { sitsDeEst, semDe, cursoPorId, probPorId }) {
    const curso = cursoPorId.get(e.cursoId);
    const semKey = semDe(e.id);
    const sem = SEM[semKey];
    const sits = sitsDeEst(e.id);
    const c = contar(sits);
    const abrir = () => this.openSlide(e.id);
    return html`
      <div key=${e.id} data-est=${e.id} class="sg-tarjeta" role="button" tabIndex="0" onClick=${abrir}
        onKeyDown=${(ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); abrir(); } }}
        aria-label=${e.nombre + " · " + sem.label + " · " + plural(c.total, "situación", "situaciones")}
        style="background:${sem.bg};border-color:color-mix(in oklab, ${sem.color} 45%, transparent);">
        <span style="position:absolute;left:0;top:10px;bottom:10px;width:4px;border-radius:0 3px 3px 0;background:${sem.color};"></span>
        <div style="display:flex;align-items:flex-start;gap:9px;">
          <span class="sg-num" title=${plural(c.total, "situación registrada", "situaciones registradas")} style="background:${sem.color};color:${semKey === "amarillo" ? "oklch(25% 0.05 80)" : "oklch(98% 0.01 25)"};">${c.total}</span>
          <div style="flex:1;min-width:0;">
            <div style="font-size:13.5px;font-weight:800;color:${TINTA};line-height:1.25;">${e.nombre}</div>
            ${this.state.view === "todos" && curso && html`<div style="display:flex;align-items:center;gap:5px;font-size:11px;color:${TINTA2};margin-top:2px;"><span style="width:7px;height:7px;border-radius:2px;background:${curso.color};"></span>${curso.nombre}</div>`}
          </div>
        </div>
        <div class="sg-res" style="color:${sits.length ? TINTA2 : TINTA3};${sits.length ? "" : "font-style:italic;"}">${resumenSits(sits, probPorId)}</div>
        ${c.noSol > 0 && html`<div style="font-size:11px;font-weight:800;color:${sem.text};">${plural(c.noSol, "sin solucionar", "sin solucionar")}${c.proceso ? " · " + c.proceso + " en proceso" : ""}</div>`}
        ${semKey === "rojo" && html`
          <button class="sg-pdf h-bg" onClick=${(ev) => { ev.stopPropagation(); this.abrirInforme(e); }} title="Descargar informe en PDF"
            style="background:${sem.color};--hbg:oklch(44% 0.19 25);color:oklch(98% 0.01 25);">${I.importar} Informe PDF</button>`}
      </div>`;
  }

  /* ----- tablas: general por curso y por estudiante ----- */
  renderTablas({ estudiantesVista, sitsDeEst, semDe, cursoPorId, periodo }) {
    const s = this.state;
    const barra = (pct, color) => html`
      <div style="display:flex;align-items:center;gap:8px;min-width:120px;">
        <div style="flex:1;height:8px;border-radius:4px;background:oklch(92% 0.015 25);overflow:hidden;"><div style="height:100%;width:${pct}%;background:${color};border-radius:4px;"></div></div>
        <span style="font-family:'IBM Plex Mono',monospace;font-size:12px;width:38px;text-align:right;">${pct}%</span>
      </div>`;
    const pct = (a, b) => b ? Math.round(a * 100 / b) : 0;

    // General: una fila por curso (para comparar), con el total al final.
    const filasG = s.cursos.map(c => {
      const ests = s.estudiantes.filter(e => e.cursoId === c.id);
      const sem = { rojo: 0, amarillo: 0, verde: 0 };
      let sits = [];
      ests.forEach(e => { sem[semDe(e.id)]++; sits = sits.concat(sitsDeEst(e.id)); });
      return { c, n: ests.length, sem, ...contar(sits), conSit: ests.filter(e => sitsDeEst(e.id).length > 0).length };
    });
    const tot = filasG.reduce((a, f) => ({
      n: a.n + f.n, rojo: a.rojo + f.sem.rojo, amarillo: a.amarillo + f.sem.amarillo, verde: a.verde + f.sem.verde,
      total: a.total + f.total, arreglo: a.arreglo + f.arreglo
    }), { n: 0, rojo: 0, amarillo: 0, verde: 0, total: 0, arreglo: 0 });
    const celdaSem = (k, n) => html`<td class="num" style="color:${n ? SEM[k].text : TINTA3};font-weight:${n ? 800 : 400};">${n}</td>`;
    const thSem = (k) => html`<th class="num" style="text-align:right;"><span style="display:inline-flex;align-items:center;gap:5px;"><span style="width:8px;height:8px;border-radius:50%;background:${SEM[k].color};"></span>${SEM[k].label}</span></th>`;

    // Por estudiante.
    const conteo = { todos: estudiantesVista.length, rojo: 0, amarillo: 0, verde: 0 };
    const filasE = estudiantesVista.map(e => {
      const sits = sitsDeEst(e.id);
      const semKey = semDe(e.id);
      conteo[semKey]++;
      const ultima = sits.reduce((m, x) => Math.max(m, x.fecha), 0);
      return { e, semKey, score: puntaje(sits), ultima, ...contar(sits), curso: cursoPorId.get(e.cursoId) };
    });
    const { col, dir } = s.orden;
    const comparar = (a, b) => {
      if (col === "nombre") return a.e.nombre.localeCompare(b.e.nombre);
      if (col === "estado") return SEVERIDAD[a.semKey] - SEVERIDAD[b.semKey] || a.score - b.score;
      return a[col] - b[col];
    };
    const lista = filasE
      .filter(f => s.filtroSem === "todos" || f.semKey === s.filtroSem)
      .sort((a, b) => comparar(a, b) * dir || a.e.nombre.localeCompare(b.e.nombre));
    const th = (id, label, num) => html`<th class=${"ord" + (num ? " num" : "")} onClick=${() => this.ordenarPor(id)} aria-sort=${col === id ? (dir > 0 ? "ascending" : "descending") : "none"} style=${num ? "text-align:right;" : ""}>${label}${col === id ? (dir > 0 ? " ▲" : " ▼") : ""}</th>`;
    const chip = (id, label, color) => html`
      <button class=${"sg-chip" + (s.filtroSem === id ? " on" : "")} onClick=${() => this.setState({ filtroSem: id })} style=${s.filtroSem === id ? "color:" + color + ";background:color-mix(in oklab, " + color + " 10%, " + PAPEL + ");" : ""}>${label} · ${conteo[id]}</button>`;
    const nombrePer = periodo ? periodo.nombre : "todas las fechas";

    return html`
      <section style="margin-bottom:26px;">
        <div style="display:flex;align-items:baseline;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
          <div style=${SECCION}>Seguimiento general · ${nombrePer}</div>
          <div style="font-size:12px;color:${TINTA3};">Toca un curso para verlo</div>
        </div>
        <div class="sg-tabla-wrap">
          <table class="sg-tabla">
            <thead><tr>
              <th>Curso</th><th class="num" style="text-align:right;">Estudiantes</th>
              ${thSem("rojo")}${thSem("amarillo")}${thSem("verde")}
              <th class="num" style="text-align:right;">Situaciones</th><th>Resueltas</th>
            </tr></thead>
            <tbody>
              ${filasG.map(f => html`
                <tr key=${f.c.id} class="fila" onClick=${() => this.setState({ view: f.c.id })} style=${s.view === f.c.id ? "outline:2px solid " + f.c.color + ";outline-offset:-2px;" : ""}>
                  <td><span style="display:inline-flex;align-items:center;gap:8px;font-weight:700;"><span style="width:10px;height:10px;border-radius:3px;background:${f.c.color};"></span>${f.c.nombre}</span></td>
                  <td class="num">${f.n}</td>
                  ${celdaSem("rojo", f.sem.rojo)}${celdaSem("amarillo", f.sem.amarillo)}${celdaSem("verde", f.sem.verde)}
                  <td class="num">${f.total}</td>
                  <td>${f.total ? barra(pct(f.arreglo, f.total), pct(f.arreglo, f.total) >= 70 ? SEM.verde.color : pct(f.arreglo, f.total) >= 40 ? SEM.amarillo.color : SEM.rojo.color) : html`<span style="color:${TINTA3};font-size:12.5px;">—</span>`}</td>
                </tr>`)}
              ${filasG.length > 1 && html`
                <tr class="total">
                  <td>Total</td><td class="num">${tot.n}</td>
                  ${celdaSem("rojo", tot.rojo)}${celdaSem("amarillo", tot.amarillo)}${celdaSem("verde", tot.verde)}
                  <td class="num">${tot.total}</td>
                  <td>${tot.total ? barra(pct(tot.arreglo, tot.total), ACENTO_BG) : ""}</td>
                </tr>`}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <div style="display:flex;align-items:baseline;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
          <div style=${SECCION}>Por estudiante · ${s.view === "todos" ? "todos los cursos" : (cursoPorId.get(s.view) || {}).nombre}</div>
          <div style="font-size:12px;color:${TINTA3};">Toca un estudiante para ver su detalle</div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">
          ${chip("todos", "Todos", ACENTO)}${chip("rojo", SEM.rojo.label, SEM.rojo.text)}${chip("amarillo", SEM.amarillo.label, SEM.amarillo.text)}${chip("verde", SEM.verde.label, SEM.verde.text)}
        </div>
        ${lista.length === 0 ? html`
          <div style="text-align:center;padding:30px 20px;font-family:'Fraunces',serif;font-style:italic;font-size:14px;color:oklch(50% 0.02 25);">${estudiantesVista.length ? "Ningún estudiante en este grupo" : "Aún no hay estudiantes en este listado"}</div>`
        : html`
        <div class="sg-tabla-wrap">
          <table class="sg-tabla">
            <thead><tr>
              <th style="width:28px;">#</th>${th("nombre", "Estudiante")}
              ${s.view === "todos" && html`<th>Curso</th>`}
              ${th("total", "Situaciones", true)}${th("noSol", "No solucionadas", true)}${th("proceso", "En proceso", true)}${th("arreglo", "Arregladas", true)}${th("ultima", "Última")}${th("estado", "Estado")}
            </tr></thead>
            <tbody>
              ${lista.map((f, i) => {
                const sm = SEM[f.semKey];
                return html`
                <tr key=${f.e.id} class="fila" onClick=${() => this.openSlide(f.e.id)}>
                  <td style="font-family:'IBM Plex Mono',monospace;font-size:12px;color:${TINTA3};">${i + 1}</td>
                  <td style="font-weight:700;color:${sm.color};">${f.e.nombre}</td>
                  ${s.view === "todos" && html`<td><span style="display:inline-flex;align-items:center;gap:6px;font-size:12.5px;color:${TINTA2};"><span style="width:8px;height:8px;border-radius:2px;background:${f.curso ? f.curso.color : BORDE};"></span>${f.curso ? f.curso.nombre : ""}</span></td>`}
                  <td class="num">${f.total}</td>
                  <td class="num" style="color:${f.noSol ? SEM.rojo.text : TINTA3};font-weight:${f.noSol ? 800 : 400};">${f.noSol}</td>
                  <td class="num" style="color:${f.proceso ? SEM.amarillo.text : TINTA3};">${f.proceso}</td>
                  <td class="num" style="color:${f.arreglo ? SEM.verde.text : TINTA3};">${f.arreglo}</td>
                  <td style="font-size:12.5px;color:${TINTA2};white-space:nowrap;">${f.ultima ? new Date(f.ultima).toLocaleDateString("es-CO", { day: "numeric", month: "short" }) : "—"}</td>
                  <td><span style="display:inline-flex;align-items:center;gap:5px;font-size:11px;font-weight:800;padding:3px 9px;border-radius:999px;background:${sm.bg};color:${sm.text};white-space:nowrap;"><span style="width:7px;height:7px;border-radius:50%;background:${sm.color};"></span>${sm.label}</span></td>
                </tr>`;
              })}
            </tbody>
          </table>
        </div>`}
      </section>`;
  }

  /* ----- modales ----- */
  renderCursoModal() {
    const cm = this.state.cursoModal;
    const cerrar = () => this.setState({ cursoModal: null });
    const quitados = new Set(cm.quitados);
    return html`
    <div onClick=${enFondo(cerrar)} style=${MODAL_FONDO}>
      <div role="dialog" aria-label=${cm.editId ? "Editar curso" : "Nuevo curso"} style="${MODAL_CAJA}max-width:480px;border-top-color:${cm.color};">
        <div style=${MODAL_TITULO}>${cm.editId ? "Editar curso" : "Nuevo curso"}</div>
        <div style="margin-bottom:12px;">
          <label style=${LABEL}>Nombre</label>
          <input type="text" value=${cm.nombre} onInput=${(e) => this.setCurso("nombre", e.target.value)} placeholder="Décimo A" style=${INPUT}/>
        </div>
        <div style="margin-bottom:14px;">
          <label style=${LABEL}>Descripción <span style=${NOTA}>· opcional</span></label>
          <input type="text" value=${cm.descripcion} onInput=${(e) => this.setCurso("descripcion", e.target.value)} placeholder="Convivencia y disciplina" style=${INPUT}/>
        </div>
        <div style="margin-bottom:16px;">
          <label style="${LABEL}margin-bottom:8px;">Color</label>
          <${SelectorColor} valor=${cm.color} onCambio=${(c) => this.setCurso("color", c)} colores=${COLORS} papel=${PAPEL} tinta=${TINTA}/>
        </div>
        ${cm.editId && html`
          <div style="margin-bottom:14px;">
            <label style=${LABEL}>Estudiantes inscritos <span style=${NOTA}>· ${cm.ests.length - quitados.size} de ${cm.ests.length}</span></label>
            ${cm.ests.length === 0 ? html`<div style="font-size:13px;color:${TINTA3};font-style:italic;">Este curso aún no tiene estudiantes.</div>` : html`
            <div style="display:flex;flex-direction:column;gap:5px;max-height:240px;overflow-y:auto;padding-right:2px;">
              ${cm.ests.map(x => {
                const fuera = quitados.has(x.id);
                return html`
                <div key=${x.id} style="display:flex;align-items:center;gap:6px;">
                  <input type="text" value=${x.nombre} disabled=${fuera} onInput=${(e) => this.renombrarEnModal(x.id, e.target.value)} aria-label="Nombre del estudiante"
                    style="${INPUT}padding:7px 10px;font-size:13.5px;${fuera ? "text-decoration:line-through;opacity:.55;" : ""}"/>
                  <button type="button" onClick=${() => this.alternarQuitado(x.id)} title=${fuera ? "Mantener en el curso" : "Quitar del curso"}
                    style="flex:none;padding:6px 10px;border-radius:6px;border:1px solid ${fuera ? BORDE : "oklch(85% 0.05 25)"};background:transparent;color:${fuera ? ACENTO : SEM.rojo.text};font-size:12px;font-weight:700;cursor:pointer;font-family:inherit;">${fuera ? "Deshacer" : "Quitar"}</button>
                </div>`;
              })}
            </div>`}
          </div>`}
        <div style="margin-bottom:18px;">
          <label style=${LABEL}>${cm.editId ? "Añadir estudiantes" : "Estudiantes"} <span style=${NOTA}>· opcional, uno por línea</span></label>
          <textarea value=${cm.listado} onInput=${(e) => this.setCurso("listado", e.target.value)} placeholder=${"Ana García\nCarlos Martínez\nLaura Pérez"} style="${INPUT}min-height:${cm.editId ? 80 : 120}px;resize:vertical;font-family:'IBM Plex Mono',monospace;"></textarea>
          <div style="font-size:11.5px;color:${TINTA3};margin-top:5px;">${conteoTexto(cm.listado)}</div>
        </div>
        <div style="display:flex;gap:10px;">
          <button onClick=${cerrar} style=${BTN_CANCELAR}>Cancelar</button>
          <button onClick=${this.guardarCurso} style=${BTN_OK}>${cm.editId ? "Guardar cambios" : "Crear curso"}</button>
        </div>
      </div>
    </div>`;
  }

  renderEstModal() {
    const ef = this.state.estForm;
    const set = (k) => (e) => { const v = e.target.value; this.setState(st => ({ estForm: { ...st.estForm, [k]: v } })); };
    return html`
    <div onClick=${enFondo(this.closeEstModal)} style=${MODAL_FONDO}>
      <div role="dialog" aria-label="Nuevo estudiante" style=${MODAL_CAJA}>
        <div style=${MODAL_TITULO}>Nuevo estudiante</div>
        <div style="margin-bottom:12px;">
          <label style=${LABEL}>Curso</label>
          <select value=${ef.cursoId} onChange=${set("cursoId")} style=${INPUT}>
            ${this.state.cursos.map(c => html`<option key=${c.id} value=${c.id}>${c.nombre}</option>`)}
          </select>
        </div>
        <div style="margin-bottom:18px;">
          <label style=${LABEL}>Nombre <span style=${NOTA}>· o pega varios, uno por línea</span></label>
          <textarea value=${ef.listado} onInput=${set("listado")} placeholder=${"Ana García\nCarlos Martínez"} style="${INPUT}min-height:110px;resize:vertical;font-family:'IBM Plex Mono',monospace;"></textarea>
          <div style="font-size:11.5px;color:${TINTA3};margin-top:5px;">${conteoTexto(ef.listado)}</div>
        </div>
        <div style="display:flex;gap:10px;">
          <button onClick=${this.closeEstModal} style=${BTN_CANCELAR}>Cancelar</button>
          <button onClick=${this.guardarEstudiante} style=${BTN_OK}>Añadir al curso</button>
        </div>
      </div>
    </div>`;
  }

  renderProblematicasModal() {
    const s = this.state;
    return html`
    <div onClick=${enFondo(this.closeProblematicasModal)} style=${MODAL_FONDO}>
      <div role="dialog" aria-label="Problemáticas" style="${MODAL_CAJA}max-width:440px;">
        <div style="${MODAL_TITULO}margin-bottom:6px;">Problemáticas predefinidas</div>
        <div style="font-size:12.5px;color:oklch(50% 0.02 20);margin-bottom:14px;">Úsalas para registrar situaciones más rápido.</div>
        <div style="display:flex;flex-direction:column;gap:6px;margin-bottom:14px;max-height:220px;overflow-y:auto;">
          ${s.problematicas.map(p => html`
            <div key=${p.id} style="display:flex;align-items:center;gap:8px;background:oklch(94% 0.02 20);border-radius:7px;padding:8px 10px;">
              <div style="flex:1;font-size:13.5px;color:oklch(28% 0.03 20);">${p.nombre}</div>
              <button onClick=${(e) => this.eliminarProblematica(p.id, lugar(e))} aria-label=${"Eliminar " + p.nombre} class="h-c" style="width:22px;height:22px;border-radius:50%;border:none;background:transparent;color:oklch(55% 0.02 20);--hc:oklch(50% 0.18 25);cursor:pointer;font-size:14px;">×</button>
            </div>`)}
        </div>
        <form onSubmit=${(e) => { e.preventDefault(); this.agregarProblematica(lugar(e.currentTarget.querySelector("button"))); }} style="display:flex;gap:8px;">
          <input type="text" value=${s.nuevaProblematica} onInput=${(e) => this.setState({ nuevaProblematica: e.target.value })} placeholder="Nueva problemática" style="flex:1;padding:9px 12px;border:1.5px solid ${BORDE};border-radius:6px;font-size:13.5px;box-sizing:border-box;background:${PAPEL};color:${TINTA};font-family:inherit;"/>
          <button type="submit" style="padding:9px 14px;border-radius:6px;border:none;background:${ACENTO_BG};color:oklch(97% 0.02 25);font-size:13px;font-weight:700;cursor:pointer;">Añadir</button>
        </form>
        <div style="margin-top:16px;">
          <button onClick=${this.closeProblematicasModal} style="width:100%;padding:11px;background:transparent;color:${TINTA2};border:1.5px solid ${BORDE};border-radius:6px;font-size:14px;cursor:pointer;font-family:inherit;">Cerrar</button>
        </div>
      </div>
    </div>`;
  }

  renderPeriodoModal() {
    const pm = this.state.periodoModal;
    const cerrar = () => this.setState({ periodoModal: null });
    const valido = pm.inicio && pm.fin && pm.fin >= pm.inicio;
    const dias = valido ? diasEntre(pm.inicio, pm.fin) + 1 : 0;
    const FECHA = INPUT + "font-family:'IBM Plex Mono',monospace;font-size:13px;";
    return html`
    <div onClick=${enFondo(cerrar)} style=${MODAL_FONDO}>
      <div role="dialog" aria-label=${pm.editId ? "Editar bimestre" : "Nuevo bimestre"} style="${MODAL_CAJA}max-width:460px;border-top-color:${pm.color};">
        <div style="${MODAL_TITULO}margin-bottom:4px;">${pm.editId ? "Editar bimestre" : "Nuevo bimestre"}</div>
        <div style="font-size:12.5px;color:${TINTA2};margin-bottom:16px;line-height:1.45;">El semáforo arranca de nuevo en cada bimestre y, al cerrar, queda guardado. Se comparte con Diseño de Clase y Participación.</div>
        <div style="margin-bottom:12px;">
          <label style=${LABEL}>Nombre</label>
          <input type="text" value=${pm.nombre} onInput=${(e) => this.setPeriodo("nombre", e.target.value)} placeholder="Bimestre 1" style=${INPUT}/>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:6px;">
          <div><label style=${LABEL}>Inicio</label><input type="date" value=${pm.inicio} onInput=${(e) => this.setPeriodo("inicio", e.target.value)} style=${FECHA}/></div>
          <div><label style=${LABEL}>Cierre</label><input type="date" value=${pm.fin} min=${pm.inicio} onInput=${(e) => this.setPeriodo("fin", e.target.value)} style=${FECHA}/></div>
        </div>
        <div style="font-size:12px;color:${valido ? TINTA3 : SEM.rojo.text};margin-bottom:16px;">${valido ? dias + " días · unas " + Math.ceil(dias / 7) + " semanas" : "El cierre debe ser después del inicio."}</div>
        <div style="margin-bottom:18px;">
          <label style="${LABEL}margin-bottom:8px;">Color del bimestre</label>
          <${SelectorColor} valor=${pm.color} onCambio=${(c) => this.setPeriodo("color", c)} colores=${COLORES_PERIODO} papel=${PAPEL} tinta=${TINTA}/>
        </div>
        <div style="display:flex;gap:10px;">
          <button onClick=${cerrar} style=${BTN_CANCELAR}>Cancelar</button>
          <button onClick=${this.guardarPeriodo} style=${BTN_OK}>${pm.editId ? "Guardar cambios" : "Crear bimestre"}</button>
        </div>
      </div>
    </div>`;
  }

  /* ----- detalle del estudiante ----- */
  renderSlide(est, curso, { periodo, editable, hoy }) {
    const s = this.state, f = s.situacionForm;
    const todas = s.situaciones.filter(x => x.estudianteId === est.id);
    const sits = todas.filter(x => regEnPeriodo(x, periodo));
    const sem = SEM[semaforo(sits)];
    const chart = construirGrafico(sits, r => valorEstado(r.estado), r => colorEstado(r.estado));
    const historial = sits.slice().sort((a, b) => b.fecha - a.fecha);
    const probPorId = new Map(s.problematicas.map(p => [p.id, p]));
    const BTN_SEC = "padding:8px 14px;border-radius:6px;border:1px solid " + BORDE + ";background:transparent;color:" + TINTA2 + ";font-size:12.5px;font-weight:600;cursor:pointer;font-family:inherit;";
    // Resumen por bimestre.
    const porPer = this.periodosOrden().map(p => {
      const ss = todas.filter(x => regEnPeriodo(x, p));
      return { p, ...contar(ss), semKey: semaforo(ss), est: estadoPeriodo(p, hoy) };
    }).filter(r => r.est !== "proximo" || r.total);
    return html`
    <div onClick=${enFondo(this.closeSlide)} style="position:fixed;inset:0;background:oklch(15% 0.02 25 / 0.72);z-index:400;display:flex;align-items:center;justify-content:center;padding:24px;box-sizing:border-box;">
      <div style="background:${PAPEL};width:100%;max-width:720px;max-height:90vh;overflow-y:auto;border-radius:16px;box-sizing:border-box;box-shadow:0 24px 70px oklch(15% 0.03 25 / 0.5);border-top:6px solid ${sem.color};position:relative;">
        <button onClick=${this.closeSlide} aria-label="Cerrar" style="position:absolute;top:16px;right:16px;width:34px;height:34px;border-radius:50%;border:1px solid ${BORDE};background:${PAPEL};color:${TINTA2};font-size:16px;cursor:pointer;display:flex;align-items:center;justify-content:center;">×</button>
        <div style="padding:clamp(28px,5vw,44px);">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
            <span style="display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;padding:5px 12px;border-radius:999px;background:oklch(94% 0.015 20);color:oklch(40% 0.02 20);"><span style="width:8px;height:8px;border-radius:2px;background:${curso ? curso.color : BORDE};"></span>${curso ? curso.nombre : ""}</span>
            <span style="display:flex;align-items:center;gap:6px;font-size:12px;font-weight:700;padding:5px 12px;border-radius:999px;background:${sem.bg};color:${sem.text};">
              <span style="width:8px;height:8px;border-radius:50%;background:${sem.color};"></span>${sem.label}
            </span>
            ${periodo && html`<span style="display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:700;padding:5px 12px;border-radius:999px;background:color-mix(in oklab, ${periodo.color} 14%, ${PAPEL});color:${TINTA2};"><span style="width:8px;height:8px;border-radius:50%;background:${periodo.color};"></span>${periodo.nombre}</span>`}
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:24px;">
            <h2 style="font-family:'Fraunces',serif;font-size:clamp(24px,4vw,30px);font-weight:600;color:${sem.color};margin:0;line-height:1.2;">${est.nombre}</h2>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              ${sem === SEM.rojo && html`<button onClick=${() => this.abrirInforme(est)} class="h-bg" style="display:inline-flex;align-items:center;gap:6px;padding:8px 14px;border-radius:6px;border:none;background:${SEM.rojo.color};--hbg:oklch(44% 0.19 25);color:oklch(98% 0.01 25);font-size:12.5px;font-weight:800;cursor:pointer;font-family:inherit;">${I.importar} Informe PDF</button>`}
              <button onClick=${(e) => this.reiniciarHistorial(est.id, periodo, lugar(e))} class="h-b h-c h-bg" style="${BTN_SEC}--hb:oklch(45% 0.1 70);--hc:oklch(45% 0.1 70);--hbg:oklch(94% 0.04 70);">${periodo ? "Borrar situaciones del bimestre" : "Reiniciar historial"}</button>
              <button onClick=${(e) => this.eliminarEstudiante(est.id, lugar(e))} class="h-b h-c h-bg" style="${BTN_SEC}--hb:oklch(45% 0.18 25);--hc:oklch(45% 0.18 25);--hbg:oklch(94% 0.03 25);">Eliminar estudiante</button>
            </div>
          </div>

          ${editable && html`
          <div style="background:oklch(94% 0.015 20);border-radius:10px;padding:16px 18px;margin-bottom:24px;">
            <div style="${SECCION}margin-bottom:12px;">Nueva situación del estudiante</div>
            <div style="font-family:'IBM Plex Mono',monospace;font-size:12px;color:oklch(55% 0.02 20);margin-bottom:10px;">Fecha: ${fechaHoyTexto()}</div>
            <div style="margin-bottom:10px;">
              <label style=${LABEL}>Problemática <span style=${NOTA}>· opcional</span></label>
              <select value=${f.problematicaId} onChange=${(e) => this.setSit("problematicaId", e.target.value)} style="${INPUT}padding:9px 12px;font-size:13.5px;">
                <option value="">Sin especificar</option>
                ${s.problematicas.map(p => html`<option key=${p.id} value=${p.id}>${p.nombre}</option>`)}
              </select>
            </div>
            <div style="margin-bottom:10px;">
              <label style=${LABEL}>Reparación</label>
              <textarea value=${f.reparacion} onInput=${(e) => this.setSit("reparacion", e.target.value)} placeholder="Acción correctiva acordada con el estudiante" style=${AREA}></textarea>
            </div>
            <div style="margin-bottom:10px;">
              <label style=${LABEL}>Seguimiento</label>
              <textarea value=${f.seguimiento} onInput=${(e) => this.setSit("seguimiento", e.target.value)} placeholder="Notas de seguimiento" style=${AREA}></textarea>
            </div>
            <div style="margin-bottom:12px;">
              <label style=${LABEL}>Estado</label>
              <${EstadoSelector} valor=${f.estado} onCambio=${(v) => this.setSit("estado", v)}/>
            </div>
            <button onClick=${this.guardarSituacion} style="width:100%;padding:11px;background:${ACENTO_BG};color:oklch(97% 0.02 25);border:none;border-radius:6px;font-size:14px;font-weight:700;font-family:'Fraunces',serif;cursor:pointer;">Guardar situación</button>
          </div>`}

          ${porPer.length > 0 && html`
            <div style="${SECCION}margin-bottom:10px;">Por bimestre</div>
            <div class="sg-tabla-wrap" style="margin-bottom:24px;">
              <table class="sg-tabla">
                <thead><tr><th>Bimestre</th><th class="num" style="text-align:right;">Situaciones</th><th class="num" style="text-align:right;">No solucionadas</th><th class="num" style="text-align:right;">Arregladas</th><th>Estado</th></tr></thead>
                <tbody>
                  ${porPer.map(r => {
                    const sm = SEM[r.semKey];
                    return html`
                    <tr key=${r.p.id} style=${periodo && periodo.id === r.p.id ? "background:color-mix(in oklab, " + r.p.color + " 10%, " + PAPEL + ");" : ""}>
                      <td><span style="display:inline-flex;align-items:center;gap:7px;font-weight:700;"><span style="width:9px;height:9px;border-radius:50%;background:${r.p.color};"></span>${r.p.nombre}<span style="font-weight:500;font-size:11.5px;color:${TINTA3};">${ESTADO_P[r.est]}</span></span></td>
                      <td class="num">${r.total}</td>
                      <td class="num" style="color:${r.noSol ? SEM.rojo.text : TINTA3};">${r.noSol}</td>
                      <td class="num" style="color:${r.arreglo ? SEM.verde.text : TINTA3};">${r.arreglo}</td>
                      <td><span style="font-size:11px;font-weight:800;padding:3px 9px;border-radius:999px;background:${sm.bg};color:${sm.text};">${sm.label}</span></td>
                    </tr>`;
                  })}
                </tbody>
              </table>
            </div>`}

          <div style="${SECCION}margin-bottom:10px;">Progreso</div>
          <${MiniChart} chart=${chart} linea="oklch(48% 0.16 25)" eje="oklch(85% 0.02 20)" colorDia="oklch(42% 0.03 40)" colorHora="oklch(58% 0.02 40)" colorVacio="oklch(50% 0.02 25)"/>

          <div style="${SECCION}margin-bottom:10px;">Historial de situaciones</div>
          ${historial.length === 0 && html`<div style="font-size:13px;color:oklch(50% 0.02 25);font-style:italic;font-family:'Fraunces',serif;">Sin registros${periodo ? " en este bimestre" : " todavía"}</div>`}
          <div style="display:flex;flex-direction:column;gap:8px;">
            ${historial.map(sit => {
              const prob = probPorId.get(sit.problematicaId);
              const color = colorEstado(sit.estado);
              return html`
              <div key=${sit.id} style="padding:11px 13px;background:oklch(96% 0.012 20);border-radius:8px;border-left:4px solid ${color};">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                  <span style="font-size:12px;font-weight:700;color:${color};">${sit.estado}</span>
                  <div style="display:flex;align-items:center;gap:10px;">
                    <span style="font-family:'IBM Plex Mono',monospace;font-size:11px;color:${TINTA3};">${fechaHora(sit.fecha)}</span>
                    <button onClick=${() => this.abrirEditarSituacion(sit.id)} style="border:1px solid oklch(80% 0.03 25);background:${PAPEL};color:oklch(45% 0.12 25);font-size:11px;font-weight:700;padding:4px 12px;border-radius:6px;cursor:pointer;font-family:inherit;">Editar</button>
                  </div>
                </div>
                ${prob && html`<div style="font-size:12.5px;font-weight:600;color:oklch(30% 0.03 20);margin-top:5px;">${prob.nombre}</div>`}
                ${sit.reparacion && html`<div style="font-size:13px;color:oklch(35% 0.02 20);margin-top:4px;"><strong>Reparación:</strong> ${sit.reparacion}</div>`}
                ${sit.seguimiento && html`<div style="font-size:13px;color:oklch(35% 0.02 20);margin-top:4px;white-space:pre-line;"><strong>Seguimiento:</strong> ${sit.seguimiento}</div>`}
              </div>`;
            })}
          </div>
        </div>
      </div>
    </div>`;
  }

  /* ----- datos del informe antes de descargarlo ----- */
  renderInformeModal() {
    const s = this.state, inf = s.informe;
    const est = s.estudiantes.find(x => x.id === inf.estId);
    if (!est) return null;
    const periodo = this.periodoVista(todayLocal());
    const sits = s.situaciones.filter(x => x.estudianteId === est.id && regEnPeriodo(x, periodo));
    const c = contar(sits);
    const cerrar = () => this.setState({ informe: null });
    return html`
    <div onClick=${enFondo(cerrar)} style="${MODAL_FONDO}z-index:520;">
      <div role="dialog" aria-label="Informe en PDF" style="${MODAL_CAJA}max-width:480px;">
        <div style="${MODAL_TITULO}margin-bottom:4px;">Informe de comportamiento</div>
        <div style="font-size:12.5px;color:${TINTA2};margin-bottom:16px;line-height:1.45;">
          <b style="color:${TINTA};">${est.nombre}</b> · ${plural(c.total, "situación registrada", "situaciones registradas")}, ${c.noSol} sin solucionar${periodo ? " en " + periodo.nombre : ""}.
          El PDF incluye las situaciones, los acuerdos no cumplidos, espacio para observaciones y líneas de firma.
        </div>
        <div style="margin-bottom:12px;">
          <label style=${LABEL}>Asignatura</label>
          <input type="text" value=${inf.asignatura} onInput=${(e) => this.setInforme("asignatura", e.target.value)} placeholder="Filosofía" style=${INPUT}/>
        </div>
        <div style="margin-bottom:12px;">
          <label style=${LABEL}>Docente</label>
          <input type="text" value=${inf.docente} onInput=${(e) => this.setInforme("docente", e.target.value)} placeholder="Tu nombre" style=${INPUT}/>
        </div>
        <div style="margin-bottom:18px;">
          <label style=${LABEL}>Observaciones <span style=${NOTA}>· opcional; el PDF deja además renglones para escribir a mano</span></label>
          <textarea value=${inf.observaciones} onInput=${(e) => this.setInforme("observaciones", e.target.value)} placeholder="Observaciones adicionales del docente" style="${AREA}min-height:80px;"></textarea>
        </div>
        <div style="display:flex;gap:10px;">
          <button onClick=${cerrar} style=${BTN_CANCELAR}>Cancelar</button>
          <button onClick=${this.descargarInforme} style="${BTN_OK}display:flex;align-items:center;justify-content:center;gap:8px;">${I.importar} Descargar PDF</button>
        </div>
      </div>
    </div>`;
  }

  renderEditarSituacion() {
    const f = this.state.editSitForm;
    return html`
    <div onClick=${enFondo(this.cerrarEditarSituacion)} style="position:fixed;inset:0;background:oklch(20% 0.02 25 / 0.5);display:flex;align-items:center;justify-content:center;padding:20px;z-index:500;">
      <div role="dialog" aria-label="Editar situación" style="background:${PAPEL};border-radius:16px;padding:24px;width:100%;max-width:440px;box-shadow:0 20px 50px oklch(20% 0.03 25 / 0.25);box-sizing:border-box;">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;">
          <div style="font-family:'Fraunces',serif;font-size:19px;font-weight:600;color:oklch(28% 0.03 20);">Editar situación</div>
          <button onClick=${this.cerrarEditarSituacion} aria-label="Cerrar" style="border:none;background:transparent;cursor:pointer;font-size:22px;line-height:1;color:oklch(55% 0.02 20);">×</button>
        </div>
        <div style="margin-bottom:12px;">
          <label style=${LABEL}>Estado</label>
          <${EstadoSelector} valor=${f.estado} onCambio=${(v) => this.setEditSit("estado", v)}/>
        </div>
        <div style="margin-bottom:12px;">
          <label style=${LABEL}>Reparación</label>
          <textarea value=${f.reparacion} onInput=${(e) => this.setEditSit("reparacion", e.target.value)} placeholder="Acción correctiva acordada con el estudiante" style=${AREA}></textarea>
        </div>
        <div style="margin-bottom:16px;">
          <label style=${LABEL}>Seguimiento</label>
          <textarea value=${f.seguimiento} onInput=${(e) => this.setEditSit("seguimiento", e.target.value)} placeholder="Notas de seguimiento" style=${AREA}></textarea>
        </div>
        <div style="display:flex;gap:8px;">
          <button onClick=${this.cerrarEditarSituacion} style="flex:1;padding:11px;background:transparent;color:${TINTA2};border:1.5px solid oklch(85% 0.02 20);border-radius:6px;font-size:14px;font-weight:700;font-family:'Fraunces',serif;cursor:pointer;">Cancelar</button>
          <button onClick=${this.guardarEdicionSituacion} style="flex:1;padding:11px;background:${ACENTO_BG};color:oklch(97% 0.02 25);border:none;border-radius:6px;font-size:14px;font-weight:700;font-family:'Fraunces',serif;cursor:pointer;">Guardar cambios</button>
        </div>
      </div>
    </div>`;
  }
}
