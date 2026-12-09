// notas-estilo.js — colores y estilos que comparten las piezas nuevas de la
// Planilla de Notas (asistencia, croquis, toma de asistencia). Son los mismos
// valores que usa notas.js, más el morado de las inasistencias.

export const TINTA = "oklch(26% 0.03 160)", TINTA2 = "oklch(45% 0.02 160)", TINTA3 = "oklch(60% 0.02 160)";
export const BORDE = "oklch(88% 0.02 160)", LINEA = "oklch(92% 0.012 160)", PAPEL = "oklch(99.3% 0.004 160)", FONDO = "oklch(96.5% 0.012 160)";
export const ACENTO = "oklch(42% 0.1 160)", ACENTO_BG = "oklch(62% 0.12 160)", CABEZA = "oklch(94.5% 0.022 160)";
export const ROJO = "oklch(48% 0.18 25)";

/** Morado de las inasistencias (desde FALTAS_ALERTA faltas). `imp*` = colores para imprimir. */
export const MORADO = {
  suave: "oklch(96.3% 0.028 305)", hover: "oklch(94.2% 0.04 305)", bg: "oklch(91% 0.06 305)",
  tinta: "oklch(44% 0.19 305)", borde: "oklch(56% 0.2 305)",
  imp: "#f1e6fa", impFuerte: "#5f2a91"
};

export const LABEL = "display:block;font-size:11px;font-weight:700;margin-bottom:5px;color:" + ACENTO + ";text-transform:uppercase;letter-spacing:0.07em;";
export const INPUT = "width:100%;padding:10px 12px;border:1.5px solid " + BORDE + ";border-radius:6px;font-size:14px;box-sizing:border-box;background:" + PAPEL + ";color:" + TINTA + ";font-family:inherit;";
export const BTN = "display:flex;align-items:center;gap:7px;padding:9px 14px;border-radius:9px;border:1.5px solid " + BORDE + ";background:" + PAPEL + ";color:" + TINTA + ";font-size:13.5px;font-weight:700;cursor:pointer;font-family:inherit;white-space:nowrap;";
export const MODAL_FONDO = "position:fixed;inset:0;background:oklch(15% 0.02 160 / 0.5);z-index:300;display:flex;align-items:center;justify-content:center;padding:18px;";
export const MODAL_CAJA = "background:" + PAPEL + ";width:100%;max-width:500px;max-height:92vh;overflow-y:auto;border-radius:14px;padding:24px;box-sizing:border-box;border-top:4px solid " + ACENTO_BG + ";";
export const BTN_CANCELAR = "padding:12px 18px;background:transparent;color:" + TINTA2 + ";border:1.5px solid " + BORDE + ";border-radius:6px;font-size:14px;cursor:pointer;font-family:inherit;";
export const BTN_OK = "flex:1;padding:12px;background:" + ACENTO_BG + ";color:oklch(15% 0.03 160);border:none;border-radius:6px;font-size:14.5px;font-weight:700;font-family:'Fraunces',serif;cursor:pointer;";
export const ENLACE = "border:none;background:transparent;color:" + ACENTO + ";font-size:12.5px;font-weight:700;cursor:pointer;font-family:inherit;padding:2px 0;";

/** Ventana: en el celular ocupa toda la pantalla; en el computador es un modal. */
export const VENTANA_GRANDE = (movil, ancho = 760) => movil
  ? "position:fixed;inset:0;z-index:310;background:" + PAPEL + ";display:flex;flex-direction:column;"
  : "background:" + PAPEL + ";width:100%;max-width:" + ancho + "px;max-height:94vh;border-radius:14px;box-sizing:border-box;border-top:4px solid " + ACENTO_BG + ";display:flex;flex-direction:column;overflow:hidden;";

export const esc = (t) => String(t == null ? "" : t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
