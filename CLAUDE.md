# CLAUDE.md — CRM Easy Office · Frontend

Context file for Claude Code. Read this before touching anything.

---

## What this project is

The React frontend for **CRM Easy Office**, a platform built for a Chilean
company that provides business formalisation services — tax domicile contracts,
sworn statements, lease agreements — to entrepreneurs and small companies.

Today the company runs this by hand: clients send their details over WhatsApp, an
executive retypes them into a template, generates the document, sends a draft
back, waits for confirmation, and then signs in batches. Three to four hours per
service, most of it waiting.

This frontend serves two distinct audiences:

- **Client portal** — self-service. The user is an entrepreneur who does not know
  the procedure. If the form does not guide them, the process falls back into an
  executive's hands and the whole project fails at its purpose.
- **Backoffice** — Easy Office staff. Confirmed roles: Administrador and
  Ejecutivo. "Supervisor" appears in some user stories but is not confirmed.

**Academic context.** Capstone project (Duoc UC, Ingeniería en Informática,
PTY4614), three students, 18 weeks. The repository is public and audited.

---

## Stack

- React
- REST API consumed from a **separate backend repository** (Django + DRF)
- Docker for parity with the rest of the stack

The backend base URL comes from an environment variable. Never hardcode it.

`Dockerfile` is the development image. `Dockerfile.nginx` builds `dist/` and
serves it with nginx and an SPA fallback; the backend's
`docker-compose.staging.yml` uses it. `.github/workflows/ci.yml` runs on every
PR, and `deploy-staging.yml` deploys to staging after CI passes on `main`.

---

## Authentication

Session-based with **httpOnly cookies**, not JWT in `localStorage`. This is a
deliberate security decision: tokens in browser storage are readable by any
script on the page, and this application handles personal data of real clients.

Requests are sent with credentials included. CSRF token handling follows Django's
convention.

- Staff log in at `/backoffice/ingresar`. Endpoints: `/api/auth/csrf/`,
  `login/`, `logout/`, `me/` (contract in the README). Login answers `429` past
  the attempt limit per address; `FormularioIngreso` says so, for both audiences.
- The session user lives only in the TanStack Query cache (`useSesion`).
  Logout clears the whole cache.
- `RequireAuth` guards the backoffice. `RequirePermission` checks a permission
  string from `me.permisos`, never the role name, so roles stay data.
- Clients register at `/registro` (`POST /api/portal/registro/`) and log in at
  `/ingresar` (HU-03). `me.tipo` is `cliente` or `staff`. `RequireAuth`
  defaults to staff; `RequireCliente` guards portal screens that need an
  account (the domicile request, its draft, payment and status, "Mis
  trámites", "Mis compras"). Both login screens share
  `FormularioIngreso`.
- Staff and clients share one session in the SPA (the Django admin has its own
  cookie). On a screen for the other type, `RequireAuth` offers "Ingresar como
  cliente/personal": it logs out and goes to that login with `?siguiente=`. The
  login screens and `/registro` redirect only a session of their own type; for
  the other type they show `AvisoOtraSesion` and signing in replaces it.

---

## Screens

The prototype (static HTML, in the team's documentation folder under
`docs/06_ux_mockups/`; not yet published to the evidence repository) defines
eight screens. They are a **proposal**, not final requirements. Where a screen
and a requirement disagree, the requirement (MRQ-001) wins.

**Client portal**

1. Service catalogue
2. Tax domicile form, with validation before advancing
3. Document preview (draft)
4. Confirmation and payment
5. Case status and signers, with a timeline
6. My cases

**Backoffice**

7. Operational dashboard
8. Case detail with audit trail

The backoffice header (`layouts/BackofficeLayout`) shows the brand, the
links and the user in one row from `lg` (1200px) up. Below it they do not
fit, so a menu button (with a dot and an accessible count when alerts are
pending) opens a side drawer with the same links (`NavLinks
orientacion="vertical"`), the user and "Cerrar sesión"; choosing a link
closes it. It switches with `useMediaQuery`, not CSS, so jsdom tests (no
media queries) see the wide layout unless they mock `matchMedia`.

**Operational dashboard (7)** shows exactly the RF-14 indicators, not the
mockup's: the mockup's "average case time" would imply a measured time
reduction.
- It reads `GET /api/panel/indicadores/` through `dashboardService`.
- Every figure is real. Clients and sales cover the period; services
  (counted per contract), pending cases and documents to sign are read at
  `fecha_referencia`, and their cards say "Al …". "Trámites pendientes" lists
  `tramites_pendientes_por_motivo` (RF-47). Sales are paid online only:
  "En línea (sin ejecutivo)" groups those without an executive, and a note
  says backoffice contracts without an online payment are not counted.
  `datos_de_ejemplo` is always empty (deprecated) and not read.
- "Exportar a Excel" downloads the `.xlsx` the backend builds.
- Requires `core.view_dashboard`, held by Administrador and Ejecutivo
  (ACTA-002, D2-06).
- **Charts** (Chart.js, `PanelOperativo/GraficosPanel.tsx`) under the
  indicator tiles: "Ventas por día" (area line of `ventas.por_dia`, every
  day of the period), "Estado de los contratos" (one segmented bar: al día =
  `activos − por_vencer`, por vencer, vencidos), "Trámites pendientes por
  motivo", "Ventas por servicio" and "Ventas por ejecutivo" (ranked bars,
  value printed past each bar). Nothing is computed beyond that split and
  sums for the card subtitles.
  - `components/Grafico` wraps Chart.js: a canvas hidden from screen readers
    plus a visually hidden table with the same figures (what tests read);
    the chart is destroyed on unmount; only the controllers used are
    registered. Configurations are memoised: a new one redraws.
  - Colours come from `palette.graficos` in `theme.ts` (one hue for
    magnitudes; a status trio for contracts, checked with the dataviz
    palette validator). Canvas cannot use `sx`, so charts read the theme
    object through `useTheme()`.
  - `chart.js` (4.x, no React wrapper) was added at the team's request for
    these charts. Tests mock its `Chart` class (jsdom has no canvas) and
    render with the app's `ThemeProvider`.

**Service catalogue (1)** (`features/portal/CatalogoServicios/`) reads
`GET /api/portal/servicios/` and shows the services with `visible_en_portal`
under a hero with the search box.
- The landing groups them in sections, in the order of
  `CatalogoServicios/secciones.ts` (service `codigo` → section, plus each
  card's icon): "Tu oficina" (domicilio tributario, bodega) and "Contratos
  y documentos" (acuerdo de accionistas, arriendo de vehículo, arriendo de
  estacionamiento). A visible service not listed there goes to "Otros
  servicios", in the backend's order. A section the search leaves empty is
  hidden.
- A card is "Disponible ahora" and links to its flow only when the service
  has `se_vende_en_portal` and a route in `CatalogoServicios/rutas.ts`
  (service `codigo` → route; the backend holds no frontend routes). Any
  other card is dimmed "Próximamente". A bookable service with no route
  warns in the console while developing.
- Every card shows "Precio" and `precio_total`, the price with VAT the
  client pays, computed by the backend (a net list price is shown with its
  VAT, never as "+ IVA"), or "Por confirmar" when there is none. The team
  dropped "referencial" from the cards; prices are still unconfirmed (see
  the `ASSUMPTION` in the card). An available card ends with an arrow.
  Needs the backend's `precio_total` (PR #109).
- On a desktop screen (from 1366×657) the whole landing fits without
  scrolling: a slim hero with the search beside the title, and every
  section in one row of equal-width cards (each section is as wide as its
  card count). Narrower screens stack them.
  A net price (`precio_incluye_iva` false: the documents' list prices)
  adds "+ IVA".
- The search box filters the cards client-side by name and description,
  ignoring case and accents.

**Clients** (`features/backoffice/Clientes/`, not in the prototype) is the
backoffice's client module: list with search, record, and create/edit form,
against `/api/clientes/`.
- Guards use `clientes.view_cliente`, `add_cliente` and `change_cliente`.
- Staff without the dashboard permission land on the client list.
- The record's "Servicios y documentos" section (`ContratosCliente`, HU-48) lists
  the client's contracts from `/api/contratos/?cliente=`, above the audit section.
  It needs `contratos.view_contrato`; without it, it renders nothing and asks
  nothing. The Administrador changes the responsible executive there
  (`DialogoResponsable`, `contratos.asignar_responsable_contrato`), only on a
  draft or a contract in force. An Ejecutivo holds `change_contrato`, so that
  permission is not what guards this.

**Expiry alerts** (`features/backoffice/Alertas/`, HU-42, UC-09), against
`/api/alertas-vencimiento/`:
- `/backoffice/alertas`, menu entry and route guarded by
  `contratos.view_alertavencimiento`. Handling needs
  `contratos.gestionar_alertavencimiento`. Which alerts someone sees is the
  backend's rule; never filter by role here.
- The URL holds `estado` (absent means pending), `mias`, `umbral` and `pagina`.
  The threshold options come from `…/resumen/`, because thresholds are edited in
  the admin.
- The menu badge reads `…/resumen/` through `useResumenAlertas`. It refreshes on
  window focus and after handling, **never on a timer**: polling would keep an
  idle session alive past its inactivity timeout.
- Days left always come from the backend. `Alertas/dias.ts` words them: past the
  stored expiry a contract reads "Vencido", or "Término inicial cumplido" if it
  renews automatically, because its rolling term is not modelled.
- A `409` on handling means someone else did it: the screen says so and refreshes.
  The dialog warns that the note stays in the audit log, which cannot be purged.
- There is no "Renovar" button: RN-10 is still a proposal.

**Payment** (`features/portal/Pago/`, HU-39): the client picks a provider
from `GET /api/portal/medios-pago/` (today Klap and Flow, both an assumption
until Easy Office picks one).
- `pagar(venta, proveedor)` asks the backend to pay a sale, polls the order
  until it has the provider's id, then opens the checkout by `orden.checkout`:
  `modal` loads `checkout_script_url` and runs `window.KLAP_FLEX.init`;
  `redireccion` sends the browser to `orden.redirect_url` (Flow).
- `SelectorMedioPago` is shared by "Confirma y paga" and
  `/mis-compras/:ventaId/pagar` (`PagarVenta`). Each option reads "Pagar con"
  plus the provider's official logo (`public/medios-pago/`, mapped in
  `Pago/logos.ts`); a provider without a logo shows its name.
- `/pagos/:ordenId/:resultado` has one page per outcome (`aprobado`,
  `rechazado`, `cancelado`, `expirado`, `reembolsado`, `error`). The provider
  returns to `resultado` or `cancelado`; the page waits for the backend's order state,
  never the modal's callback, and redirects to the page for that state.
- "Confirma y paga" pays the case's own sale (`tramite.venta`), whose lines
  the backend built from the chosen plan.
- Backoffice "Ventas" (`features/backoffice/Ventas/`) needs `ventas.view_venta`.

**Tax domicile (2–6)** (HU-24, against `/api/portal/tramites/`):
- **Form** (`FormularioDomicilio`, also `/tramites/:id/editar`): the PLT-01
  fields the client supplies (company, legal representative, personería,
  notice contact), pre-filled only from the client's own records via
  `…/domicilio/formulario/`, blank otherwise. The domicile is an Easy Office
  branch chosen from the cards the backend offers (its address and rol are
  never typed); the plan (anual / semestral) and a start date between today
  and 30 days ahead. Field errors from the backend are shown on their field.
- **Draft** (`PrevisualizacionDocumento`): polls while the document is
  generated, then shows the real PDF (fetched with the session and shown from
  an object URL), the contract summary and the signers. "Editar datos"
  regenerates a new version; confirming creates the sale and goes to
  payment. A passed start date asks for a new one.
- **Status** (`EstadoTramite`): the real state and reason (`features/tramites/estados.ts`),
  the timeline from the case's events, the signers, the signed PDF once
  completed, and the new start date form when the backend asks for it.
- **Mis trámites** lists the client's cases; the landing counts those in
  course for a logged-in client.

**Warehouse case (PLT-02), portal** (`features/portal/FormularioTramitePortal/`):
the bodega is sold online by plan (anual, semestral, trimestral; 59.990 with
the signature included, a placeholder until Easy Office confirms prices).
- `CatalogoServicios/rutas.ts` routes `bodega` to `/tramites/bodega/nuevo`
  (`/tramites/:tipo/nuevo`, `NuevaSolicitud`), so its card is bookable when
  the backend says `se_vende_en_portal`.
- `FormularioTramitePortal` is the generic portal form of a type sold by plan,
  built from `GET /api/portal/tramites/formulario/?tipo=`: the shared
  contracting-party sections, one property per role (`SelectorInmueble`), the
  plan (`SelectorPlan`, shared with the domicile) and the start date. It posts
  to `POST /api/portal/tramites/` and goes to the draft; the rest of the flow
  (draft, confirm, pay, status) is the domicile's.
- `/tramites/:id/editar` (`EditarSolicitud`) opens the domicile's own form
  or the generic one by the case's `tipo_codigo`.
- Draft and status screens list every contract line; the owner signs as
  "Propietario de la bodega" when the contract has a warehouse
  (`features/tramites/contrato.ts`).

**Warehouse case (PLT-02), backoffice** (`features/backoffice/NuevoTramite/`): an
executive starts it for a company client.
- Entry point: `/backoffice/tramites/nuevo/:tipo`, from the one "Nuevo
  trámite" button on the case list, whose menu lists the types
  `GET /api/tramites/tipos/` returns. Guard:
  `tramites.iniciar_tramite`.
- Steps: pick the company, then the form `GET /api/tramites/formulario/`
  describes:
  - the shared contracting-party sections;
  - one property per role (`sucursal`, `bodega`);
  - the plan, when the type is sold by plan (the bodega); otherwise each
    line's cycle, its agreed price when it has no list price, and the
    duration;
  - the start date.
- `/backoffice/tramites/:id/editar` reuses the same screen
  (`tramites.gestionar_tramite`).
- Missing data: staff see the backend's `problemas`.

**Documents implemented directly (PLT-03 …)**. The configurable engine is out
of the MVP (team decision, 05-11-2026): no configuration screens, no generic
form engine. A case type whose backend `formulario` names a template code
gets its own form, in `features/tramites/propios/` and registered in
`propios/formularios.ts`; any other type keeps the generic forms above.
- **Both channels.** The three documents are sold online: the catalogue
  routes them (`CatalogoServicios/rutas.ts`) to `/tramites/:tipo/nuevo`,
  where `FormularioTramitePortal` draws the type's own form with `portal`.
  The backoffice's `NuevoTramite` draws the same form. `useGuardarPropio`
  creates or edits through the portal or the backoffice API and goes to the
  draft (`/tramites/:id/documento`) or the case detail. In the portal,
  `BloquePersona` never looks people up (`buscar={false}`): the lookup
  endpoint is staff-only. The draft page shows the case's `resumen` and
  the parties as signers when there is no contract; confirm, pay and status
  are the domicile's screens.
- **Vehicle lease (PLT-03)**, `propios/vehiculo/`: section A without the
  notice contact (`SeccionesContratante sinContacto`), the owner in a
  `BloquePersona`, the vehicle (plate and VIN validated) and the lease terms.
  The client picker follows the type's `tipos_cliente`.
- **Shareholders' agreement (PLT-05)**, `propios/accionistas/`: the
  company from the client's record, repeatable shareholders
  (`useFieldArray`, each a `BloquePersona civil` plus shares and capital),
  the articles the agreement changes, the agent, city and date. Articles are
  added one of each kind, numbered by position, and moved with "Subir" and
  "Bajar": they print in that order. `schema.ts` lists the kinds
  (`ARTICULOS`); a new one is an entry there and its fields in the form.
  Each article keeps every kind's fields as text and sends only its own.
- **Parking-space lease (PLT-04)**, `propios/estacionamiento/`: for
  **person** clients (the picker lists people, from the type's
  `tipos_cliente`). The lessor and the lessee are `BloquePersona civil`
  blocks; the lessee is the client, pre-filled from their record, and must
  keep the client's RUT. Then the apartment and its registration, the space,
  the rent, the lessor's bank account and the terms. The account number is
  reserved: the case screens show only `****` and its last four digits (the
  backend's `resumen`); only the backoffice edit form receives it. The
  client's copy comes blank, so editing in the portal asks for it again.
- `features/tramites/errores.ts` keeps the position of a backend error
  inside a list (`accionistas.1.rut`), so it lands on its row.
- `features/tramites/formulario/BloquePersona` is a party who is a natural
  person. Leaving the RUT looks them up (`GET /api/tramites/personas/?rut=`)
  and fills the block, or says a new person will be created; it can copy
  another block (the owner is often the legal representative). It is a named
  `group`, because its labels repeat other blocks'.
- These cases have no contract: `DetalleTramite` and the portal's
  `EstadoTramite` show `resumen`, label/value lines the backend builds, so
  they need no per-document code. Signer roles `arrendador`, `arrendatario`
  and `accionista` are worded in `features/tramites/firmantes.ts`.
- Confirming the draft (the client in the portal, or the executive)
  creates the sale; the client pays it in the portal ("Ir al pago", the
  existing checkout). If a backoffice case's client has no portal account
  (`cliente.tiene_cuenta_portal`), `DetalleTramite` says they must create it;
  there is no manual "paid".
- **Net, VAT and total** come from the API and are shown by
  `components/DesgloseVenta` wherever a sale's total is (case detail, sale
  detail, "Confirma y paga", "Pagar", "Mis compras"). Nothing is computed in
  the frontend. Prices stay referential.

The pieces the request forms share live in `features/tramites/`:
`formulario/SeccionesContratante` (through `FormProvider`), `CampoTexto`,
`Grilla`, `Opcion`, `formulario/selectores.tsx` (`SelectorPlan`,
`SelectorInmueble`), `formulario/roles.ts`, `formulario/schema.ts`
(`camposContratante`, `aContratante`), `VisorPdf` and `FormularioNuevaFecha`.

**Trámites** (`features/backoffice/Tramites/`, `DetalleTramite`): list with
search and filters by state and pending reason, and the case detail: client,
contract, sale, pending reason with the internal detail, document versions
with PDF/Word downloads and their SHA-256, the upload of the signed PDF
(assisted signature), retrying a document after completing missing data, and
the history. It lists every contract line. For a case started in the
backoffice (`canal`), the executive:
- previews the draft (`VisorPdf`);
- records the client's confirmation, or edits the data;
- sets a new start date when the chosen one passed. Guards: `tramites.view_tramite`, `documentos.view_documento`,
`documentos.subir_documento_firmado`, `tramites.gestionar_tramite`,
`documentos.gestionar_firma`.

**Signature level** (IN-01). Each document carries `firma`, read from the
case type's configuration:
- `nivel: "asistida"`: the executive uploads the signed PDF, as before.
- `nivel: "avanzada"`: the backend sends the document to the
  advanced-signature provider. The upload is hidden. `DetalleTramite` shows:
  - each signer in order, with state (Pendiente / Firmado / Rechazó, from
    `features/tramites/firmantes.ts`), date and decline reason;
  - the provider's request id and state;
  - "Reenviar enlace", "Cancelar firma" and "Reintentar envío"
    (`documentos.gestionar_firma`).

  The screen polls every 10 s while a request is in progress, and reads the
  case again once the document is signed.
- `firma.ambiente_pruebas` says the provider is the backend's test PSC. The
  screens show no warning for it (the team decided it is noise in
  development); the flag stays in the API.
- The portal status shows each signer's name, role ("Easy Office" for
  `representante_emisor`) and state, nothing else.

**Audit log** (`features/backoffice/Auditoria/`, HU-31, RF-17, UC-13), against
`/api/auditoria/` from backend PR #62. Do not merge before that PR. Read-only.
- `/backoffice/auditoria`, menu entry and route guarded by
  `core.consultar_auditoria` (`PERMISOS.consultarAuditoria`), held only by the
  Administrador. A `403` shows `SinAcceso` (shared with `RequirePermission`) and
  reads the session again, so an ended session goes to login instead.
- The URL holds the filters (`entidad`, `registro_id`, `usuario`, `accion`,
  `origen`, `desde`, `hasta`, and `pagina`, sent as `page`). They stay text and
  the API validates them; its errors show on their field.
- Times use `formatearFechaHoraChile`, fixed to `America/Santiago` on a 24-hour
  clock, never `formatearFechaHora`, which follows the browser. Timestamps inside
  the values get the same treatment (`cambios.ts`).
- A null `usuario_nombre` reads "Sistema", except `inicio_sesion_fallido`, which
  reads "Sin identificar": who tried is unknown, and the system did not act.
- `cambios.ts` builds a row's detail. A role or permission change is a
  `modificar` with one side null, so a missing side reads "—", not "(vacío)".
- The API gives no list of entities or users. `entidades.ts` is a manual copy of
  `AUDITADAS` in the backend's `core/auditoria/registro.py`: add an entity there,
  add it here. One missing still works from the URL. There is no user list: "Ver
  solo este usuario" in a row's detail sets that filter.
- `HistorialRegistro` shows `/api/auditoria/historial/` in `FichaCliente` and
  `DetalleTramite`. Without the permission it renders nothing and asks nothing.
  HU-31 has no written acceptance criteria; these come from the story, RF-17,
  UC-13, RN-31, RN-35 and EVI-T11.

There is no case type configuration screen: the configurable engine is out
of the MVP (team decision, 05-11-2026), so the "Tipos de trámite" menu entry
and its placeholder page were removed. Case types are configured in the
backend's Django admin.

---

## Two details from the prototype that carry meaning

- In the catalogue, each service shows whether it **requires payment** and
  whether it **requires signature**. Those are attributes of the case type's
  configuration, not hardcoded per service. The UI reflects configuration.
- Services are marked as *outside the MVP* or *requires human handling*. The
  prototype declares its own scope; keep that.

---

## Domain vocabulary

The backend uses Spanish domain names and so should the frontend's domain types,
because the domain is Chilean legal and administrative:

`tramite`, `tipoTramite`, `documento`, `plantilla`, `empresa`,
`representanteLegal`, `oficina`, `firmante`, `rolDeAvaluo`.

Component names, hooks, utilities and tests in English. Comments in English.
Commit messages in English.

**UI copy is in Chilean Spanish.** Written for someone who does not know the
procedure: plain wording, no legal jargon unless the document itself requires it.

---

## Validation rules that matter

- **RUT**: validate format and check digit client-side for immediate feedback.
  The backend validates again. Do **not** claim the RUT is verified against any
  government registry — there is no such integration and it is not in scope.
- **Rol de avalúo** belongs to Easy Office's branch: the client never types it.
- The form must block document generation when required fields are missing or
  inconsistent. Preventing a bad document is the point; the current manual
  process produces errors precisely because nothing checks before generating.
- Show the legal representative as coming from the company's stored record, not
  as something "detected automatically".

---

## Visual identity (HU-59, RNF-12)

The brand comes from easyoffice.cl and lives only in the MUI theme
(`src/theme.ts`); its values are an assumption until TA-06 (official palette
and logo) closes.
- Components read the theme through `sx` paths (`"text.secondary"`,
  `"primary.soft"`, `"divider"`), never a hex or an imported constant.
  Every palette colour has `soft` (tinted background) and `strong`
  (text-safe shade); `text.hint` is for notes, `inputBorder` for outlines.
- The brand green `#24D356` is a background with dark text (`#1C1C1C`).
  Green text on white is always `primary.strong`.
- Albert Sans everywhere; Lora only on page titles (`h1`). Fonts load from
  Google Fonts in `index.html`.
- Status pills (`EstadoPill`) always carry their label; tones map to palette
  colours, each pair ≥ 4.5:1 (`src/__tests__/theme.test.tsx`).
- `components/Marca.tsx` shows the logo Easy Office provided
  (`public/marca/logo.svg`, alt "Easy Office") in both headers. The favicon is
  their `favicon.svg` with its viewBox cut to the "eo" symbol, plus
  `public/favicon.png` (64×64) as a fallback. Both SVGs wrap a bitmap: swap
  in true vector files when they exist (TA-06).

---

## Things not to do

- **No browser storage for application state.** No `localStorage`, no
  `sessionStorage` for session or business data. Component state and server state
  only.
- Don't invent integrations in the UI (government registries, external lookups).
  If the backend does not expose it, it does not exist.
- Don't display prices as final. Pricing has not been confirmed by the company;
  anything shown is an example value.
- Don't add a UI component library without asking. Every dependency has to be
  justifiable in an oral defence.
- Don't build screens that are outside the MVP scope listed below.
- Don't promise a measured time reduction in any copy. The
  three-to-four-hours-to-minutes figure is the client's expectation, to be
  measured, not a result achieved.

---

## MVP scope

**In scope**

Client portal for the priority flow (tax domicile) end to end · backoffice for
users, roles, clients, companies, cases, states and audit. (A case type
configuration screen was in scope until the engine left the MVP on
05-11-2026.)

**Out of scope**

The full 25–40 document catalogue · company incorporation (confirmed by the
counterpart as requiring human handling) · notary integration · replacing the
company's existing website · mobile app.

The platform will be **linked from** the company's existing site, not embedded in
it and not replacing it.

---

## Working conventions

- Branch per user story: `feature/HU-24-formulario-domicilio-tributario`
- Every commit references its GitHub issue: `refs #42`
- Nothing reaches `main` without a Pull Request reviewed by another team member
- When a task changes code, models, migrations, the API, settings, dependencies
  or tests, finish it with the `exportar-cambios` skill (`.claude/skills/`) and
  show its prompt, so the documentation chat can be updated
- Traceability chain the project is graded on:
  `requirement → user story → issue → commit/PR → test → evidence`

**Definition of Done**

- [ ] Acceptance criteria met
- [ ] PR reviewed by another member
- [ ] Tests for new logic passing
- [ ] Documentation updated
- [ ] Runs from scratch with the documented commands
- [ ] No real personal data, no secrets committed

---

## Data privacy — non-negotiable

The repository is **public**. No real personal data in fixtures, mock responses,
screenshots or tests. Use synthetic Chilean-looking data. Chile's Ley 21.719 on
personal data protection comes into force on 1 December 2026, and the counterpart
raised data protection as one of the reasons for this project.

---

## Current status (Sprint 2 · 6 – 17 Oct 2026)

Built so far:
- the client portal screens from the prototype;
- staff login with guarded routes;
- client registration and login (HU-03);
- payment with Klap Checkout Flex (sandbox), "Mis compras", and sales in the
  backoffice (HU-39, HU-57);
- the operational dashboard with real figures (HU-41), with its Excel export;
- client management: list, search, record, create and edit;
- the tax domicile flow end to end on the real PLT-01 (HU-24): form, real
  draft, payment of the plan, status, and the backoffice case list and detail
  with the signed upload. No demo data remains in the portal;
- the advanced signature's signers and states in the backoffice and the
  portal (IN-01, HU-36, HU-37);
- on `feature/HU-31-auditoria`, unmerged: the audit log screen (HU-31), waiting
  for backend PR #62.

**Still unknown — do not invent answers:**

- The closed list of pending reasons (TA-13) and the signing order (RN-39);
  the advanced signature's order and signers are the backend's, an assumption
- Roles beyond Administrador and Ejecutivo
- Payment provider (Klap is implemented as an assumption), prices, and where
  payment sits in the flow
- Whether the signature step is client-initiated or automatic
- Whether the PDF (LibreOffice) must reproduce Word's layout exactly

If a task depends on one of these, say so rather than assuming. Mark assumptions
in code as `// ASSUMPTION: pending validation with Easy Office`.
