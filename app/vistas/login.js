// login.js — inicio de sesión, registro y vitrina de lo que hace Agenda Docente.
//
// Primera pantalla: presentación + formulario. Debajo, una vitrina con todas
// las funciones de la plataforma (los 4 módulos, la asistencia en 3 formas y
// lo que tienen en común). Movimiento solo con transform/opacity; con
// «reducir movimiento» del sistema todo queda quieto y visible.
import { html, useState, useEffect, useRef } from "../lib.js";
import { iniciarSesion, registrar } from "../session.js";
import { css, AboutModal } from "../ui.js";
import { svgLinea, ICONO_MODULO } from "../iconos.js";

css("v-login", `
  .lg{
    --bg:oklch(18% 0.028 60); --panel:oklch(24% 0.03 58); --line:oklch(38% 0.04 55);
    --ink:oklch(94% 0.02 70); --muted:oklch(72% 0.03 60);
    --neon:oklch(80% 0.15 75); --neon-strong:oklch(85% 0.17 78); --neon-ink:oklch(20% 0.04 60);
    --danger:oklch(70% 0.16 25); --danger-bg:oklch(30% 0.06 25);
    --ok:oklch(80% 0.13 145); --ok-bg:oklch(30% 0.05 145);
    --glow:0 0 22px oklch(80% 0.15 75 / 0.28); --glow-soft:0 0 14px oklch(80% 0.15 75 / 0.18);
    /* Color de cada módulo (los mismos tonos del Inicio, aclarados para fondo oscuro). */
    --m-clases:oklch(80% 0.13 70); --m-part:oklch(76% 0.13 245); --m-seg:oklch(74% 0.15 25); --m-notas:oklch(78% 0.13 160);
    font-family:'Manrope',sans-serif;color:var(--ink);
    background:var(--bg);
    min-height:var(--alto-vista,100vh);position:relative;overflow-x:clip;
  }
  .lg *{box-sizing:border-box}
  /* Fondo: cuadrícula + dos auras que se mueven despacio. */
  .lg .fondo{position:fixed;inset:0;pointer-events:none;z-index:0;overflow:hidden;}
  .lg .fondo::before{
    content:"";position:absolute;inset:0;opacity:0.5;
    background-image:
      linear-gradient(oklch(60% 0.04 60 / 0.05) 1px, transparent 1px),
      linear-gradient(90deg, oklch(60% 0.04 60 / 0.05) 1px, transparent 1px);
    background-size:46px 46px;
    -webkit-mask-image:radial-gradient(ellipse 90% 70% at 50% 30%, #000 40%, transparent 100%);
            mask-image:radial-gradient(ellipse 90% 70% at 50% 30%, #000 40%, transparent 100%);
  }
  .lg .aura{position:absolute;border-radius:50%;filter:blur(70px);opacity:.55;will-change:transform;}
  .lg .aura.a1{width:46vmax;height:46vmax;left:-12vmax;top:-16vmax;background:oklch(34% 0.07 65);animation:lg-deriva1 22s ease-in-out infinite alternate;}
  .lg .aura.a2{width:40vmax;height:40vmax;right:-14vmax;bottom:-16vmax;background:oklch(30% 0.06 45);animation:lg-deriva2 26s ease-in-out infinite alternate;}
  .lg .aura.a3{width:22vmax;height:22vmax;right:18vw;top:8vh;background:oklch(40% 0.09 78 / .5);animation:lg-deriva1 30s ease-in-out infinite alternate-reverse;}

  .lg .wrap{position:relative;z-index:1;width:100%;max-width:1180px;margin:0 auto;min-height:var(--alto-vista,100vh);
    display:grid;grid-template-columns:1.05fr 0.95fr;align-items:center;}
  .lg .hero{padding:clamp(28px,5vw,64px);display:flex;flex-direction:column;justify-content:center;gap:22px;position:relative;}
  .lg .brand{display:flex;align-items:center;gap:12px;}
  .lg .brand .mark{width:46px;height:46px;border-radius:12px;object-fit:cover;box-shadow:var(--glow-soft);border:1px solid oklch(70% 0.1 75 / 0.4);}
  .lg .brand .name{line-height:1.05;}
  .lg .brand .name b{display:block;font-family:'Fraunces',serif;font-weight:700;font-size:19px;color:var(--ink);}
  .lg .brand .name span{display:block;font-size:12px;font-weight:700;letter-spacing:0.02em;color:var(--neon);text-shadow:var(--glow-soft);}
  .lg .eyebrow{font-size:12.5px;font-weight:700;letter-spacing:0.16em;text-transform:uppercase;color:var(--neon);text-shadow:var(--glow-soft);}
  .lg .hero h1{font-family:'Fraunces',serif;font-weight:600;font-size:clamp(34px,5vw,58px);line-height:1.03;margin:0;color:var(--ink);letter-spacing:-0.01em;}
  .lg .hero h1 .hl{color:var(--neon-strong);text-shadow:var(--glow);
    background:linear-gradient(100deg, var(--neon) 20%, oklch(95% 0.08 85) 45%, var(--neon-strong) 70%);background-size:220% 100%;
    -webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;animation:lg-brillo 6s ease-in-out infinite;}
  /* Frase que rota: «Para … ». */
  .lg .rota{display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:clamp(15px,1.7vw,18px);color:var(--muted);min-height:38px;}
  .lg .rota .caja{display:inline-grid;overflow:hidden;padding:6px 14px;border-radius:999px;border:1px solid oklch(70% 0.12 75 / .45);
    background:oklch(80% 0.15 75 / .1);color:var(--neon-strong);font-weight:700;box-shadow:var(--glow-soft);}
  .lg .rota .caja > span{grid-area:1/1;animation:lg-palabra .55s cubic-bezier(.2,.8,.2,1) both;white-space:nowrap;}
  .lg .lead{font-size:clamp(15px,1.5vw,16.5px);line-height:1.65;color:var(--muted);max-width:54ch;margin:0;}
  .lg .lead b{color:var(--ink);font-weight:600;}
  /* Los 4 módulos como fichas de color. */
  .lg .mods{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;max-width:520px;}
  .lg .mod{--c:var(--neon);display:flex;align-items:center;gap:11px;padding:11px 13px;border-radius:14px;
    background:linear-gradient(135deg, color-mix(in oklch, var(--c) 14%, transparent), oklch(22% 0.03 58 / .6));
    border:1px solid color-mix(in oklch, var(--c) 35%, transparent);font-size:13.5px;font-weight:700;color:var(--ink);line-height:1.2;}
  .lg .mod small{display:block;font-weight:500;font-size:11.5px;color:var(--muted);margin-top:2px;}
  .lg .mod .ic{flex:none;width:36px;height:36px;border-radius:10px;display:grid;place-items:center;color:var(--c);
    background:color-mix(in oklch, var(--c) 16%, oklch(20% 0.03 58));box-shadow:0 0 16px color-mix(in oklch, var(--c) 25%, transparent);}
  .lg.anim .mod .ic{animation:lg-flota 5s ease-in-out infinite;animation-delay:var(--fd,0s);}
  .lg .bajar{display:inline-flex;align-items:center;gap:8px;align-self:flex-start;margin-top:2px;padding:8px 4px;border:0;background:none;
    color:var(--muted);font:inherit;font-size:13px;font-weight:700;cursor:pointer;}
  .lg .bajar:hover{color:var(--neon);}
  .lg .bajar svg{animation:lg-rebote 1.8s ease-in-out infinite;}

  .lg .formside{display:flex;align-items:center;justify-content:center;padding:clamp(24px,4vw,56px);position:relative;}
  .lg .card{position:relative;width:100%;max-width:420px;background:oklch(24% 0.03 58 / .88);border:1px solid var(--line);border-radius:20px;
    -webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);
    padding:clamp(26px,3.5vw,36px);box-shadow:0 24px 60px oklch(10% 0.02 60 / 0.55), inset 0 1px 0 oklch(90% 0.05 75 / 0.06);}
  /* Línea de luz que recorre el borde superior de la tarjeta. */
  .lg .card::before{content:"";position:absolute;left:18px;right:18px;top:-1px;height:1px;
    background:linear-gradient(90deg, transparent, var(--neon-strong), transparent);background-size:40% 100%;background-repeat:no-repeat;
    animation:lg-borde 5s ease-in-out infinite;opacity:.9;}
  .lg .kicker{font-size:11.5px;font-weight:700;letter-spacing:0.16em;text-transform:uppercase;color:var(--neon);margin-bottom:6px;text-shadow:var(--glow-soft);}
  .lg h2{font-family:'Fraunces',serif;font-size:27px;font-weight:600;margin:0 0 6px;color:var(--ink);}
  .lg .sub{font-size:13.5px;color:var(--muted);margin:0 0 22px;line-height:1.5;}
  .lg label{display:block;font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:var(--neon);margin:0 0 6px;opacity:0.9;}
  .lg .field{margin-bottom:15px;}
  .lg input{width:100%;padding:13px 15px;border:1.5px solid var(--line);border-radius:11px;font-size:14.5px;font-family:inherit;
    background:oklch(20% 0.028 58);color:var(--ink);transition:border-color .15s, box-shadow .15s;}
  .lg input::placeholder{color:oklch(58% 0.03 60);}
  .lg input:focus{outline:none;border-color:var(--neon);box-shadow:var(--glow-soft);}
  .lg button.primary{position:relative;overflow:hidden;width:100%;padding:14px;border:none;border-radius:11px;background:linear-gradient(180deg, var(--neon-strong), var(--neon));
    color:var(--neon-ink);font-size:15.5px;font-weight:700;font-family:'Fraunces',serif;cursor:pointer;margin-top:6px;box-shadow:var(--glow);
    display:flex;align-items:center;justify-content:center;gap:8px;transition:transform .12s, box-shadow .15s, filter .15s;}
  .lg button.primary::after{content:"";position:absolute;top:0;bottom:0;width:40%;left:-60%;
    background:linear-gradient(100deg, transparent, oklch(100% 0 0 / .35), transparent);animation:lg-destello 4.5s ease-in-out infinite;}
  .lg button.primary:hover{filter:brightness(1.05);box-shadow:0 0 30px oklch(80% 0.15 75 / 0.4);}
  .lg button.primary:hover svg{transform:translateX(3px);}
  .lg button.primary svg{width:17px;height:17px;transition:transform .2s;}
  .lg button.primary:active{transform:translateY(1px);}
  .lg button.primary:disabled{opacity:.6;cursor:default;filter:none;box-shadow:none;}
  .lg button.primary:disabled::after{display:none;}
  .lg .switch{margin-top:18px;font-size:13.5px;color:var(--muted);text-align:center;}
  .lg .switch a, .lg .credit a{color:var(--neon);font-weight:700;cursor:pointer;text-decoration:none;text-shadow:var(--glow-soft);}
  .lg .switch a:hover{text-decoration:underline;}
  .lg .msg{font-size:13px;border-radius:11px;padding:11px 13px;margin-bottom:16px;line-height:1.45;animation:lg-sube .35s ease both;}
  .lg .msg.err{background:var(--danger-bg);color:var(--danger);border:1px solid oklch(50% 0.1 25 / 0.5);}
  .lg .msg.info{background:var(--ok-bg);color:var(--ok);border:1px solid oklch(50% 0.08 145 / 0.5);}
  .lg .hint{font-weight:400;text-transform:none;letter-spacing:0;color:var(--muted);}
  .lg form{animation:lg-sube .45s ease both;}

  /* Cinta de funciones que corre de lado a lado. */
  .lg .cinta{position:relative;z-index:1;overflow:hidden;padding:14px 0;border-block:1px solid oklch(40% 0.03 55 / .45);
    background:oklch(16% 0.025 58 / .7);
    -webkit-mask-image:linear-gradient(90deg, transparent, #000 8%, #000 92%, transparent);
            mask-image:linear-gradient(90deg, transparent, #000 8%, #000 92%, transparent);}
  .lg .cinta + .cinta{border-top:0;padding-top:0;}
  .lg .pista{display:flex;width:max-content;gap:10px;padding-right:10px;animation:lg-cinta 60s linear infinite;}
  .lg .cinta.rev .pista{animation-direction:reverse;animation-duration:70s;}
  .lg .cinta:hover .pista{animation-play-state:paused;}
  .lg .pill{display:inline-flex;align-items:center;gap:8px;white-space:nowrap;padding:8px 14px;border-radius:999px;font-size:13px;font-weight:600;
    color:var(--ink);background:oklch(24% 0.03 58);border:1px solid var(--line);}
  .lg .pill svg{color:var(--c,var(--neon));}

  /* Vitrina. */
  .lg .vitrina{position:relative;z-index:1;max-width:1180px;margin:0 auto;padding:clamp(48px,7vw,92px) clamp(20px,4vw,48px) 40px;}
  .lg .v-cab{text-align:center;max-width:720px;margin:0 auto clamp(30px,4vw,48px);}
  .lg .v-cab h2{font-size:clamp(28px,3.6vw,42px);line-height:1.1;margin:8px 0 12px;}
  .lg .v-cab p{color:var(--muted);font-size:15.5px;line-height:1.6;margin:0;}
  .lg .grid-mods{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px;}
  .lg .vm{--c:var(--neon);position:relative;overflow:hidden;border-radius:20px;padding:24px 24px 22px;
    background:linear-gradient(160deg, color-mix(in oklch, var(--c) 11%, oklch(23% 0.03 58)), oklch(21% 0.028 58) 60%);
    border:1px solid color-mix(in oklch, var(--c) 28%, var(--line));transition:transform .25s ease, border-color .25s, box-shadow .25s;}
  .lg .vm:hover{transform:translateY(-4px);border-color:color-mix(in oklch, var(--c) 60%, transparent);box-shadow:0 18px 40px oklch(10% 0.02 60 / .5), 0 0 28px color-mix(in oklch, var(--c) 18%, transparent);}
  .lg .vm::after{content:"";position:absolute;width:180px;height:180px;right:-60px;top:-60px;border-radius:50%;
    background:radial-gradient(circle, color-mix(in oklch, var(--c) 28%, transparent), transparent 70%);pointer-events:none;}
  .lg .vm-cab{display:flex;align-items:center;gap:13px;margin-bottom:6px;}
  .lg .vm-cab .ic{flex:none;width:46px;height:46px;border-radius:13px;display:grid;place-items:center;color:var(--c);
    background:color-mix(in oklch, var(--c) 16%, oklch(19% 0.03 58));border:1px solid color-mix(in oklch, var(--c) 35%, transparent);}
  .lg .vm-cab h3{margin:0;font-family:'Fraunces',serif;font-size:21px;font-weight:600;}
  .lg .vm-cab span{display:block;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--c);margin-top:2px;}
  .lg .vm > p{color:var(--muted);font-size:14px;line-height:1.55;margin:10px 0 14px;}
  .lg .vm ul{list-style:none;margin:0;padding:0;display:grid;gap:9px;}
  .lg .vm li{display:flex;gap:10px;align-items:flex-start;font-size:13.8px;line-height:1.45;color:var(--ink);}
  .lg .vm li svg{flex:none;margin-top:1px;color:var(--c);}

  /* Asistencia en 3 formas, con su pequeña animación cada una. */
  .lg .asis{margin-top:18px;border-radius:20px;padding:26px;border:1px solid color-mix(in oklch, var(--m-notas) 30%, var(--line));
    background:linear-gradient(135deg, oklch(23% 0.035 160 / .55), oklch(21% 0.028 58));}
  .lg .asis-cab{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:10px 24px;margin-bottom:18px;}
  .lg .asis-cab h3{margin:4px 0 0;font-family:'Fraunces',serif;font-size:clamp(21px,2.4vw,26px);font-weight:600;}
  .lg .asis-cab p{margin:0;color:var(--muted);font-size:14px;line-height:1.5;max-width:46ch;}
  .lg .asis .eyebrow{color:var(--m-notas);text-shadow:none;}
  .lg .formas{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;}
  .lg .forma{border-radius:16px;padding:16px;background:oklch(19% 0.025 58 / .8);border:1px solid var(--line);}
  .lg .forma b{display:block;font-size:14.5px;margin-top:12px;}
  .lg .forma small{display:block;color:var(--muted);font-size:12.8px;line-height:1.45;margin-top:4px;}
  .lg .demo{height:96px;border-radius:12px;background:oklch(15% 0.02 58);border:1px solid oklch(34% 0.03 58);
    display:grid;place-items:center;position:relative;overflow:hidden;}
  /* Demo 1: se escribe el código del estudiante. */
  .lg .d-cod{display:flex;align-items:center;gap:8px;font-family:ui-monospace,Consolas,monospace;font-size:30px;font-weight:700;color:var(--m-notas);}
  .lg .d-cod .dig{display:inline-block;overflow:hidden;white-space:nowrap;width:2ch;animation:lg-teclea 3.2s steps(2,end) infinite;}
  .lg .d-cod .caret{width:2px;height:30px;background:var(--m-notas);animation:lg-parpadea 1s step-end infinite;}
  .lg .d-cod .ok{font-size:13px;font-family:'Manrope',sans-serif;padding:3px 8px;border-radius:999px;background:oklch(78% 0.13 160 / .16);
    animation:lg-aparece 3.2s ease infinite;}
  /* Demo 2: el lector recorre el QR del carnet. */
  .lg .d-qr{position:relative;width:64px;height:64px;color:var(--ink);}
  .lg .d-qr::after{content:"";position:absolute;left:-8px;right:-8px;height:2px;top:0;background:var(--m-notas);
    box-shadow:0 0 12px var(--m-notas);animation:lg-escanea 2.2s ease-in-out infinite alternate;}
  .lg .d-esq{position:absolute;inset:10px 50%;width:92px;margin-left:-46px;border-radius:8px;
    background:
      linear-gradient(var(--m-notas),var(--m-notas)) top left/14px 2px, linear-gradient(var(--m-notas),var(--m-notas)) top left/2px 14px,
      linear-gradient(var(--m-notas),var(--m-notas)) top right/14px 2px, linear-gradient(var(--m-notas),var(--m-notas)) top right/2px 14px,
      linear-gradient(var(--m-notas),var(--m-notas)) bottom left/14px 2px, linear-gradient(var(--m-notas),var(--m-notas)) bottom left/2px 14px,
      linear-gradient(var(--m-notas),var(--m-notas)) bottom right/14px 2px, linear-gradient(var(--m-notas),var(--m-notas)) bottom right/2px 14px;
    background-repeat:no-repeat;}
  /* Demo 3: los puestos del croquis se marcan uno a uno. */
  .lg .d-cro{display:grid;grid-template-columns:repeat(5,16px);gap:7px 9px;}
  .lg .d-cro i{width:16px;height:13px;border-radius:4px;background:oklch(32% 0.03 58);border:1px solid oklch(42% 0.03 58);
    animation:lg-puesto 4.5s ease infinite;animation-delay:calc(var(--i) * .22s);}
  .lg .d-cro i.falta{animation-name:lg-falta;}
  .lg .d-cro .tablero{grid-column:1/-1;height:4px;border-radius:2px;background:oklch(50% 0.04 60);margin-bottom:2px;}
  .lg .asis-extra{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px;}

  /* Lo que tienen todos los módulos. */
  .lg .comun{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin-top:18px;}
  .lg .cm{border-radius:16px;padding:18px;background:oklch(21% 0.028 58 / .85);border:1px solid var(--line);transition:border-color .2s, transform .2s;}
  .lg .cm:hover{border-color:oklch(70% 0.12 75 / .5);transform:translateY(-3px);}
  .lg .cm .ic{width:38px;height:38px;border-radius:11px;display:grid;place-items:center;color:var(--neon);background:oklch(80% 0.15 75 / .1);margin-bottom:12px;}
  .lg .cm b{display:block;font-size:14.5px;}
  .lg .cm small{display:block;margin-top:4px;color:var(--muted);font-size:12.8px;line-height:1.45;}
  .lg .cierre{text-align:center;margin-top:clamp(34px,5vw,56px);}
  .lg .cierre button{display:inline-flex;width:auto;padding:14px 26px;}

  .lg .credit{position:relative;z-index:1;text-align:center;padding:16px;font-size:12.5px;color:var(--muted);border-top:1px solid oklch(40% 0.03 55 / 0.4);}
  .lg .credit b{color:var(--ink);}

  /* Entrada de la primera pantalla y aparición al hacer scroll. */
  .lg .ent{animation:lg-sube .8s cubic-bezier(.2,.8,.2,1) both;animation-delay:var(--d,0s);}
  .lg .card.ent{animation-name:lg-acerca;}
  .lg.anim .rv{opacity:0;transform:translateY(26px);transition:opacity .7s ease, transform .7s cubic-bezier(.2,.8,.2,1);transition-delay:var(--d,0s);}
  .lg.anim .rv.visto{opacity:1;transform:none;}

  @keyframes lg-sube{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}
  @keyframes lg-acerca{from{opacity:0;transform:translateY(16px) scale(.97)}to{opacity:1;transform:none}}
  @keyframes lg-palabra{from{opacity:0;transform:translateY(70%)}to{opacity:1;transform:none}}
  @keyframes lg-brillo{0%,100%{background-position:100% 0}50%{background-position:0 0}}
  @keyframes lg-deriva1{to{transform:translate(8vmax,6vmax) scale(1.12)}}
  @keyframes lg-deriva2{to{transform:translate(-7vmax,-5vmax) scale(1.08)}}
  @keyframes lg-flota{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}
  @keyframes lg-rebote{0%,100%{transform:translateY(0)}50%{transform:translateY(4px)}}
  @keyframes lg-borde{0%{background-position:-40% 0}60%,100%{background-position:140% 0}}
  @keyframes lg-destello{0%,70%{left:-60%}100%{left:130%}}
  @keyframes lg-cinta{to{transform:translateX(-50%)}}
  @keyframes lg-teclea{0%{width:0}40%,100%{width:2ch}}
  @keyframes lg-parpadea{50%{opacity:0}}
  @keyframes lg-aparece{0%,45%{opacity:0;transform:scale(.8)}55%,90%{opacity:1;transform:none}100%{opacity:0}}
  @keyframes lg-escanea{from{top:0}to{top:100%}}
  @keyframes lg-puesto{0%,10%{background:oklch(32% 0.03 58);border-color:oklch(42% 0.03 58)}20%,85%{background:oklch(78% 0.13 160 / .8);border-color:oklch(78% 0.13 160)}100%{background:oklch(32% 0.03 58)}}
  @keyframes lg-falta{0%,10%{background:oklch(32% 0.03 58);border-color:oklch(42% 0.03 58)}20%,85%{background:oklch(70% 0.16 25 / .75);border-color:oklch(70% 0.16 25)}100%{background:oklch(32% 0.03 58)}}

  @media (max-width:960px){
    .lg .comun{grid-template-columns:repeat(2,minmax(0,1fr));}
  }
  @media (max-width:860px){
    .lg .wrap{grid-template-columns:1fr;max-width:540px;min-height:0;}
    .lg .hero{padding:34px 24px 6px;gap:18px;}
    .lg .formside{padding:18px 20px 34px;}
    .lg .hero h1{font-size:clamp(30px,9vw,44px);}
    .lg .lead{font-size:15px;}
    .lg .bajar{display:none;}
    .lg .grid-mods{grid-template-columns:1fr;}
    .lg .formas{grid-template-columns:1fr;}
    .lg .forma{display:grid;grid-template-columns:110px 1fr;gap:4px 14px;align-items:center;}
    .lg .forma .demo{grid-row:span 2;height:84px;}
    .lg .forma b{margin-top:0;align-self:end;}
    .lg .forma small{align-self:start;}
    .lg .asis{padding:20px;}
    .lg .vm{padding:20px;}
  }
  @media (max-width:520px){
    .lg .lead{display:none;}
    .lg .mods{grid-template-columns:1fr 1fr;gap:8px;}
    .lg .mod{padding:9px 10px;font-size:12.5px;gap:9px;}
    .lg .mod small{display:none;}
    .lg .mod .ic{width:30px;height:30px;}
    .lg .comun{grid-template-columns:1fr;}
  }
  @media (max-width:400px){
    .lg .card{padding:22px 18px;border-radius:16px;}
    .lg h2{font-size:23px;}
    .lg .forma{grid-template-columns:90px 1fr;}
    .lg .d-cod{font-size:24px;}
  }
  @media (prefers-reduced-motion: reduce){
    .lg *, .lg *::before, .lg *::after{animation:none !important;transition:none !important;}
    .lg.anim .rv{opacity:1;transform:none;}
    .lg .pista{flex-wrap:wrap;width:auto;justify-content:center;padding:0 16px;}
    .lg .pista .copia{display:none;}
    .lg .d-cro i:nth-child(3n+2){background:oklch(78% 0.13 160 / .8);}
  }
`);

const MOTIVOS = {
  "pendiente": ["Tu cuenta aún no ha sido aprobada por un administrador.", "info"],
  "sin-perfil": ["No encontramos tu perfil. Regístrate de nuevo o contacta al administrador.", "err"],
  "error": ["No pudimos verificar tu cuenta. Revisa tu conexión e intenta de nuevo.", "err"]
};

function errorLegible(code) {
  const m = {
    "auth/invalid-email": "El correo no es válido.",
    "auth/missing-password": "Escribe tu contraseña.",
    "auth/invalid-credential": "Correo o contraseña incorrectos.",
    "auth/wrong-password": "Correo o contraseña incorrectos.",
    "auth/user-not-found": "No existe una cuenta con ese correo.",
    "auth/email-already-in-use": "Ese correo ya está registrado.",
    "auth/weak-password": "La contraseña debe tener al menos 6 caracteres.",
    "auth/too-many-requests": "Demasiados intentos. Espera un momento e intenta de nuevo.",
    "auth/network-request-failed": "Sin conexión. Revisa tu internet e intenta de nuevo."
  };
  return m[code] || "Ocurrió un error. Intenta de nuevo.";
}

const Flecha = () => html`<svg viewBox="0 0 24 24" fill="none"><path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/* ---------- íconos pequeños de la vitrina ---------- */
const I = {
  check: (t = 16) => svgLinea(html`<path d="M5 12.5l4.2 4.2L19 7"/>`, t),
  qr: (t = 16) => svgLinea(html`<rect x="3.5" y="3.5" width="6" height="6" rx="1"/><rect x="14.5" y="3.5" width="6" height="6" rx="1"/><rect x="3.5" y="14.5" width="6" height="6" rx="1"/><path d="M14.5 14.5h2.5v2.5M20.5 14.5v.01M14.5 20.5h.01M17.5 20.5h3v-3"/>`, t),
  codigo: (t = 16) => svgLinea(html`<path d="M9 4L7 20M17 4l-2 16M4.5 9h16M3.5 15h16"/>`, t),
  croquis: (t = 16) => svgLinea(html`<path d="M4 4.5h16"/><rect x="4" y="8" width="4" height="3.5" rx="1"/><rect x="10" y="8" width="4" height="3.5" rx="1"/><rect x="16" y="8" width="4" height="3.5" rx="1"/><rect x="4" y="15" width="4" height="3.5" rx="1"/><rect x="10" y="15" width="4" height="3.5" rx="1"/><rect x="16" y="15" width="4" height="3.5" rx="1"/>`, t),
  ia: (t = 16) => svgLinea(html`<path d="M12 3.5l1.8 4.7 4.7 1.8-4.7 1.8L12 16.5l-1.8-4.7L5.5 10l4.7-1.8z"/><path d="M18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>`, t),
  proyectar: (t = 16) => svgLinea(html`<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M12 16v4M8 20h8"/>`, t),
  mando: (t = 16) => svgLinea(html`<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/><path d="M10 9l2-2 2 2M10 12l2 2 2-2"/>`, t),
  lapiz: (t = 16) => svgLinea(html`<path d="M4 20l1-4.5L15.5 5a2.1 2.1 0 013 3L8 18.5z"/><path d="M13.5 7l3 3"/>`, t),
  dado: (t = 16) => svgLinea(html`<rect x="4" y="4" width="16" height="16" rx="3.5"/><circle cx="9" cy="9" r=".6" fill="currentColor"/><circle cx="15" cy="15" r=".6" fill="currentColor"/><circle cx="15" cy="9" r=".6" fill="currentColor"/><circle cx="9" cy="15" r=".6" fill="currentColor"/>`, t),
  grafica: (t = 16) => svgLinea(html`<path d="M4 19.5h16"/><path d="M5 15l4.5-4.5 3.5 3 6-6.5"/><path d="M15.5 7h3.5v3.5"/>`, t),
  semaforo: (t = 16) => svgLinea(html`<rect x="8" y="2.5" width="8" height="19" rx="4"/><circle cx="12" cy="7" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="12" cy="17" r="1.4"/>`, t),
  pdf: (t = 16) => svgLinea(html`<path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>`, t),
  excel: (t = 16) => svgLinea(html`<rect x="3.5" y="4" width="17" height="16" rx="2"/><path d="M3.5 9.5h17M3.5 15h17M9.5 4v16"/>`, t),
  imprimir: (t = 16) => svgLinea(html`<path d="M7 9V3.5h10V9"/><rect x="3.5" y="9" width="17" height="7.5" rx="2"/><path d="M7 14h10v6.5H7z"/>`, t),
  mensaje: (t = 16) => svgLinea(html`<path d="M4 18.5l1.3-3.6A7.5 7.5 0 1112 19.5a7.6 7.6 0 01-4.3-1.3z"/>`, t),
  dividir: (t = 16) => svgLinea(html`<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16"/>`, t),
  enlace: (t = 16) => svgLinea(html`<path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"/>`, t),
  sync: (t = 16) => svgLinea(html`<path d="M20 11a8 8 0 00-14.3-4.3L4 8.5"/><path d="M4 4v4.5h4.5"/><path d="M4 13a8 8 0 0014.3 4.3l1.7-1.8"/><path d="M20 20v-4.5h-4.5"/>`, t),
  celular: (t = 16) => svgLinea(html`<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M11 18.5h2"/>`, t),
  candado: (t = 16) => svgLinea(html`<rect x="5" y="10.5" width="14" height="10" rx="2.2"/><path d="M8.5 10.5V7.5a3.5 3.5 0 017 0v3"/>`, t),
  calendario: (t = 16) => svgLinea(html`<rect x="3.5" y="5" width="17" height="15.5" rx="2.2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>`, t),
  carnet: (t = 16) => svgLinea(html`<rect x="3" y="5" width="18" height="14" rx="2.2"/><circle cx="8.5" cy="11" r="2"/><path d="M5.8 16c.5-1.4 1.5-2.1 2.7-2.1s2.2.7 2.7 2.1M14 10h4M14 13.5h3"/>`, t),
  alerta: (t = 16) => svgLinea(html`<path d="M12 4l9 15.5H3z"/><path d="M12 10v4M12 17v.01"/>`, t),
  bajar: (t = 16) => svgLinea(html`<path d="M12 5v14M6 13l6 6 6-6"/>`, t)
};

/* ---------- contenido ---------- */
const FRASES = [
  "planear clases de forma artesanal",
  "llevar tu planilla de notas",
  "tomar asistencia con QR",
  "acompañar casos especiales",
  "registrar la participación",
  "tener control total del aula"
];

const MODULOS = [
  {
    id: "clases", color: "var(--m-clases)", nombre: "Diseño de Clase", lema: "Planeación artesanal",
    texto: "Arma cada clase a mano, con tu estilo, y llévala al salón lista para proyectar.",
    items: [
      [I.calendario, "Clases por momentos —Proyección, Construcción y Recuerdo— organizadas por bimestre y calendario."],
      [I.enlace, "Recursos por enlace: imágenes, videos, audios y páginas web dentro de la clase."],
      [I.ia, "Importa una clase o una semana completa creada con IA."],
      [I.proyectar, "Proyecta a tus estudiantes con un enlace o un código QR."],
      [I.mando, "Mando desde el celular: pasa diapositivas, usa lápiz, resaltador y tablero en blanco."]
    ]
  },
  {
    id: "participacion", color: "var(--m-part)", nombre: "Participación", lema: "Control total del aula",
    texto: "Registra quién participa en segundos y mira cómo avanza cada estudiante.",
    items: [
      [I.check, "Puntos por estudiante y por bimestre, curso por curso."],
      [I.dado, "Estudiante al azar con ruleta para dar la palabra con justicia."],
      [I.grafica, "Niveles de participación y gráfico de evolución."],
      [I.enlace, "Envía la participación de uno o de toda la lista a la Planilla como nota."]
    ]
  },
  {
    id: "seguimiento", color: "var(--m-seg)", nombre: "Seguimiento", lema: "Casos especiales",
    texto: "Acompaña a los estudiantes que más lo necesitan, con el historial siempre a mano.",
    items: [
      [I.semaforo, "Semáforo por estudiante: verde, amarillo y rojo según su situación."],
      [I.alerta, "Situaciones y problemáticas registradas con fecha y detalle."],
      [I.check, "Acciones de reparación y seguimiento de cada caso."],
      [I.pdf, "Informe en PDF listo para coordinación o para la familia."]
    ]
  },
  {
    id: "notas", color: "var(--m-notas)", nombre: "Planilla de Notas", lema: "Calificaciones claras",
    texto: "Tu planilla completa: rejillas, porcentajes y nota final calculada sola.",
    items: [
      [I.excel, "Rejillas con porcentajes y nota final a colores; códigos SE, ET y BC."],
      [I.imprimir, "Imprime la planilla o expórtala a Excel cuando quieras."],
      [I.mensaje, "Reporte a padres por PDF, WhatsApp o correo."],
      [I.qr, "Notas en línea: cada estudiante consulta las suyas con un QR."],
      [I.alerta, "Bajo rendimiento en un clic: envíalo a Seguimiento."]
    ]
  }
];

const COMUN = [
  [I.dividir, "Pantalla dividida", "Trabaja con dos módulos a la vez, uno al lado del otro."],
  [I.enlace, "Módulos conectados", "Envía clases, notas y reportes de un módulo a otro."],
  [I.sync, "Sincronizado en vivo", "Lo que cambias en el computador aparece en el celular."],
  [I.candado, "Acceso seguro", "Cuentas de docentes aprobadas por un administrador."]
];

// Cinta: [icono, texto, color].
const CINTA_A = [
  [I.calendario, "Planeación por momentos", "var(--m-clases)"], [I.qr, "Asistencia con QR", "var(--m-notas)"],
  [I.semaforo, "Semáforo de casos", "var(--m-seg)"], [I.dado, "Ruleta de estudiantes", "var(--m-part)"],
  [I.excel, "Exportar a Excel", "var(--m-notas)"], [I.ia, "Clases con IA", "var(--m-clases)"],
  [I.croquis, "Asistencia en croquis", "var(--m-notas)"], [I.mensaje, "Reporte por WhatsApp", "var(--m-notas)"]
];
const CINTA_B = [
  [I.proyectar, "Proyección en clase", "var(--m-clases)"], [I.grafica, "Gráfico de evolución", "var(--m-part)"],
  [I.carnet, "Carnets QR en PDF", "var(--m-notas)"], [I.pdf, "Informes en PDF", "var(--m-seg)"],
  [I.mando, "Mando desde el celular", "var(--m-clases)"], [I.codigo, "Asistencia por código", "var(--m-notas)"],
  [I.dividir, "Pantalla dividida", "var(--neon)"], [I.sync, "Sincronización en vivo", "var(--neon)"]
];

/* ---------- piezas ---------- */
function Rotador() {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI(x => (x + 1) % FRASES.length), 2600);
    return () => clearInterval(t);
  }, []);
  return html`<span class="caja" aria-hidden="true"><span key=${i}>${FRASES[i]}</span></span>`;
}

function Cinta({ items, rev }) {
  const pills = (copia) => items.map(([ic, t, c]) =>
    html`<span class=${"pill" + (copia ? " copia" : "")} style=${"--c:" + c} aria-hidden=${copia ? "true" : null}>${ic(15)}${t}</span>`);
  // Dos copias seguidas para que la cinta corra sin cortes.
  return html`<div class=${"cinta" + (rev ? " rev" : "")}><div class="pista">${pills(false)}${pills(true)}</div></div>`;
}

const PUESTOS = 15, FALTAN = new Set([6, 12]);
function Asistencia() {
  return html`
    <div class="asis rv">
      <div class="asis-cab">
        <div><div class="eyebrow">Dentro de la Planilla</div><h3>Asistencia en tres formas</h3></div>
        <p>Una sola lista por curso, compartida entre todas sus planillas. Elige la forma más rápida para tu salón.</p>
      </div>
      <div class="formas">
        <div class="forma rv" style="--d:.05s">
          <div class="demo"><div class="d-cod"><span class="dig">07</span><span class="caret"></span><span class="ok">✓ Presente</span></div></div>
          <b>Por código</b><small>Escribe el número de lista y queda marcado al instante.</small>
        </div>
        <div class="forma rv" style="--d:.15s">
          <div class="demo"><div class="d-esq"></div><div class="d-qr">${I.qr(64)}</div></div>
          <b>Con QR del carnet</b><small>Cada estudiante muestra su carnet y la cámara lo registra.</small>
        </div>
        <div class="forma rv" style="--d:.25s">
          <div class="demo"><div class="d-cro"><span class="tablero"></span>
            ${Array.from({ length: PUESTOS }, (_, k) => html`<i class=${FALTAN.has(k) ? "falta" : ""} style=${"--i:" + k}></i>`)}
          </div></div>
          <b>En el croquis</b><small>Toca los puestos sobre el mapa del salón, como los ves.</small>
        </div>
      </div>
      <div class="asis-extra">
        <span class="pill" style="--c:var(--m-notas)">${I.carnet(15)}Carnets con QR en PDF</span>
        <span class="pill" style="--c:oklch(72% 0.15 300)">${I.alerta(15)}Alerta desde 4 faltas</span>
        <span class="pill" style="--c:var(--m-notas)">${I.sync(15)}Común a todas las planillas del curso</span>
      </div>
    </div>`;
}

export default function Login({ sesion }) {
  const [vista, setVista] = useState("login");
  const [msg, setMsg] = useState(null); // [texto, tipo]
  const [ocupado, setOcupado] = useState(false);
  const [about, setAbout] = useState(false);
  const [f, setF] = useState({ email: "", pass: "", nombre: "", rEmail: "", rPass: "" });
  const raiz = useRef(null), tarjeta = useRef(null), vitrina = useRef(null);
  const campo = (k) => (e) => setF(prev => ({ ...prev, [k]: e.target.value }));

  // Cada vez que la sesión responde (p. ej. "pendiente"), mostramos el motivo.
  useEffect(() => {
    setOcupado(false);
    if (sesion.motivo && MOTIVOS[sesion.motivo]) setMsg(MOTIVOS[sesion.motivo]);
  }, [sesion]);

  // Aparición al hacer scroll. Sin IntersectionObserver todo queda visible.
  useEffect(() => {
    const el = raiz.current;
    if (!el || !("IntersectionObserver" in window)) return;
    el.classList.add("anim");
    const io = new IntersectionObserver((es) => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add("visto"); io.unobserve(e.target); }
    }), { threshold: 0.12, rootMargin: "0px 0px -30px 0px" });
    el.querySelectorAll(".rv").forEach(n => io.observe(n));
    return () => io.disconnect();
  }, []);

  async function entrar(e) {
    e.preventDefault();
    setMsg(null);
    const email = f.email.trim();
    if (!email || !f.pass) { setMsg(["Completa correo y contraseña.", "err"]); return; }
    setOcupado(true);
    try {
      await iniciarSesion(email, f.pass);
      // La sesión verifica la aprobación y abre la app sola.
    } catch (err) {
      setMsg([errorLegible(err.code), "err"]);
      setOcupado(false);
    }
  }

  async function crear(e) {
    e.preventDefault();
    setMsg(null);
    const nombre = f.nombre.trim(), email = f.rEmail.trim();
    if (!nombre || !email || !f.rPass) { setMsg(["Completa todos los campos.", "err"]); return; }
    setOcupado(true);
    try {
      await registrar(nombre, email, f.rPass);
      setVista("login");
      setF(prev => ({ ...prev, email, pass: "" }));
      setMsg(["¡Cuenta creada! Un administrador debe aprobarte antes de que puedas entrar.", "info"]);
    } catch (err) {
      setMsg([errorLegible(err.code), "err"]);
    } finally {
      setOcupado(false);
    }
  }

  const cambiar = (v) => { setMsg(null); setVista(v); };
  const suave = () => !(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  const irA = (ref) => ref.current?.scrollIntoView({ behavior: suave() ? "smooth" : "auto", block: "start" });
  const irAlFormulario = (v) => {
    if (v) cambiar(v);
    tarjeta.current?.scrollIntoView({ behavior: suave() ? "smooth" : "auto", block: "center" });
    setTimeout(() => tarjeta.current?.querySelector("input")?.focus({ preventScroll: true }), 450);
  };

  return html`
    <div class="lg" ref=${raiz}>
      <div class="fondo" aria-hidden="true"><span class="aura a1"></span><span class="aura a2"></span><span class="aura a3"></span></div>

      <div class="wrap">
        <section class="hero">
          <div class="brand ent" style="--d:.05s">
            <img class="mark" src="logo-192.png" alt=""/>
            <div class="name"><b>Agenda Docente</b><span>RES COGITANS</span></div>
          </div>
          <div class="eyebrow ent" style="--d:.12s">Todo tu oficio docente en un solo lugar</div>
          <h1 class="ent" style="--d:.2s">Tu aula, en <span class="hl">control total</span>.</h1>
          <div class="rota ent" style="--d:.3s"><span>Para</span><${Rotador}/></div>
          <p class="lead ent" style="--d:.38s">
            <b>Planea de forma artesanal, califica, toma asistencia y acompaña a cada estudiante</b>
            desde el computador o el celular. Cuatro módulos conectados entre sí, cada uno con sus propias reglas.
          </p>
          <div class="mods">
            ${MODULOS.map((m, k) => html`
              <div class="mod ent" style=${`--c:${m.color};--d:${0.46 + k * 0.08}s;--fd:${k * 0.6}s`}>
                <span class="ic">${ICONO_MODULO[m.id](19)}</span>
                <div>${m.nombre}<small>${m.lema}</small></div>
              </div>`)}
          </div>
          <button class="bajar ent" style="--d:.85s" onClick=${() => irA(vitrina)}>${I.bajar(16)} Descubre todo lo que puedes hacer</button>
        </section>

        <section class="formside">
          <div class="card ent" style="--d:.25s" ref=${tarjeta}>
            ${msg && html`<div class=${"msg " + msg[1]}>${msg[0]}</div>`}

            ${vista === "login" ? html`
              <form key="login" onSubmit=${entrar} novalidate>
                <div class="kicker">Tu cuenta de docente</div>
                <h2>Inicia sesión</h2>
                <p class="sub">Entra para planear, calificar, tomar asistencia y hacer seguimiento.</p>
                <div class="field">
                  <label for="lEmail">Correo electrónico</label>
                  <input id="lEmail" type="email" autocomplete="email" placeholder="docente@colegio.edu" value=${f.email} onInput=${campo("email")}/>
                </div>
                <div class="field">
                  <label for="lPass">Contraseña</label>
                  <input id="lPass" type="password" autocomplete="current-password" placeholder="••••••••" value=${f.pass} onInput=${campo("pass")}/>
                </div>
                <button class="primary" type="submit" disabled=${ocupado}>${ocupado ? "Entrando…" : "Entrar"} ${Flecha()}</button>
                <div class="switch">¿Primera vez? <a onClick=${() => cambiar("registro")}>Crea una cuenta nueva</a></div>
              </form>
            ` : html`
              <form key="registro" onSubmit=${crear} novalidate>
                <div class="kicker">Nueva cuenta</div>
                <h2>Crear cuenta</h2>
                <p class="sub">Regístrate y un administrador aprobará tu acceso.</p>
                <div class="field">
                  <label for="rNombre">Nombre</label>
                  <input id="rNombre" type="text" autocomplete="name" placeholder="Andrea Gómez" value=${f.nombre} onInput=${campo("nombre")}/>
                </div>
                <div class="field">
                  <label for="rEmail">Correo electrónico</label>
                  <input id="rEmail" type="email" autocomplete="email" placeholder="docente@colegio.edu" value=${f.rEmail} onInput=${campo("rEmail")}/>
                </div>
                <div class="field">
                  <label for="rPass">Contraseña <span class="hint">· mínimo 6 caracteres</span></label>
                  <input id="rPass" type="password" autocomplete="new-password" placeholder="••••••••" value=${f.rPass} onInput=${campo("rPass")}/>
                </div>
                <button class="primary" type="submit" disabled=${ocupado}>${ocupado ? "Creando…" : "Crear cuenta"} ${Flecha()}</button>
                <div class="switch">¿Ya tienes cuenta? <a onClick=${() => cambiar("login")}>Inicia sesión</a></div>
              </form>
            `}
          </div>
        </section>
      </div>

      <${Cinta} items=${CINTA_A}/>
      <${Cinta} items=${CINTA_B} rev=${true}/>

      <section class="vitrina" ref=${vitrina} aria-labelledby="vTitulo">
        <div class="v-cab rv">
          <div class="eyebrow">Lo que hace Agenda Docente</div>
          <h2 id="vTitulo">Un módulo para cada parte de tu trabajo</h2>
          <p>Desde la planeación de la clase hasta la nota final y el acompañamiento de cada caso, sin hojas sueltas ni archivos perdidos.</p>
        </div>

        <div class="grid-mods">
          ${MODULOS.map((m, k) => html`
            <article class="vm rv" style=${`--c:${m.color};--d:${(k % 2) * 0.1}s`}>
              <div class="vm-cab">
                <span class="ic">${ICONO_MODULO[m.id](24)}</span>
                <div><h3>${m.nombre}</h3><span>${m.lema}</span></div>
              </div>
              <p>${m.texto}</p>
              <ul>${m.items.map(([ic, t]) => html`<li>${ic(16)}<span>${t}</span></li>`)}</ul>
            </article>`)}
        </div>

        <${Asistencia}/>

        <div class="comun">
          ${COMUN.map(([ic, t, d], k) => html`
            <div class="cm rv" style=${"--d:" + k * 0.08 + "s"}><span class="ic">${ic(20)}</span><b>${t}</b><small>${d}</small></div>`)}
        </div>

        <div class="cierre rv">
          <button class="primary" onClick=${() => irAlFormulario(vista === "login" ? null : "login")}>Empieza ahora ${Flecha()}</button>
        </div>
      </section>

      <div class="credit">Creado por <b>Andersson Cortes</b> y <a onClick=${() => setAbout(true)}>Res Cogitans</a></div>
      <${AboutModal} abierto=${about} onCerrar=${() => setAbout(false)} oscuro=${true}/>
    </div>`;
}
