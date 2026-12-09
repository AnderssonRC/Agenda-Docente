// selector-estudiante.js — identificar a un estudiante de la planilla: por su
// número, por el QR de su carnet o con el lector de cámara. Pensado para
// reutilizarlo (hoy lo usa la toma de asistencia).
//
// Carnet QR: "ADQR1:" + el nombre completo normalizado (sin tildes, minúsculas,
// espacios simples). Al leerlo se busca la fila comparando el conjunto de
// palabras, sin importar el orden.
//
// Lector: usa BarcodeDetector si el navegador lo trae; si no (iPhone/Safari,
// Firefox) carga bajo demanda la copia local de jsQR (app/lib/jsQR.min.js).
// La cámara se apaga siempre al cerrar, al cambiar de pestaña o al esconder la página.
import { html, Component } from "../lib.js";
import { sinTildes } from "./notas-calculo.js";
import { TINTA, TINTA2, TINTA3, BORDE, PAPEL, ACENTO, ACENTO_BG, ROJO, INPUT, FONDO } from "./notas-estilo.js";

export const PREFIJO_CARNET = "ADQR1:";

/* ---------- nombres ---------- */
/** "  Pérez  GÓMEZ, Ana " → "perez gomez, ana" (sin tildes, minúsculas, espacios simples). */
export const normalizarNombre = (t) => sinTildes(t).replace(/\s+/g, " ").trim();
/** Las palabras de un nombre, sin signos: ["perez", "gomez", "ana"]. */
export const palabras = (t) => normalizarNombre(t).replace(/[^a-z0-9ñ ]+/g, " ").split(" ").filter(Boolean);
/**
 * Clave del estudiante para la asistencia compartida entre planillas del mismo
 * curso: sus palabras en orden alfabético ("Ana Pérez" y "Pérez Ana" son la misma).
 */
export const claveNombre = (t) => palabras(t).sort().join(" ");
/** Texto que lleva el QR del carnet. */
export const textoCarnet = (nombre) => PREFIJO_CARNET + normalizarNombre(nombre);

/**
 * Nombre corto: apellido + inicial del nombre ("Pérez A.").
 * orden "nombre" = "Ana María Pérez Gómez" · orden "apellido" = "Pérez Gómez Ana María".
 * Con coma ("Pérez Gómez, Ana") siempre se toma lo de antes de la coma.
 */
export function nombreCorto(nombre, orden) {
  const t = (nombre || "").trim();
  if (!t) return "";
  const ini = (w) => w ? " " + w.charAt(0).toUpperCase() + "." : "";
  if (t.includes(",")) {
    const [a, b] = t.split(",");
    return a.trim().split(/\s+/)[0] + ini((b || "").trim());
  }
  const w = t.split(/\s+/);
  if (w.length === 1) return w[0];
  if (orden === "apellido") return w[0] + ini(w.length >= 3 ? w[2] : w[1]);
  return (w.length >= 4 ? w[w.length - 2] : w[w.length - 1]) + ini(w[0]);
}

/** Texto para ordenar por apellido ("Pérez Gómez Ana María"), según cómo se escriben los nombres. */
export function ordenApellido(nombre, orden) {
  const t = normalizarNombre(nombre);
  if (!t || t.includes(",") || orden === "apellido") return t.replace(",", " ");
  const w = t.split(" ");
  if (w.length === 1) return t;
  const n = w.length >= 4 ? 2 : 1;
  return [...w.slice(-n), ...w.slice(0, -n)].join(" ");
}

/* ---------- buscar ---------- */
/** La fila con ese número, o null. */
export const porNumero = (filas, n) => filas.find(f => f.num === n) || null;

/**
 * Lee el texto de un carnet y busca la fila.
 * Devuelve { fila } o { error, leido } (leido = nombre que trae el QR, si es un carnet).
 */
export function buscarCarnet(texto, filas) {
  const t = String(texto || "").trim();
  if (!t.toUpperCase().startsWith(PREFIJO_CARNET)) return { error: "Este QR no es un carnet de la Agenda Docente", leido: "" };
  const leido = t.slice(PREFIJO_CARNET.length).trim();
  const buscadas = palabras(leido);
  if (!buscadas.length) return { error: "El carnet no trae un nombre", leido };
  const clave = buscadas.slice().sort().join(" ");
  const exacta = filas.find(f => f.nombre && claveNombre(f.nombre) === clave);
  if (exacta) return { fila: exacta };
  const contienen = filas.filter(f => {
    if (!f.nombre) return false;
    const suyas = new Set(palabras(f.nombre));
    return buscadas.every(w => suyas.has(w));
  });
  if (contienen.length === 1) return { fila: contienen[0] };
  return { error: "Este carnet no está en esta planilla", leido };
}

/* ---------- lector de QR ---------- */
let jsqrPromesa = null;
function cargarJsQR() {
  if (window.jsQR) return Promise.resolve(window.jsQR);
  if (!jsqrPromesa) {
    jsqrPromesa = new Promise((ok, mal) => {
      const s = document.createElement("script");
      s.src = new URL("../lib/jsQR.min.js?v=1", import.meta.url).href;
      s.async = true;
      s.onload = () => window.jsQR ? ok(window.jsQR) : mal(new Error("jsQR"));
      s.onerror = () => { jsqrPromesa = null; mal(new Error("jsQR")); };
      document.head.appendChild(s);
    });
  }
  return jsqrPromesa;
}

/**
 * ¿Se puede leer QR con la cámara aquí? (sin pedir la cámara ni descargar nada).
 * Devuelve "" si sí, o una línea que explica por qué no.
 */
export function razonSinQR() {
  if (typeof navigator === "undefined" || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia)
    return "Este navegador no deja usar la cámara desde esta página (necesita abrirse con https), así que el QR no está disponible.";
  if (typeof HTMLCanvasElement === "undefined") return "Este navegador no puede procesar imágenes de la cámara.";
  return "";
}

/** El motor de lectura: BarcodeDetector nativo o jsQR (cargado solo ahora). */
let motorPromesa = null;
function motorQR() {
  if (!motorPromesa) {
    motorPromesa = (async () => {
      if ("BarcodeDetector" in window) {
        try {
          const formatos = await window.BarcodeDetector.getSupportedFormats();
          if (formatos.includes("qr_code")) return { tipo: "nativo" };
        } catch { /* se usa jsQR */ }
      }
      await cargarJsQR();
      return { tipo: "jsqr" };
    })().catch(err => { motorPromesa = null; throw err; });
  }
  return motorPromesa;
}

function mensajeCamara(err) {
  const n = err && err.name;
  if (n === "NotAllowedError" || n === "SecurityError" || n === "PermissionDeniedError")
    return "No se dio permiso para usar la cámara. Actívalo en la configuración del navegador (el candado junto a la dirección) o toma la asistencia con el croquis.";
  if (n === "NotFoundError" || n === "OverconstrainedError" || n === "DevicesNotFoundError")
    return "No se encontró una cámara en este dispositivo. Toma la asistencia con el croquis o por número.";
  if (n === "NotReadableError" || n === "TrackStartError")
    return "La cámara está ocupada por otra aplicación. Ciérrala e inténtalo de nuevo, o usa el croquis.";
  if (err && err.message === "jsQR")
    return "No se pudo cargar el lector de QR en este navegador. Toma la asistencia con el croquis o por número.";
  return "No se pudo abrir la cámara. Inténtalo de nuevo o usa el croquis.";
}

/**
 * Vista de la cámara que lee códigos QR.
 *   <LectorQR alLeer=${(texto) => …}/>
 * El mismo código seguido se ignora por 3 segundos.
 */
export class LectorQR extends Component {
  state = { estado: "iniciando", error: "" };   // iniciando · leyendo · pausa · error

  componentDidMount() {
    this.alOcultar = () => { if (document.visibilityState === "hidden" && this.stream) this.detener("pausa"); };
    document.addEventListener("visibilitychange", this.alOcultar);
    this.iniciar();
  }
  componentWillUnmount() {
    this.muerto = true;
    document.removeEventListener("visibilitychange", this.alOcultar);
    this.detener();
  }

  async iniciar() {
    this.setState({ estado: "iniciando", error: "" });
    try {
      const motor = await motorQR();
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      if (this.muerto) { stream.getTracks().forEach(t => t.stop()); return; }
      this.stream = stream;
      const v = this.video;
      v.setAttribute("playsinline", "");
      v.muted = true;
      v.srcObject = stream;
      await v.play().catch(() => {});
      this.detector = motor.tipo === "nativo" ? new window.BarcodeDetector({ formats: ["qr_code"] }) : null;
      this.setState({ estado: "leyendo" });
      this.programar();
    } catch (err) {
      console.error(err);
      this.detener();
      if (!this.muerto) this.setState({ estado: "error", error: mensajeCamara(err) });
    }
  }
  /** Apaga la cámara. `estado` = "pausa" deja el botón para encenderla otra vez. */
  detener(estado) {
    clearTimeout(this.timer);
    this.timer = null;
    if (this.stream) { this.stream.getTracks().forEach(t => t.stop()); this.stream = null; }
    if (this.video) this.video.srcObject = null;
    if (estado && !this.muerto) this.setState({ estado });
  }
  programar() { this.timer = setTimeout(() => this.leer(), 140); }   // ~7 lecturas por segundo

  async leer() {
    if (!this.stream) return;
    const v = this.video;
    let texto = null;
    if (v && v.readyState >= 2 && v.videoWidth) {
      try {
        if (this.detector) {
          const r = await this.detector.detect(v);
          if (r && r[0]) texto = r[0].rawValue;
        } else if (window.jsQR) {
          const esc = Math.min(1, 640 / v.videoWidth);
          const w = Math.round(v.videoWidth * esc), h = Math.round(v.videoHeight * esc);
          const c = this.lienzo || (this.lienzo = document.createElement("canvas"));
          c.width = w; c.height = h;
          const ctx = c.getContext("2d", { willReadFrequently: true });
          ctx.drawImage(v, 0, 0, w, h);
          const r = window.jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "dontInvert" });
          if (r && r.data) texto = r.data;
        }
      } catch { /* cuadro ilegible: se intenta con el siguiente */ }
    }
    if (!this.stream) return;
    if (texto) {
      const ahora = Date.now();
      if (texto !== this.ultimo || ahora - this.ultimoEn > 3000) {
        this.ultimo = texto;
        this.ultimoEn = ahora;
        this.props.alLeer(texto);
      }
    }
    this.programar();
  }

  render(props, s) {
    return html`
      <div style="position:relative;width:100%;aspect-ratio:4/3;max-height:52vh;background:oklch(18% 0.02 160);border-radius:12px;overflow:hidden;">
        <video ref=${(el) => { this.video = el; }} playsinline muted style="width:100%;height:100%;object-fit:cover;display:${s.estado === "leyendo" ? "block" : "none"};"></video>
        ${s.estado === "leyendo" && html`
          <div aria-hidden="true" style="position:absolute;inset:14%;border:3px solid oklch(90% 0.12 150 / 0.85);border-radius:16px;box-shadow:0 0 0 999px oklch(10% 0 0 / 0.25);pointer-events:none;"></div>`}
        ${s.estado !== "leyendo" && html`
          <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:20px;text-align:center;color:oklch(92% 0.02 160);font-size:14px;line-height:1.45;">
            ${s.estado === "iniciando" ? "Encendiendo la cámara…"
            : s.estado === "pausa" ? html`
              <span>La cámara se apagó al salir de la página.</span>
              <button onClick=${() => this.iniciar()} style="padding:10px 18px;border-radius:9px;border:none;background:${ACENTO_BG};color:oklch(15% 0.03 160);font-weight:800;font-size:14px;cursor:pointer;font-family:inherit;">Encender cámara</button>`
            : html`
              <span>${s.error}</span>
              <button onClick=${() => this.iniciar()} style="padding:9px 16px;border-radius:9px;border:1.5px solid oklch(70% 0.03 160);background:transparent;color:inherit;font-weight:700;font-size:13px;cursor:pointer;font-family:inherit;">Intentar de nuevo</button>`}
          </div>`}
      </div>`;
  }
}

/* ---------- campo de números ---------- */
/**
 * Escribir números de estudiantes: «3 7 15» + Enter, o uno por uno.
 *   <CampoNumeros filas=${…} marcados=${[ids]} alMarcar=${id => …} alQuitar=${id => …} orden=${p.orden} titulo="Faltan"/>
 * Si un número no existe, lo dice en línea (sin ventanas).
 */
export class CampoNumeros extends Component {
  state = { texto: "", mensaje: "" };

  agregar = () => {
    const nums = this.state.texto.split(/[^0-9]+/).filter(Boolean).map(Number);
    if (!nums.length) { this.setState({ mensaje: "Escribe un número" }); this.campo && this.campo.focus(); return; }
    const { filas, marcados, alMarcar } = this.props;
    const ya = new Set(marcados), malos = [], repetidos = [];
    nums.forEach(n => {
      const f = porNumero(filas, n);
      if (!f) malos.push(n);
      else if (ya.has(f.id)) repetidos.push(n);
      else { ya.add(f.id); alMarcar(f.id); }
    });
    const partes = [];
    if (malos.length) partes.push((malos.length === 1 ? "No hay ningún estudiante con el número " : "No hay estudiantes con los números ") + malos.join(", "));
    if (repetidos.length) partes.push((repetidos.length === 1 ? "El " : "Los ") + repetidos.join(", ") + " ya " + (repetidos.length === 1 ? "estaba" : "estaban") + " en la lista");
    this.setState({ texto: "", mensaje: partes.join(" · ") });
    this.campo && this.campo.focus();
  };

  render({ filas, marcados, alQuitar, orden, titulo }, s) {
    const lista = marcados.map(id => filas.find(f => f.id === id)).filter(Boolean);
    return html`
      <div>
        <div style="display:flex;gap:8px;">
          <input ref=${(el) => { this.campo = el; }} value=${s.texto} inputmode="numeric" autocomplete="off" enterkeyhint="done"
            onInput=${(e) => this.setState({ texto: e.target.value, mensaje: "" })}
            onKeyDown=${(e) => { if (e.key === "Enter") { e.preventDefault(); this.agregar(); } }}
            placeholder="Ej. 3 7 15" aria-label="Números de los estudiantes" style="${INPUT}flex:1;font-size:20px;font-family:'IBM Plex Mono',monospace;font-weight:700;padding:12px 14px;"/>
          <button onClick=${this.agregar} style="padding:0 18px;border-radius:8px;border:none;background:${ACENTO_BG};color:oklch(15% 0.03 160);font-weight:800;font-size:14px;cursor:pointer;font-family:inherit;flex:none;">Agregar</button>
        </div>
        <div role="status" aria-live="polite" style="min-height:20px;margin-top:6px;font-size:12.5px;font-weight:700;color:${ROJO};">${s.mensaje}</div>
        <div style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.07em;color:${ACENTO};margin:6px 0 6px;">${titulo || "Marcados"} · ${lista.length}</div>
        ${lista.length === 0 ? html`<div style="padding:14px;border:1.5px dashed ${BORDE};border-radius:10px;font-size:13px;color:${TINTA3};text-align:center;">Nadie todavía. Escribe los números y toca Agregar.</div>`
        : html`<ul style="list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px;">
            ${lista.map(f => html`
              <li key=${f.id} style="display:flex;align-items:center;gap:10px;padding:8px 8px 8px 12px;border-radius:10px;background:${FONDO};border:1px solid ${BORDE};">
                <span style="font-family:'IBM Plex Mono',monospace;font-weight:800;font-size:15px;color:${ACENTO};min-width:28px;">${f.num}</span>
                <span style="flex:1;min-width:0;font-weight:700;color:${TINTA};font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title=${f.nombre}>${f.nombre}</span>
                <span style="font-size:12px;color:${TINTA2};flex:none;">${nombreCorto(f.nombre, orden)}</span>
                <button onClick=${() => alQuitar(f.id)} aria-label=${"Quitar a " + f.nombre} title="Quitar" style="width:34px;height:34px;border-radius:8px;border:none;background:${PAPEL};color:${TINTA2};cursor:pointer;font-size:16px;font-weight:800;flex:none;">✕</button>
              </li>`)}
          </ul>`}
      </div>`;
  }
}
