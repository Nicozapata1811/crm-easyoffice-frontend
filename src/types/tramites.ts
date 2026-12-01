/**
 * Cases and their documents as /api/portal/tramites/ and /api/tramites/
 * return them. States follow RN-42: iniciado → pendiente (with a reason) →
 * completado.
 */

import type { EstadoVenta, ItemVenta } from "./ventas";

export type EstadoTramite = "iniciado" | "pendiente" | "completado";

export type CodigoMotivo = "falta_informacion" | "revision_borrador" | "pago" | "firma";

/** What the portal asks the client to do next. */
export type AccionCliente = "revisar_borrador" | "pagar" | "nueva_fecha" | null;

export interface MotivoPendiente {
  codigo: CodigoMotivo;
  nombre: string;
  texto_cliente: string;
}

/** A plan in which the domicile is sold (GET …/domicilio/formulario/). */
export interface PlanDomicilio {
  codigo: string;
  nombre: string;
  duracion_meses: number;
  ciclo_pago: string;
  precio: string;
  precio_incluye_iva: boolean;
  precio_confirmado: boolean;
  firma_incluida: boolean;
  /** Charged on top when the plan does not include the signature. */
  precio_firma: string | null;
}

/** An Easy Office branch the domicile can be set at. Its address is fixed. */
export interface SucursalDomicilio {
  id: number;
  codigo: string;
  nombre: string;
  direccion: string;
  comuna: string;
  region: string;
}

export interface EmpresaContratante {
  rut: string;
  razon_social: string;
  giro: string;
}

export interface RepresentanteContratante {
  rut: string;
  nombres: string;
  apellido_paterno: string;
  apellido_materno: string;
  domicilio: string;
  comuna: string;
  region: string;
}

/** What the client's own records hold; blanks where they hold nothing. */
export interface DatosContratante {
  empresa: EmpresaContratante;
  representante: RepresentanteContratante;
  personeria: { fecha_instrumento: string | null; sitio_o_notaria: string };
  contacto: { email_aviso: string; movil_aviso: string };
}

export interface FormularioDomicilio {
  disponible: boolean;
  motivo_no_disponible: string;
  fecha_min: string;
  fecha_max: string;
  planes: PlanDomicilio[];
  sucursales: SucursalDomicilio[];
  datos: DatosContratante | null;
}

/** The contracting party of a service contract (section A of PLT-01 and PLT-02). */
export interface SolicitudContratante {
  empresa: EmpresaContratante;
  representante: RepresentanteContratante;
  personeria: { fecha_instrumento: string; sitio_o_notaria: string };
  email_aviso: string;
  movil_aviso: string;
}

/** The domicile request as the portal sends it. */
export interface SolicitudDomicilio extends SolicitudContratante {
  plan: string;
  sucursal: number;
  fecha_inicio: string;
}

/** A case type an executive can start (GET /api/tramites/tipos/). */
export interface TipoTramiteIniciable {
  codigo: string;
  nombre: string;
  tipos_cliente: ("empresa" | "persona")[];
  /** The template code of the type's own form (PLT-03 …), or null: the generic one. */
  formulario: string | null;
}

/** A person on record, to fill a party block (GET /api/tramites/personas/). */
export interface PersonaRegistrada {
  rut: string;
  nombres: string;
  apellido_paterno: string;
  apellido_materno: string;
  nacionalidad: string;
  estado_civil: string;
  profesion: string;
  domicilio: string;
  comuna: string;
  region: string;
  email: string;
}

/** What confirming the draft of a list-price type charges. */
export interface PrecioTramite {
  servicio: string;
  precio_confirmado: boolean;
  neto: string;
  iva: string;
  total: string;
}

/** A party who is a natural person, as a form posts it. */
export interface PersonaSolicitud {
  rut: string;
  nombres: string;
  apellido_paterno: string;
  apellido_materno: string;
  domicilio: string;
  comuna: string;
  email: string;
}

/** The vehicle lease (PLT-03) as its form posts it and a saved case returns it. */
export interface SolicitudVehiculo {
  empresa: EmpresaContratante;
  representante: RepresentanteContratante & { email: string };
  personeria: { fecha_instrumento: string; sitio_o_notaria: string };
  arrendador: PersonaSolicitud;
  domicilio_empresa: string;
  comuna: string;
  fecha: string;
  vehiculo: { marca: string; modelo: string; anio: number; patente: string; color: string; vin: string };
  plazo_meses: number;
  fecha_inicio: string;
  renta: number;
  dia_pago: number;
  medio_pago: "transferencia" | "otro";
  medio_pago_otro: string;
}

/** A party introduced with their civil data (a shareholder, a lessor). */
export interface PersonaCivilSolicitud extends PersonaSolicitud {
  nacionalidad: string;
  estado_civil: string;
  profesion: string;
  region: string;
}

/** An article of a shareholders' agreement: its kind and that kind's fields. */
export type ArticuloAcuerdo =
  | { tipo: "representante"; saliente: string; entrante_nombre: string; entrante_rut: string }
  | { tipo: "razon_social"; nueva: string }
  | { tipo: "nombre_fantasia"; actual: string; nuevo: string };

/** The shareholders' agreement (PLT-05) as its form posts it and a saved case returns it. */
export interface SolicitudAcuerdo {
  ciudad: string;
  fecha: string;
  accionistas: (PersonaCivilSolicitud & { acciones: number; capital: number })[];
  /** In the order they print, numbered from 1. */
  articulos: ArticuloAcuerdo[];
  mandatario: { nombre: string; rut: string };
}

/** The parking-space lease (PLT-04) as its form posts it and a saved case returns it. */
export interface SolicitudEstacionamiento {
  fecha: string;
  arrendador: PersonaCivilSolicitud;
  /** The client: their own person. */
  arrendatario: PersonaCivilSolicitud;
  inmueble: {
    numero_depto: string;
    direccion: string;
    comuna: string;
    region: string;
    fojas: string;
    numero: string;
    conservador: string;
    registro: string;
    anio: number;
  };
  estacionamiento: { numero: string; piso: string };
  renta: number;
  /** The number is reserved: only the backoffice edit payload carries it. */
  cuenta: { tipo: "corriente" | "vista" | "ahorro" | "rut"; banco: string; numero: string; correo_aviso: string };
  plazo_meses: number;
  fecha_inicio: string;
  renovacion_meses: number;
}

/** The request of a type with its own form, one shape per template. */
export type SolicitudPropia = SolicitudVehiculo | SolicitudAcuerdo | SolicitudEstacionamiento;

/** A property a request can name: a branch office or a warehouse. */
export interface InmuebleFormulario {
  id: number;
  tipo: "oficina" | "bodega";
  codigo: string | null;
  nombre: string;
  direccion: string;
  comuna: string;
  region: string;
}

/** A service the case type's contract holds, as the catalogue lists it. */
export interface LineaFormulario {
  servicio: string;
  nombre: string;
  /** Null when the service has no list price: the agreed one is typed. */
  precio_base: string | null;
  precio_confirmado: boolean;
  ciclo_pago_default: string | null;
  /** The property role the line is located at: "sucursal", "bodega". */
  inmueble: string;
}

/** What the backoffice request form offers (GET /api/tramites/formulario/). */
export interface FormularioTramite {
  disponible: boolean;
  /** What is missing, for staff. */
  problemas: string[];
  fecha_min: string;
  fecha_max: string;
  planes: PlanDomicilio[];
  duraciones: number[];
  duracion_por_defecto: number | null;
  inmuebles: Record<string, InmuebleFormulario[]>;
  lineas: LineaFormulario[];
  ciclos_pago: { codigo: string; nombre: string }[];
  datos: DatosContratante | null;
  /** The template code of the type's own form, or null: the generic form. */
  formulario: string | null;
  precio: PrecioTramite | null;
}

/** A line's choices when the type is not sold by plans. */
export interface LineaElegida {
  servicio: string;
  ciclo_pago: string | null;
  precio: string | null;
}

/**
 * A request an executive files or edits (POST/PUT /api/tramites/). A type
 * sold by plan sends ``plan``; otherwise the term and each line's choices.
 */
export interface SolicitudTramite extends SolicitudContratante {
  fecha_inicio: string;
  plan?: string;
  duracion_meses?: number;
  sucursal?: number;
  bodega?: number;
  lineas?: LineaElegida[];
}

/** What a portal request form offers (GET /api/portal/tramites/formulario/). */
export interface FormularioPortal {
  nombre: string;
  disponible: boolean;
  /** A plain reason for the client; never the staff detail. */
  motivo_no_disponible: string;
  fecha_min: string;
  fecha_max: string;
  planes: PlanDomicilio[];
  inmuebles: Record<string, InmuebleFormulario[]>;
  datos: DatosContratante | null;
  /** The template code of the type's own form (PLT-03 …), or null. */
  formulario: string | null;
  precio: PrecioTramite | null;
}

/** A request the client files in the portal for a type sold by plan (PLT-02). */
export interface SolicitudPortal extends SolicitudContratante {
  plan: string;
  fecha_inicio: string;
  sucursal?: number;
  bodega?: number;
}

export interface NuevaSolicitudTramite extends SolicitudTramite {
  tipo: string;
  cliente: number;
}

export interface ContratoTramite {
  folio: string;
  estado: "borrador" | "vigente" | "terminado" | "anulado";
  fecha_inicio: string;
  fecha_vencimiento: string;
  duracion_meses: number;
  email_aviso: string;
  movil_aviso: string;
  servicio: string;
  precio: string | null;
  ciclo_pago: string;
  sucursal: { id: number; nombre: string; direccion: string } | null;
  /** Every line; the keys above repeat the first one. */
  servicios: {
    nombre: string;
    precio: string;
    ciclo_pago: string;
    inmueble: { id: number; tipo: "oficina" | "bodega"; nombre: string; direccion: string } | null;
  }[];
}

export interface VentaTramite {
  id: number;
  folio: string;
  estado: EstadoVenta;
  neto: string;
  iva: string;
  total: string;
  items: ItemVenta[];
}

export interface EventoTramite {
  fecha: string;
  estado_nuevo: EstadoTramite;
  motivo_nuevo: CodigoMotivo | "";
}

export interface Tramite {
  id: number;
  folio: string;
  tipo: string;
  tipo_codigo: string;
  estado: EstadoTramite;
  motivo: MotivoPendiente | null;
  accion_cliente: AccionCliente;
  editable: boolean;
  datos: {
    plan?: string;
    sucursal?: number;
    bodega?: number;
    fecha_inicio?: string;
    duracion_meses?: number;
    lineas?: LineaElegida[];
  };
  contrato: ContratoTramite | null;
  /** A case without a contract (PLT-03 …) in label/value lines; else empty. */
  resumen: { etiqueta: string; valor: string }[];
  /**
   * A case with its own form, as that form's payload, to edit it. The
   * client's copy leaves reserved data blank (a bank account number).
   */
  formulario: SolicitudPropia | null;
  venta: VentaTramite | null;
  eventos: EventoTramite[];
  created_at: string;
}

export interface EventoTramiteBackoffice extends EventoTramite {
  estado_anterior: EstadoTramite | "";
  motivo_anterior: CodigoMotivo | "";
  detalle: string;
  usuario: string | null;
}

/** The executive also sees the client, the internal note and who moved it. */
export interface TramiteBackoffice extends Omit<Tramite, "eventos"> {
  cliente: { id: number; codigo: string; nombre: string; rut: string; tiene_cuenta_portal: boolean };
  detalle_pendiente: string;
  canal: "portal" | "backoffice";
  eventos: EventoTramiteBackoffice[];
}

export type EstadoDocumento = "generado" | "reemplazado" | "firmado";

export type RolFirmante =
  | "cliente_representante"
  | "representante_emisor"
  | "autorizante"
  | "arrendador"
  | "arrendatario"
  | "accionista";
export type EstadoFirmante = "pendiente" | "firmado" | "rechazado";

/** A signer as the client sees it: name, role and state only. */
export interface Firmante {
  orden: number;
  rol: RolFirmante;
  nombre: string;
  estado: EstadoFirmante;
  firmado_en: string | null;
}

export interface FirmanteBackoffice extends Firmante {
  id: number;
  rechazado_en: string | null;
  motivo_rechazo: string;
}

/** ``asistida``: the executive uploads the signed PDF. ``avanzada``: an external provider. */
export type NivelFirma = "asistida" | "avanzada";

export type EstadoSolicitudFirma = "creando" | "enviada" | "completada" | "rechazada" | "expirada" | "cancelada" | "error";

export interface Firma {
  nivel: NivelFirma;
  /** The provider is a test environment: its signatures have no legal validity. */
  ambiente_pruebas: boolean;
}

export interface SolicitudFirma {
  id_externo: string | null;
  proveedor: string;
  estado: EstadoSolicitudFirma;
  ambiente_pruebas: boolean;
  enviada_en: string | null;
  expira_en: string | null;
  terminada_en: string | null;
  detalle_error: string;
}

export interface FirmaBackoffice extends Firma {
  solicitud: SolicitudFirma | null;
}

export interface Documento {
  id: number;
  version: number;
  estado: EstadoDocumento;
  plantilla: string;
  generado_en: string;
  sha256_docx: string;
  sha256_pdf: string;
  sha256_firmado: string;
  firmado_en: string | null;
  tiene_firmado: boolean;
  firmantes: Firmante[];
  firma: Firma;
}

export interface DocumentoBackoffice extends Documento {
  firmantes: FirmanteBackoffice[];
  firma: FirmaBackoffice;
}

export type ArchivoDocumento = "pdf" | "docx" | "firmado";
