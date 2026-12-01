# CRM Easy Office — Frontend

Aplicación React que consume la API REST de CRM Easy Office. El backend vive en
un repositorio separado,
[crm-easyoffice-backend](https://github.com/Nicozapata1811/crm-easyoffice-backend).

Proyecto de Capstone, Duoc UC, Ingeniería en Informática (PTY4614).

---

## Qué hace y qué problema resuelve

Easy Office presta servicios de formalización a emprendedores y pequeñas
empresas. Hoy el proceso es manual: los clientes envían sus datos por WhatsApp,
un ejecutivo los transcribe en una plantilla, genera el documento, devuelve un
borrador, espera la confirmación y luego firma en lotes. Entre tres y cuatro
horas por servicio, la mayor parte en espera.

Esta aplicación es la cara visible de la plataforma que reemplaza ese flujo, y
atiende a dos audiencias distintas:

- **Portal de clientes** — autoatención. El usuario es un emprendedor que no
  conoce el trámite. Si el formulario no lo guía, el proceso vuelve a manos de
  un ejecutivo y el proyecto falla en su propósito.
- **Backoffice** — personal de Easy Office. Los roles confirmados son
  Administrador y Ejecutivo.

**Dentro del alcance del MVP:** portal de clientes para el flujo prioritario
(domicilio tributario) de extremo a extremo · backoffice para usuarios, roles,
clientes, empresas, trámites, estados y auditoría. (La pantalla de configuración
de tipos de trámite salió del MVP junto con el motor configurable, decisión del
equipo del 05-11-2026; los tipos se configuran en el admin de Django.)

**Fuera del alcance:** el catálogo completo de 25 a 40 documentos · constitución
de empresas · integración con notaría · reemplazo del sitio web actual ·
aplicación móvil. La plataforma se enlaza desde el sitio actual de la empresa;
no lo reemplaza ni se incrusta en él.

---

## Tecnologías

| Componente | Tecnología |
|---|---|
| Lenguaje | TypeScript |
| Framework | React 19 |
| Build | Vite |
| Ruteo | React Router |
| Estado del servidor | TanStack Query |
| Componentes | MUI |
| Formularios y validación | react-hook-form con zod |
| Pruebas | Vitest y Testing Library |
| Contenedores | Docker |

---

## Instalación local

Requisitos: Node.js 22.12 o superior (o 20.19+). El backend debe estar
corriendo en `http://localhost:8000`.

```bash
git clone git@github.com:Nicozapata1811/crm-easyoffice-frontend.git
cd crm-easyoffice-frontend
npm install
cp .env.example .env
npm run dev
```

La aplicación queda en http://localhost:5173.

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Compilación de producción |
| `npm test` | Pruebas |
| `npm run typecheck` | Verificación de tipos |
| `npm run lint` | Linter |

También puede levantarse con Docker:

```bash
docker compose -f docker-compose.local.yml up
```

### Variables de entorno

| Variable | Para qué sirve |
|---|---|
| `VITE_API_BASE_URL` | Ruta base de la API. Por defecto `/api` |
| `VITE_BACKEND_ORIGIN` | Origen al que el servidor de desarrollo redirige `/api` |

Vite incrusta las variables `VITE_` en el bundle al compilar, así que **ninguna
de ellas puede contener un secreto**. Una URL base no lo es. El archivo `.env`
no se versiona.

### Imagen para staging

`Dockerfile` es la imagen de desarrollo. `Dockerfile.nginx` compila la aplicación
con `VITE_API_BASE_URL=/api` y la sirve con nginx, con vuelta a `index.html` para
que funcionen los enlaces directos:

```bash
docker build -f Dockerfile.nginx -t crm_easyoffice_frontend .
```

La usa `docker-compose.staging.yml` del backend; la guía completa está en
`docs/staging.md` de ese repositorio. Cada merge a `main` que pasa la CI despliega
a staging (`.github/workflows/deploy-staging.yml`).

---

## Integrantes y roles

| Integrante | Rol principal |
|---|---|
| Fernando Esteban Cartagena Acuña | Coordinación del proyecto, ingeniería de requisitos, arquitectura e integraciones |
| Nicolás Eduardo Zapata Trujillo | Base de datos y desarrollo backend |
| Marcos José Álvarez Muñoz | Desarrollo frontend y UX/UI |

Los roles indican responsabilidades principales, no funciones exclusivas.

---

## Metodología de trabajo

Enfoque ágil basado en **Scrum**, adaptado a un equipo de tres integrantes y a
un semestre académico, con Product Backlog, historias de usuario, Sprint
Backlog, tablero Kanban, desarrollo iterativo, pruebas, revisiones y
retrospectivas.

Convenciones del repositorio:

- Una rama por historia de usuario: `feature/HU-24-formulario-domicilio-tributario`
- Cada commit referencia su issue: `refs #42`
- Nada llega a `main` sin un Pull Request revisado por otro integrante

Cadena de trazabilidad sobre la que se evalúa el proyecto:
`requerimiento → historia de usuario → issue → commit/PR → prueba → evidencia`

**Definition of Done:** criterios de aceptación cumplidos · PR revisado por otro
integrante · pruebas de la lógica nueva pasando · documentación actualizada ·
levanta desde cero con los comandos documentados · sin datos personales reales
ni secretos.

---

## Arquitectura de la solución

Single Page Application que consume la API REST del backend. No hay renderizado
en servidor: el backend expone la API y el panel de administración, y esta
aplicación entrega toda la interfaz.

```
src/
├── api/          cliente fetch, manejo de CSRF, configuración
├── types/        tipos de dominio, nombrados en español
├── lib/          validadores (RUT, rol de avalúo) y formateadores
├── components/   componentes compartidos entre audiencias
├── layouts/      PortalLayout, BackofficeLayout
├── routes/       árbol de rutas
└── features/
    ├── portal/      catálogo, domicilio tributario, documento, pago, estado, mis trámites
    └── backoffice/  panel operativo, clientes, trámites, alertas, ventas, auditoría
```

La división es por audiencia primero y por funcionalidad después: portal y
backoffice comparten el cliente de API y los tipos de dominio, pero casi ninguna
pantalla.

**Autenticación.** Basada en sesión, con cookies `httpOnly`, no con JWT en
`localStorage`. Es una decisión de seguridad deliberada: un token en el
almacenamiento del navegador es legible por cualquier script de la página, y
esta aplicación maneja datos personales de clientes reales. Las peticiones se
envían con `credentials: "include"` y los métodos no seguros llevan el token
CSRF en la cabecera `X-CSRFToken`, siguiendo la convención de Django. El estado
de la aplicación no usa `localStorage` ni `sessionStorage`.

**Ingreso del personal y permisos.** El personal ingresa en
`/backoffice/ingresar`. La sesión se obtiene de `GET /api/auth/me/` y vive
solo en la caché de TanStack Query; al cerrar sesión la caché se vacía.
`RequireAuth` redirige a la pantalla de ingreso a quien no tiene sesión, y
`RequirePermission` decide según los `permisos` que devuelve `me`, no según el
nombre del rol, de modo que un rol nuevo creado en el backend funciona sin
cambiar el frontend.

**Cuentas de cliente (HU-03).** Los clientes crean su cuenta en `/registro` e
ingresan en `/ingresar`, con las mismas rutas de sesión que el personal. `me`
indica `tipo` (`cliente` o `staff`): `RequireCliente` protege las pantallas del
portal que requieren cuenta (el pago, el resultado del pago y "Mis compras") y
`RequireAuth` deja el backoffice solo al personal. El encabezado del portal
muestra al cliente de la sesión, o los enlaces para ingresar y crear cuenta.

**Pago en línea (HU-39, HU-57).** El cliente elige el medio de pago entre los que
habilita el backend (`GET /api/portal/medios-pago/`): hoy Klap y Flow. Easy
Office aún no define el proveedor; ambos son una suposición marcada en el
código.
1. "Confirma y paga" toma los precios de `GET /api/portal/servicios/`, rotulados
   como valores de ejemplo mientras no estén confirmados, y muestra el selector
   de medio de pago (`SelectorMedioPago`, navegable con las flechas): "Pagar con"
   y el logo oficial de cada proveedor (`public/medios-pago/`), con una línea
   que indica qué se puede usar.
2. Al pagar, registra la venta, pide el pago con el medio elegido y consulta la
   orden cada segundo (hasta 20 s) hasta que el backend la crea en el proveedor.
3. Según `checkout` de la orden: con Klap carga `checkout_script_url` y abre su
   modal (`KLAP_FLEX.init`); con Flow redirige el navegador a `redirect_url`, la
   página de pago de Flow. Los datos de la tarjeta nunca pasan por la aplicación.
4. Cada desenlace tiene su página: `/pagos/{orden}/aprobado`, `rechazado`,
   `cancelado`, `expirado`, `reembolsado` y `error`. El proveedor devuelve al
   cliente a `/resultado` (o a `/cancelado`), que espera el estado que verifica
   el backend y redirige a la página que corresponde. Salvo en un pago aprobado
   o devuelto, la página ofrece reintentar con el mismo medio o elegir otro.

"Mis compras" lista las ventas del cliente; "Pagar" en una venta pendiente
lleva a `/mis-compras/{venta}/pagar`, con el resumen y el selector. En el
backoffice, "Ventas" lista y detalla las ventas con sus intentos de pago
(`ventas.view_venta`). Para probar el pago de punta a punta en local, sigue las
guías "Pago con Klap en local" y "Pago con Flow en local" del README del backend.

En desarrollo el servidor de Vite redirige `/api` hacia Django, de modo que el
navegador ve un solo origen y la cookie de sesión es de primera parte. En
producción se recomienda el mismo arreglo detrás de un único proxy inverso.

**Identidad visual (HU-59, RNF-12).** La aplicación usa los colores de
easyoffice.cl a través del tema de MUI (`src/theme.ts`), el único lugar con
colores, fuentes y radios: verde `#24D356` con texto oscuro en los botones
principales, un verde más oscuro (`#15803D`) para enlaces y foco, Albert Sans
en la interfaz y Lora solo en los títulos de página. Los estados se muestran
con color y etiqueta, y cada par de texto y fondo cumple un contraste de 4,5:1.
El encabezado muestra el logo que entregó Easy Office
(`public/marca/logo.svg`) y el ícono de la pestaña es su símbolo "eo"
(`public/favicon.svg`, con `public/favicon.png` como respaldo). Ambos SVG
contienen una imagen de mapa de bits; cuando exista una versión vectorial se
reemplazan. Mientras Easy Office no confirme su paleta oficial (TA-06), los
colores son una suposición.

**Vocabulario de dominio.** Los tipos de dominio se nombran en español
(`tramite`, `tipoTramite`, `documento`, `plantilla`, `empresa`,
`representanteLegal`, `oficina`, `firmante`, `rolDeAvaluo`) porque el dominio es
legal y administrativo chileno. Componentes, hooks, utilidades y pruebas en
inglés. Los textos de interfaz están en español de Chile.

**Validación.** El RUT y el rol de avalúo se validan en el cliente para dar
retroalimentación inmediata; el backend vuelve a validarlos y su respuesta es la
autoritativa. La validación en el cliente comprueba la consistencia interna del
identificador: no lo verifica contra ningún registro público, y no existe tal
integración.

---

## Panel operativo

`/backoffice` muestra los indicadores de RF-14 (HU-41): total de clientes,
clientes nuevos en el período, servicios activos, por vencer y vencidos, ventas
totales, ventas por servicio, ventas por ejecutivo, trámites pendientes y
documentos pendientes de firma, con filtro por período.

Requiere el permiso `core.view_dashboard`, que tienen el Administrador y el
Ejecutivo (RN-32; Easy Office lo confirmó en `ACTA-002`, D2-06).

**Datos.** La pantalla lee `GET /api/panel/indicadores/` a través de
`dashboardService` (`src/features/backoffice/PanelOperativo/dashboardService.ts`).
Todas las cifras son reales. Clientes nuevos y ventas cubren el período; los
servicios (contados por contrato), los trámites pendientes y los documentos por
firmar se leen a `fecha_referencia` (el fin del período, u hoy si es posterior),
y la tarjeta lo indica ("Al …"). Trámites pendientes muestra el desglose por
motivo (RF-47). Las ventas son solo las pagadas en línea: las que no tienen
ejecutivo aparecen como "En línea (sin ejecutivo)", y una nota aclara que los
contratos del backoffice sin pago en línea no se cuentan. `datos_de_ejemplo`
llega vacío y la pantalla ya no lo usa.

**Exportar a Excel.** El botón descarga el `.xlsx` que genera el backend para el
período elegido (`GET /api/panel/indicadores/exportar/`), con un resumen y las
ventas por servicio y por ejecutivo.

---

## Clientes

`/backoffice/clientes` cubre HU-06, HU-07, HU-47, HU-49 y HU-51:

- **Listado.** Busca por RUT (con o sin puntos), nombre, razón social o folio, y
  filtra por tipo. La búsqueda queda en la URL, así que volver atrás conserva
  los resultados.
- **Ficha** (`/backoffice/clientes/:id`). Muestra los datos del cliente y, para
  empresas, sus representantes legales. Con el permiso de auditoría, también su
  historial (ver "Registro de auditoría"). Servicios y documentos aparecerán
  cuando el sistema los registre.
- **Formulario** (`/nuevo` y `/:id/editar`). Registra a una persona natural o a
  una empresa y valida el RUT antes de enviar. Si el backend informa que el RUT
  ya es de un cliente (HU-52), el error aparece en el campo RUT. Al editar se
  puede desactivar al cliente, porque no se eliminan.

Leer requiere `clientes.view_cliente`, crear `clientes.add_cliente` y editar
`clientes.change_cliente`. Quien no ve el panel operativo, como hoy el
Ejecutivo, entra directo al listado de clientes. Para tener datos con qué
trabajar, el backend carga clientes ficticios con `seed_demo_clientes`.

## Registro de auditoría

`/backoffice/auditoria` (HU-31, RF-17, UC-13) muestra quién hizo qué, cuándo y
desde dónde. Es de solo lectura. Requiere `core.consultar_auditoria`, que hoy solo
tiene el Administrador: sin ese permiso no aparece en el menú, y una URL directa o
un `403` de la API muestran "Sin acceso". Si el `403` se debe a que la sesión
terminó, lleva a la pantalla de ingreso.

- **Tabla.** Fecha y hora de Chile (sea cual sea la zona del navegador, en formato
  de 24 horas), usuario, canal, acción, entidad, registro e IP. Sin usuario se lee
  "Sistema"; un ingreso fallido se lee "Sin identificar", porque no se sabe quién
  lo intentó.
- **Detalle.** Cada fila abre sus valores campo por campo: una modificación se lee
  "campo: antes → después", una creación muestra solo los valores nuevos y una
  eliminación solo los anteriores. Los nombres de campo son los de la API, porque
  no entrega etiquetas.
- **Filtros.** Entidad e ID de registro, acción, canal, fechas y usuario. Viven en
  la URL (`?accion=crear&pagina=2`), así que una vista filtrada se puede compartir
  y resiste una recarga. Los errores de la API aparecen junto a su filtro.
- **Listas que la API no entrega.** Las entidades salen de `Auditoria/entidades.ts`,
  una copia de `core/auditoria/registro.py` del backend que hay que mantener a
  mano; una entidad que falte sigue funcionando desde la URL. No hay lista de
  usuarios: "Ver solo este usuario", en el detalle de una fila, fija ese filtro.
- **Historial de un registro.** La ficha del cliente y el detalle del trámite
  muestran el historial de ese registro junto con los que le pertenecen. Solo con
  el permiso: sin él, la sección no aparece y no se consulta la API.

Depende del PR #62 del backend: sin esa rama, estas rutas de la API no existen.

## Alertas de vencimiento y contratos del cliente

`/backoffice/alertas` (HU-42, UC-09) muestra los contratos próximos a vencer, para
gestionar su pago o renovación. Requiere `contratos.view_alertavencimiento`, que
tienen el Administrador y el Ejecutivo. Qué alertas ve cada uno lo decide el backend:
el responsable del contrato; si no tiene, todo Ejecutivo; el Administrador, todas.

- **Menú.** La entrada "Alertas" muestra cuántas hay pendientes. Se actualiza al
  volver a la ventana y al gestionar una, nunca con un temporizador, para no mantener
  viva una sesión inactiva.
- **Tabla.** Cliente (con enlace a su ficha), folio, servicios, vencimiento, días
  restantes, umbral y responsable. Los días los calcula el backend con el calendario
  de Chile.
- **Filtros.** Pendientes o gestionadas, "Solo los contratos a mi cargo" y umbral.
  Viven en la URL (`?estado=gestionada&mias=true&umbral=30`); sin `estado` se ven las
  pendientes.
- **Gestión.** "Marcar como gestionada" admite una nota opcional, que queda en el
  registro de auditoría y no se puede borrar. Una alerta gestionada no vuelve a
  pendiente. Si otra persona ya la gestionó, la pantalla lo dice y actualiza el listado.

La ficha del cliente lista sus contratos en "Servicios y documentos", sobre el
registro de auditoría: folio, estado, servicios, inicio, vencimiento, días restantes y
responsable. Requiere `contratos.view_contrato`. Pasado el vencimiento guardado se lee
"Vencido", o "Término inicial cumplido" si el contrato se renueva automáticamente,
porque su plazo rodante no está modelado (RN-10, TA-17). El Administrador cambia ahí
el ejecutivo responsable.

Depende del PR del backend de estas historias: sin él, estas rutas de la API no existen.

## Trámite de bodega (PLT-02)

El contrato de bodega se vende por plan: anual (12 meses), semestral (6) y
trimestral (3), cada uno a $59.990 con la firma electrónica avanzada incluida.
Son valores de ejemplo hasta que Easy Office confirme sus precios.

- **Portal.** La tarjeta "Bodega" del catálogo lleva a
  `/tramites/bodega/nuevo`. El formulario usa las mismas secciones que el
  domicilio tributario; el cliente elige la sucursal, la bodega, el plan y la
  fecha de inicio. Luego revisa el borrador, lo confirma y paga, igual que en
  el domicilio. Solo empresas.

En el backoffice, un ejecutivo con el permiso `tramites.iniciar_tramite`
también puede iniciarlo para un cliente:

- **Inicio.** El listado de trámites muestra un botón "Nuevo trámite" por cada
  tipo que se inicia en el backoffice. Lleva a
  `/backoffice/tramites/nuevo/:tipo`, donde primero se elige la empresa.
- **Formulario.** Usa las mismas secciones que el domicilio tributario
  (empresa, representante legal, personería y contacto), precargadas con los
  registros del cliente. Se elige la sucursal y la bodega entre las que el
  backend ofrece completas, el plan y la fecha de inicio.
- **Si falta algo.** Si el trámite no se puede iniciar, la pantalla lista lo
  que falta, para completarlo en el panel de administración.
- **Detalle.** En el detalle del trámite, el ejecutivo ve el borrador real,
  registra que el cliente lo confirmó o edita los datos
  (`/backoffice/tramites/:id/editar`), y fija una nueva fecha de inicio si la
  elegida ya pasó. Luego sube el PDF firmado, igual que en el domicilio.

---

## API

Contrato definido por el backend y documentado también en su README.

| Método y ruta | Uso en el frontend |
|---|---|
| `GET /api/auth/csrf/` | Obtiene el token CSRF, que se guarda en memoria |
| `POST /api/auth/login/` | Pantalla de ingreso. `400` significa credenciales inválidas; `429`, demasiados intentos desde la misma dirección |
| `POST /api/auth/logout/` | Botón "Cerrar sesión" |
| `GET /api/auth/me/` | Sesión actual: `id`, `email`, `name`, `tipo`, `cliente`, `rol`, `permisos`. `403` = sin sesión |
| `POST /api/portal/registro/` | Pantalla "Crea tu cuenta". `201` deja la sesión iniciada; `400` trae errores por campo o un `detail` genérico |
| `GET /api/portal/servicios/` | Precios de "Confirma y paga" |
| `POST /api/portal/ventas/` | Registrar la venta del trámite |
| `GET /api/portal/ventas/` | "Mis compras" |
| `GET /api/portal/medios-pago/` | Medios de pago del selector |
| `GET /api/portal/ventas/{id}/` | Compra a pagar desde "Mis compras" |
| `POST /api/portal/ventas/{id}/pagar/` | Iniciar o retomar el pago con `{"proveedor"}`. `409` si ya no está pendiente |
| `GET /api/portal/ordenes/{id}/` | Esperar la orden de Klap y mostrar el resultado del pago |
| `GET /api/ventas/?buscar=&estado=&page=` | Listado de ventas del backoffice |
| `GET /api/ventas/{id}/` | Detalle de una venta con sus órdenes y pagos |
| `GET /api/panel/indicadores/?desde=AAAA-MM-DD&hasta=AAAA-MM-DD` | Panel operativo |
| `GET /api/panel/indicadores/exportar/?desde=AAAA-MM-DD&hasta=AAAA-MM-DD` | Botón "Exportar a Excel" |
| `GET /api/clientes/?buscar=&tipo=&page=` | Listado de clientes |
| `POST /api/clientes/` | Registrar cliente |
| `GET /api/clientes/{id}/` | Ficha del cliente |
| `PATCH /api/clientes/{id}/` | Editar cliente |
| `GET /api/tramites/tipos/?canal=backoffice` | Botones "Nuevo trámite" |
| `GET /api/tramites/formulario/?tipo=&cliente=` | Formulario del trámite iniciado por un ejecutivo |
| `POST /api/tramites/` | Iniciar el trámite |
| `PUT /api/tramites/{id}/` | Editar la solicitud antes de la firma |
| `POST /api/tramites/{id}/confirmar/` | El cliente confirmó el borrador |
| `POST /api/tramites/{id}/fecha-inicio/` | Nueva fecha de inicio |
| `GET /api/portal/tramites/formulario/?tipo=bodega` | Formulario de la bodega en el portal |
| `POST /api/portal/tramites/` | Solicitar la bodega con el plan elegido |
| `PUT /api/portal/tramites/{id}/` | Editar la solicitud antes del pago |
| `GET /api/auditoria/?entidad=&registro_id=&usuario=&accion=&origen=&desde=&hasta=&page=` | Pantalla "Registro de auditoría". `403` sin el permiso; `400` con errores por filtro |
| `GET /api/auditoria/historial/?entidad=&registro_id=&page=` | Historial en la ficha del cliente y el detalle del trámite |
| `GET /api/contratos/?cliente=&page=` | Contratos en la ficha del cliente |
| `GET /api/contratos/ejecutivos/` | Lista para cambiar el responsable. Solo el Administrador |
| `POST /api/contratos/{id}/responsable/` | Cambiar el responsable con `{"ejecutivo"}`. `409` si el contrato ya no lo admite |
| `GET /api/alertas-vencimiento/?estado=&mias=&umbral=&page=` | Pantalla "Alertas de vencimiento". `400` con errores por filtro |
| `GET /api/alertas-vencimiento/resumen/` | Indicador del menú y opciones del filtro de umbral |
| `POST /api/alertas-vencimiento/{id}/gestionar/` | "Marcar como gestionada" con `{"nota"}`. `409` si ya lo estaba |

Las respuestas están tipadas en `src/types/panel.ts`, `src/types/cliente.ts`,
`src/types/ventas.ts`, `src/types/auditoria.ts` y `src/types/contratos.ts` con las
mismas claves que documenta el backend.

---

## Estado actual

Sprint 2 (6 – 17 de octubre de 2026). Ya están:

- el portal de clientes según el prototipo;
- el ingreso del personal con rutas protegidas;
- el registro y el ingreso de clientes al portal (HU-03);
- el pago con Klap Checkout Flex en su ambiente de pruebas, "Mis compras" y las
  ventas en el backoffice (HU-39, HU-57);
- el panel operativo conectado al backend y exportable a Excel;
- la gestión de clientes: listado con búsqueda, ficha, registro y edición;
- el contrato de bodega (PLT-02), iniciado por un ejecutivo desde el
  backoffice;
- las alertas de vencimiento y los contratos en la ficha del cliente (HU-42, HU-48);
- en la rama `feature/HU-31-auditoria`, sin fusionar: la consulta del registro de
  auditoría (HU-31), que espera el PR #62 del backend.

Los estados de los trámites, los roles más allá de Administrador y Ejecutivo,
la confirmación del proveedor de pago y de los precios, y el momento exacto de
la firma siguen sin definirse, y no
se inventan: las suposiciones se marcan en el código como
`// ASSUMPTION: pending validation with Easy Office`.

---

## Protección de datos

El repositorio es público. Ningún dato personal real entra en fixtures,
respuestas simuladas, capturas de pantalla ni pruebas; se usan datos sintéticos.
La Ley 21.719 sobre protección de datos personales entra en vigencia el 1 de
diciembre de 2026.
