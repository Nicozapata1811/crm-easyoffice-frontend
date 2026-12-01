import type { Pagina } from "../types/cliente";
import type {
  ArchivoDocumento,
  Documento,
  DocumentoBackoffice,
  EstadoTramite,
  FormularioDomicilio,
  FormularioPortal,
  FormularioTramite,
  NuevaSolicitudTramite,
  PersonaRegistrada,
  SolicitudDomicilio,
  SolicitudPortal,
  SolicitudPropia,
  SolicitudTramite,
  TipoTramiteIniciable,
  Tramite,
  TramiteBackoffice,
} from "../types/tramites";
import { ApiError, api } from "./client";

// --- Portal (the client's own cases) ----------------------------------------

export function obtenerFormularioDomicilio(signal?: AbortSignal): Promise<FormularioDomicilio> {
  return api.get("/portal/tramites/domicilio/formulario/", signal);
}

export function crearDomicilio(solicitud: SolicitudDomicilio): Promise<Tramite> {
  return api.post("/portal/tramites/domicilio/", solicitud);
}

export function editarDomicilio(tramiteId: number, solicitud: SolicitudDomicilio): Promise<Tramite> {
  return api.put(`/portal/tramites/${tramiteId}/domicilio/`, solicitud);
}

export function cambiarFechaInicio(tramiteId: number, fechaInicio: string): Promise<Tramite> {
  return api.post(`/portal/tramites/${tramiteId}/fecha-inicio/`, { fecha_inicio: fechaInicio });
}

/** The form of any type sold online by plan (the bodega, PLT-02). */
export function obtenerFormularioPortal(tipo: string, signal?: AbortSignal): Promise<FormularioPortal> {
  const params = new URLSearchParams({ tipo });
  return api.get(`/portal/tramites/formulario/?${params.toString()}`, signal);
}

export function crearTramitePortal(tipo: string, solicitud: SolicitudPortal | SolicitudPropia): Promise<Tramite> {
  return api.post("/portal/tramites/", { ...solicitud, tipo });
}

export function editarTramitePortal(tramiteId: number, solicitud: SolicitudPortal | SolicitudPropia): Promise<Tramite> {
  return api.put(`/portal/tramites/${tramiteId}/`, solicitud);
}

export function confirmarTramite(tramiteId: number): Promise<Tramite> {
  return api.post(`/portal/tramites/${tramiteId}/confirmar/`);
}

export function listarTramites(signal?: AbortSignal): Promise<Pagina<Tramite>> {
  return api.get("/portal/tramites/", signal);
}

export function obtenerTramite(tramiteId: number, signal?: AbortSignal): Promise<Tramite> {
  return api.get(`/portal/tramites/${tramiteId}/`, signal);
}

export function listarDocumentos(tramiteId: number, signal?: AbortSignal): Promise<Documento[]> {
  return api.get(`/portal/tramites/${tramiteId}/documentos/`, signal);
}

export function descargarDocumento(tramiteId: number, documentoId: number, tipo: ArchivoDocumento) {
  return api.descargar(`/portal/tramites/${tramiteId}/documentos/${documentoId}/${tipo}/`);
}

// --- Backoffice ---------------------------------------------------------------

export interface FiltrosTramites {
  buscar?: string;
  estado?: EstadoTramite | "";
  motivo?: string;
  pagina?: number;
}

export function listarTramitesBackoffice(
  { buscar, estado, motivo, pagina }: FiltrosTramites,
  signal?: AbortSignal,
): Promise<Pagina<TramiteBackoffice>> {
  const params = new URLSearchParams();
  if (buscar) params.set("buscar", buscar);
  if (estado) params.set("estado", estado);
  if (motivo) params.set("motivo", motivo);
  if (pagina && pagina > 1) params.set("page", String(pagina));
  const query = params.toString();
  return api.get(`/tramites/${query ? `?${query}` : ""}`, signal);
}

export function obtenerTramiteBackoffice(tramiteId: number, signal?: AbortSignal): Promise<TramiteBackoffice> {
  return api.get(`/tramites/${tramiteId}/`, signal);
}

export function regenerarDocumento(tramiteId: number): Promise<TramiteBackoffice> {
  return api.post(`/tramites/${tramiteId}/regenerar/`);
}

export function listarDocumentosBackoffice(tramiteId: number, signal?: AbortSignal): Promise<DocumentoBackoffice[]> {
  return api.get(`/tramites/${tramiteId}/documentos/`, signal);
}

export function descargarDocumentoBackoffice(
  tramiteId: number,
  documentoId: number,
  tipo: ArchivoDocumento,
) {
  return api.descargar(`/tramites/${tramiteId}/documentos/${documentoId}/${tipo}/`);
}

export function subirDocumentoFirmado(tramiteId: number, documentoId: number, archivo: File): Promise<DocumentoBackoffice> {
  const formulario = new FormData();
  formulario.append("archivo", archivo);
  return api.enviarFormulario(`/tramites/${tramiteId}/documentos/${documentoId}/firmado/subir/`, formulario);
}

// --- Backoffice: advanced signature through the provider (IN-01) ------------
// The backend calls the provider in Celery; each answers 202 with the document.

export function reenviarEnlaceFirma(tramiteId: number, documentoId: number, firmanteId: number): Promise<DocumentoBackoffice> {
  return api.post(`/tramites/${tramiteId}/documentos/${documentoId}/firma/reenviar/`, { firmante: firmanteId });
}

export function cancelarFirma(tramiteId: number, documentoId: number): Promise<DocumentoBackoffice> {
  return api.post(`/tramites/${tramiteId}/documentos/${documentoId}/firma/cancelar/`);
}

export function reintentarFirma(tramiteId: number, documentoId: number): Promise<DocumentoBackoffice> {
  return api.post(`/tramites/${tramiteId}/documentos/${documentoId}/firma/reintentar/`);
}

// --- Backoffice: cases an executive starts for a client (PLT-02) -------------

export function listarTiposIniciables(signal?: AbortSignal): Promise<TipoTramiteIniciable[]> {
  return api.get("/tramites/tipos/?canal=backoffice", signal);
}

export function obtenerFormularioTramite(
  tipo: string,
  clienteId: number,
  signal?: AbortSignal,
): Promise<FormularioTramite> {
  const params = new URLSearchParams({ tipo, cliente: String(clienteId) });
  return api.get(`/tramites/formulario/?${params.toString()}`, signal);
}

export function crearTramiteBackoffice(
  solicitud: NuevaSolicitudTramite | (SolicitudPropia & { tipo: string; cliente: number }),
): Promise<TramiteBackoffice> {
  return api.post("/tramites/", solicitud);
}

/** The person on record with a RUT, or null: the form then creates them. */
export async function buscarPersona(rut: string, signal?: AbortSignal): Promise<PersonaRegistrada | null> {
  const params = new URLSearchParams({ rut });
  try {
    return await api.get<PersonaRegistrada>(`/tramites/personas/?${params.toString()}`, signal);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

export function editarTramiteBackoffice(
  tramiteId: number,
  solicitud: SolicitudTramite | SolicitudPropia,
): Promise<TramiteBackoffice> {
  return api.put(`/tramites/${tramiteId}/`, solicitud);
}

export function confirmarTramiteBackoffice(tramiteId: number): Promise<TramiteBackoffice> {
  return api.post(`/tramites/${tramiteId}/confirmar/`);
}

export function cambiarFechaInicioBackoffice(tramiteId: number, fechaInicio: string): Promise<TramiteBackoffice> {
  return api.post(`/tramites/${tramiteId}/fecha-inicio/`, { fecha_inicio: fechaInicio });
}
