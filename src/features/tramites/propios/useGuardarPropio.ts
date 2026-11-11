import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { FieldPath, FieldValues, UseFormSetError } from "react-hook-form";
import { useNavigate } from "react-router-dom";

import {
  crearTramiteBackoffice,
  crearTramitePortal,
  editarTramiteBackoffice,
  editarTramitePortal,
} from "../../../api/tramites";
import type { SolicitudPropia } from "../../../types/tramites";
import { codigoDeConflicto, erroresDeCampo } from "../errores";
import type { FormularioPropioProps } from "./formularios";

/**
 * Saving a document's own form, in the channel it was opened from.
 *
 * Backoffice: an executive files or edits it for ``clienteId`` and lands on
 * the case. Portal: the client files or edits their own and lands on the
 * draft, which they review and confirm. Field errors go to their field.
 */
export function useGuardarPropio<T extends FieldValues>(
  { tramite, tipo, clienteId, onCambiarCliente, portal = false }: FormularioPropioProps,
  setError: UseFormSetError<T>,
) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const enviar = useMutation({
    mutationFn: async (solicitud: SolicitudPropia) => {
      if (portal) {
        return tramite ? editarTramitePortal(tramite.id, solicitud) : crearTramitePortal(tipo, solicitud);
      }
      return tramite
        ? editarTramiteBackoffice(tramite.id, solicitud)
        : crearTramiteBackoffice({ ...solicitud, tipo, cliente: clienteId! });
    },
    onSuccess: (guardado) => {
      if (portal) {
        queryClient.setQueryData(["portal", "tramites", guardado.id], guardado);
        void queryClient.invalidateQueries({ queryKey: ["portal", "tramites"] });
        navigate(`/tramites/${guardado.id}/documento`);
        return;
      }
      queryClient.setQueryData(["tramites", guardado.id], guardado);
      void queryClient.invalidateQueries({ queryKey: ["tramites", "lista"] });
      navigate(`/backoffice/tramites/${guardado.id}`);
    },
    onError: (error) => {
      for (const [ruta, mensaje] of erroresDeCampo(error)) {
        setError(ruta as FieldPath<T>, { message: mensaje });
      }
    },
  });

  const volver = () => {
    if (tramite) navigate(portal ? `/tramites/${tramite.id}` : `/backoffice/tramites/${tramite.id}`);
    else if (portal) navigate("/");
    else onCambiarCliente?.();
  };
  const textoVolver = tramite ? "← Volver al trámite" : portal ? "← Volver al catálogo" : "← Elegir otro cliente";

  return {
    enviar,
    volver,
    textoVolver,
    conflicto: codigoDeConflicto(enviar.error),
    conErrores: erroresDeCampo(enviar.error).length > 0,
  };
}
