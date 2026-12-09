// participacion.js — Participación de Clase (puntos por estudiante).
// Datos: usuarios/{uid}/datos/...
//   participacion_cursos:      { id, nombre, descripcion, color }
//   participacion_estudiantes: { id, nombre, cursoId, puntosTotales }   (puntosTotales = todos los registros)
//   participacion_registros:   { id, fecha(ms), estudianteId, puntos, motivo }   (uno por estudiante y día)
//   participacion_ruleta:      { id: "<vista>|<bimestre>", usados[], actualizada }
//   clases_periodos:           bimestres, compartidos con Diseño de Clase.
// Los puntos que se ven son los del bimestre elegido: al empezar uno nuevo, todos arrancan en 0
// y lo anterior queda guardado para consultarlo.
import { html, Component } from "../lib.js";
import { watch, saveList } from "../data.js";
import {
  uid, localDateStr, todayLocal, enFondo, css, nombresDeListado, conteoTexto,
  ModuleHeader, Cargando, construirGrafico, MiniChart, ajustarMenu
} from "../ui.js";
import { PanelCtx } from "../panel.js";
import { confirmar, notificar, lugar } from "../dialogo.js";
import { enviarA } from "../enlaces-ui.js";
import {
  K_PERIODOS, COLORES_PERIODO, fechaCorta, estadoPeriodo, sumarDias, diasEntre, rangoCorto, avancePeriodo,
  ESTADO_P, regEnPeriodo, plural, I, SelectorColor
} from "./cursos-comun.js";

const TEMA = {
  header: "oklch(28% 0.06 240)", acento: "oklch(60% 0.16 235)",
  volver: "oklch(85% 0.03 230)", volverHover: "oklch(96% 0.01 230)",
  titulo: "oklch(97% 0.01 230)", sub: "oklch(70% 0.02 230)",
  tabActivo: "oklch(38% 0.14 235)", tabActivoBg: "oklch(96% 0.02 230)", tabInactivo: "oklch(70% 0.02 230)"
};
const COLORS = ["oklch(60% 0.14 235)", "oklch(55% 0.12 200)", "oklch(58% 0.16 260)", "oklch(62% 0.1 220)", "oklch(52% 0.14 250)", "oklch(65% 0.12 210)",
  "oklch(60% 0.14 150)", "oklch(66% 0.14 70)", "oklch(58% 0.17 25)", "oklch(56% 0.15 320)"];
const K = { cursos: "participacion_cursos", estudiantes: "participacion_estudiantes", registros: "participacion_registros", ruleta: "participacion_ruleta", periodos: K_PERIODOS };

const TINTA = "oklch(26% 0.03 240)", TINTA2 = "oklch(45% 0.02 235)", TINTA3 = "oklch(60% 0.02 225)";
const BORDE = "oklch(88% 0.02 225)", PAPEL = "oklch(99% 0.005 230)", FONDO = "oklch(96% 0.02 230)";
const ACENTO = "oklch(45% 0.15 235)", ACENTO_BG = "oklch(60% 0.16 235)";
const VERDE = "oklch(42% 0.13 150)", AMBAR = "oklch(50% 0.12 70)", ROJO = "oklch(48% 0.18 25)";

const LABEL = "display:block;font-size:11px;font-weight:700;margin-bottom:5px;color:oklch(38% 0.14 235);text-transform:uppercase;letter-spacing:0.07em;";
const INPUT = "width:100%;padding:10px 12px;border:1.5px solid " + BORDE + ";border-radius:6px;font-size:14px;box-sizing:border-box;background:" + PAPEL + ";color:" + TINTA + ";font-family:inherit;";
const NOTA = "color:oklch(65% 0.02 225);font-weight:400;text-transform:none;";
const BTN_CANCELAR = "padding:12px 18px;background:transparent;color:" + TINTA2 + ";border:1.5px solid " + BORDE + ";border-radius:6px;font-size:14px;cursor:pointer;font-family:inherit;";
const BTN_OK = "flex:1;padding:12px;background:" + ACENTO_BG + ";color:oklch(15% 0.03 240);border:none;border-radius:6px;font-size:14.5px;font-weight:700;font-family:'Fraunces',serif;cursor:pointer;";
const SECCION = "font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:oklch(38% 0.14 235);";
const MODAL_FONDO = "position:fixed;inset:0;background:oklch(15% 0.02 240 / 0.5);z-index:300;display:flex;align-items:center;justify-content:center;padding:18px;";
const MODAL_CAJA = "background:" + PAPEL + ";width:100%;max-width:420px;max-height:92vh;overflow-y:auto;border-radius:14px;padding:24px;box-sizing:border-box;border-top:4px solid " + ACENTO_BG + ";";
const MODAL_TITULO = "font-family:'Fraunces',serif;font-size:17px;font-weight:600;margin-bottom:16px;color:" + TINTA + ";";

css("v-participacion", `
  .pc-raiz{container-type:inline-size;}
  .pc-cuerpo{display:flex;flex:1;position:relative;min-height:0;}
  .pc-barra{position:absolute;z-index:60;top:0;left:0;bottom:0;width:min(290px,86%);background:oklch(97.5% 0.012 230);border-right:1px solid ${BORDE};
    box-shadow:8px 0 30px oklch(20% 0.03 240 / 0.18);overflow-y:auto;box-sizing:border-box;padding:16px 12px 30px;}
  .pc-velo{position:absolute;inset:0;z-index:55;background:oklch(20% 0.03 240 / 0.3);}
  @container (min-width:820px){
    .pc-barra{position:sticky;top:0;height:var(--alto-vista,100vh);box-shadow:none;width:270px;flex:none;}
    .pc-velo{display:none;}
  }
  .pc-item{display:flex;align-items:center;gap:9px;padding:8px 9px;border-radius:9px;cursor:pointer;color:${TINTA};position:relative;}
  .pc-item:hover{background:oklch(93% 0.02 230);}
  .pc-item.on{background:oklch(91% 0.04 232);}
  .pc-puntos{width:28px;height:28px;border-radius:7px;border:none;background:transparent;color:${TINTA3};cursor:pointer;display:flex;align-items:center;justify-content:center;flex:none;padding:0;}
  .pc-puntos:hover{background:oklch(88% 0.03 230);color:${TINTA};}
  .pc-menu{position:absolute;right:4px;top:calc(100% + 2px);z-index:95;min-width:210px;background:${PAPEL};border:1px solid ${BORDE};border-radius:11px;padding:5px;box-shadow:0 14px 36px oklch(25% 0.04 240 / 0.24);}
  .pc-menu button{width:100%;display:flex;align-items:center;gap:9px;padding:9px 10px;border:none;background:transparent;border-radius:7px;font-family:inherit;font-size:13.5px;font-weight:600;color:${TINTA};cursor:pointer;text-align:left;}
  .pc-menu button:hover{background:oklch(94% 0.02 230);}
  .pc-menu button.peligro{color:${ROJO};}
  .pc-menu .pc-op-sub{display:block;font-size:11.5px;font-weight:500;color:${TINTA3};margin-top:1px;}
  .pc-sub{display:flex;gap:4px;padding:4px;border-radius:11px;background:oklch(92% 0.02 228);width:max-content;max-width:100%;}
  .pc-sub button{padding:8px 16px;border-radius:8px;border:none;background:transparent;color:${TINTA2};font-size:13.5px;font-weight:700;cursor:pointer;font-family:inherit;}
  .pc-sub button.on{background:${PAPEL};color:${ACENTO};box-shadow:0 1px 3px oklch(30% 0.04 240 / 0.15);}
  .pc-tabla-wrap{overflow-x:auto;background:${PAPEL};border:1px solid ${BORDE};border-radius:12px;}
  .pc-tabla{width:100%;border-collapse:collapse;font-size:13.5px;color:${TINTA};}
  .pc-tabla th{text-align:left;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.06em;color:${TINTA2};padding:10px 12px;border-bottom:1.5px solid ${BORDE};white-space:nowrap;background:oklch(96.5% 0.012 230);}
  .pc-tabla th.ord{cursor:pointer;user-select:none;}
  .pc-tabla th.ord:hover{color:${ACENTO};}
  .pc-tabla td{padding:9px 12px;border-bottom:1px solid oklch(93% 0.012 230);vertical-align:middle;}
  .pc-tabla tr.fila{cursor:pointer;}
  .pc-tabla tr.fila:hover td{background:oklch(96% 0.02 230);}
  .pc-tabla tr.total td{font-weight:800;background:oklch(95% 0.015 230);border-bottom:none;}
  .pc-tabla .num{font-family:'IBM Plex Mono',monospace;text-align:right;white-space:nowrap;}
  .pc-chip{padding:6px 12px;border-radius:999px;border:1.5px solid ${BORDE};background:${PAPEL};color:${TINTA2};font-size:12.5px;font-weight:700;cursor:pointer;font-family:inherit;}
  .pc-chip.on{border-color:currentColor;}
`);

/* ---------- nivel de participación ---------- */
const NIVEL = {
  nunca: { label: "Sin participar", color: ROJO, bg: "oklch(94% 0.04 25)" },
  poca: { label: "Ocasional", color: AMBAR, bg: "oklch(94% 0.05 80)" },
  activa: { label: "Frecuente", color: VERDE, bg: "oklch(93% 0.04 150)" }
};
const nivelDe = (dias) => dias === 0 ? "nunca" : dias <= 2 ? "poca" : "activa";
const fechaHora = (ms) => new Date(ms).toLocaleString("es-CO", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default class Participacion extends Component {
  static contextType = PanelCtx;
  state = {
    loaded: false,
    cursos: [], estudiantes: [], registros: [], rondas: [], periodos: [],
    view: "todos",            // "todos" o id del curso
    subview: "lista",         // "lista" | "seguimiento"
    search: "",
    barraAbierta: true,
    menu: null,               // "agregar" | "per" | "c:<id>" | "b:<id>"
    cursoModal: null,         // { editId, nombre, descripcion, color, ests:[{id,nombre}], quitados:[], listado }
    estModalOpen: false, estForm: { listado: "", cursoId: "" },
    periodoSel: null,         // null = bimestre en curso · "todas" · id
    periodoModal: null,       // { editId, nombre, inicio, fin, color }
    verTerminados: false,
    viewingId: null,
    slideForm: { cantidad: 1, motivo: "" },
    ruletaActual: null,
    filtroNivel: "todos",
    orden: { col: "pts", dir: 1 }
  };

  componentDidMount() {
    this.dejar = watch([K.cursos, K.estudiantes, K.registros, K.ruleta, K.periodos], d => this.setState({
      loaded: true, cursos: d[K.cursos], estudiantes: d[K.estudiantes], registros: d[K.registros],
      rondas: d[K.ruleta], periodos: d[K.periodos]
    }));
  }
  componentWillUnmount() { this.dejar && this.dejar(); }

  /* ----- navegación ----- */
  elegir(view) {
    // Al elegir, la barra se esconde para dejar espacio al listado.
    this.setState({ view, barraAbierta: false, menu: null, ruletaActual: null, search: "" });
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
        mensaje: "También se borra su historial de puntos. Esta acción no se puede deshacer.",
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
      .map(x => renombres.has(x.id) && renombres.get(x.id) && renombres.get(x.id) !== x.nombre ? { ...x, nombre: renombres.get(x.id) } : x)
      .concat(nuevos.map(n => ({ id: uid(), nombre: n, cursoId: id, puntosTotales: 0 })));
    const registros = quitados.size ? s.registros.filter(r => !quitados.has(r.estudianteId)) : s.registros;
    this.setState({ cursos, estudiantes, registros, cursoModal: null, view: cm.editId ? s.view : id });
    saveList(K.cursos, cursos);
    saveList(K.estudiantes, estudiantes);
    if (quitados.size) saveList(K.registros, registros);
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
      mensaje: ids.size ? "Se borrarán sus " + plural(ids.size, "estudiante") + " y todo su historial de puntos. Esta acción no se puede deshacer." : "",
      aceptar: "Eliminar curso", peligro: true
    });
    if (!ok) return;
    const cursos = this.state.cursos.filter(x => x.id !== id);
    const estudiantes = this.state.estudiantes.filter(e => !ids.has(e.id));
    const registros = this.state.registros.filter(r => !ids.has(r.estudianteId));
    this.setState({ cursos, estudiantes, registros, view: this.state.view === id ? "todos" : this.state.view });
    saveList(K.cursos, cursos);
    saveList(K.estudiantes, estudiantes);
    saveList(K.registros, registros);
    notificar("Curso «" + c.nombre + "» eliminado", ancla);
  }
  importarPlanilla(ancla) {
    this.setState({ menu: null });
    notificar("Pronto podrás traer aquí los nombres de una Planilla de Notas.", ancla, "info");
  }

  /* ----- estudiantes ----- */
  openEstModal = (ancla) => {
    if (this.state.cursos.length === 0) {
      this.setState({ menu: null });
      notificar("Primero crea un curso", ancla, "info");
      this.abrirCursoModal();
      return;
    }
    const defaultCurso = this.state.view !== "todos" ? this.state.view : this.state.cursos[0].id;
    this.setState({ menu: null, estModalOpen: true, estForm: { listado: "", cursoId: defaultCurso } });
  };
  closeEstModal = () => this.setState({ estModalOpen: false });
  guardarEstudiante = (e) => {
    const ancla = lugar(e);
    const { listado, cursoId } = this.state.estForm;
    const nombres = nombresDeListado(listado);
    if (!cursoId) { notificar("Elige el curso", ancla, "error"); return; }
    if (nombres.length === 0) { notificar("Escribe al menos un nombre", ancla, "error"); return; }
    const estudiantes = [...this.state.estudiantes, ...nombres.map(nombre => ({ id: uid(), nombre, cursoId, puntosTotales: 0 }))];
    this.setState({ estudiantes, estModalOpen: false });
    saveList(K.estudiantes, estudiantes);
    const c = this.state.cursos.find(x => x.id === cursoId);
    notificar(plural(nombres.length, "estudiante añadido", "estudiantes añadidos") + (c ? " a «" + c.nombre + "»" : ""), ancla);
  };

  /* ----- puntos ----- */
  // Los puntos del mismo día se acumulan en un solo registro por estudiante.
  registrarPuntos(estudianteId, delta, motivo, ancla) {
    if (!delta) return;
    const hoy = todayLocal();
    const motivoLimpio = motivo && motivo.trim() ? motivo.trim() : "Ajuste rápido";
    const idx = this.state.registros.findIndex(r => r.estudianteId === estudianteId && localDateStr(r.fecha) === hoy);
    let registros;
    if (idx !== -1) {
      const existente = this.state.registros[idx];
      const motivoFinal = motivoLimpio === "Ajuste rápido"
        ? existente.motivo
        : (existente.motivo && existente.motivo !== "Ajuste rápido" ? existente.motivo + "; " + motivoLimpio : motivoLimpio);
      registros = this.state.registros.slice();
      registros[idx] = { ...existente, puntos: existente.puntos + delta, motivo: motivoFinal, fecha: Date.now() };
    } else {
      registros = [...this.state.registros, { id: uid(), fecha: Date.now(), estudianteId, puntos: delta, motivo: motivoLimpio }];
    }
    const estudiantes = this.state.estudiantes.map(e => e.id === estudianteId ? { ...e, puntosTotales: (e.puntosTotales || 0) + delta } : e);
    this.setState({ estudiantes, registros });
    saveList(K.estudiantes, estudiantes);
    saveList(K.registros, registros);
    const est = this.state.estudiantes.find(e => e.id === estudianteId);
    if (ancla) notificar((delta > 0 ? "+" : "−") + plural(Math.abs(delta), "punto") + (est ? " · " + est.nombre.split(" ").slice(-2).join(" ") : ""), ancla, delta > 0 ? "ok" : "info");
  }

  /** Borra los puntos del bimestre que se ve (o todos, si se ven todas las fechas). */
  async reiniciarPuntos(estudianteId, periodo, ancla) {
    const ok = await confirmar({
      titulo: periodo ? "¿Reiniciar los puntos de «" + periodo.nombre + "»?" : "¿Reiniciar todos los puntos a 0?",
      mensaje: periodo ? "Se borran solo los registros de este bimestre; los de otros bimestres se conservan." : "Se borrará todo el historial y el gráfico de este estudiante.",
      aceptar: "Reiniciar", peligro: true
    });
    if (!ok) return;
    const registros = this.state.registros.filter(r => !(r.estudianteId === estudianteId && regEnPeriodo(r, periodo)));
    const total = registros.filter(r => r.estudianteId === estudianteId).reduce((s, r) => s + r.puntos, 0);
    const estudiantes = this.state.estudiantes.map(e => e.id === estudianteId ? { ...e, puntosTotales: total } : e);
    this.setState({ estudiantes, registros });
    saveList(K.estudiantes, estudiantes);
    saveList(K.registros, registros);
    notificar(periodo ? "Puntos de «" + periodo.nombre + "» reiniciados" : "Puntos reiniciados", ancla);
  }

  async eliminarEstudiante(id, ancla) {
    if (!(await confirmar({ titulo: "¿Eliminar este estudiante?", mensaje: "También se borra su historial de puntos. Esta acción no se puede deshacer.", aceptar: "Eliminar", peligro: true }))) return;
    const est = this.state.estudiantes.find(e => e.id === id);
    const estudiantes = this.state.estudiantes.filter(e => e.id !== id);
    const registros = this.state.registros.filter(r => r.estudianteId !== id);
    const rondas = this.state.rondas.map(r => ({ ...r, usados: (r.usados || []).filter(x => x !== id) }));
    this.setState({ estudiantes, registros, rondas, viewingId: null, ruletaActual: this.state.ruletaActual === id ? null : this.state.ruletaActual });
    saveList(K.estudiantes, estudiantes);
    saveList(K.registros, registros);
    saveList(K.ruleta, rondas);
    notificar("«" + (est ? est.nombre : "Estudiante") + "» eliminado", ancla);
  }

  openSlide(id) { this.setState({ viewingId: id, slideForm: { cantidad: 1, motivo: "" } }); }
  closeSlide = () => this.setState({ viewingId: null });
  setSlide(campo, valor) { this.setState(s => ({ slideForm: { ...s.slideForm, [campo]: valor } })); }

  /* ----- bimestres ----- */
  periodosOrden() { return this.state.periodos.slice().sort((a, b) => (a.inicio || "").localeCompare(b.inicio || "")); }
  periodoVista(hoy) {
    const sel = this.state.periodoSel;
    if (sel === "todas") return null;
    if (sel) { const p = this.state.periodos.find(x => x.id === sel); if (p) return p; }
    return this.state.periodos.find(p => estadoPeriodo(p, hoy) === "actual") || null;
  }
  elegirPeriodo(sel, ancla) {
    this.setState({ periodoSel: sel, menu: null, ruletaActual: null });
    const p = sel && sel !== "todas" ? this.state.periodos.find(x => x.id === sel) : null;
    notificar(sel === "todas" ? "Mostrando puntos de todas las fechas" : p ? "Mostrando «" + p.nombre + "»" : "Mostrando el bimestre en curso", ancla, "info");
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
    this.setState({ periodos, periodoModal: null, periodoSel, ruletaActual: null });
    saveList(K.periodos, periodos);
    notificar(pm.editId ? "Bimestre «" + nombre + "» guardado" : "Bimestre «" + nombre + "» creado", ancla);
  };
  async eliminarPeriodo(id, ancla) {
    this.setState({ menu: null });
    const p = this.state.periodos.find(x => x.id === id);
    if (!p) return;
    const ok = await confirmar({
      titulo: "¿Eliminar «" + p.nombre + "»?",
      mensaje: "Solo se borra el bimestre (" + rangoCorto(p) + "), también en Diseño de Clase. Los puntos no se borran: seguirán en «Todas las fechas».",
      aceptar: "Eliminar bimestre", peligro: true
    });
    if (!ok) return;
    const periodos = this.state.periodos.filter(x => x.id !== id);
    this.setState({ periodos, periodoSel: this.state.periodoSel === id ? null : this.state.periodoSel });
    saveList(K.periodos, periodos);
    notificar("Bimestre «" + p.nombre + "» eliminado; los puntos se conservan", ancla);
  }

  /* ----- ruleta (estudiante al azar) ----- */
  // Una ronda por curso y bimestre: al cambiar de bimestre, todos vuelven a entrar.
  claveRonda(periodo) { return this.state.view + "|" + (periodo ? periodo.id : "todas"); }
  usados(clave) {
    const r = this.state.rondas.find(x => x.id === clave);
    return r && Array.isArray(r.usados) ? r.usados : [];
  }
  guardarRonda(clave, usados) {
    const existe = this.state.rondas.some(r => r.id === clave);
    const ahora = Date.now();
    const rondas = existe
      ? this.state.rondas.map(r => r.id === clave ? { ...r, usados, actualizada: ahora } : r)
      : [...this.state.rondas, { id: clave, usados, actualizada: ahora }];
    this.setState({ rondas });
    saveList(K.ruleta, rondas);
  }
  girar(estudiantesVista, ptsDe, periodo, ancla) {
    const clave = this.claveRonda(periodo);
    const usados = this.usados(clave);
    const disponibles = estudiantesVista.filter(e => !usados.includes(e.id));
    if (!disponibles.length) { this.nuevaRonda(periodo, ancla); return; }
    // Prioriza a quienes llevan menos puntos en el bimestre.
    const min = Math.min(...disponibles.map(e => ptsDe(e.id)));
    const candidatos = disponibles.filter(e => ptsDe(e.id) === min);
    const elegido = candidatos[Math.floor(Math.random() * candidatos.length)];
    this.setState({ ruletaActual: elegido.id });
    this.guardarRonda(clave, [...usados, elegido.id]);
    notificar("Le toca a " + elegido.nombre, ancla, "info");
  }
  nuevaRonda(periodo, ancla) {
    this.setState({ ruletaActual: null });
    this.guardarRonda(this.claveRonda(periodo), []);
    notificar("Ronda nueva: todos vuelven a entrar", ancla);
  }
  async desdeCero(periodo, ancla) {
    if (!(await confirmar({ titulo: "¿Empezar la ronda desde cero?", mensaje: "Todos los estudiantes vuelven a entrar en la ruleta. Los puntos no se borran." }))) return;
    this.nuevaRonda(periodo, ancla);
  }

  /**
   * Interconexión: envía a la Planilla de Notas los puntos del bimestre que se
   * ve. `ests` = la lista completa o un solo estudiante. `maximo` (lo más alto de
   * su curso en el bimestre) permite a la Planilla convertir puntos en nota
   * igual para todos, aunque se envíe uno solo.
   */
  enviarAPlanilla(ests, ctx, ancla) {
    if (!ests.length) { notificar("No hay estudiantes en esta lista", ancla, "error"); return; }
    const cursos = new Set(ests.map(e => e.cursoId));
    const companeros = this.state.estudiantes.filter(e => cursos.has(e.cursoId));
    const maximo = Math.max(0, ...companeros.map(e => ctx.ptsDe(e.id)));
    const nombresCurso = [...cursos].map(id => ctx.cursoPorId.get(id)).filter(Boolean).map(c => c.nombre);
    enviarA({
      de: "participacion", para: "notas", tipo: "participacion", ancla,
      datos: {
        curso: nombresCurso.length === 1 ? nombresCurso[0] : nombresCurso.length ? "Varios cursos" : "",
        periodo: ctx.periodo ? ctx.periodo.nombre : "Todas las fechas",
        maximo,
        registros: ests.map(e => ({ estudiante: e.nombre, puntos: ctx.ptsDe(e.id), dias: ctx.st(e.id).dias }))
      }
    });
  }

  ordenarPor(col) {
    this.setState(s => ({ orden: { col, dir: s.orden.col === col ? -s.orden.dir : (col === "nombre" ? 1 : -1) } }));
  }

  /* ----- render ----- */
  render(_, s) {
    const hoy = todayLocal();
    const v = (el) => this.context.ver("participacion", el);
    const cursoPorId = new Map(s.cursos.map(c => [c.id, c]));
    const periodo = this.periodoVista(hoy);
    const estPer = periodo ? estadoPeriodo(periodo, hoy) : null;
    // Se puede sumar puntos si lo que se ve incluye el día de hoy.
    const editable = !periodo || estPer === "actual";

    // Estadísticas de cada estudiante en el bimestre que se ve.
    const stats = new Map();
    const diasCurso = new Map();   // cursoId -> Set de días con registros (clases registradas)
    const cursoDeEst = new Map(s.estudiantes.map(e => [e.id, e.cursoId]));
    s.registros.forEach(r => {
      if (!regEnPeriodo(r, periodo)) return;
      const d = localDateStr(r.fecha);
      let st = stats.get(r.estudianteId);
      if (!st) { st = { pts: 0, dias: 0, ultima: 0, hoy: 0 }; stats.set(r.estudianteId, st); }
      st.pts += r.puntos;
      if (r.puntos > 0) { st.dias++; if (r.fecha > st.ultima) st.ultima = r.fecha; }
      if (d === hoy) st.hoy += r.puntos;
      const cid = cursoDeEst.get(r.estudianteId);
      if (cid) { if (!diasCurso.has(cid)) diasCurso.set(cid, new Set()); diasCurso.get(cid).add(d); }
    });
    const VACIO = { pts: 0, dias: 0, ultima: 0, hoy: 0 };
    const st = (id) => stats.get(id) || VACIO;
    const ptsDe = (id) => st(id).pts;

    const estudiantesVista = s.view === "todos" ? s.estudiantes : s.estudiantes.filter(e => e.cursoId === s.view);
    const puntosHoy = estudiantesVista.reduce((sum, e) => sum + st(e.id).hoy, 0);
    const puntosPer = estudiantesVista.reduce((sum, e) => sum + st(e.id).pts, 0);
    const sinParticipar = estudiantesVista.filter(e => st(e.id).dias === 0).length;

    const q = s.search.trim().toLowerCase();
    const filtrados = q ? estudiantesVista.filter(e => e.nombre.toLowerCase().includes(q)) : estudiantesVista;
    const viendo = s.viewingId ? s.estudiantes.find(e => e.id === s.viewingId) : null;
    const cursoVista = s.view !== "todos" ? cursoPorId.get(s.view) : null;
    const verBarra = v("barra");
    const ctx = { hoy, periodo, estPer, editable, st, ptsDe, cursoPorId, estudiantesVista, diasCurso };

    return html`
<div class="pc-raiz" style="min-height:var(--alto-vista,100vh);background:${FONDO};display:flex;flex-direction:column;">

  ${v("encabezado") && html`
  <${ModuleHeader} tema=${TEMA} titulo="Participación de Clase" compacto>
    ${this.renderMenuAgregar()}
  <//>`}

  <div class="pc-cuerpo">
    ${verBarra && s.barraAbierta && html`
      <div class="pc-velo" onClick=${() => this.setState({ barraAbierta: false })}></div>
      ${this.renderBarra(hoy, periodo)}`}

    <main style="flex:1;min-width:0;padding:20px clamp(16px,3.5vw,36px) 70px;box-sizing:border-box;">
      <div style="max-width:880px;margin:0 auto;">
      ${!s.loaded ? html`<${Cargando} color="oklch(50% 0.02 230)"/>`
      : s.cursos.length === 0 ? html`
        <div style="text-align:center;padding:60px 20px;">
          <div style="display:inline-block;font-family:'Fraunces',serif;font-style:italic;font-size:15px;color:oklch(50% 0.02 230);border:1.5px dashed oklch(85% 0.02 225);border-radius:10px;padding:18px 26px;">Crea tu primer curso para comenzar a llevar la participación.</div>
          <div style="margin-top:16px;display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
            <button onClick=${() => this.abrirCursoModal()} style="padding:11px 22px;border-radius:8px;border:none;background:${ACENTO_BG};color:oklch(15% 0.03 240);font-size:14px;font-weight:700;cursor:pointer;">+ Crear curso</button>
            <button onClick=${(e) => this.importarPlanilla(lugar(e))} style="padding:11px 18px;border-radius:8px;border:1.5px dashed oklch(75% 0.04 230);background:transparent;color:${ACENTO};font-size:14px;font-weight:700;cursor:pointer;">Importar de Planilla de Notas</button>
          </div>
        </div>`
      : html`
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:16px;flex-wrap:wrap;">
          ${verBarra ? html`
            <button onClick=${() => this.setState(st2 => ({ barraAbierta: !st2.barraAbierta }))} aria-label="Mostrar cursos" title="Cursos y bimestres" style="display:flex;align-items:center;gap:7px;padding:8px 12px;border-radius:9px;border:1.5px solid ${BORDE};background:${PAPEL};color:${TINTA};font-size:13px;font-weight:700;cursor:pointer;font-family:inherit;">${I.menu}<span>Cursos</span></button>`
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
            ${cursoVista && html`<button onClick=${() => this.abrirCursoModal(cursoVista)} title="Editar curso" aria-label="Editar curso" class="pc-puntos">${I.lapiz}</button>`}
          </div>
          ${estudiantesVista.length > 0 && html`
            <button onClick=${(e) => this.enviarAPlanilla(estudiantesVista, ctx, lugar(e))} title=${"Enviar los puntos de " + (cursoVista ? cursoVista.nombre : "todos los cursos") + (periodo ? " en " + periodo.nombre : "") + " a la Planilla de Notas"}
              style="display:flex;align-items:center;gap:6px;padding:8px 12px;border-radius:9px;border:1.5px solid ${BORDE};background:${PAPEL};color:${ACENTO};font-size:13px;font-weight:700;cursor:pointer;font-family:inherit;flex-shrink:0;">
              <span aria-hidden="true">📒</span>Enviar a Planilla
            </button>`}
          ${this.renderSelectorPeriodo(periodo, hoy)}
        </div>

        ${periodo && estPer !== "actual" && html`
          <div role="status" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:-4px 0 16px;padding:10px 14px;border-radius:11px;background:color-mix(in oklab, ${periodo.color} 12%, ${PAPEL});border:1px solid color-mix(in oklab, ${periodo.color} 35%, ${BORDE});font-size:13px;color:${TINTA};">
            <span style="width:10px;height:10px;border-radius:50%;background:${periodo.color};flex:none;"></span>
            <span style="flex:1;min-width:200px;">${estPer === "terminado"
              ? html`<b>${periodo.nombre}</b> terminó el ${fechaCorta(periodo.fin)} y quedó guardado. Aquí están sus puntos para consultar.`
              : html`<b>${periodo.nombre}</b> aún no empieza (${fechaCorta(periodo.inicio)}).`}</span>
            <button onClick=${(e) => this.elegirPeriodo(null, lugar(e))} style="padding:6px 11px;border-radius:8px;border:1px solid ${BORDE};background:${PAPEL};color:${ACENTO};font-size:12.5px;font-weight:700;cursor:pointer;font-family:inherit;">Ir al bimestre en curso</button>
          </div>`}

        <div class="pc-sub" role="tablist" style="margin-bottom:16px;">
          <button role="tab" aria-selected=${s.subview === "lista"} class=${s.subview === "lista" ? "on" : ""} onClick=${() => this.setState({ subview: "lista" })}>Participación</button>
          <button role="tab" aria-selected=${s.subview === "seguimiento"} class=${s.subview === "seguimiento" ? "on" : ""} onClick=${() => this.setState({ subview: "seguimiento" })}>Seguimiento</button>
        </div>

        ${v("resumen") && html`
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin-bottom:18px;">
          ${[[estudiantesVista.length, "estudiantes", TINTA],
             [puntosPer, periodo ? "puntos en " + periodo.nombre : "puntos en total", ACENTO],
             [puntosHoy, "puntos hoy", VERDE],
             [sinParticipar, "sin participar", sinParticipar ? ROJO : TINTA2]].map(([n, l, c]) => html`
            <div style="background:oklch(92% 0.02 225);border-radius:8px;padding:12px 14px;">
              <div style="font-family:'IBM Plex Mono',monospace;font-size:22px;font-weight:500;color:${c};line-height:1;">${n}</div>
              <div style="font-size:11px;color:${TINTA2};margin-top:5px;font-weight:600;">${l}</div>
            </div>`)}
        </div>`}

        ${s.subview === "seguimiento" ? this.renderSeguimiento(ctx) : html`
          ${v("ruleta") && estudiantesVista.length > 0 && editable && this.renderRuleta(ctx)}

          ${estudiantesVista.length === 0 ? html`
            <div style="text-align:center;padding:52px 20px;">
              <span style="display:inline-block;font-family:'Fraunces',serif;font-style:italic;font-size:14px;color:oklch(50% 0.02 230);border:1.5px dashed oklch(85% 0.02 225);border-radius:8px;padding:12px 22px;">Aún no hay estudiantes en este listado</span>
              <div style="margin-top:14px;"><button onClick=${(e) => this.openEstModal(lugar(e))} style="padding:10px 18px;border-radius:8px;border:1.5px solid ${ACENTO};background:transparent;color:${ACENTO};font-size:13.5px;font-weight:700;cursor:pointer;">+ Nuevo estudiante</button></div>
            </div>`
          : v("buscador") && html`
            <input type="text" value=${s.search} onInput=${(e) => this.setState({ search: e.target.value })} placeholder="Buscar estudiante…" style="width:100%;padding:10px 14px;border:1.5px solid oklch(85% 0.02 225);border-radius:8px;font-size:14px;box-sizing:border-box;background:${PAPEL};color:${TINTA};margin-bottom:14px;font-family:inherit;"/>`}

          ${q && estudiantesVista.length > 0 && filtrados.length === 0 && html`
            <div style="text-align:center;padding:30px 20px;">
              <span style="font-size:13.5px;color:oklch(50% 0.02 230);font-style:italic;font-family:'Fraunces',serif;">Sin resultados para "${s.search}"</span>
            </div>`}

          ${filtrados.map(e => this.renderFila(e, ctx, v("botones") && editable))}
        `}
      `}
      </div>
    </main>
  </div>

  ${s.cursoModal && this.renderCursoModal()}
  ${s.estModalOpen && this.renderEstModal()}
  ${s.periodoModal && this.renderPeriodoModal()}
  ${viendo && this.renderSlide(viendo, cursoPorId.get(viendo.cursoId), ctx)}
</div>`;
  }

  /* ----- botón "+ Agregar" del encabezado ----- */
  renderMenuAgregar() {
    const abierto = this.state.menu === "agregar";
    const op = (icono, titulo, sub, fn, extra) => html`
      <button role="menuitem" onClick=${fn}>
        <span style="color:${ACENTO};display:flex;flex:none;">${icono}</span>
        <span style="flex:1;min-width:0;"><span style="display:flex;align-items:center;gap:6px;">${titulo}${extra}</span><span class="pc-op-sub">${sub}</span></span>
      </button>`;
    return html`
      <div style="position:relative;flex-shrink:0;">
        <button onClick=${() => this.setState(st => ({ menu: st.menu === "agregar" ? null : "agregar" }))} aria-haspopup="menu" aria-expanded=${abierto} class="h-bg"
          style="display:flex;align-items:center;gap:6px;padding:9px 14px;border-radius:8px;border:none;background:${ACENTO_BG};--hbg:oklch(68% 0.16 235);color:oklch(15% 0.03 240);font-size:13.5px;font-weight:700;cursor:pointer;font-family:inherit;">+ Agregar ${I.flecha}</button>
        ${abierto && html`
          <div style="position:fixed;inset:0;z-index:90;" onClick=${() => this.setState({ menu: null })}></div>
          <div class="pc-menu" role="menu" style="min-width:270px;right:0;top:calc(100% + 8px);" ref=${ajustarMenu}>
            ${op(I.curso, "Crear curso", "Nombre, color y listado de estudiantes", () => this.abrirCursoModal())}
            ${op(I.importar, "Importar curso", "Desde la Planilla de Notas", (e) => this.importarPlanilla(lugar(e)),
              html`<span style="font-size:10px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;padding:2px 6px;border-radius:5px;background:oklch(94% 0.05 80);color:${AMBAR};">Pronto</span>`)}
            ${op(I.persona, "Nuevo estudiante", "Añadir a un curso que ya existe", (e) => this.openEstModal(lugar(e)))}
          </div>`}
      </div>`;
  }

  /* ----- barra lateral: cursos y bimestres ----- */
  renderBarra(hoy, periodo) {
    const s = this.state;
    const menuDe = (clave, items) => s.menu === clave && html`
      <div style="position:fixed;inset:0;z-index:90;" onClick=${(e) => { e.stopPropagation(); this.setState({ menu: null }); }}></div>
      <div class="pc-menu" onClick=${(e) => e.stopPropagation()} ref=${ajustarMenu}>${items}</div>`;
    const puntos = (clave) => html`
      <button class="pc-puntos" aria-label="Opciones" title="Opciones" onClick=${(e) => { e.stopPropagation(); this.setState(st => ({ menu: st.menu === clave ? null : clave })); }}>${I.puntos}</button>`;
    const cuenta = (n) => html`<span style="font-family:'IBM Plex Mono',monospace;font-size:11px;color:${TINTA3};">${n}</span>`;

    return html`
    <aside class="pc-barra" aria-label="Cursos y bimestres">
      <div style="display:flex;align-items:center;justify-content:space-between;margin:0 4px 10px;">
        <div style=${SECCION}>Tus cursos</div>
        <button onClick=${() => this.setState({ barraAbierta: false })} class="pc-puntos" aria-label="Esconder barra" title="Esconder">${I.cerrar}</button>
      </div>

      <div class=${"pc-item" + (s.view === "todos" ? " on" : "")} onClick=${() => this.elegir("todos")}>
        <span style="width:14px;height:14px;border-radius:4px;background:conic-gradient(${(s.cursos.length ? s.cursos.map(c => c.color) : [ACENTO_BG, ACENTO_BG]).join(",")});flex:none;"></span>
        <span style="flex:1;font-weight:700;font-size:14px;">Todos</span>
        ${cuenta(s.estudiantes.length)}
      </div>

      ${s.cursos.map(c => {
        const clave = "c:" + c.id;
        const n = s.estudiantes.filter(e => e.cursoId === c.id).length;
        return html`
        <div key=${c.id} class=${"pc-item" + (s.view === c.id ? " on" : "")} onClick=${() => this.elegir(c.id)} style=${s.view === c.id ? "box-shadow:inset 3px 0 0 " + c.color + ";" : ""}>
          <span style="width:14px;height:14px;border-radius:4px;background:${c.color};flex:none;"></span>
          <span style="flex:1;min-width:0;font-weight:700;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${c.nombre}</span>
          ${cuenta(n)}
          ${puntos(clave)}
          ${menuDe(clave, html`
            <button onClick=${() => this.abrirCursoModal(c)}>${I.lapiz} Editar nombre, color y estudiantes</button>
            <button onClick=${(e) => { this.setState({ menu: null, estModalOpen: true, estForm: { listado: "", cursoId: c.id } }); }}>${I.persona} Añadir estudiantes</button>
            <button class="peligro" onClick=${(e) => this.eliminarCurso(c.id, lugar(e))}>${I.basura} Eliminar curso</button>`)}
        </div>`;
      })}

      <button onClick=${() => this.abrirCursoModal()} style="width:100%;margin-top:8px;padding:10px;border-radius:9px;border:1.5px dashed oklch(80% 0.03 230);background:transparent;color:${ACENTO};font-size:13.5px;font-weight:700;cursor:pointer;font-family:inherit;">+ Curso</button>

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
        <div key=${p.id} class=${"pc-item" + (sel ? " on" : "")} aria-current=${sel ? "true" : null}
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
        <div style="font-size:12px;color:${TINTA3};line-height:1.45;margin:0 6px 4px;">Crea tus bimestres con inicio y cierre: los puntos arrancan en 0 en cada uno y los anteriores quedan guardados.</div>`}
      ${vigentes.map(fila)}
      ${terminados.length > 0 && html`
        <button onClick=${() => this.setState(st => ({ verTerminados: !st.verTerminados }))} aria-expanded=${s.verTerminados}
          style="width:100%;display:flex;align-items:center;gap:6px;padding:6px 9px;border:none;background:transparent;color:${TINTA2};font-size:12px;font-weight:700;cursor:pointer;font-family:inherit;border-radius:8px;">
          <span style="display:inline-block;transition:transform .15s;transform:rotate(${s.verTerminados ? 90 : 0}deg);">▸</span> Terminados · guardados (${terminados.length})
        </button>
        ${s.verTerminados && terminados.map(fila)}`}
      ${orden.length > 0 && html`
        <div class=${"pc-item" + (s.periodoSel === "todas" ? " on" : "")} onClick=${(e) => this.elegirPeriodo("todas", lugar(e))} style="padding:6px 9px;">
          <span style="color:${TINTA3};display:flex;">${I.calendario}</span>
          <span style="flex:1;font-size:13px;font-weight:600;color:${TINTA2};">Todas las fechas</span>
        </div>`}`;
  }

  /* ----- selector de bimestre (junto al título) ----- */
  renderSelectorPeriodo(periodo, hoy) {
    const s = this.state;
    if (!s.periodos.length) return html`
      <button onClick=${() => this.abrirPeriodoModal()} title="Crea tus bimestres: los puntos se reinician en cada uno"
        style="display:flex;align-items:center;gap:7px;padding:9px 14px;border-radius:10px;border:1.5px dashed oklch(75% 0.04 230);background:transparent;color:${ACENTO};font-size:13px;font-weight:700;cursor:pointer;font-family:inherit;">${I.calendario} + Crear bimestre</button>`;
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
              ${est && html`<span style="font-size:10px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;padding:2px 6px;border-radius:5px;background:${est === "actual" ? "oklch(93% 0.05 145)" : est === "terminado" ? "oklch(93% 0.01 230)" : "oklch(94% 0.05 80)"};color:${est === "actual" ? VERDE : est === "terminado" ? TINTA2 : AMBAR};">${ESTADO_P[est]}</span>`}
            </span>
            <span style="display:block;font-size:11.5px;color:${TINTA2};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${periodo ? avancePeriodo(periodo, hoy) : "Puntos acumulados sin reiniciar"}</span>
          </span>
          <span style="flex:none;color:${TINTA3};display:flex;">${I.flecha}</span>
        </button>
        ${abierto && html`
          <div style="position:fixed;inset:0;z-index:90;" onClick=${() => this.setState({ menu: null })}></div>
          <div class="pc-menu" role="menu" style="min-width:260px;max-height:70vh;overflow-y:auto;" ref=${ajustarMenu}>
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

  /* ----- ruleta ----- */
  renderRuleta({ estudiantesVista, ptsDe, periodo, cursoPorId }) {
    const s = this.state;
    const clave = this.claveRonda(periodo);
    const usados = this.usados(clave);
    const disponibles = estudiantesVista.filter(e => !usados.includes(e.id));
    const agotada = disponibles.length === 0;
    const elegido = s.ruletaActual ? s.estudiantes.find(e => e.id === s.ruletaActual) : null;
    const curso = elegido ? cursoPorId.get(elegido.cursoId) : null;
    return html`
      <div style="background:oklch(74% 0.15 62);border:1px solid oklch(64% 0.16 55);border-radius:12px;padding:14px 16px;margin-bottom:20px;box-shadow:0 4px 16px oklch(60% 0.14 55 / 0.25);">
        <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
          <div style="flex:1;min-width:150px;">
            <div style="font-family:'Fraunces',serif;font-size:16px;font-weight:600;color:oklch(24% 0.06 50);line-height:1.2;">Estudiante al azar</div>
            <div style="font-size:11.5px;font-weight:600;color:oklch(32% 0.07 50);margin-top:3px;">${agotada
              ? "Ronda completa · " + estudiantesVista.length + " de " + estudiantesVista.length + " ya participaron"
              : "Faltan por pasar " + disponibles.length + " de " + estudiantesVista.length + " · prioriza a quienes tienen menos puntos"}</div>
          </div>
          ${usados.length > 0 && !agotada && html`<button onClick=${(e) => this.desdeCero(periodo, lugar(e))} title="Empezar la ronda desde cero" class="h-bg" style="padding:10px 13px;border-radius:9px;border:1.5px solid oklch(38% 0.07 50);background:transparent;--hbg:oklch(80% 0.12 60);color:oklch(26% 0.05 50);font-size:13px;font-weight:700;cursor:pointer;flex-shrink:0;font-family:inherit;">↻ Desde cero</button>`}
          <button onClick=${(e) => agotada ? this.nuevaRonda(periodo, lugar(e)) : this.girar(estudiantesVista, ptsDe, periodo, lugar(e))} class="h-bg"
            style="padding:11px 20px;border-radius:9px;border:none;background:oklch(26% 0.05 50);--hbg:oklch(34% 0.06 50);color:oklch(96% 0.05 65);font-size:14px;font-weight:700;font-family:'Fraunces',serif;cursor:pointer;flex-shrink:0;">${agotada ? "↻ Nueva ronda" : elegido ? "🎲 Siguiente" : "🎲 Elegir al azar"}</button>
        </div>
        ${elegido && html`
          <div style="margin-top:12px;background:oklch(98% 0.015 65);border-radius:10px;padding:12px 14px;display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <div style="flex:1;min-width:140px;cursor:pointer;" onClick=${() => this.openSlide(elegido.id)}>
              <div style="font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:0.09em;color:oklch(52% 0.15 52);">Le toca participar a</div>
              <div style="font-family:'Fraunces',serif;font-size:20px;font-weight:600;color:${TINTA};line-height:1.25;margin-top:2px;">${elegido.nombre}</div>
              <div style="font-size:11.5px;color:oklch(50% 0.02 230);margin-top:2px;">${(curso ? curso.nombre + " · " : "") + "puntos" + (periodo ? " del bimestre" : "") + ": " + ptsDe(elegido.id)}</div>
            </div>
            <div style="display:flex;align-items:center;gap:9px;flex-shrink:0;">
              <button onClick=${(e) => this.registrarPuntos(elegido.id, -1, "Participación (al azar)", e.currentTarget)} aria-label="Quitar un punto" class="h-bg" style="width:38px;height:38px;border-radius:50%;border:1.5px solid oklch(55% 0.18 25);background:transparent;--hbg:oklch(93% 0.05 25);color:oklch(45% 0.18 25);font-size:20px;font-weight:700;cursor:pointer;">−</button>
              <div style="min-width:46px;text-align:center;font-family:'IBM Plex Mono',monospace;font-size:19px;font-weight:600;color:${TINTA};">${ptsDe(elegido.id)}</div>
              <button onClick=${(e) => this.registrarPuntos(elegido.id, 1, "Participación (al azar)", e.currentTarget)} aria-label="Sumar un punto" class="h-bg" style="width:38px;height:38px;border-radius:50%;border:none;background:oklch(48% 0.13 150);--hbg:oklch(55% 0.13 150);color:oklch(97% 0.02 150);font-size:20px;font-weight:700;cursor:pointer;">+</button>
            </div>
          </div>`}
      </div>`;
  }

  /* ----- fila del listado ----- */
  renderFila(e, { st, cursoPorId }, botones) {
    const curso = cursoPorId.get(e.cursoId);
    const x = st(e.id);
    const nivel = NIVEL[nivelDe(x.dias)];
    return html`
      <div key=${e.id} style="display:flex;align-items:center;gap:10px;background:${PAPEL};border:1px solid ${BORDE};border-left:5px solid ${curso ? curso.color : "oklch(80% 0.02 225)"};border-radius:10px;padding:10px 14px;margin-bottom:8px;">
        ${botones && html`<button onClick=${(ev) => this.registrarPuntos(e.id, -1, "", ev.currentTarget)} aria-label="Quitar un punto" class="h-bg" style="width:30px;height:30px;border-radius:50%;border:1.5px solid oklch(55% 0.18 25);background:transparent;--hbg:oklch(93% 0.05 25);color:oklch(45% 0.18 25);font-size:17px;font-weight:700;cursor:pointer;flex-shrink:0;">−</button>`}
        <div style="width:44px;text-align:center;font-family:'IBM Plex Mono',monospace;font-size:16px;font-weight:600;color:${TINTA};flex-shrink:0;">${x.pts}</div>
        ${botones && html`<button onClick=${(ev) => this.registrarPuntos(e.id, 1, "", ev.currentTarget)} aria-label="Sumar un punto" class="h-bg" style="width:30px;height:30px;border-radius:50%;border:1.5px solid oklch(48% 0.13 150);background:transparent;--hbg:oklch(93% 0.05 150);color:oklch(40% 0.13 150);font-size:17px;font-weight:700;cursor:pointer;flex-shrink:0;">+</button>`}
        <div onClick=${() => this.openSlide(e.id)} style="flex:1;min-width:0;cursor:pointer;padding:2px 4px;">
          <div style="font-size:14.5px;font-weight:700;color:${TINTA};">${e.nombre}</div>
          ${this.state.view === "todos" && html`<div style="font-size:11.5px;color:oklch(50% 0.02 230);margin-top:1px;">${curso ? curso.nombre : ""}</div>`}
        </div>
        <span title=${plural(x.dias, "día") + " con participación"} style="font-size:10.5px;font-weight:800;padding:3px 8px;border-radius:999px;background:${nivel.bg};color:${nivel.color};white-space:nowrap;flex-shrink:0;">${nivel.label}</span>
        <svg width="14" height="14" viewBox="0 0 20 20" fill="none" style="color:oklch(70% 0.02 225);flex-shrink:0;"><polyline points="7,4 13,10 7,16" stroke="currentColor" stroke-width="2"/></svg>
      </div>`;
  }

  /* ----- seguimiento: tabla general y tabla por estudiante ----- */
  renderSeguimiento({ estudiantesVista, st, cursoPorId, periodo, diasCurso }) {
    const s = this.state;
    const barra = (pct, color) => html`
      <div style="display:flex;align-items:center;gap:8px;min-width:120px;">
        <div style="flex:1;height:8px;border-radius:4px;background:oklch(92% 0.015 230);overflow:hidden;"><div style="height:100%;width:${pct}%;background:${color};border-radius:4px;"></div></div>
        <span style="font-family:'IBM Plex Mono',monospace;font-size:12px;width:38px;text-align:right;">${pct}%</span>
      </div>`;

    // General: una fila por curso (para comparar), con el total al final.
    const filasG = s.cursos.map(c => {
      const ests = s.estudiantes.filter(e => e.cursoId === c.id);
      const part = ests.filter(e => st(e.id).dias > 0).length;
      const pts = ests.reduce((a, e) => a + st(e.id).pts, 0);
      const clases = diasCurso.get(c.id) ? diasCurso.get(c.id).size : 0;
      return { c, n: ests.length, part, no: ests.length - part, pct: ests.length ? Math.round(part * 100 / ests.length) : 0, pts, prom: ests.length ? (pts / ests.length) : 0, clases };
    });
    const tot = filasG.reduce((a, f) => ({ n: a.n + f.n, part: a.part + f.part, pts: a.pts + f.pts }), { n: 0, part: 0, pts: 0 });

    // Por estudiante.
    const conteo = { todos: estudiantesVista.length, nunca: 0, poca: 0, activa: 0 };
    const filasE = estudiantesVista.map(e => {
      const x = st(e.id);
      const nivel = nivelDe(x.dias);
      conteo[nivel]++;
      const clases = diasCurso.get(e.cursoId) ? diasCurso.get(e.cursoId).size : 0;
      return { e, ...x, nivel, clases, curso: cursoPorId.get(e.cursoId) };
    });
    const { col, dir } = s.orden;
    const val = (f) => col === "nombre" ? f.e.nombre : col === "dias" ? f.dias : col === "ultima" ? f.ultima : f.pts;
    const lista = filasE
      .filter(f => s.filtroNivel === "todos" || f.nivel === s.filtroNivel)
      .sort((a, b) => {
        const va = val(a), vb = val(b);
        const c = typeof va === "string" ? va.localeCompare(vb) : va - vb;
        return c * dir || a.e.nombre.localeCompare(b.e.nombre);
      });
    const th = (id, label, num) => html`<th class=${"ord" + (num ? " num" : "")} onClick=${() => this.ordenarPor(id)} aria-sort=${col === id ? (dir > 0 ? "ascending" : "descending") : "none"} style=${num ? "text-align:right;" : ""}>${label}${col === id ? (dir > 0 ? " ▲" : " ▼") : ""}</th>`;
    const chip = (id, label, color) => html`
      <button class=${"pc-chip" + (s.filtroNivel === id ? " on" : "")} onClick=${() => this.setState({ filtroNivel: id })} style=${s.filtroNivel === id ? "color:" + color + ";background:color-mix(in oklab, " + color + " 10%, " + PAPEL + ");" : ""}>${label} · ${conteo[id]}</button>`;
    const nombrePer = periodo ? periodo.nombre : "todas las fechas";

    return html`
      <section style="margin-bottom:26px;">
        <div style="display:flex;align-items:baseline;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
          <div style=${SECCION}>Seguimiento general · ${nombrePer}</div>
          <div style="font-size:12px;color:${TINTA3};">Participa = al menos un día con puntos a favor</div>
        </div>
        <div class="pc-tabla-wrap">
          <table class="pc-tabla">
            <thead><tr>
              <th>Curso</th><th class="num" style="text-align:right;">Estudiantes</th><th class="num" style="text-align:right;">Participan</th><th class="num" style="text-align:right;">Sin participar</th><th>% participación</th><th class="num" style="text-align:right;">Puntos</th><th class="num" style="text-align:right;">Promedio</th><th class="num" style="text-align:right;">Clases registradas</th>
            </tr></thead>
            <tbody>
              ${filasG.map(f => html`
                <tr key=${f.c.id} class="fila" onClick=${() => this.setState({ view: f.c.id, ruletaActual: null })} style=${s.view === f.c.id ? "outline:2px solid " + f.c.color + ";outline-offset:-2px;" : ""}>
                  <td><span style="display:inline-flex;align-items:center;gap:8px;font-weight:700;"><span style="width:10px;height:10px;border-radius:3px;background:${f.c.color};"></span>${f.c.nombre}</span></td>
                  <td class="num">${f.n}</td>
                  <td class="num" style="color:${VERDE};">${f.part}</td>
                  <td class="num" style="color:${f.no ? ROJO : TINTA3};">${f.no}</td>
                  <td>${barra(f.pct, f.pct >= 70 ? VERDE : f.pct >= 40 ? AMBAR : ROJO)}</td>
                  <td class="num">${f.pts}</td>
                  <td class="num">${f.prom.toFixed(1)}</td>
                  <td class="num">${f.clases}</td>
                </tr>`)}
              ${filasG.length > 1 && html`
                <tr class="total">
                  <td>Total</td><td class="num">${tot.n}</td><td class="num">${tot.part}</td><td class="num">${tot.n - tot.part}</td>
                  <td>${barra(tot.n ? Math.round(tot.part * 100 / tot.n) : 0, ACENTO_BG)}</td>
                  <td class="num">${tot.pts}</td><td class="num">${tot.n ? (tot.pts / tot.n).toFixed(1) : "0.0"}</td><td></td>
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
          ${chip("todos", "Todos", ACENTO)}${chip("nunca", NIVEL.nunca.label, ROJO)}${chip("poca", NIVEL.poca.label + " (1–2 días)", AMBAR)}${chip("activa", NIVEL.activa.label + " (3+ días)", VERDE)}
        </div>
        ${lista.length === 0 ? html`
          <div style="text-align:center;padding:30px 20px;font-family:'Fraunces',serif;font-style:italic;font-size:14px;color:oklch(50% 0.02 230);">${estudiantesVista.length ? "Ningún estudiante en este grupo" : "Aún no hay estudiantes en este listado"}</div>`
        : html`
        <div class="pc-tabla-wrap">
          <table class="pc-tabla">
            <thead><tr>
              <th style="width:28px;">#</th>${th("nombre", "Estudiante")}
              ${s.view === "todos" && html`<th>Curso</th>`}
              ${th("dias", "Días que participó", true)}${th("pts", "Puntos", true)}${th("ultima", "Última vez")}<th>Estado</th>
            </tr></thead>
            <tbody>
              ${lista.map((f, i) => {
                const n = NIVEL[f.nivel];
                return html`
                <tr key=${f.e.id} class="fila" onClick=${() => this.openSlide(f.e.id)}>
                  <td style="font-family:'IBM Plex Mono',monospace;font-size:12px;color:${TINTA3};">${i + 1}</td>
                  <td style="font-weight:700;">${f.e.nombre}</td>
                  ${s.view === "todos" && html`<td><span style="display:inline-flex;align-items:center;gap:6px;font-size:12.5px;color:${TINTA2};"><span style="width:8px;height:8px;border-radius:2px;background:${f.curso ? f.curso.color : BORDE};"></span>${f.curso ? f.curso.nombre : ""}</span></td>`}
                  <td class="num">${f.dias}${f.clases ? html`<span style="color:${TINTA3};"> / ${f.clases}</span>` : ""}</td>
                  <td class="num" style="font-weight:700;color:${f.pts > 0 ? VERDE : f.pts < 0 ? ROJO : TINTA2};">${f.pts}</td>
                  <td style="font-size:12.5px;color:${TINTA2};white-space:nowrap;">${f.ultima ? new Date(f.ultima).toLocaleDateString("es-CO", { day: "numeric", month: "short" }) : "—"}</td>
                  <td><span style="font-size:11px;font-weight:800;padding:3px 9px;border-radius:999px;background:${n.bg};color:${n.color};white-space:nowrap;">${n.label}</span></td>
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
          <input type="text" value=${cm.descripcion} onInput=${(e) => this.setCurso("descripcion", e.target.value)} placeholder="Filosofía" style=${INPUT}/>
        </div>
        <div style="margin-bottom:16px;">
          <label style="${LABEL}margin-bottom:8px;">Color</label>
          <${SelectorColor} valor=${cm.color} onCambio=${(c) => this.setCurso("color", c)} colores=${COLORS}/>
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
                    style="flex:none;padding:6px 10px;border-radius:6px;border:1px solid ${fuera ? BORDE : "oklch(85% 0.05 25)"};background:transparent;color:${fuera ? ACENTO : ROJO};font-size:12px;font-weight:700;cursor:pointer;font-family:inherit;">${fuera ? "Deshacer" : "Quitar"}</button>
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
        <div style="font-size:12.5px;color:${TINTA2};margin-bottom:16px;line-height:1.45;">Los puntos arrancan en 0 en cada bimestre y, al cerrar, quedan guardados. Se comparte con Diseño de Clase.</div>
        <div style="margin-bottom:12px;">
          <label style=${LABEL}>Nombre</label>
          <input type="text" value=${pm.nombre} onInput=${(e) => this.setPeriodo("nombre", e.target.value)} placeholder="Bimestre 1" style=${INPUT}/>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:6px;">
          <div><label style=${LABEL}>Inicio</label><input type="date" value=${pm.inicio} onInput=${(e) => this.setPeriodo("inicio", e.target.value)} style=${FECHA}/></div>
          <div><label style=${LABEL}>Cierre</label><input type="date" value=${pm.fin} min=${pm.inicio} onInput=${(e) => this.setPeriodo("fin", e.target.value)} style=${FECHA}/></div>
        </div>
        <div style="font-size:12px;color:${valido ? TINTA3 : ROJO};margin-bottom:16px;">${valido ? dias + " días · unas " + Math.ceil(dias / 7) + " semanas" : "El cierre debe ser después del inicio."}</div>
        <div style="margin-bottom:18px;">
          <label style="${LABEL}margin-bottom:8px;">Color del bimestre</label>
          <${SelectorColor} valor=${pm.color} onCambio=${(c) => this.setPeriodo("color", c)} colores=${COLORES_PERIODO}/>
        </div>
        <div style="display:flex;gap:10px;">
          <button onClick=${cerrar} style=${BTN_CANCELAR}>Cancelar</button>
          <button onClick=${this.guardarPeriodo} style=${BTN_OK}>${pm.editId ? "Guardar cambios" : "Crear bimestre"}</button>
        </div>
      </div>
    </div>`;
  }

  /* ----- detalle del estudiante ----- */
  renderSlide(est, curso, ctx) {
    const { periodo, editable, hoy } = ctx;
    const s = this.state, sf = s.slideForm;
    const todos = s.registros.filter(r => r.estudianteId === est.id);
    const regs = todos.filter(r => regEnPeriodo(r, periodo));
    const pts = regs.reduce((a, r) => a + r.puntos, 0);
    const chart = construirGrafico(regs, r => r.puntos, (r) => r.puntos >= 0 ? "oklch(48% 0.16 235)" : ROJO);
    const historial = regs.slice().sort((a, b) => b.fecha - a.fecha);
    const color = curso ? curso.color : "oklch(80% 0.02 225)";
    const cantidad = Math.abs(parseInt(sf.cantidad, 10) || 1);
    const BTN_SEC = "padding:8px 14px;border-radius:6px;border:1px solid " + BORDE + ";background:transparent;color:" + TINTA2 + ";font-size:12.5px;font-weight:600;cursor:pointer;font-family:inherit;";
    // Resumen por bimestre (y lo que quedó fuera de cualquiera).
    const orden = this.periodosOrden();
    const porPer = orden.map(p => {
      const rs = todos.filter(r => regEnPeriodo(r, p));
      return { p, pts: rs.reduce((a, r) => a + r.puntos, 0), dias: rs.filter(r => r.puntos > 0).length, est: estadoPeriodo(p, hoy) };
    }).filter(f => f.est !== "proximo" || f.pts);
    return html`
    <div onClick=${enFondo(this.closeSlide)} style="position:fixed;inset:0;background:oklch(15% 0.02 240 / 0.72);z-index:400;display:flex;align-items:center;justify-content:center;padding:24px;box-sizing:border-box;">
      <div style="background:${PAPEL};width:100%;max-width:720px;max-height:90vh;overflow-y:auto;border-radius:16px;box-sizing:border-box;box-shadow:0 24px 70px oklch(15% 0.03 240 / 0.5);border-top:6px solid ${color};position:relative;">
        <button onClick=${this.closeSlide} aria-label="Cerrar" style="position:absolute;top:16px;right:16px;width:34px;height:34px;border-radius:50%;border:1px solid ${BORDE};background:${PAPEL};color:${TINTA2};font-size:16px;cursor:pointer;display:flex;align-items:center;justify-content:center;">×</button>
        <div style="padding:clamp(28px,5vw,44px);">
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <span style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;padding:5px 12px;border-radius:999px;background:${color};color:oklch(15% 0.03 240);">${curso ? curso.nombre : ""}</span>
            ${periodo && html`<span style="display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:700;padding:5px 12px;border-radius:999px;background:color-mix(in oklab, ${periodo.color} 14%, ${PAPEL});color:${TINTA2};"><span style="width:8px;height:8px;border-radius:50%;background:${periodo.color};"></span>${periodo.nombre}</span>`}
          </div>
          <h2 style="font-family:'Fraunces',serif;font-size:clamp(24px,4vw,30px);font-weight:600;color:${TINTA};margin:14px 0 6px;line-height:1.2;">${est.nombre}</h2>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:22px;flex-wrap:wrap;">
            <div style="font-family:'IBM Plex Mono',monospace;font-size:26px;font-weight:600;color:oklch(38% 0.14 235);">${pts} pts</div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button onClick=${(e) => this.enviarAPlanilla([est], ctx, lugar(e))} title="Enviar sus puntos a la Planilla de Notas" class="h-b h-c h-bg" style="${BTN_SEC}color:${ACENTO};--hb:${ACENTO};--hc:${ACENTO};--hbg:oklch(95% 0.02 230);">📒 Enviar a Planilla</button>
              <button onClick=${(e) => this.reiniciarPuntos(est.id, periodo, lugar(e))} class="h-b h-c h-bg" style="${BTN_SEC}--hb:oklch(45% 0.1 70);--hc:oklch(45% 0.1 70);--hbg:oklch(94% 0.04 70);">${periodo ? "Reiniciar puntos del bimestre" : "Reiniciar puntos"}</button>
              <button onClick=${(e) => this.eliminarEstudiante(est.id, lugar(e))} class="h-b h-c h-bg" style="${BTN_SEC}--hb:oklch(45% 0.18 25);--hc:oklch(45% 0.18 25);--hbg:oklch(94% 0.03 25);">Eliminar estudiante</button>
            </div>
          </div>

          ${editable && html`
          <div style="background:oklch(94% 0.015 225);border-radius:10px;padding:16px 18px;margin-bottom:22px;">
            <div style="${SECCION}margin-bottom:10px;">Agregar o quitar puntos</div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <input type="number" min="1" value=${sf.cantidad} onInput=${(e) => this.setSlide("cantidad", e.target.value)} aria-label="Cantidad" style="width:70px;padding:9px 10px;border:1.5px solid oklch(85% 0.02 225);border-radius:6px;font-size:14px;font-family:'IBM Plex Mono',monospace;box-sizing:border-box;background:${PAPEL};color:${TINTA};"/>
              <input type="text" value=${sf.motivo} onInput=${(e) => this.setSlide("motivo", e.target.value)} placeholder="Motivo (ej. participación en clase)" style="flex:1;min-width:160px;padding:9px 12px;border:1.5px solid oklch(85% 0.02 225);border-radius:6px;font-size:14px;box-sizing:border-box;background:${PAPEL};color:${TINTA};font-family:inherit;"/>
              <button onClick=${(e) => this.registrarPuntos(est.id, -cantidad, sf.motivo, e.currentTarget)} style="padding:9px 16px;border-radius:6px;border:1.5px solid oklch(55% 0.18 25);background:transparent;color:oklch(45% 0.18 25);font-size:14px;font-weight:700;cursor:pointer;">− Quitar</button>
              <button onClick=${(e) => this.registrarPuntos(est.id, cantidad, sf.motivo, e.currentTarget)} style="padding:9px 16px;border-radius:6px;border:none;background:oklch(48% 0.13 150);color:oklch(97% 0.02 150);font-size:14px;font-weight:700;cursor:pointer;">+ Agregar</button>
            </div>
          </div>`}

          ${porPer.length > 0 && html`
            <div style="${SECCION}margin-bottom:10px;">Por bimestre</div>
            <div class="pc-tabla-wrap" style="margin-bottom:24px;">
              <table class="pc-tabla">
                <thead><tr><th>Bimestre</th><th class="num" style="text-align:right;">Días que participó</th><th class="num" style="text-align:right;">Puntos</th><th>Estado</th></tr></thead>
                <tbody>
                  ${porPer.map(f => {
                    const n = NIVEL[nivelDe(f.dias)];
                    return html`
                    <tr key=${f.p.id} style=${periodo && periodo.id === f.p.id ? "background:color-mix(in oklab, " + f.p.color + " 10%, " + PAPEL + ");" : ""}>
                      <td><span style="display:inline-flex;align-items:center;gap:7px;font-weight:700;"><span style="width:9px;height:9px;border-radius:50%;background:${f.p.color};"></span>${f.p.nombre}<span style="font-weight:500;font-size:11.5px;color:${TINTA3};">${ESTADO_P[f.est]}</span></span></td>
                      <td class="num">${f.dias}</td>
                      <td class="num" style="font-weight:700;">${f.pts}</td>
                      <td><span style="font-size:11px;font-weight:800;padding:3px 9px;border-radius:999px;background:${n.bg};color:${n.color};">${n.label}</span></td>
                    </tr>`;
                  })}
                </tbody>
              </table>
            </div>`}

          <div style="${SECCION}margin-bottom:10px;">Evolución de puntos</div>
          <${MiniChart} chart=${chart} linea="oklch(48% 0.16 235)" eje="oklch(85% 0.02 225)" colorDia="oklch(40% 0.05 235)" colorHora="oklch(56% 0.03 235)" colorVacio="oklch(50% 0.02 230)"/>

          <div style="${SECCION}margin-bottom:10px;">Historial</div>
          ${historial.length === 0 && html`<div style="font-size:13px;color:oklch(50% 0.02 230);font-style:italic;font-family:'Fraunces',serif;">Sin registros${periodo ? " en este bimestre" : " todavía"}</div>`}
          <div style="display:flex;flex-direction:column;gap:6px;">
            ${historial.map(r => html`
              <div key=${r.id} style="display:flex;align-items:center;gap:10px;padding:9px 12px;background:oklch(96% 0.012 225);border-radius:8px;">
                <div style="font-family:'IBM Plex Mono',monospace;font-size:14px;font-weight:700;color:${r.puntos >= 0 ? VERDE : ROJO};width:38px;flex-shrink:0;">${(r.puntos > 0 ? "+" : "") + r.puntos}</div>
                <div style="flex:1;min-width:0;">
                  <div style="font-size:13.5px;color:oklch(28% 0.03 240);">${r.motivo}</div>
                  <div style="font-family:'IBM Plex Mono',monospace;font-size:11px;color:${TINTA3};margin-top:2px;">${fechaHora(r.fecha)}</div>
                </div>
              </div>`)}
          </div>
        </div>
      </div>
    </div>`;
  }
}
