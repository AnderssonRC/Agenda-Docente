# Agenda Docente

App de gestión docente (Creación de Clases, Participación, Seguimiento) con
inicio de sesión por correo/contraseña, aprobación de docentes por un
administrador, y datos guardados por usuario en Firestore.

Es una **app de una sola página**: `index.html` carga Firebase y la sesión una
vez, y cada pantalla se cambia sin recargar (`index.html#/clases`,
`#/participacion`, `#/seguimiento`, `#/admin`). No necesita compilar nada:
se sube tal cual a GitHub Pages.

## Archivos

```
index.html            Contenedor único de la app
app/
  main.js             Arranque, rutas, avisos de error y pantalla dividida
  rutas.js            Registro de módulos (aquí se agregan módulos nuevos)
  panel.js            Pantalla dividida: elementos ocultables por módulo y su estado
  firebase.js         Inicializa Firebase (config pública + versión del SDK)
  session.js          Login, registro, perfil y cierre de sesión
  data.js             Datos por usuario en Firestore (watch / saveList)
  ui.js               Piezas compartidas: encabezado, pestañas, gráfico, modal "Acerca de"
  lib.js              Preact + htm
  vistas/
    login.js  inicio.js  admin.js
    clases.js  participacion.js  seguimiento.js
    clases-ia.js        Importar una clase creada con IA (instrucción + lector de la respuesta)
    config-pantalla.js  Configuración de la pantalla dividida (desde el Inicio)
vendor/               Preact, hooks y htm (copias locales, ~16 KB)
firestore.rules       Reglas de seguridad (pegar en la consola de Firebase)
*.dc.html, login.html, admin.html
                      Páginas antiguas: solo redirigen a la nueva para no romper enlaces
```

## Agregar un módulo nuevo

1. Copia una vista existente (p. ej. `app/vistas/participacion.js`) como
   `app/vistas/mi-modulo.js` y ajústala.
2. Añade una entrada en `MODULOS` dentro de `app/rutas.js`.
   Aparece sola en el Inicio y queda disponible en `index.html#/mi-modulo`.

3. Para que funcione en pantalla dividida, añade sus elementos en `ELEMENTOS`
   (`app/panel.js`) y en la vista usa `static contextType = PanelCtx` y
   `this.context.ver("mi-modulo", "elemento")` para mostrar u ocultar cada parte.

Para confirmar o avisar algo **no uses** `confirm()`, `alert()` ni `prompt()`:
usa `confirmar`, `avisar` y `pedirTexto` de `app/dialogo.js`, que tienen la
estética de la app (las acciones que borran llevan `peligro: true`).

Toda acción (copiar un enlace, guardar, eliminar, destacar, ocultar…) se
confirma **en el mismo sitio** con `notificar("Enlace copiado", lugar(e))`
de `app/dialogo.js`: un aviso breve junto al botón. Si la acción espera algo
(`await confirmar…`), toma `lugar(e)` antes.

Para guardar datos, usa `watch([...claves], cb)` y `saveList(clave, lista)`
de `app/data.js`. Cada clave se guarda en `usuarios/{uid}/datos/{clave}`, y las
reglas ya permiten que cada docente lea y escriba solo las suyas.

## Por qué es rápida

- Firebase y la sesión se cargan **una sola vez**; moverse entre módulos no recarga la página.
- Cada módulo se descarga solo al abrirlo, y los demás se precargan en segundo plano.
- El perfil aprobado se recuerda en el navegador: al volver, la app abre al
  instante y la aprobación se confirma con Firestore por detrás (si un admin
  bloqueó al docente, se cierra su sesión).
- Los datos se leen primero de la caché local y se mantienen sincronizados en
  vivo, así que al volver a un módulo ya están listos.

## Puesta en marcha (una sola vez)

### 1. Reglas de Firestore
En la consola de Firebase → **Firestore Database → Reglas**, pega el contenido de
`firestore.rules` y **Publica**.

### 2. Crear el primer administrador
1. Regístrate desde la app con el correo que será admin.
2. En la consola → **Authentication → Users**, copia el **User UID** de ese correo.
3. En **Firestore Database → Datos**, abre `usuarios` → el documento con ese UID y edita:
   - `aprobado` → `true` (booleano)
   - `rol` → `admin` (texto)
4. Vuelve a entrar: en el menú del avatar aparecerá **Administrar usuarios**.

### 3. Dominios autorizados (para GitHub Pages)
En **Authentication → Settings → Dominios autorizados**, añade `TU-USUARIO.github.io`.

## Publicar en GitHub Pages

1. Sube **todos** los archivos, incluidas las carpetas `app/` y `vendor/`.
2. En el repo → **Settings → Pages** → Source: rama `main`, carpeta `/root`.
3. Abre `https://TU-USUARIO.github.io/TU-REPO/`.

## Cómo funciona el acceso

- Un docente se **registra** → queda **pendiente** (`aprobado: false`).
- Un **admin** lo **aprueba** desde el panel de administración.
- El docente ve **solo su propia data**, guardada en `usuarios/{uid}/datos/...`.
- Las reglas impiden leer/escribir la data de otro o auto-aprobarse.

## Bimestres (periodos académicos)

En Diseño de Clase, la barra de cursos tiene la sección **Bimestres**: nombre,
inicio, cierre, color y notas (`usuarios/{uid}/datos/clases_periodos`). Valen
para todos los cursos y cada clase pertenece al bimestre de su fecha. El estado
(Próximo / En curso / Terminado) sale solo de las fechas: no se abre ni se
cierra nada a mano, y al terminar queda guardado con sus clases para consultar.
Por defecto se muestra el bimestre en curso; también se puede ver uno anterior
o "Todas las fechas".

## Proyección para estudiantes (modo diapositiva)

En una clase abierta, **Proyectar** crea un enlace temporal y su QR:

- `proyeccion.html#CODIGO` — lo que ven los estudiantes (celular o proyector), sin cuenta.
- `index.html#/mando?c=CODIGO` — mando del docente (con su sesión): pasar
  diapositivas, mostrar/ocultar con el ojo, lápiz y resaltador, tablero en blanco.

La clase se copia a `proyecciones/{codigo}` (solo lo visible; nunca "Recordar"
ni el detalle de los momentos). El documento **se borra** al terminar, al cerrar
la clase o al salir del módulo; los olvidados vencen a las 12 h y se limpian al
volver a abrir Diseño de Clase. Requiere publicar las reglas actualizadas de
`firestore.rules` (bloque `proyecciones`).

El contenido de una clase admite imágenes, videos, audios/podcasts y páginas
web **solo por enlace** (no se suben archivos). Se guardan como
`<a class="dc-media" data-tipo="video|audio|web" href="…">` y se incrustan al
presentar (`app/vistas/medios.js`); cada uno es su propia diapositiva.

Archivos: `app/vistas/proyeccion-comun.js` (datos y diapositivas),
`app/vistas/mando.js`, `app/proyeccion.js` + `proyeccion.html`,
`app/vistas/clases-comun.js` (utilidades compartidas).

## Planilla de Notas

Hoja de cálculo para docentes (`#/notas`, `app/vistas/notas.js`). Columna
**Nombre** fija al desplazar, con el buscador de nombres debajo; luego las
**rejillas** (grupos de columnas como Competencias o Desempeños) y la columna
**Nota final**, fija a la derecha.

La nota final usa los porcentajes del menú ⋮ → *Porcentajes y nota para
aprobar* (por rejilla y, si se quiere, por columna; vacíos = valen igual) y se
calcula con las notas que ya existen. Se colorea en rojo (menos de la nota para
aprobar), amarillo (aprobado) o verde (desde la nota alta).

Cada columna es una **actividad**: al tocar su nombre se edita el título corto,
la fecha (si no se pone, toma el día de la primera nota) y una descripción de
lo que se debe entregar, que solo aparece en el reporte a padres.

**Reporte a padres de familia** (`app/vistas/reporte-notas.js`): botón en la
barra, en cada fila (al pasar el mouse) y en la ficha del celular. Ofrece:
- **PDF** con nombre, nota final, actividades calificadas con fecha, no
  presentadas y por realizar (con su descripción) y firmas.
- **WhatsApp** y **correo** (Gmail o la app de correo) con el mensaje listo:
  saludo, estudiante, motivo, no presentadas, por realizar y pedido de
  confirmar lectura. Se abren con todo escrito y el docente toca *Enviar*;
  un envío 100 % automático necesitaría un servidor (API de WhatsApp Business
  o un servicio de correo). En el celular, *Compartir PDF* lo manda directo.

Una actividad está **no presentada** si tiene nota 0, si la celda dice «NP» o
si está vacía y la actividad ya se calificó (su fecha pasó o algún compañero
tiene nota); es para **volver a hacer** con nota mayor que 0 y menor que 2;
para **mejorar** desde 2 hasta antes de la nota para aprobar; y está **por
realizar** si nadie tiene nota aún. Los datos del acudiente (nombre,
WhatsApp, correo) se guardan con el estudiante.

**Notas en línea para estudiantes** (botón *Notas en línea*): un solo enlace y
QR por planilla para todo el periodo (`notas.html#CODIGO`). El estudiante busca
su nombre y ve solo sus notas, su nota final y sus pendientes (solo lectura;
el celular lo recuerda). La copia pública vive en `notas_publicas/{codigo}` y
se actualiza cada vez que la planilla se guarda; nunca incluye los datos del
acudiente. Se puede proyectar el QR en el tablero y, si el docente lo permite,
la planilla completa (`notas.html#CODIGO/todos`). El reporte a padres incluye
el enlace directo al estudiante (`notas.html#CODIGO/<idFila>`): en WhatsApp y
correo como link, y en el PDF con link y QR. Requiere publicar las reglas
actualizadas de `firestore.rules` (bloque `notas_publicas`). Archivos:
`notas.html`, `app/notas-publicas.js`, `app/vistas/notas-publicas-datos.js`,
`app/vistas/notas-calculo.js` (cálculos compartidos).

En el **celular** (pantalla de menos de 640 px) la planilla muestra solo lo
necesario: la columna de nombre se vuelve angosta con el apellido e inicial
("Pérez A."), se oculta la columna "#", las celdas son más grandes, y arriba
de la tabla una barra muestra el nombre completo y la nota final de quien se
está calificando. Tocar el apellido abre la ficha (nombre completo, eliminar
fila). El orden de los nombres (Nombre Apellido / Apellido Nombre) se elige en
el menú ⋮.

Las notas y nombres se guardan **cada 3 minutos** (no en cada celda): lo
muestra el indicador junto al título, con *Guardar ahora*. También se guarda
al cambiar de planilla, salir del módulo o esconder/cerrar la pestaña.

Al crear una planilla se configura **una sola vez**: cuántas rejillas, cómo se
llaman (y cuántas columnas trae cada una) y el número aproximado de filas
(opcionalmente, pegando la lista de nombres). Después se añaden o quitan
columnas, rejillas y filas desde la misma planilla.

**Regla fija:** la planilla siempre se puede **imprimir** (botón o Ctrl+P:
imprime solo la planilla, horizontal) y **exportar a Excel** (`.xlsx` real,
generado por `app/excel.js`, sin librerías). Ninguna versión futura puede
quitar ni esconder esas dos opciones.

Datos: `notas_planillas` (estructura de cada planilla) y `notas_filas_<id>`
(filas y notas, una clave por planilla).

## Notas

- Al **eliminar** un docente desde el panel se borra su **perfil** (pierde acceso).
  Su cuenta de Authentication debe borrarse aparte desde la consola de Firebase.
- La config de Firebase en `app/firebase.js` es pública por diseño; la seguridad
  vive en las reglas de Firestore.
