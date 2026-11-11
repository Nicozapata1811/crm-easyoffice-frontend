/**
 * The forms of the documents implemented directly, by template code. The
 * backend says which one a case type uses (``formulario``); a type without
 * one keeps the generic form. The same form serves the backoffice (an
 * executive files it for a client) and the portal (the client files it).
 * A new document adds its own entry.
 */

import type { ComponentType } from "react";

import type { FormularioTramite, SolicitudPropia } from "../../../types/tramites";
import { FormularioAccionistas } from "./accionistas/FormularioAccionistas";
import { FormularioEstacionamiento } from "./estacionamiento/FormularioEstacionamiento";
import { FormularioVehiculo } from "./vehiculo/FormularioVehiculo";

/** What a form needs from the backend's form endpoint, in either channel. */
export type DatosDelFormulario = Pick<FormularioTramite, "fecha_min" | "datos" | "precio" | "formulario">;

/** A saved request being edited. */
export interface SolicitudGuardada {
  id: number;
  folio: string;
  formulario: SolicitudPropia | null;
}

export interface FormularioPropioProps {
  formulario: DatosDelFormulario;
  /** The case being edited, if any. */
  tramite?: SolicitudGuardada;
  tipo: string;
  /** The client an executive files it for; the portal's is the session's. */
  clienteId?: number;
  onCambiarCliente?: () => void;
  /** Filed by the client in the portal: no record lookup, back to the portal. */
  portal?: boolean;
}

export const FORMULARIOS: Record<string, ComponentType<FormularioPropioProps>> = {
  "PLT-03": FormularioVehiculo,
  "PLT-04": FormularioEstacionamiento,
  "PLT-05": FormularioAccionistas,
};
