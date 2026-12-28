# App de horas - Estudio Borrione

App de carga de horas para los empleados. Publicada con GitHub Pages en
https://appestadisticas.github.io/app-horas (la portada redirige a app.html).

## Archivos
- `app.html`: la app (una sola página). Era el artifact de Claude (última versión app-v62.html en los archivos del proyecto).
- `fb.js`: puente que ofrece la interfaz `window.claude.use("db"|"user"|"downloads")` usando Firebase
  (Auth con mail y contraseña + Firestore). Así el código de la app casi no cambia.
- `config.js`: datos públicos del proyecto Firebase `app-horas-eb`.
- `importar.html`: página de administración (dueño, administradores, mails de afuera, importar backup Excel).
- `hosting/avisar.php`: manda los mails de pedidos (nuevo → administradores; aprobado/rechazado → quien pidió) desde
  appestadisticas@ con mail() del hosting de Duplika. NO lo publica GitHub: hay que subirlo a mano al cPanel
  (public_html/app-horas/avisar.php). La dirección está en `MAIL_URL` de config.js. Solo manda a @estudioborrione.com.ar.
- `firestore.rules`: reglas de la base. NO se aplican solas: hay que pegarlas en la consola de Firebase
  (Firestore → Reglas → Publicar) cada vez que cambian.

## Cómo publicar un cambio
Commit y push a `main`: GitHub Pages publica en 1 o 2 minutos. Lo que se sube a `main` lo ven todos los empleados,
así que para cambios grandes conviene trabajar en otra rama y probar antes.
Rama `estable`: copia de la última versión que anduvo bien. Si un cambio rompe la app, el usuario cambia
Settings › Pages › Branch a `estable`. Actualizarla (`git branch -f estable main` + push) solo cuando el usuario lo pida.
Procedimiento para el usuario: Claude Doc "App de horas: qué hacer si se rompe" (https://claude.ai/artifact/RpNniQuqBGEWwhxiXBwNxQ).

## Datos
Firestore, colecciones: regs, config (cat, fer, emps, acceso, backup, avisos, equiv), auts, lics, cierres, perfiles.
`config/acceso` = {owners, admins, permitidos} (mails). Entran solos los mails @estudioborrione.com.ar confirmados.
`roles/<uid>` = {nombre, rol, area, todo, ver}: lo escribe solo la app de un administrador (al guardar Usuarios o abrir la app). Las reglas lo usan para que cada empleado baje solo lo suyo y líderes, socios y administración todo (los líderes solo leen; cambiar datos de otros es solo de administración). La app pide a la base solo lo que cada uno puede ver (`suscribir()` en app.html); si se cambian las reglas, hay que mantener las dos cosas iguales.
`altas/<mail>` = mismo formato que roles: la app de un administrador lo prepara para cada empleado activo sin cuenta, con su mail de Usuarios (o nombre.apellido@ si no tiene). Si ese mail crea su cuenta y la confirma, la app le crea su propio `roles/<uid>` (copia exacta, lo controlan las reglas) y entra sin aprobación; la próxima vez que un administrador abre la app, la vincula en Usuarios y borra el alta. Si el mail no coincide, sigue el pedido "vincular" manual.
Inicio de sesión: 3 intentos fallidos = 1 minuto bloqueado (fb.js, por navegador).
`config/equiv` = {map: {"SERVICIO|INCIDENCIA": [tarea, subtarea]}, emps: {USUARIO: nombre}}: lo que Administración elige al importar el Excel de Estadísticas (Admin › Importar).

## Usuario
Español rioplatense, no técnico: explicar pasos simples, con rutas exactas de clics. No guardar contraseñas en archivos.
