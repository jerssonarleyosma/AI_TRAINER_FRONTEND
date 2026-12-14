# AI Trainer · Frontend

SPA en React, TypeScript estricto, Vite y Tailwind CSS. Documentación y textos en
español; identificadores de código en inglés.

## Estado: fase 3

Incluye herramientas, diseño base, navegación inicial, página 404 y componentes
accesibles, cliente Fetch, contratos Zod y CSRF en memoria, además de login,
comprobación de sesión, refresh, logout y bienvenida protegida mínima.
**El frontend consume el backend real mediante `/api`; no autentica por su cuenta
ni activa mocks fuera de las pruebas.** No hay módulos ni datos de negocio.

Registro y recuperación de contraseña siguen pendientes. La implementación se
ha verificado con mocks, no con credenciales ni sesiones del backend real.

El backend vive en otro repositorio. Que el proceso haya arrancado no garantiza
que las sesiones estén disponibles: pueden responder 503 y la autenticación
permanece bloqueada en producción según el contrato facilitado.

## Requisitos y ejecución

- Node.js 24 (ver `.nvmrc`) y npm 11 o superior.
- Navegadores modernos compatibles con Vite y Tailwind 4.

```bash
npm ci
npm run dev
```

Abrir **http://localhost:5173**. El puerto es estricto: si está ocupado, Vite
fallará en vez de cambiar de origen silenciosamente.

```bash
npm run check
```

Ejecuta tipos, ESLint, comprobación de formato, pruebas y build. También:

| Comando            | Responsabilidad                                               |
| ------------------ | ------------------------------------------------------------- |
| `npm run test`     | Pruebas en modo observación                                   |
| `npm run test:run` | Pruebas una sola vez                                          |
| `npm run format`   | Aplicar formato                                               |
| `npm run build`    | Comprobar tipos y generar `dist/`                             |
| `npm run preview`  | Revisar el build en localhost:4173, no servidor de producción |

## Organización

```text
src/
  app/           # Composición, rutas, páginas iniciales y estilos
  features/auth/ # Servicios HTTP, validación de login, sesión, guards y pantalla
  features/welcome/ # Correo del usuario verificado y cierre de sesión
  shared/api/    # Fetch, contratos comunes, errores, cancelación, CSRF y reintentos
  shared/ui/     # Button, TextField y StatusNotice
  test/          # Preparación, aislamiento de red y servidor MSW solo para tests
```

Las funcionalidades de registro y recuperación se crearán en la fase siguiente,
sin servicios ni carpetas ficticias.

### Identidad visual Atento

Se aplican los tokens centralizados en `src/app/styles/index.css` siguiendo
`.opencode/skills/atento-frontend-design`. La paleta de referencia todavía está
pendiente de validación corporativa según la propia skill; no se ha añadido
ningún logotipo ni se han inventado recursos oficiales.

Inter se distribuye localmente mediante `@fontsource/inter` (licencia OFL-1.1),
en pesos 400, 500, 600 y 700, con el subconjunto latino para los textos en español.
Vite empaqueta sus archivos: no hay llamadas a Google Fonts ni a un CDN.
Los fallbacks son Arial, Helvetica y sans-serif.

Texto secundario: token funcional `#526177`, más oscuro que el gris de referencia
de la skill para alcanzar 4.5:1 también sobre el fondo general. El borde suave
se reserva para divisores y tarjetas; los campos usan secondary o error para
alcanzar 3:1. El acento se utiliza como fondo con texto primary, no como texto
sobre blanco. El error usa `#B91C1C` para superar 4.5:1 también sobre background:
el rojo de referencia quedaba justo por debajo. Es un color funcional, no
identidad corporativa.
Los controles mantienen un objetivo mínimo de 44 px para facilitar su uso táctil.

Hay pruebas de contraste calculadas desde los tokens reales del CSS. No sustituyen
la inspección de estilos computados ni una revisión completa WCAG.
Prettier excluye `.opencode/skills/` para no reformatear recursos del usuario.

React Router utiliza modo declarativo. No se necesita SSR para el alcance actual.
La sesión se conserva en memoria, sin credenciales persistidas.
Zod valida contratos en ejecución: TypeScript por sí solo no valida
datos externos. MSW es una dependencia exclusiva de pruebas.

## Cliente HTTP y seguridad (fase 2)

- `shared/api/http.ts`: Fetch relativo a `/api`, cookies incluidas, JSON y código
  HTTP esperado. Los POST exigen CSRF. No acepta URLs externas, queries,
  cabeceras arbitrarias, Bearer ni Origin manual.
- `shared/api/contracts.ts`: envelopes de éxito/error, health, CSRF y respuestas
  con `data: null`. No se inventan estructuras para respuestas aún desconocidas.
- `shared/api/errors.ts`: `ApiError` diferencia HTTP, red, cancelación, timeout,
  contrato inesperado y cambio de contexto CSRF. Conserva estado, código de error
  y Retry-After, pero nunca body, URL, causa, mensajes remotos ni errores Zod.
- `shared/api/csrf.ts`: almacenamiento únicamente en memoria, carga single-flight,
  limpieza del contexto y descarte de respuestas tardías. Cancelar un consumidor
  no cancela la carga compartida de otro consumidor.
- `shared/api/client.ts`: combina transporte y CSRF. Hay una instancia por
  coordinador de sesión, no por componente.
- `features/auth/api/contracts.ts`: valida UUID, correo y fecha de confirmación
  de `/me`; descarta propiedades ajenas como roles y metadata.

### Reintentos y respuestas inciertas

El transporte no hace refresh ni interpreta estados de sesión. Esa
responsabilidad pertenece al coordinador descrito más abajo.

- `get(..., { retryBusyOnce: true })`: permite **una** repetición exclusivamente
  ante HTTP 409 / `SESSION_BUSY`, si hay Retry-After válido de hasta 5 segundos.
  No acorta esperas mayores: devuelve el error para que la interfaz lo gestione.
- `post(..., { retryCsrfOnce: true })` y `postEmpty(...)`: el opt-in permite
  **una** repetición exclusivamente ante HTTP 403 / `CSRF_INVALID`, tras renovar
  CSRF. Activarlo solo cuando se confirme que ese rechazo sucede antes de
  ejecutar la operación. Por defecto no se repite el POST, aunque sí se invalida
  el token rechazado.
- No se repiten automáticamente errores de red, timeout, 429, 503,
  `ORIGIN_FORBIDDEN`, credenciales incorrectas ni otros 401.
- Timeout por solicitud: 15 segundos, incluyendo lectura del body. Un timeout,
  una cancelación o un fallo de red no demuestran que el servidor no ejecutó un
  POST. No invitar a repetir operaciones sensibles sin resolver esa incertidumbre.
- `postEmpty` solo acepta HTTP 204 y no lee JSON.

### Transiciones CSRF

El cliente proporciona `prepareCsrf(signal?)` y `clearCsrf()`. Antes del primer
POST prepara el token automáticamente. El coordinador limpia el contexto antes
de iniciar una mutación de sesión y obtiene un token nuevo después de login
correcto y logout confirmado. También deberá renovarse después de confirmar
recuperación cuando ese flujo se implemente.

Una respuesta que confirma sesión inválida también invalida el CSRF anterior:
el siguiente POST preparará un token para el contexto actual.

El navegador no permite observar directamente cambios de cookies HttpOnly. Si
cambian fuera de esta instancia (por ejemplo, otra pestaña), un rechazo CSRF
explícito permite invalidar el token y renovarlo de forma acotada.

Si login ya tuvo éxito pero falla la renovación CSRF, se consulta `/me` sin repetir
login. Si la identidad se verifica, la bienvenida muestra un aviso y el próximo
POST vuelve a preparar CSRF. Si `/me` falla, se muestra indisponibilidad, sin
presentarlo como credenciales incorrectas.

Limpiar CSRF invalida cargas tardías e impide enviar/reintentar un POST todavía
pendiente con el contexto anterior. No revoca solicitudes ya enviadas ni elimina
cookies HttpOnly: el logout real lo hace el backend.

Las funciones de transporte son de bajo nivel; los servicios de cada
funcionalidad deberán validar y construir el body permitido antes de llamarlas.
Login valida y envía únicamente email y password. Registro y recuperación todavía
no tienen servicios ni formularios. El callback de correo no se consume: primero
hay que acordar su integración y su respuesta exacta.

## Autenticación y navegación (fase 3)

### Archivos y decisiones

- `features/auth/api/auth-api.ts`: `/me`, login, refresh y logout. Solo cuerpos
  permitidos, cookies, CSRF y contratos conocidos. El único reintento de un POST
  es el rechazo CSRF explícito previo a la operación; nunca un error de red.
- `features/auth/schemas/login.ts`: correo válido, máximo 254 caracteres,
  contraseña no vacía sin recortes ni política retroactiva de 12 caracteres o
  72 bytes. Propiedades adicionales se descartan antes de enviar el body.
- `features/auth/session/session-controller.ts`: coordinación asíncrona en
  memoria, estados explícitos y contadores de generación. Se aísla de React para
  probar carreras y single-flight sin depender del renderizado.
- `SessionProvider.tsx` y `use-session.ts`: un coordinador por instancia y puente
  a React mediante Context y `useSyncExternalStore`, sin biblioteca de estado.
  Al desmontarse, el provider cancela solicitudes e invalida su contexto.
- `components/RequireSession.tsx`: guard de navegación/UX, nunca autorización.
- `components/SessionStatus.tsx`: carga e indisponibilidad con comprobación manual.
- `pages/LoginPage.tsx`: formulario accesible, validación y gestión de foco,
  mostrar/ocultar contraseña, envío bloqueado y espera de Retry-After en 429.
  El campo de contraseña se vacía al enviar y no se persiste.
- `features/welcome/WelcomePage.tsx`: únicamente correo y cierre de sesión, más
  avisos técnicos cuando sean necesarios.

### Rutas

| Ruta           | Comportamiento                                                  |
| -------------- | --------------------------------------------------------------- |
| `/`            | Lleva a `/welcome`, que verifica la sesión                      |
| `/login`       | Verifica sesión; muestra formulario si no hay sesión confirmada |
| `/welcome`     | Bienvenida únicamente si `/me` valida la identidad              |
| Cualquier otra | 404 sin consultar la API                                        |

El provider se monta solo para las rutas de autenticación. Al entrar consulta
`/api/auth/me`, no `/health`. En desarrollo, StrictMode puede iniciar y cancelar
una comprobación durante la verificación de efectos; no duplica login ni logout.

### Estados y seguridad de concurrencia

Estados: `checking`, `authenticated`, `unauthenticated` y `unavailable`.
Solo HTTP 401 con `SESSION_INVALID` confirma que no hay una sesión válida.
Un 401 desconocido, un fallo de contrato, red, 409 agotado, 429 o 503 no se
interpretan como logout ni redirigen automáticamente al formulario.

Ante HTTP 401 / `ACCESS_TOKEN_EXPIRED` al leer `/me`, se realiza un único refresh
compartido dentro de la instancia y una nueva consulta `/me`. Un segundo error
no entra en bucle. Credenciales incorrectas no provocan refresh.

Login no autentica por su respuesta `data: null`: renueva CSRF y verifica `/me`.
Si su resultado es incierto, se oculta el formulario y se ofrece comprobar la
sesión mediante GET, sin repetir credenciales automáticamente.

Logout invalida inmediatamente comprobaciones, refresh y respuestas de login
anteriores. Se combinan AbortController y generaciones: incluso un resultado que
ignore la cancelación no puede restaurar identidad. Durante mutaciones se agrupan
dobles envíos y no se intercalan nuevas comprobaciones de sesión.

Solo el HTTP 204 confirma el cierre. Un fallo posterior al preparar CSRF no cambia
ese resultado: se muestra sesión cerrada y un aviso. Si falla el propio logout,
se muestra indisponibilidad y se advierte que la cookie podría seguir activa.
No se repite automáticamente ni se presenta como cierre confirmado.

La coordinación es por instancia/pestaña. No hay refresh periódico, sincronización
entre pestañas ni restauración desde almacenamiento. Una recarga reconstruye el
estado consultando `/me`. La autorización siempre corresponde al backend.

### Pruebas HTTP sin servicios reales

Los tests HTTP usan MSW en Node, handlers explícitos y datos de prueba. El setup
adapta las URLs relativas a un origen local únicamente para Node Fetch; el código
de producción sigue enviando `/api/...`.

Cualquier solicitud sin handler hace fallar la prueba y se bloquea sin imprimir
datos sensibles, incluso si el consumidor captura su error. No hay servidor
mock, service worker ni handlers importados desde `src/main.tsx`.

```bash
npm run test:run -- src/shared/api src/features/auth/api
```

Se verifican contratos, `data: null`, 204, cabeceras, CSRF concurrente, limpieza
y respuestas tardías, cancelación, timeout, Retry-After y errores
401/403/409/422/429/503. Las cookies HttpOnly, la validación real de Origin y el
contexto de recuperación requieren pruebas futuras con backend y navegador:
MSW no demuestra que esas protecciones funcionen en el servidor.

También hay pruebas de formularios, navegación, estados de sesión, refresh
single-flight, no-refresh ante credenciales incorrectas, doble envío, Retry-After
en login y respuestas tardías de `/me`, refresh y login después de logout.

```bash
npm run test:run -- src/features/auth src/app/App.test.tsx
```

Se utiliza ESLint 10, con reglas tipadas y de Hooks. El plugin
`eslint-plugin-jsx-a11y` no se instala porque su versión estable no declara
compatibilidad con ESLint 10 y ESLint 9 está fuera de soporte. La accesibilidad
se revisa mediante pruebas de componentes y revisión manual; las reglas JSX
automáticas quedan pendientes de una versión compatible.

## Integración local pendiente

Vite reenvía `/api` a `http://127.0.0.1:3000`, sin alterar rutas ni reescribir el
Origin (`changeOrigin: false`). Esa dirección es el destino interno del proxy,
no el origen que se abre en el navegador. **El proxy no resuelve la validación de
Origin.**

El backend debe tener `APP_URL=http://localhost:5173`, cambio que requiere
coordinación y aprobación en su repositorio. Este frontend no cambia esa
configuración ni debilita CSRF. No usar `127.0.0.1` como origen alternativo.

La vista previa usa otro origen: no es el entorno de integración de autenticación.
En producción se prioriza el mismo origen público para frontend y `/api`.
El servidor de despliegue debe aplicar fallback a `index.html` para rutas SPA,
pero **nunca para `/api` ni sus errores**.

No hacen falta variables de entorno en esta fase. Las variables `VITE_*` son
públicas: nunca deben contener secretos.

## Despliegue del frontend en Vercel

`vercel.json` configura exclusivamente este frontend:

- Framework Vite, instalación `npm ci`, build `npm run build` y salida `dist`.
- Rewrite externa de `/api/:path*` hacia
  `https://ai-trainer-backend-gray.vercel.app/api/:path*`, y regla explícita
  para `/api`. Una regla adicional `/api/(.*)` conserva también las rutas con
  barra final, como `/api/` y `/api/auth/me/`, en el backend en vez de depender
  de la normalización de barras del hosting. No crea endpoints.
  El dominio remoto es configuración pública, no un secreto.
- Fallback SPA a `/index.html` que excluye `/api`, `/api/*` y `/assets/*`.
  Las respuestas de error del backend no deben transformarse en HTML; los
  archivos generados se sirven como estáticos y los assets inexistentes no
  devuelven la SPA.
- `Cache-Control: private, no-store` en `/api` y `/api/*` y desactivación de caché
  de rewrites externas con `x-vercel-enable-rewrite-caching: 0`, según la
  documentación de Vercel. No se habilita caché para sesión o CSRF.

El navegador continúa llamando a rutas **relativas** `/api/...`. Es Vercel quien
reenvía esas solicitudes del lado del servidor; no se introduce una URL remota en
Fetch ni CORS entre los dos dominios desde el navegador. No se modifican Origin,
cookies, SameSite ni las protecciones del backend.

El proxy local de `vite.config.ts` sigue siendo independiente y apunta al backend
local. `npm run preview` tampoco emula las rewrites de Vercel. Para probarlas es
necesario un despliegue Vercel; subir `dist/` a GitHub Pages no aplica estas reglas.

### Pasos en el panel

1. Revisar y subir estos cambios al repositorio GitHub del **frontend**.
2. En Vercel: **Add New → Project**, importar ese repositorio como proyecto
   separado del backend.
3. Seleccionar la carpeta que contiene `package.json` y `vercel.json` como
   **Root Directory**. Comprobar preset **Vite**, Node.js **24.x**, instalación
   `npm ci`, build `npm run build` y salida `dist`.
4. No añadir claves Supabase, PostgreSQL ni variables `VITE_*` para este proxy.
5. Pulsar **Deploy** y copiar el origen HTTPS público y estable del frontend.

### Coordinación con el backend

Una vez conocido el dominio real del frontend, configurar en el proyecto
**backend** de Vercel:

```text
APP_URL=https://DOMINIO-REAL-DEL-FRONTEND
```

Es un ejemplo, no un dominio ya asignado. Debe ser el origen exacto del frontend,
sin `/login`, `/api/health`, barra final, query ni fragmento. No usar el dominio
del backend como APP_URL.

Después, **hacer redeploy del backend** para que use el nuevo valor. Este
repositorio no realiza ese cambio. Si local y producción necesitan distintos
orígenes, configurar sus entornos por separado; no ampliar la lista de orígenes
ni añadir comodines como atajo. Los dominios de preview tampoco quedan
autorizados automáticamente por el dominio estable.

### Comprobar conectividad sin confundirla con autenticación

1. Abrir `https://DOMINIO-REAL-DEL-FRONTEND/api/health` y comprobar HTTP 200,
   contenido JSON y el contrato:

   ```json
   {
     "success": true,
     "data": { "status": "ok" },
     "message": "Backend operativo"
   }
   ```

   Esa prueba debe hacerse **a través del frontend**, no solo del dominio remoto.
   En DevTools, verificar que no se redirige el navegador al backend.

2. Abrir `/login` y `/welcome` directamente y recargar: debe cargar React, no un
   404 de hosting. Un `/api/no-existe` debe conservar el error de la API, no
   responder con `index.html`.
3. Según el estado comunicado del backend, en producción `/api/auth/*` devuelve
   **503 / `AUTH_NOT_READY`**. La interfaz ya presenta “La autenticación no está
   habilitada en este entorno” sin simular acceso ni realizar reintentos de login.
4. Cuando el backend habilite oficialmente la autenticación, se deberá verificar
   además el Origin recibido, el recorrido de cookies `Set-Cookie`, sus atributos
   y el ciclo CSRF completo a través del proxy. Un health correcto no prueba
   estas condiciones. No quitar el bloqueo desde este repositorio.

Las pruebas de `src/test/vercel-config.test.ts` verifican la configuración y
la exclusión del fallback, sin solicitudes remotas. No ejecutan el motor de
Vercel ni sustituyen la prueba del despliegue. Todavía no se ha comprobado health
a través del frontend porque no se ha facilitado su dominio público.
Además, se verificó la transformación de reglas, destinos y cabeceras con
`@vercel/routing-utils` 6.6.1, como herramienta temporal sin añadir dependencias
al proyecto. Esa validación tampoco equivale a un despliegue real.

## Límites de seguridad y siguiente alcance

- Toda autenticación pertenece al backend y utiliza cookies HttpOnly opacas.
- No SDK Supabase, JWT, Bearer ni credenciales en almacenamiento del navegador.
- Usuario y CSRF se conservarán exclusivamente en memoria.
- Todos los POST usarán JSON, CSRF y `credentials: "include"`.
- No registrar contraseñas, cookies, tokens ni parámetros de confirmación.
- Los guards serán controles de navegación, no autorización.
- No hay Google OAuth, roles administrativos ni endpoints de negocio.

El callback `/api/auth/confirm` devuelve JSON, no redirige. El recorrido completo
desde el correo requiere acordar plantillas, enlace frontend y contratos exactos
antes de implementarlo. La propuesta es confirmación mediante acción explícita,
sin consumo por montaje o prefetch y usando el GET existente. La recuperación
debe completarse en el navegador que la inició. Nada de ello está implementado.

## Accesibilidad y comprobación manual

Objetivo WCAG 2.2 AA; no implica certificación por pruebas automatizadas.

1. Revisar `/` en móvil (320 px), tableta y escritorio; no debe haber desbordamiento.
2. Recorrer controles con Tab: salto al contenido, campos, mostrar contraseña,
   enviar y foco visible. Validar el foco en el primer campo incorrecto.
3. Abrir `/no-existe`, comprobar 404 y volver al inicio.
4. Verificar título y foco del contenido tras navegar.
5. Revisar zoom al 200 %, contraste y lectura con lector de pantalla.
6. En Red, comprobar que solo se consumen endpoints de autenticación relativos
   a `/api`, sin Supabase, fuentes externas ni endpoints de negocio.

### Prueba local con backend (manual, requiere coordinación)

1. Confirmar `APP_URL=http://localhost:5173` en el repositorio backend, con
   aprobación previa. Sin debilitar Origin ni CSRF.
2. Arrancar el backend en localhost:3000 y el frontend con `npm run dev`.
3. Abrir `/welcome`: debe comprobar la sesión; sin sesión válida debe mostrar
   login. Si el backend devuelve 503 por sesiones pendientes, debe mostrar
   indisponibilidad, no una autenticación simulada.
4. Con una cuenta de prueba confirmada y sesiones configuradas, probar login:
   CSRF → login → CSRF nuevo → `/me`. No deben aparecer tokens de sesión en JSON,
   Bearer ni almacenamiento del navegador.
5. Probar logout: preparación CSRF → POST con `{}` → 204 → CSRF nuevo → login.
   Atrás no debe volver a mostrar el correo tras un cierre confirmado.
6. Desconectar el backend durante una operación y comprobar que el frontend no
   afirma un cierre ni repite automáticamente credenciales.

No se han ejecutado estos pasos contra el backend real. No requieren introducir
claves Supabase, PostgreSQL ni credenciales administrativas en este frontend.

Vitest utiliza jsdom y Testing Library para componentes y rutas. Las pruebas
bloquean Fetch inesperado y no necesitan backend ni credenciales. No sustituyen
la revisión visual en un navegador real.

En este entorno se intentó revisar el build con Chromium, pero el navegador no
pudo arrancar por falta de `libnspr4.so`. No se instalaron dependencias del
sistema. Quedan pendientes las verificaciones visuales a 320 px, 375 px,
768 px, 1366 × 768 y 1920 × 1080, y la revisión con lector de pantalla.

## Asistente contextual para cursos de documentos

Se integra en `/training/modules` después de cargar un currículo publicado,
con el botón flotante **Preguntar sobre este curso** en la esquina inferior
derecha. Ya no ocupa una tarjeta entre el contenido del curso. No aparece fuera
de esa vista y no pide al usuario pegar IDs. El panel indica siempre el título
del curso sobre el que responde.

El botón muestra un halo con `animate-pulse` de Tailwind solo mientras está
cerrado, sin alterar la opacidad del icono o su contraste. Se desactiva con
`motion-reduce:animate-none`. Al abrirlo, el panel no modal se superpone sin
desplazar el contenido: tiene ancho acotado en escritorio, límites según el
viewport en móvil, altura basada en `dvh`, área segura inferior y scroll interno.
Un portal a `document.body` evita que los contenedores con scroll lo recorten.

El botón expone nombre accesible, estado expandido y relación con el panel.
Se enfoca la pregunta al abrir y se devuelve el foco al botón al cerrar con
la X, el botón flotante o Escape. No se bloquea el resto del curso ni se atrapa
el foco: el usuario puede cambiar de módulo. Cerrar conserva el comportamiento
anterior de borrar la conversación y cancelar espera/voz.

### Contrato y límites

- Único endpoint consumido: `POST /api/training/documents/:id/questions`.
  `:id` es el UUID real de `training_documents` del currículo cargado, nunca
  el ID de una lección ni un identificador SCORM.
- Body construido exclusivamente como `{ "question": "..." }`, con trim y
  validación de entre 3 y 2000 caracteres. No se envían historial, roles,
  contexto, embeddings, claves ni modelos.
- Se reutiliza el cliente Fetch con cookies HttpOnly, CSRF y rutas relativas,
  sin cambiar el proxy, Origin, CORS ni el backend. No se añaden dependencias.
- Cada pregunta es independiente. La conversación solo vive en memoria y
  se elimina al cerrar el asistente, cambiar de curso, abandonar la vista
  o desmontarla por un cambio de sesión.
- El selector actualiza `documentId` en la URL y reinicia la vista. Antes de
  mostrar el currículo se comprueba que el documento recibido coincide con
  el solicitado. No se permite abrir el asistente con un currículo anterior
  mientras se carga el nuevo.
- Las respuestas y cada fuente deben pertenecer al documento solicitado;
  cualquier discrepancia es un fallo de contrato y no se muestra su contenido.
  La autorización y el aislamiento real de la búsqueda siguen siendo
  responsabilidades del backend; estas comprobaciones no los sustituyen.
- `insufficient_context` es una respuesta normal: se muestra el mensaje real
  del backend con referencias vacías. Nunca se hace fallback a una búsqueda
  global ni se inventa una respuesta.
- Respuestas y extractos se renderizan como texto escapado por React, sin
  HTML ni Markdown interpretado. Las referencias desplegables solo muestran
  sección y extracto; no inventan páginas, enlaces ni porcentajes de certeza.

**No se reenvían preguntas automáticamente**, incluidos errores 401,
CSRF_INVALID, 409, 429, 502/503, timeout y red. Una consulta aceptada puede
consumir API aunque no se reciba su respuesta. Cerrar/cambiar de curso
cancela la espera y descarta resultados tardíos, pero no garantiza cancelar
el procesamiento ni su coste en el servidor. Se conserva el timeout del
cliente existente.

Un 401 ofrece **Comprobar sesión**, que llama al coordinador actual y permite
su refresh single-flight cuando corresponda al comprobar `/me`; no vuelve
a enviar la consulta. Esa comprobación puede desmontar la vista, por lo
que habrá que abrir de nuevo el asistente y formular otra pregunta manualmente.
CSRF_INVALID invalida el token para prepararlo antes de un envío manual posterior.

Los errores tienen mensajes específicos: acceso/seguridad (403), material
no disponible (404), no listo (409), entrada inválida (422), límite RAG (429),
asistente no habilitado (`503 RAG_NOT_READY`) e indisponibilidad temporal
(otros 502/503), sin detalles internos. Si un 429 incluye Retry-After, se
muestra la espera y se bloquea el siguiente envío hasta que transcurra;
al terminar el temporizador solo se desbloquea el formulario.

### Dictado y lectura: modo voz opcional

El modo voz está desactivado inicialmente. El botón con icono `MicAudioLines`
y nombre accesible **Modo voz** expone su estado mediante `aria-pressed`.
Activarlo solicita acceso al micrófono con `SpeechRecognition` o
`webkitSpeechRecognition`, si el navegador lo admite. Solo se inicia desde
una interacción explícita, nunca al abrir el chat ni automáticamente después
de una respuesta.

La transcripción parcial y final aparece en el campo de pregunta, sin duplicar
los parciales y conservando cualquier borrador previo. Mientras se captura o
finaliza la captura el campo es de solo lectura y no se puede enviar.
**Detener dictado** finaliza el reconocimiento; después se puede editar el
texto y pulsar **Enviar pregunta**. No se envía al terminar de hablar, para
evitar consultas accidentales con coste. **Volver a dictar** inicia otra captura
explícita; no se reinicia el micrófono de forma continua.

Mientras el modo voz siga activado, una nueva respuesta del envío realizado
en ese modo se lee automáticamente mediante `speechSynthesis`, si hay soporte.
No se leen preguntas, referencias ni errores técnicos y no se releen respuestas
antiguas al activar el modo o renderizar de nuevo. `insufficient_context` sí
puede leerse porque es una respuesta normal del asistente.

Desactivar **Modo voz** cancela micrófono y lectura inmediatamente, conserva
el borrador y evita leer una respuesta que todavía esté pendiente. Las
siguientes respuestas se muestran solo como texto. **Leer/Detener** siguen
disponibles como controles manuales explícitos. El navegador puede restringir
la reproducción tras una respuesta asíncrona; si la lectura falla, el texto y
el botón Leer siguen disponibles. Se prefieren voces en español y se atiende
`voiceschanged` para voces que se cargan de forma asíncrona.

Iniciar un dictado detiene la lectura para evitar transcribir al propio
asistente. Cerrar el chat, cambiar de curso o desmontar por navegación/sesión
aborta la captura, cancela la lectura, restablece el modo y descarta
transcripciones y respuestas tardías.

Se muestran errores de permiso, micrófono no disponible, ausencia de voz,
idioma o servicio de reconocimiento no disponible. El chat de texto funciona
sin soporte de dictado o síntesis; ambas capacidades se detectan por separado.
Se recomienda probar en HTTPS o localhost y permitir el micrófono. La
compatibilidad depende del navegador, dispositivo y servicio de voz.

El aviso de privacidad se muestra antes de activar: el navegador puede
enviar audio a su proveedor de reconocimiento, y las voces de síntesis
también pueden usar servicios del navegador o sistema. No se garantiza
procesamiento local. La aplicación no graba ni almacena audio, no usa
MediaRecorder ni solicita claves de audio de OpenAI. Al backend propio se
sigue enviando únicamente `{ question }` tras confirmación del usuario.

### Archivos

- `src/features/course-chat/api/`: esquemas Zod, servicio de preguntas y
  verificación de pertenencia de las fuentes.
- `CourseAssistant.tsx`: apertura/cierre, formulario, conversación y referencias.
- `use-course-conversation.ts`: solicitud única, cancelación, descarte de
  respuestas tardías y espera de Retry-After.
- `use-answer-speech.ts`: lectura opcional y limpieza de voz.
- `use-question-dictation.ts`: detección estándar/prefijada, captura de texto,
  errores de micrófono y descarte de eventos tardíos.
- `question-errors.ts`: mensajes seguros para errores de consulta.
- `src/features/training/pages/TrainingModulesPage.tsx`: integración con el
  documento realmente abierto y selección segura por URL.

### Verificación y pruebas manuales

Las pruebas usan fixtures explícitos y MSW o servicios simulados; no llaman
a OpenAI, Supabase ni al backend real y no contienen credenciales reales.

```bash
npm run test:run -- src/features/course-chat src/features/training/pages/TrainingModulesPage.test.tsx
npm run check
```

Para probar manualmente con una cuenta y un documento publicado autorizados:

1. Abrir **Mis Módulos de Formación**, seleccionar un manual y abrir el asistente.
   Comprobar el botón flotante inferior derecho, pulse solo cerrado y sin
   animación con movimiento reducido; verificar título y foco en la pregunta.
2. Formular una pregunta de su contenido. En Red debe haber un único POST a
   `/api/training/documents/UUID/questions`, con solo `question` en el body,
   cookies y CSRF. Esta prueba real puede consumir API.
3. Abrir referencias y comprobar sección/extracto, sin enlaces o certeza añadidos.
4. Probar una pregunta sin evidencia: debe conservar la respuesta real
   `insufficient_context`, no una respuesta inventada ni global.
5. Cambiar de módulo durante una consulta: el chat anterior debe desaparecer,
   no debe mostrarse hasta cargar el siguiente currículo y ningún resultado
   tardío debe aparecer en el curso nuevo.
6. Con modo voz apagado, comprobar que no hay audio automático. Activar el
   micrófono, conceder permiso, dictar y comprobar el texto visible; detener
   el dictado, revisar/editar y enviar. Solo entonces debe consultar al backend
   y leer la respuesta si hay síntesis disponible. Probar Leer/Detener.
7. Desactivar voz mientras llega una respuesta: debe mostrarse sin reproducirse.
   Cambiar de curso/cerrar durante captura o lectura: ambas deben detenerse y
   ningún evento anterior debe aparecer en el nuevo chat. Probar permiso
   denegado, falta de soporte y voz española cuando esté disponible.
8. Probar teclado, pantalla móvil, zoom y lector de pantalla. La revisión visual
   en navegador real y la prueba real contra el RAG quedan pendientes. Comprobar
   que el panel no desborde el viewport y su contenido se pueda recorrer con
   scroll, que Escape cierre y devuelva el foco y que no quede una tarjeta
   del asistente dentro de las lecciones.

### Pendiente: global, SCORM, notas y permisos

No hay chat global: falta su endpoint, contrato y reglas de acceso. Tampoco hay
carga/reproducción de paquetes SCORM, persistencia de sus notas ni nuevos
permisos. Se deberá acordar SCORM 1.2/2004, aislamiento del contenido ejecutable,
seguimiento y contrato de calificaciones, y una relación explícita entre curso
SCORM y base de conocimientos. Un ZIP no se convierte automáticamente en
embeddings ni su ID se puede usar como `training_documents.id`.

## Fases siguientes (requieren aprobación individual)

4. Registro y recuperación; integración de correo sujeta a acuerdo previo.
5. Revisión de accesibilidad, responsive, seguridad y despliegue.

## Referencias oficiales

- [React](https://react.dev/learn/build-a-react-app-from-scratch)
- [React useSyncExternalStore](https://react.dev/reference/react/useSyncExternalStore)
- [Vite](https://vite.dev/guide/)
- [Tailwind con Vite](https://tailwindcss.com/docs/installation/using-vite)
- [React Router](https://reactrouter.com/start/declarative/installation)
- [Vitest](https://vitest.dev/guide/)
- [Testing Library](https://testing-library.com/docs/react-testing-library/intro/)
- [typescript-eslint](https://typescript-eslint.io/getting-started/)
- [Prettier y ESLint](https://prettier.io/docs/integrating-with-linters)
- [Zod](https://zod.dev/basics)
- [MSW en Node](https://mswjs.io/docs/integrations/node/)
- [Vite en Vercel](https://vercel.com/docs/frameworks/frontend/vite)
- [Rewrites externas y caché en Vercel](https://vercel.com/docs/routing/rewrites)
- [Web Speech API: SpeechSynthesis](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis)
- [Web Speech API: SpeechRecognition y compatibilidad](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition)
