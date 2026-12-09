// rutas.js — registro de módulos y pantallas.
//
// PARA AGREGAR UN MÓDULO NUEVO:
//   1. Crea app/vistas/mi-modulo.js con `export default function MiModulo({ sesion }) {…}`
//      (copia uno existente como punto de partida).
//   2. Añade una entrada a MODULOS abajo. Aparecerá solo en el Inicio y
//      quedará disponible en index.html#/<ruta>.

export const MODULOS = [
  {
    ruta: "clases",
    titulo: "Diseño de Clase",
    descripcion: "Diseña tus clases: momentos, contenido, recursos y presentación.",
    emoji: "📘", tag: "Planeación",
    band: "linear-gradient(135deg, oklch(66% 0.12 68), oklch(47% 0.1 45))",
    tagColor: "oklch(46% 0.1 52)",
    cargar: () => import("./vistas/clases.js")
  },
  {
    ruta: "participacion",
    titulo: "Participación de Clase",
    descripcion: "Registra la participación de tus estudiantes en cada sesión.",
    emoji: "🙋", tag: "Participación",
    band: "linear-gradient(135deg, oklch(66% 0.14 228), oklch(48% 0.16 252))",
    tagColor: "oklch(47% 0.15 245)",
    cargar: () => import("./vistas/participacion.js")
  },
  {
    ruta: "seguimiento",
    titulo: "Seguimiento de Estudiantes",
    descripcion: "Da seguimiento al progreso y las situaciones de cada estudiante.",
    emoji: "📈", tag: "Seguimiento",
    band: "linear-gradient(135deg, oklch(64% 0.17 32), oklch(47% 0.17 18))",
    tagColor: "oklch(48% 0.17 25)",
    cargar: () => import("./vistas/seguimiento.js")
  },
  {
    ruta: "notas",
    titulo: "Planilla de Notas",
    descripcion: "Tu hoja de notas por rejillas, lista para imprimir o exportar a Excel.",
    emoji: "📒", tag: "Evaluación",
    band: "linear-gradient(135deg, oklch(66% 0.12 150), oklch(46% 0.1 168))",
    tagColor: "oklch(44% 0.11 160)",
    cargar: () => import("./vistas/notas.js?v=20261219")   // ?v= : subir al cambiar la planilla (caché de GitHub Pages)
  }
];

export const RUTAS = {
  "": { titulo: "Agenda Docente", cargar: () => import("./vistas/inicio.js?v=20261219") },
  admin: { titulo: "Administración · Agenda Docente", soloAdmin: true, cargar: () => import("./vistas/admin.js") },
  login: { titulo: "Agenda Docente · Ingreso", cargar: () => import("./vistas/login.js?v=20261219") },
  // Mando externo de la proyección para estudiantes (#/mando?c=CODIGO).
  mando: { titulo: "Mando de proyección · Agenda Docente", cargar: () => import("./vistas/mando.js") }
};
for (const m of MODULOS) RUTAS[m.ruta] = { titulo: m.titulo + " · Agenda Docente", cargar: m.cargar };
