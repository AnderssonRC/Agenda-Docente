// notas-publicas.js — vista de notas para estudiantes (notas.html#CODIGO).
// Solo lectura y sin cuenta. Un enlace por planilla para todo el periodo; se
// actualiza en vivo cuando el docente guarda la planilla.
//   notas.html#CODIGO           el estudiante ESCRIBE su nombre (sin lista ni sugerencias; se recuerda en este celular)
//   notas.html#CODIGO/<idEst>   abre directo las notas de un estudiante (enlace del reporte a padres)
//   notas.html#CODIGO/todos     planilla completa para proyectar (si el docente lo permite)
import { html, render, useState, useEffect } from "./lib.js";
import { escucharNotas, escucharEstudiante, buscarNombre, palabrasNombre } from "./vistas/notas-publicas-datos.js";
import { leerNota, notaFinal, notaRejilla, colorDe, fmt, fmtNum, tienePeso, unDecimal } from "./vistas/notas-calculo.js";
import { analizarEstudiante, esNP } from "./vistas/reporte-notas.js";
import { fechaCorta } from "./vistas/cursos-comun.js";

const [codigo, extra] = location.hash.replace(/^#\/?/, "").trim().split("/");
const CLAVE = "np-" + codigo;

const TINTA = "oklch(26% 0.03 160)", TINTA2 = "oklch(45% 0.02 160)", TINTA3 = "oklch(60% 0.02 160)";
const BORDE = "oklch(88% 0.02 160)", PAPEL = "oklch(99.3% 0.004 160)", FONDO = "oklch(96.5% 0.012 160)";
const ACENTO = "oklch(42% 0.1 160)", OSCURO = "oklch(28% 0.05 160)";
const SEMAFORO = {
  rojo: { bg: "oklch(94.5% 0.035 25)", tinta: "oklch(45% 0.15 25)" },
  amarillo: { bg: "oklch(95.5% 0.05 92)", tinta: "oklch(46% 0.09 75)" },
  verde: { bg: "oklch(95% 0.04 150)", tinta: "oklch(40% 0.11 150)" }
};
const GRUPOS = [
  ["noPresentadas", "No presentadas", "Debes entregarlas", "oklch(48% 0.16 25)", "oklch(97% 0.02 25)"],
  ["rehacer", "Para volver a hacer", "Tu nota fue muy baja", "oklch(52% 0.14 50)", "oklch(97% 0.03 60)"],
  ["mejorar", "Para mejorar", "Aún no alcanza para aprobar", "oklch(48% 0.1 75)", "oklch(97.5% 0.035 92)"],
  ["porRealizar", "Por realizar", "Próximas actividades", "oklch(45% 0.12 250)", "oklch(97% 0.015 250)"]
];

const hoyLocal = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
const actualizado = (ms) => new Date(ms).toLocaleString("es-CO", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const leer = () => { try { return localStorage.getItem(CLAVE); } catch { return null; } };
const recordar = (id) => { try { id ? localStorage.setItem(CLAVE, id) : localStorage.removeItem(CLAVE); } catch {} };

function Mensaje({ titulo, texto }) {
  return html`
    <div style="text-align:center;padding:28px;max-width:440px;margin:auto;">
      <div style="font-family:'Fraunces',serif;font-size:24px;font-weight:600;margin-bottom:10px;color:${TINTA};">${titulo}</div>
      <div style="font-size:15px;line-height:1.5;color:${TINTA2};">${texto}</div>
    </div>`;
}

/** Valor de una celda como pastilla: número (rojo si no aprueba), NP o vacío. */
function Valor({ v, aprobar }) {
  const { n, cods, detalle } = leerNota(v);
  const bajo = (n !== null && n < aprobar) || esNP(v);
  if (v === undefined || v === null || String(v).trim() === "") return html`<span style="color:${TINTA3};font-family:'IBM Plex Mono',monospace;">—</span>`;
  return html`<span style="display:inline-flex;flex-direction:column;align-items:flex-end;gap:2px;">
    <span style="display:inline-block;min-width:40px;text-align:center;padding:3px 9px;border-radius:8px;font-family:'IBM Plex Mono',monospace;font-weight:600;font-size:15px;
      background:${bajo ? SEMAFORO.rojo.bg : "oklch(95% 0.02 160)"};color:${bajo ? SEMAFORO.rojo.tinta : TINTA};">${n !== null ? fmtNum(n) : String(v).trim().toUpperCase()}</span>
    ${detalle && html`<span style="font-size:11px;font-weight:700;color:${TINTA3};">${cods.join(" ")} · ${detalle}</span>`}
  </span>`;
}

/** El estudiante escribe su nombre completo; no se muestra ninguna lista ni sugerencia. */
function Buscar({ onElegir }) {
  const [q, setQ] = useState("");
  const [estado, setEstado] = useState("");     // "" | "buscando" | "corto" | "no" | "error"
  const [varios, setVarios] = useState(null);   // si dos estudiantes se llaman igual
  const buscar = async (e) => {
    e.preventDefault();
    const pal = palabrasNombre(q);
    if (pal.length < 2) { setEstado("corto"); return; }
    setEstado("buscando"); setVarios(null);
    try {
      const ids = await buscarNombre(codigo, q);
      if (!ids.length) { setEstado("no"); return; }
      if (ids.length === 1) { onElegir(ids[0]); return; }
      setEstado(""); setVarios(ids);
    } catch (err) { console.error(err); setEstado("error"); }
  };
  const aviso = {
    corto: "Escribe al menos un nombre y un apellido.",
    no: "No encontramos ese nombre. Escríbelo como aparece en la lista de tu docente (nombre y apellido).",
    error: "No se pudo buscar. Revisa tu conexión e inténtalo de nuevo."
  }[estado];
  return html`
    <form onSubmit=${buscar} style="background:${PAPEL};border:1px solid ${BORDE};border-radius:16px;padding:20px;">
      <div style="font-family:'Fraunces',serif;font-size:20px;font-weight:600;color:${TINTA};">¿Quién eres?</div>
      <div style="font-size:13.5px;color:${TINTA2};margin-top:4px;line-height:1.45;">Escribe tu nombre y tu apellido para ver tus notas. Por privacidad, aquí no aparece la lista del curso.</div>
      <input type="text" value=${q} onInput=${(e) => { setQ(e.target.value); if (estado !== "buscando") setEstado(""); }} placeholder="Ej. Ana Pérez" autofocus
        autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck=${false}
        style="width:100%;margin-top:14px;padding:14px 16px;border:1.5px solid ${BORDE};border-radius:12px;font-size:17px;font-family:inherit;background:#fff;color:${TINTA};outline-color:oklch(62% 0.12 160);"/>
      <button type="submit" disabled=${estado === "buscando"} style="width:100%;margin-top:10px;padding:13px;border:none;border-radius:12px;background:${OSCURO};color:#fff;font-size:15.5px;font-weight:800;cursor:pointer;opacity:${estado === "buscando" ? .6 : 1};">
        ${estado === "buscando" ? "Buscando…" : "Ver mis notas"}</button>
      ${aviso && html`<div style="padding:10px 2px 0;font-size:14px;color:${estado === "corto" ? TINTA2 : SEMAFORO.rojo.tinta};">${aviso}</div>`}
      ${varios && html`
        <div style="margin-top:12px;font-size:14px;color:${TINTA2};">Hay ${varios.length} estudiantes con ese nombre. Elige el tuyo:</div>
        <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap;">
          ${varios.map((id, i) => html`<button type="button" key=${id} onClick=${() => onElegir(id)} style="padding:10px 16px;border-radius:10px;border:1px solid ${BORDE};background:#fff;font-weight:700;cursor:pointer;color:${TINTA};">Opción ${i + 1}</button>`)}
        </div>`}
    </form>`;
}

/** Notas de un estudiante, en vivo. Si el id no existe, vuelve al buscador. */
function MisNotas({ d, id, onCambiar }) {
  const [f, setF] = useState(undefined);
  useEffect(() => {
    setF(undefined);
    return escucharEstudiante(codigo, id, (x) => { if (x) setF({ ...x, id }); else onCambiar(); }, () => onCambiar());
  }, [id]);
  if (f === undefined) return html`<${Mensaje} titulo="Cargando tus notas…" texto="Un momento."/>`;
  return html`<${Estudiante} d=${d} f=${f} onCambiar=${onCambiar}/>`;
}

function Estudiante({ d, f, onCambiar }) {
  const fin = notaFinal(d, f);
  const color = colorDe(d, fin);
  const sem = SEMAFORO[color];
  // Sin la lista del curso: cada actividad dice si ya se le calificó a alguien.
  const calificadas = [{ v: Object.fromEntries(d.rejillas.flatMap(r => r.columnas.filter(c => c.calificada).map(c => [c.id, "1"]))) }];
  const a = analizarEstudiante(d, f, calificadas, hoyLocal());
  const pendientes = GRUPOS.filter(([k]) => a[k].length);
  const etiqueta = color === "rojo" ? "Por debajo de " + fmtNum(d.aprobar) : color === "amarillo" ? "Aprobando" : color === "verde" ? "¡Muy bien!" : "Aún sin notas";
  return html`
    <div style="display:flex;align-items:flex-start;gap:12px;">
      <div style="flex:1;min-width:0;">
        <div style="font-size:12px;font-weight:800;letter-spacing:.07em;text-transform:uppercase;color:${ACENTO};">Estudiante</div>
        <div style="font-family:'Fraunces',serif;font-size:22px;font-weight:600;line-height:1.2;color:${TINTA};margin-top:2px;">${f.nombre}</div>
        <button onClick=${onCambiar} style="margin-top:6px;border:none;background:none;padding:0;color:${ACENTO};font-size:13px;font-weight:700;cursor:pointer;text-decoration:underline;">¿No eres tú? Cambiar</button>
      </div>
      <div style="flex:none;text-align:center;padding:10px 16px;border-radius:14px;background:${sem ? sem.bg : "oklch(94% 0.015 160)"};color:${sem ? sem.tinta : TINTA3};min-width:104px;">
        <div style="font-size:10.5px;font-weight:800;letter-spacing:.07em;text-transform:uppercase;">Nota final</div>
        <div style="font-family:'IBM Plex Mono',monospace;font-size:34px;font-weight:600;line-height:1.1;">${fin === null ? "–" : fmtNum(unDecimal(fin).toFixed(1))}</div>
        <div style="font-size:11.5px;font-weight:700;">${etiqueta}</div>
      </div>
    </div>

    <div style="margin-top:20px;">
      ${pendientes.length ? pendientes.map(([k, titulo, sub, c, bg]) => html`
        <section key=${k} style="margin-bottom:14px;">
          <div style="display:flex;align-items:baseline;gap:8px;margin-bottom:8px;">
            <span style="font-size:13px;font-weight:800;text-transform:uppercase;letter-spacing:.05em;color:${c};">${titulo} · ${a[k].length}</span>
            <span style="font-size:12px;color:${TINTA3};">${sub}</span>
          </div>
          ${a[k].map((x, i) => html`
            <div key=${i} style="background:${bg};border-left:4px solid ${c};border-radius:10px;padding:11px 13px;margin-bottom:7px;">
              <div style="display:flex;gap:8px;align-items:baseline;">
                <span style="flex:1;font-weight:800;font-size:15px;color:${TINTA};">${x.nombre}</span>
                <span style="font-size:12px;font-weight:700;color:${c};white-space:nowrap;">${x.nota !== undefined ? "Nota " + fmtNum(x.nota) + (x.detalle ? " (" + x.detalle + ")" : "") + " · " : ""}${x.fecha ? (k === "porRealizar" ? "Entrega " : "") + fechaCorta(x.fecha) : "Sin fecha"}</span>
              </div>
              <div style="font-size:12px;color:${TINTA3};margin-top:2px;">${x.rejilla}</div>
              ${x.descripcion && html`<div style="font-size:13.5px;color:${TINTA2};margin-top:6px;line-height:1.45;"><b>Qué debes entregar:</b> ${x.descripcion}</div>`}
            </div>`)}
        </section>`)
      : html`<div style="padding:14px 16px;border-radius:12px;background:${SEMAFORO.verde.bg};color:${SEMAFORO.verde.tinta};font-weight:700;font-size:14.5px;">¡Estás al día! No tienes actividades pendientes.</div>`}
    </div>

    <div style="margin-top:22px;font-size:13px;font-weight:800;text-transform:uppercase;letter-spacing:.05em;color:${ACENTO};">Tus notas</div>
    ${d.rejillas.map((r, i) => {
      const nr = notaRejilla(r, f);
      return html`
        <div key=${i} style="background:${PAPEL};border:1px solid ${BORDE};border-radius:14px;margin-top:10px;overflow:hidden;">
          <div style="display:flex;align-items:center;gap:8px;padding:11px 14px;background:oklch(94.5% 0.022 160);">
            <span style="flex:1;font-weight:800;font-size:14px;color:${TINTA};">${r.nombre}${tienePeso(r) ? html` <span style="font-size:12px;color:${ACENTO};">${fmtNum(r.peso)}%</span>` : ""}</span>
            <span style="font-family:'IBM Plex Mono',monospace;font-weight:600;font-size:14px;color:${TINTA2};">${nr === null ? "" : fmtNum(fmt(nr))}</span>
          </div>
          ${r.columnas.map(c => html`
            <div key=${c.id} style="display:flex;align-items:center;gap:10px;padding:10px 14px;border-top:1px solid oklch(93% 0.012 160);">
              <div style="flex:1;min-width:0;">
                <div style="font-weight:700;font-size:14.5px;color:${TINTA};">${c.nombre}</div>
                ${c.fecha && html`<div style="font-size:12px;color:${TINTA3};">${fechaCorta(c.fecha)}</div>`}
              </div>
              <${Valor} v=${f.v && f.v[c.id]} aprobar=${d.aprobar}/>
            </div>`)}
        </div>`;
    })}`;
}

/** Planilla completa (para proyectar), solo si el docente lo permite. */
function Todos({ d }) {
  const th = "padding:8px 10px;font-size:12px;font-weight:800;color:" + TINTA2 + ";background:oklch(94.5% 0.022 160);border-bottom:1.5px solid " + BORDE + ";white-space:nowrap;position:sticky;top:0;";
  return html`
    <div style="overflow:auto;background:${PAPEL};border:1px solid ${BORDE};border-radius:12px;max-height:calc(100vh - 170px);">
      <table style="border-collapse:separate;border-spacing:0;font-size:clamp(13px,1.4vw,17px);color:${TINTA};width:100%;">
        <thead><tr>
          <th style="${th}text-align:left;left:0;z-index:3;">Nombre</th>
          ${d.rejillas.flatMap(r => r.columnas.map(c => html`<th key=${c.id} style=${th} title=${r.nombre}>${c.nombre}</th>`))}
          <th style="${th}right:0;z-index:3;">Final</th>
        </tr></thead>
        <tbody>
          ${(d.filas || []).map(f => {
            const fin = notaFinal(d, f);
            const sem = SEMAFORO[colorDe(d, fin)];
            const td = "padding:7px 10px;border-bottom:1px solid oklch(93% 0.012 160);text-align:center;background:" + (sem ? sem.bg : PAPEL) + ";";
            return html`<tr key=${f.id}>
              <td style="${td}text-align:left;font-weight:700;white-space:nowrap;position:sticky;left:0;">${f.nombre}</td>
              ${d.rejillas.flatMap(r => r.columnas.map(c => {
                const v = f.v && f.v[c.id];
                const { n, cods } = leerNota(v);
                return html`<td key=${c.id} style="${td}font-family:'IBM Plex Mono',monospace;color:${(n !== null && n < d.aprobar) || esNP(v) ? SEMAFORO.rojo.tinta : TINTA};">${v ? (n !== null ? fmtNum(n) : String(v).toUpperCase()) : ""}${cods.length ? html`<sup style="font-size:.6em;color:${TINTA3};"> ${cods.join(" ")}</sup>` : ""}</td>`;
              }))}
              <td style="${td}font-family:'IBM Plex Mono',monospace;font-weight:800;position:sticky;right:0;color:${sem ? sem.tinta : TINTA3};">${fin === null ? "–" : fmtNum(fmt(fin))}</td>
            </tr>`;
          })}
        </tbody>
      </table>
    </div>`;
}

function App() {
  const [d, setD] = useState(undefined);       // undefined = cargando · null = no existe
  const [error, setError] = useState(false);
  const [sel, setSel] = useState(() => extra && extra !== "todos" ? extra : leer());
  const [vista, setVista] = useState(extra === "todos" ? "todos" : "mias");

  useEffect(() => {
    if (!codigo) { setD(null); return; }
    return escucharNotas(codigo, setD, () => setError(true));
  }, []);
  useEffect(() => { if (d && d.nombre) document.title = "Notas · " + d.nombre; }, [d && d.nombre]);

  if (error) return html`<${Mensaje} titulo="No se pudieron cargar las notas" texto="Revisa tu conexión a internet y vuelve a abrir el enlace."/>`;
  if (d === undefined) return html`<${Mensaje} titulo="Cargando notas…" texto="Un momento."/>`;
  if (d === null) return html`<${Mensaje} titulo="Este enlace ya no está activo" texto="Pídele a tu docente el enlace o el código QR nuevo."/>`;

  const cambiar = () => { setSel(null); recordar(null); };
  const elegir = (id) => { setSel(id); recordar(id); window.scrollTo(0, 0); };
  const verTodos = vista === "todos" && d.completo;
  const tab = (id, t) => html`<button onClick=${() => setVista(id)} style="padding:8px 14px;border-radius:999px;border:none;font-size:13px;font-weight:800;cursor:pointer;
    background:${vista === id ? "oklch(96% 0.02 160)" : "transparent"};color:${vista === id ? OSCURO : "oklch(85% 0.04 160)"};">${t}</button>`;

  return html`
    <div style="min-height:100vh;width:100%;">
      <header style="background:${OSCURO};color:#fff;padding:18px 18px 16px;">
        <div style="max-width:${verTodos ? "none" : "640px"};margin:0 auto;">
          <div style="font-size:11px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:oklch(80% 0.08 160);">Notas en línea · solo lectura</div>
          <div style="font-family:'Fraunces',serif;font-size:24px;font-weight:600;margin-top:3px;line-height:1.15;">${d.nombre}</div>
          <div style="font-size:12.5px;color:oklch(82% 0.03 160);margin-top:4px;">${d.docente ? d.docente + " · " : ""}Actualizado: ${actualizado(d.actualizado)}</div>
          ${d.completo && html`<div style="display:flex;gap:6px;margin-top:12px;">${tab("mias", "Mis notas")}${tab("todos", "Toda la planilla")}</div>`}
        </div>
      </header>
      <main style="max-width:${verTodos ? "none" : "640px"};margin:0 auto;padding:18px 14px 50px;">
        ${verTodos ? html`<${Todos} d=${d}/>`
        : sel ? html`<${MisNotas} key=${sel} d=${d} id=${sel} onCambiar=${cambiar}/>`
        : html`<${Buscar} onElegir=${elegir}/>`}
        <div style="margin-top:26px;text-align:center;font-size:12px;color:${TINTA3};line-height:1.5;">
          Aprueba con ${fmtNum(d.aprobar)} · Las notas se actualizan cuando tu docente guarda la planilla.<br/>Agenda Docente · Res Cogitans
        </div>
      </main>
    </div>`;
}

const raiz = document.getElementById("app");
raiz.textContent = "";
raiz.removeAttribute("style");
render(html`<${App}/>`, raiz);
